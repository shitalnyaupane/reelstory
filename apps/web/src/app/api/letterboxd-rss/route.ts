import { NextRequest, NextResponse } from "next/server";
import {
  fetchLetterboxdRss,
  letterboxdFeedFailureResponse,
} from "@/lib/letterboxd-feed";

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const username =
    searchParams.get("username") ?? searchParams.get("url") ?? "";

  if (!username.trim()) {
    return NextResponse.json(
      {
        error: {
          code: "invalid_username",
          message: "A Letterboxd username is required.",
        },
      },
      { status: 400 },
    );
  }

  try {
    const { username: normalized, xml } = await fetchLetterboxdRss(username);
    return new NextResponse(xml, {
      headers: {
        "Content-Type": "application/rss+xml; charset=utf-8",
        "X-Letterboxd-Username": encodeURIComponent(normalized),
        "Cache-Control": "public, max-age=0, s-maxage=300",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    const failure = letterboxdFeedFailureResponse(error);
    return NextResponse.json(failure.body, {
      status: failure.status,
      ...(failure.headers ? { headers: failure.headers } : {}),
    });
  }
}
