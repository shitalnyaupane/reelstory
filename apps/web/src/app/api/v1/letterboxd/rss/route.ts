import { NextRequest, NextResponse } from "next/server";
import type { ApiErrorCode } from "@reelstory/validation";
import {
  fetchLetterboxdRss,
  letterboxdFeedFailureResponse,
} from "@/lib/letterboxd-feed";
import {
  apiErrorResponse,
  CACHE_POLICIES,
  guardRateLimit,
} from "@/lib/server/api-response";

export async function GET(request: NextRequest) {
  const limited = guardRateLimit(request);
  if (limited) return limited;

  const searchParams = request.nextUrl.searchParams;
  const username =
    searchParams.get("username") ?? searchParams.get("url") ?? "";

  if (!username.trim()) {
    return apiErrorResponse(
      "invalid_username",
      "A Letterboxd username is required.",
      400,
    );
  }

  try {
    const { username: normalized, xml } = await fetchLetterboxdRss(username);
    return new NextResponse(xml, {
      headers: {
        "Content-Type": "application/rss+xml; charset=utf-8",
        "X-Letterboxd-Username": encodeURIComponent(normalized),
        "Cache-Control": `public, s-maxage=${CACHE_POLICIES.letterboxdRss.sMaxAge}, stale-while-revalidate=${CACHE_POLICIES.letterboxdRss.staleWhileRevalidate}`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    const failure = letterboxdFeedFailureResponse(error);
    return apiErrorResponse(
      failure.body.error.code as ApiErrorCode,
      failure.body.error.message,
      failure.status,
      failure.body.error.retryAfterSeconds,
    );
  }
}
