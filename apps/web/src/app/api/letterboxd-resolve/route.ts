import { NextRequest, NextResponse } from "next/server";
import {
  parseLetterboxdInput,
  type LetterboxdResolveResponse,
} from "@reelstory/validation";
import { resolveLetterboxdShortLink } from "@reelstory/profile-import";

const LETTERBOXD_FILM_URL = "https://letterboxd.com/film/";

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function extractFilmMeta(html: string): {
  title?: string;
  year?: number;
  tmdbId?: number;
} {
  const ogTitle = html.match(
    /<meta property="og:title" content="([^"]*)"/i,
  )?.[1];
  const decoded = ogTitle ? decodeHtmlEntities(ogTitle) : "";
  const titleMatch = decoded.match(/^(.*?)\s*\((\d{4})\)\s*$/);
  const tmdbMatch = html.match(/https:\/\/www\.themoviedb\.org\/movie\/(\d+)/i);

  const title = (titleMatch?.[1] ?? decoded).trim();
  const year = titleMatch?.[2] ? Number(titleMatch[2]) : undefined;
  const tmdbId = tmdbMatch?.[1] ? Number(tmdbMatch[1]) : undefined;

  return {
    ...(title ? { title } : {}),
    ...(year ? { year } : {}),
    ...(tmdbId ? { tmdbId } : {}),
  };
}

export async function GET(request: NextRequest) {
  const raw =
    request.nextUrl.searchParams.get("url") ||
    request.nextUrl.searchParams.get("username");

  if (!raw) {
    return NextResponse.json(
      { error: "A Letterboxd URL or username is required." },
      { status: 400 },
    );
  }

  try {
    const resolvedUrl = await resolveLetterboxdShortLink(raw);
    const parsed = parseLetterboxdInput(resolvedUrl);

    if (parsed.kind === "unsupported") {
      return NextResponse.json(
        { error: "Paste a Letterboxd profile, review, or film URL." },
        { status: 400 },
      );
    }

    if (parsed.kind === "film") {
      if (!parsed.filmSlug) {
        return NextResponse.json(
          { error: "That film link is missing a film slug." },
          { status: 400 },
        );
      }

      const filmUrl = `${LETTERBOXD_FILM_URL}${encodeURIComponent(parsed.filmSlug)}/`;
      const response = await fetch(filmUrl, {
        headers: {
          "User-Agent": "ReelStory/0.1.0 (Open Source Movie Storyteller)",
        },
      });
      const film = response.ok ? extractFilmMeta(await response.text()) : {};

      const payload: LetterboxdResolveResponse = {
        kind: "film",
        filmSlug: parsed.filmSlug,
        film,
      };
      return NextResponse.json(payload);
    }

    const payload: LetterboxdResolveResponse = {
      kind: parsed.kind,
      username: parsed.username ?? raw.replace(/^@/, "").trim(),
      ...(parsed.filmSlug ? { filmSlug: parsed.filmSlug } : {}),
    };
    return NextResponse.json(payload);
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Could not resolve that Letterboxd link." },
      { status: 400 },
    );
  }
}
