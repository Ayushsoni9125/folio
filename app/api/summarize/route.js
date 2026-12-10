import { NextResponse } from "next/server";
import { generateSummary } from "@/lib/ai";
import {
  getCachedSummary,
  runDeduplicated,
  setCachedSummary,
} from "@/lib/cache";
import { enforceRateLimit, getClientIdentifier } from "@/lib/rateLimit";
import { scrapeWebpage } from "@/lib/scraper";
import { AppError } from "@/lib/utils";
import { validateAndNormalizeUrl } from "@/lib/validation";

export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_REQUEST_BODY_BYTES = 8 * 1024; // 8 KB

function errorResponse(status, code, message) {
  return NextResponse.json(
    {
      success: false,
      error: {
        code,
        message,
      },
    },
    { status }
  );
}

export async function POST(request) {
  try {
    const clientId = getClientIdentifier(request);
    enforceRateLimit(clientId);

    const contentLengthHeader = request.headers.get("content-length");
    if (contentLengthHeader && Number(contentLengthHeader) > MAX_REQUEST_BODY_BYTES) {
      return errorResponse(413, "REQUEST_TOO_LARGE", "Request payload is too large.");
    }

    let rawBodyText;
    try {
      rawBodyText = await request.text();
    } catch {
      return errorResponse(400, "INVALID_BODY", "Could not read request body.");
    }

    if (Buffer.byteLength(rawBodyText, "utf8") > MAX_REQUEST_BODY_BYTES) {
      return errorResponse(413, "REQUEST_TOO_LARGE", "Request payload is too large.");
    }

    let body;
    try {
      body = JSON.parse(rawBodyText);
    } catch {
      return errorResponse(400, "INVALID_JSON", "Request body must be valid JSON.");
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return errorResponse(400, "INVALID_REQUEST", "Invalid request format.");
    }

    const { url, refresh = false } = body;
    const { normalizedUrl } = validateAndNormalizeUrl(url);

    // Return valid cached entry unless refresh is explicitly requested
    if (!refresh) {
      const cached = getCachedSummary(normalizedUrl);
      if (cached) {
        return NextResponse.json(
          {
            success: true,
            title: cached.title,
            summary: cached.summary,
            keyPoints: cached.keyPoints,
            topic: cached.topic,
            siteName: cached.siteName,
            sourceUrl: cached.sourceUrl,
            cached: true,
          },
          { status: 200 }
        );
      }
    }

    const dedupKey = refresh ? `refresh:${normalizedUrl}` : normalizedUrl;

    const result = await runDeduplicated(dedupKey, async () => {
      // Double-check cache inside lock in case a concurrent request just populated it
      if (!refresh) {
        const recent = getCachedSummary(normalizedUrl);
        if (recent) {
          return {
            title: recent.title,
            summary: recent.summary,
            keyPoints: recent.keyPoints,
            topic: recent.topic,
            siteName: recent.siteName,
            sourceUrl: recent.sourceUrl,
            cached: true,
          };
        }
      }

      const scraped = await scrapeWebpage(normalizedUrl);

      // If refreshing and content hash is unchanged, reuse summary and extend TTL
      if (refresh) {
        const existing = getCachedSummary(normalizedUrl);
        if (existing && existing.contentHash === scraped.contentHash) {
          const refreshedEntry = setCachedSummary(normalizedUrl, existing);
          return {
            title: refreshedEntry.title,
            summary: refreshedEntry.summary,
            keyPoints: refreshedEntry.keyPoints,
            topic: refreshedEntry.topic,
            siteName: refreshedEntry.siteName,
            sourceUrl: refreshedEntry.sourceUrl,
            cached: true,
          };
        }
      }

      const aiResult = await generateSummary({
        title: scraped.title,
        siteName: scraped.siteName,
        textContent: scraped.textContent,
      });

      const saved = setCachedSummary(normalizedUrl, {
        title: scraped.title,
        summary: aiResult.summary,
        keyPoints: aiResult.keyPoints,
        topic: aiResult.topic,
        sourceUrl: scraped.finalUrl,
        siteName: scraped.siteName,
        contentHash: scraped.contentHash,
      });

      return {
        title: saved.title,
        summary: saved.summary,
        keyPoints: saved.keyPoints,
        topic: saved.topic,
        siteName: saved.siteName,
        sourceUrl: saved.sourceUrl,
        cached: false,
      };
    });

    return NextResponse.json(
      {
        success: true,
        ...result,
      },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof AppError) {
      return errorResponse(error.statusCode, error.code, error.message);
    }

    console.error(
      "[summarize] Unexpected error:",
      error?.name || "Error",
      error?.code || "",
      error?.message || ""
    );

    return errorResponse(
      500,
      "INTERNAL_ERROR",
      "An unexpected error occurred while summarizing the webpage."
    );
  }
}
