import { NextRequest } from "next/server";
import {
  parseLetterboxdInput,
  type LetterboxdResolveResponse,
} from "@reelstory/validation";
import {
  apiErrorResponse,
  apiJson,
  guardRateLimit,
} from "@/lib/server/api-response";

function isShortLink(raw: string): boolean {
  const value = raw.trim();
  const candidate = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  try {
    return new URL(candidate).hostname.toLowerCase() === "boxd.it";
  } catch {
    return false;
  }
}

export async function GET(request: NextRequest) {
  const limited = guardRateLimit(request);
  if (limited) return limited;

  const raw =
    request.nextUrl.searchParams.get("url") ||
    request.nextUrl.searchParams.get("username");

  if (!raw) {
    return apiErrorResponse(
      "invalid_letterboxd_url",
      "A Letterboxd URL or username is required.",
      400,
    );
  }

  if (isShortLink(raw)) {
    return apiErrorResponse(
      "invalid_letterboxd_url",
      "Short links cannot be opened here. Paste the full Letterboxd URL.",
      400,
    );
  }

  const parsed = parseLetterboxdInput(raw);
  if (parsed.kind === "unsupported") {
    return apiErrorResponse(
      "invalid_letterboxd_url",
      "Paste a Letterboxd profile, review, or film URL.",
      400,
    );
  }

  if (parsed.kind === "film") {
    if (!parsed.filmSlug) {
      return apiErrorResponse(
        "invalid_letterboxd_url",
        "That film link is missing a film slug.",
        400,
      );
    }
    return apiJson({
      kind: "film",
      filmSlug: parsed.filmSlug,
    } satisfies LetterboxdResolveResponse);
  }

  const payload: LetterboxdResolveResponse = {
    kind: parsed.kind,
    username: parsed.username ?? raw.replace(/^@/, "").trim(),
    ...(parsed.filmSlug ? { filmSlug: parsed.filmSlug } : {}),
  };
  return apiJson(payload);
}
