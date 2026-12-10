import http from "node:http";
import https from "node:https";
import axios from "axios";
import { Readability } from "@mozilla/readability";
import { AppError, extractDomain, normalizeWhitespace, sha256, truncateText } from "./utils.js";
import { resolveAndValidateHost, validateAndNormalizeUrl } from "./validation.js";

const REQUEST_TIMEOUT_MS = 12000;
const MAX_RESPONSE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_REDIRECTS = 5;
const MAX_EXTRACTED_CHARS = 30000;
const MIN_READABLE_CHARS = 80;

const REDIRECT_STATUS_CODES = new Set([301, 302, 303, 307, 308]);

/**
 * Create HTTP/HTTPS agents pinned to the pre-validated public IP records
 * to prevent DNS rebinding (TOCTOU) attacks.
 */
function createPinnedAgents(validatedRecords) {
  const pinnedLookup = (_hostname, options, callback) => {
    if (typeof options === "function") {
      return options(null, validatedRecords[0].address, validatedRecords[0].family);
    }
    if (options && options.all) {
      return callback(null, validatedRecords);
    }
    return callback(null, validatedRecords[0].address, validatedRecords[0].family);
  };

  return {
    httpAgent: new http.Agent({ lookup: pinnedLookup }),
    httpsAgent: new https.Agent({ lookup: pinnedLookup }),
  };
}

/**
 * Fetch a webpage securely with SSRF protection, manual redirect validation,
 * timeouts, and response size limits.
 */
async function fetchHtmlWithRedirects(initialUrl) {
  let currentUrl = initialUrl;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const { normalizedUrl, parsedUrl } = validateAndNormalizeUrl(currentUrl);
    const validatedRecords = await resolveAndValidateHost(parsedUrl.hostname);
    const { httpAgent, httpsAgent } = createPinnedAgents(validatedRecords);

    let response;
    try {
      response = await axios.get(normalizedUrl, {
        timeout: REQUEST_TIMEOUT_MS,
        maxRedirects: 0,
        maxContentLength: MAX_RESPONSE_BYTES,
        maxBodyLength: MAX_RESPONSE_BYTES,
        responseType: "text",
        transformResponse: [(data) => data],
        validateStatus: (status) => status >= 200 && status < 400,
        httpAgent,
        httpsAgent,
        headers: {
          "User-Agent":
            "Mozilla/5.0 (compatible; FolioSummarize/1.0; +https://github.com)",
          Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.1",
          "Accept-Language": "en-US,en;q=0.9",
        },
      });
    } catch (error) {
      if (error instanceof AppError) throw error;

      if (axios.isAxiosError(error)) {
        if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
          throw new AppError(
            502,
            "SCRAPE_TIMEOUT",
            "The target website took too long to respond. Please try again."
          );
        }
        if (
          error.code === "ERR_FR_MAX_BODY_LENGTH_EXCEEDED" ||
          error.message?.toLowerCase().includes("maxcontentlength")
        ) {
          throw new AppError(
            413,
            "CONTENT_TOO_LARGE",
            "The webpage exceeds the 5 MB size limit and cannot be processed."
          );
        }
        const status = error.response?.status;
        if (status === 401 || status === 403) {
          throw new AppError(
            422,
            "ACCESS_RESTRICTED",
            "This webpage restricts automated access or requires authentication."
          );
        }
        if (status === 404) {
          throw new AppError(
            422,
            "PAGE_NOT_FOUND",
            "The requested webpage could not be found (404)."
          );
        }
        if (status && status >= 400) {
          throw new AppError(
            502,
            "UPSTREAM_HTTP_ERROR",
            `The target website returned an error (HTTP ${status}).`
          );
        }
      }

      throw new AppError(
        502,
        "SCRAPE_FAILED",
        "Unable to reach the target website. Please verify the URL and try again."
      );
    }

    if (REDIRECT_STATUS_CODES.has(response.status)) {
      const location = response.headers?.location;
      if (!location) {
        throw new AppError(
          502,
          "INVALID_REDIRECT",
          "The website returned an invalid redirect."
        );
      }
      if (hop === MAX_REDIRECTS) {
        throw new AppError(
          422,
          "TOO_MANY_REDIRECTS",
          "The webpage redirected too many times."
        );
      }
      currentUrl = new URL(location, normalizedUrl).toString();
      continue;
    }

    const contentType = String(response.headers?.["content-type"] || "").toLowerCase();
    if (
      !contentType.includes("text/html") &&
      !contentType.includes("application/xhtml+xml")
    ) {
      throw new AppError(
        422,
        "NON_HTML_RESOURCE",
        "This URL does not point to an HTML webpage. Only standard web pages are supported."
      );
    }

    const html = typeof response.data === "string" ? response.data : "";
    if (!html.trim()) {
      throw new AppError(
        422,
        "EMPTY_RESPONSE",
        "The webpage returned empty content."
      );
    }

    if (Buffer.byteLength(html, "utf8") > MAX_RESPONSE_BYTES) {
      throw new AppError(
        413,
        "CONTENT_TOO_LARGE",
        "The webpage exceeds the 5 MB size limit and cannot be processed."
      );
    }

    return { html, finalUrl: normalizedUrl };
  }

  throw new AppError(422, "TOO_MANY_REDIRECTS", "The webpage redirected too many times.");
}

/**
 * Scrape a webpage and extract its main readable article content using JSDOM + Readability.
 */
export async function scrapeWebpage(url) {
  const { html, finalUrl } = await fetchHtmlWithRedirects(url);

  let dom;
  try {
    const { JSDOM, VirtualConsole } = await import("jsdom");
    const virtualConsole = new VirtualConsole();
    // Silence CSS/DOM parsing warnings from messy third-party HTML
    virtualConsole.on("jsdomError", () => {});

    dom = new JSDOM(html, {
      url: finalUrl,
      virtualConsole,
    });

    const document = dom.window.document;
    const rawTitle = document.title?.trim() || "";
    const reader = new Readability(document);
    const article = reader.parse();

    const extractedText = normalizeWhitespace(article?.textContent || "");
    if (!extractedText || extractedText.length < MIN_READABLE_CHARS) {
      throw new AppError(
        422,
        "UNREADABLE_CONTENT",
        "Could not extract enough readable article text from this webpage."
      );
    }

    const boundedText = truncateText(extractedText, MAX_EXTRACTED_CHARS);
    const title = normalizeWhitespace(article?.title || rawTitle) || extractDomain(finalUrl) || "Untitled Webpage";
    const siteName = normalizeWhitespace(article?.siteName || "") || extractDomain(finalUrl);
    const contentHash = sha256(boundedText);

    return {
      title,
      textContent: boundedText,
      siteName,
      finalUrl,
      contentHash,
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(
      422,
      "PARSE_FAILED",
      "Failed to parse readable content from this webpage."
    );
  } finally {
    dom?.window?.close();
  }
}
