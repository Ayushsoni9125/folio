import { createHash } from "node:crypto";

/**
 * Application-level error with HTTP status code and machine-readable code.
 * Only `message` is safe to surface to API clients.
 */
export class AppError extends Error {
  constructor(statusCode, code, message) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

/**
 * Compute a hex-encoded SHA-256 digest for content fingerprinting.
 */
export function sha256(input) {
  return createHash("sha256").update(String(input), "utf8").digest("hex");
}

/**
 * Collapse redundant whitespace while preserving paragraph breaks.
 */
export function normalizeWhitespace(text) {
  if (!text) return "";
  return String(text)
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t\f\v]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .split("\n")
    .map((line) => line.trim())
    .join("\n")
    .trim();
}

/**
 * Truncate text cleanly at a word boundary without exceeding maxChars.
 */
export function truncateText(text, maxChars) {
  if (!text || text.length <= maxChars) return text || "";
  const slice = text.slice(0, maxChars);
  const lastSpace = slice.lastIndexOf(" ");
  if (lastSpace > maxChars * 0.8) {
    return `${slice.slice(0, lastSpace).trim()}…`;
  }
  return `${slice.trim()}…`;
}

/**
 * Extract a clean display domain (without leading www.) from a URL string.
 */
export function extractDomain(urlString) {
  try {
    const { hostname } = new URL(urlString);
    return hostname.replace(/^www\./i, "");
  } catch {
    return "";
  }
}
