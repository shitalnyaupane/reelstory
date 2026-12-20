import { NextResponse } from "next/server";
import { verifiedLetterboxdAvatarUrl } from "@reelstory/validation";

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const AVATAR_TIMEOUT_MS = 8000;

export async function GET(request: Request) {
  const requested = new URL(request.url).searchParams.get("url");
  const avatarUrl = verifiedLetterboxdAvatarUrl(requested);

  if (!avatarUrl) {
    return NextResponse.json(
      { error: "Unsupported Letterboxd avatar URL." },
      { status: 400 },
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
      next: { revalidate: 86400 },
    });

    const contentType = response.headers.get("content-type") ?? "";
    if (!response.ok || !contentType.startsWith("image/")) {
      return NextResponse.json(
        { error: "Avatar unavailable." },
        { status: 502 },
      );
    }

    const declaredLength = Number(
      response.headers.get("content-length") ?? "0",
    );
    if (declaredLength > MAX_AVATAR_BYTES) {
      return NextResponse.json(
        { error: "Avatar is too large." },
        { status: 413 },
      );
    }

    const body = await response.arrayBuffer();
    if (body.byteLength > MAX_AVATAR_BYTES) {
      return NextResponse.json(
        { error: "Avatar is too large." },
        { status: 413 },
      );
    }

    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control":
          "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
      },
    });
  } catch {
    return NextResponse.json({ error: "Avatar unavailable." }, { status: 502 });
  } finally {
    clearTimeout(timeout);
  }
}
