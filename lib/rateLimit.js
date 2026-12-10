import { AppError } from "./utils.js";

const WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const MAX_REQUESTS_PER_WINDOW = 20;
const MAX_BUCKETS = 1000;

/**
 * Process-local rate limiter using a JavaScript Map.
 * Limitation: On serverless hosting (e.g., Vercel), each function instance
 * tracks limits independently in memory rather than globally.
 */
const rateLimitBuckets = new Map();

export function getClientIdentifier(request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const firstIp = forwarded.split(",")[0]?.trim();
    if (firstIp) return firstIp;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  return realIp || "anonymous";
}

export function enforceRateLimit(clientId) {
  const now = Date.now();

  if (rateLimitBuckets.size > MAX_BUCKETS) {
    for (const [key, bucket] of rateLimitBuckets.entries()) {
      if (bucket.resetAt <= now) {
        rateLimitBuckets.delete(key);
      }
    }
  }

  const current = rateLimitBuckets.get(clientId);
  if (!current || current.resetAt <= now) {
    rateLimitBuckets.set(clientId, {
      count: 1,
      resetAt: now + WINDOW_MS,
    });
    return;
  }

  if (current.count >= MAX_REQUESTS_PER_WINDOW) {
    const retryAfterSeconds = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
    throw new AppError(
      429,
      "RATE_LIMIT_EXCEEDED",
      `Too many requests. Please wait ${retryAfterSeconds} seconds before trying again.`
    );
  }

  current.count += 1;
}
