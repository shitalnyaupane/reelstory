import "server-only";
import { NextResponse } from "next/server";
import type { ApiErrorCode } from "@reelstory/validation";
import { createRateLimiter, type RateLimiter } from "@/lib/rate-limit";

export interface CachePolicy {
  sMaxAge: number;
  staleWhileRevalidate: number;
}

export const CACHE_POLICIES = {
  search: { sMaxAge: 300, staleWhileRevalidate: 3600 },
  movieDetails: { sMaxAge: 86400, staleWhileRevalidate: 604800 },
  images: { sMaxAge: 86400, staleWhileRevalidate: 604800 },
  trending: { sMaxAge: 21600, staleWhileRevalidate: 86400 },
  letterboxdRss: { sMaxAge: 300, staleWhileRevalidate: 3600 },
  avatar: { sMaxAge: 86400, staleWhileRevalidate: 604800 },
} as const satisfies Record<string, CachePolicy>;

function cacheControl(policy: CachePolicy): string {
  return `public, s-maxage=${policy.sMaxAge}, stale-while-revalidate=${policy.staleWhileRevalidate}`;
}

export function apiJson<T>(data: T, policy?: CachePolicy): NextResponse {
  return NextResponse.json(data, {
    headers: {
      "Cache-Control": policy ? cacheControl(policy) : "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export function apiErrorResponse(
  code: ApiErrorCode,
  message: string,
  status: number,
  retryAfterSeconds?: number,
): NextResponse {
  const headers: Record<string, string> = {
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  };
  if (retryAfterSeconds) headers["Retry-After"] = String(retryAfterSeconds);

  return NextResponse.json(
    {
      error: {
        code,
        message,
        ...(retryAfterSeconds ? { retryAfterSeconds } : {}),
      },
    },
    { status, headers },
  );
}

const RATE_LIMIT_MAX = Number(process.env.RATE_LIMIT_MAX ?? 120);
const RATE_LIMIT_WINDOW_MS = Number(process.env.RATE_LIMIT_WINDOW_MS ?? 60_000);
const RATE_LIMIT_MAX_ENTRIES = Number(
  process.env.RATE_LIMIT_MAX_ENTRIES ?? 10_000,
);
const TRUSTED_HEADER =
  process.env.RATE_LIMIT_TRUSTED_HEADER?.trim().toLowerCase();

const globalStore = globalThis as typeof globalThis & {
  __reelstoryRateLimiter?: RateLimiter;
};

function limiter(): RateLimiter {
  globalStore.__reelstoryRateLimiter ??= createRateLimiter({
    limit: RATE_LIMIT_MAX,
    windowMs: RATE_LIMIT_WINDOW_MS,
    maxEntries: RATE_LIMIT_MAX_ENTRIES,
  });
  return globalStore.__reelstoryRateLimiter;
}

export function rateLimitKey(request: Request): string {
  if (TRUSTED_HEADER) {
    const value = request.headers.get(TRUSTED_HEADER);
    const first = value?.split(",")[0]?.trim();
    if (first) return first;
  }
  return "direct";
}

export function guardRateLimit(request: Request): NextResponse | null {
  const result = limiter().check(rateLimitKey(request));
  if (result.allowed) return null;
  return apiErrorResponse(
    "rate_limited",
    "Too many requests. Try again shortly.",
    429,
    result.retryAfterSeconds,
  );
}
