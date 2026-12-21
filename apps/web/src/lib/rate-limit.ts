export interface RateLimitOptions {
  limit: number;
  windowMs: number;
  maxEntries?: number;
  now?: () => number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

interface Entry {
  count: number;
  resetAt: number;
}

export interface RateLimiter {
  check(key: string): RateLimitResult;
  size(): number;
  clear(): void;
}

export function createRateLimiter(options: RateLimitOptions): RateLimiter {
  const { limit, windowMs, maxEntries = 10_000, now = Date.now } = options;
  if (!Number.isFinite(limit) || limit <= 0) {
    throw new Error("Rate limit must be a positive number.");
  }
  if (!Number.isFinite(windowMs) || windowMs <= 0) {
    throw new Error("Rate limit window must be a positive number.");
  }

  const entries = new Map<string, Entry>();

  return {
    check(key) {
      const at = now();
      const existing = entries.get(key);
      if (existing && existing.resetAt <= at) entries.delete(key);

      let entry = entries.get(key);
      if (!entry) {
        entry = { count: 0, resetAt: at + windowMs };
        entries.set(key, entry);
        if (entries.size > maxEntries) {
          const oldest = entries.keys().next().value;
          if (oldest !== undefined) entries.delete(oldest);
        }
      } else {
        entries.delete(key);
        entries.set(key, entry);
      }

      entry.count += 1;
      return {
        allowed: entry.count <= limit,
        remaining: Math.max(0, limit - entry.count),
        retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - at) / 1000)),
      };
    },
    size() {
      return entries.size;
    },
    clear() {
      entries.clear();
    },
  };
}
