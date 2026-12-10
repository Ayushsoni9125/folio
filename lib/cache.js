const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const MAX_CACHE_ENTRIES = 200;

/**
 * Process-local in-memory cache backed by a JavaScript Map.
 * Note: On serverless platforms (e.g., Vercel), each instance maintains its own
 * independent Map and does not share state across instances.
 */
const summaryCache = new Map();
const inFlightRequests = new Map();

/**
 * Remove all expired entries from the cache.
 */
export function pruneExpired(now = Date.now()) {
  for (const [key, entry] of summaryCache.entries()) {
    if (entry.expiresAt <= now) {
      summaryCache.delete(key);
    }
  }
}

/**
 * Retrieve a valid (non-expired) cached entry by normalized URL key.
 * Updates insertion order for simple LRU eviction.
 */
export function getCachedSummary(cacheKey) {
  const now = Date.now();
  const entry = summaryCache.get(cacheKey);
  if (!entry) return null;

  if (entry.expiresAt <= now) {
    summaryCache.delete(cacheKey);
    return null;
  }

  // Refresh LRU position
  summaryCache.delete(cacheKey);
  summaryCache.set(cacheKey, entry);
  return entry;
}

/**
 * Store a successful summary in the cache with a 24-hour default TTL.
 */
export function setCachedSummary(cacheKey, data, ttlMs = DEFAULT_TTL_MS) {
  const now = Date.now();
  pruneExpired(now);

  if (summaryCache.has(cacheKey)) {
    summaryCache.delete(cacheKey);
  } else if (summaryCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = summaryCache.keys().next().value;
    if (oldestKey !== undefined) {
      summaryCache.delete(oldestKey);
    }
  }

  const entry = {
    cacheKey,
    title: data.title,
    summary: data.summary,
    keyPoints: data.keyPoints,
    topic: data.topic || "",
    sourceUrl: data.sourceUrl,
    siteName: data.siteName || "",
    contentHash: data.contentHash,
    createdAt: now,
    expiresAt: now + ttlMs,
  };

  summaryCache.set(cacheKey, entry);
  return entry;
}

/**
 * Deduplicate concurrent in-flight requests for the same cache key so
 * simultaneous submissions do not trigger duplicate scraping or AI calls.
 */
export async function runDeduplicated(key, taskFn) {
  const existing = inFlightRequests.get(key);
  if (existing) {
    return existing;
  }

  const promise = (async () => {
    try {
      return await taskFn();
    } finally {
      inFlightRequests.delete(key);
    }
  })();

  inFlightRequests.set(key, promise);
  return promise;
}

/**
 * Return basic cache diagnostics (without exposing any sensitive data).
 */
export function getCacheStats() {
  pruneExpired();
  return {
    entries: summaryCache.size,
    maxEntries: MAX_CACHE_ENTRIES,
    inFlight: inFlightRequests.size,
  };
}
