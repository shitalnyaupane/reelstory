import { NextResponse } from "next/server";
import { verifiedLetterboxdAvatarUrl } from "@reelstory/validation";
import {
  apiErrorResponse,
  CACHE_POLICIES,
  guardRateLimit,
} from "@/lib/server/api-response";

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const AVATAR_TIMEOUT_MS = 8000;

export async function GET(request: Request) {
  const limited = guardRateLimit(request);
  if (limited) return limited;

  const requested = new URL(request.url).searchParams.get("url");
  const avatarUrl = verifiedLetterboxdAvatarUrl(requested);

  if (!avatarUrl) {
    return apiErrorResponse(
      "invalid_avatar_url",
      "Unsupported Letterboxd avatar URL.",
      400,
    );
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), AVATAR_TIMEOUT_MS);

  try {
    const response = await fetch(avatarUrl, {
      headers: {
        "User-Agent": "ReelStory/0.1.0 (Open Source Movie Storyteller)",
        Accept: "image/*",
      },
      signal: controller.signal,
      redirect: "error",
      next: { revalidate: CACHE_POLICIES.avatar.sMaxAge },
    });

    const contentType = response.headers.get("content-type") ?? "";
    if (!response.ok || !contentType.startsWith("image/")) {
      return apiErrorResponse(
        "letterboxd_unavailable",
        "Avatar unavailable.",
        502,
      );
    }

    const declaredLength = Number(
      response.headers.get("content-length") ?? "0",
    );
    if (declaredLength > MAX_AVATAR_BYTES) {
      return apiErrorResponse("avatar_too_large", "Avatar is too large.", 413);
    }

    const body = await response.arrayBuffer();
    if (body.byteLength > MAX_AVATAR_BYTES) {
      return apiErrorResponse("avatar_too_large", "Avatar is too large.", 413);
    }

    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": `public, max-age=${CACHE_POLICIES.avatar.sMaxAge}, s-maxage=${CACHE_POLICIES.avatar.sMaxAge}, stale-while-revalidate=${CACHE_POLICIES.avatar.staleWhileRevalidate}`,
      },
    });
  } catch {
    return apiErrorResponse(
      "letterboxd_unavailable",
      "Avatar unavailable.",
      502,
    );
  } finally {
    clearTimeout(timeout);
  }
}
