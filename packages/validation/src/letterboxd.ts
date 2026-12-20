import { z } from "zod";

export type LetterboxdInputKind =
  "profile" | "review" | "film" | "username" | "unsupported";

export interface ParsedLetterboxdInput {
  kind: LetterboxdInputKind;
  username?: string;
  filmSlug?: string;
  original: string;
}

const RESERVED_SEGMENTS = new Set([
  "about",
  "activity",
  "actor",
  "api",
  "apps",
  "contact",
  "country",
  "crew",
  "director",
  "film",
  "films",
  "friends",
  "genre",
  "gift",
  "help",
  "jobs",
  "legal",
  "likes",
  "lists",
  "member",
  "members",
  "newsletter",
  "podcast",
  "popular",
  "privacy",
  "pro",
  "review",
  "reviews",
  "search",
  "settings",
  "studio",
  "watchlist",
  "welcome",
  "year",
]);

export const LetterboxdResolveResponseSchema = z.object({
  kind: z.enum(["profile", "review", "film", "username", "unsupported"]),
  username: z.string().optional(),
  filmSlug: z.string().optional(),
  film: z
    .object({
      title: z.string().optional(),
      year: z.number().int().optional(),
      tmdbId: z.number().int().positive().optional(),
    })
    .optional(),
});

export type LetterboxdResolveResponse = z.infer<
  typeof LetterboxdResolveResponseSchema
>;

function letterboxdPathname(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;

  const candidate = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(candidate);
    if (!/(^|\.)letterboxd\.com$/i.test(url.hostname)) return null;
    return url.pathname;
  } catch {
    return null;
  }
}

export function parseLetterboxdInput(raw: string): ParsedLetterboxdInput {
  const pathname = letterboxdPathname(raw);

  if (pathname === null) {
    const looksLikeUrl =
      /^https?:\/\//i.test(raw.trim()) ||
      /^[a-z0-9-]+\.[a-z]{2,}\//i.test(raw.trim());
    return {
      kind: looksLikeUrl ? "unsupported" : "username",
      original: raw,
    };
  }

  const segments = pathname
    .split("/")
    .filter(Boolean)
    .map((segment) => decodeURIComponent(segment));

  const first = segments[0]?.toLowerCase();
  if (!first) {
    return { kind: "unsupported", original: raw };
  }

  if (first === "film") {
    return { kind: "film", filmSlug: segments[1], original: raw };
  }

  if (RESERVED_SEGMENTS.has(first)) {
    return { kind: "unsupported", original: raw };
  }

  const username = segments[0]!;
  const second = segments[1]?.toLowerCase();
  if ((second === "film" || second === "review") && segments[2]) {
    return {
      kind: "review",
      username,
      filmSlug: segments[2],
      original: raw,
    };
  }

  return { kind: "profile", username, original: raw };
}

export function letterboxdFilmSlugToTitle(slug: string): string {
  return slug
    .replace(/-\d{4}$/, "")
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

const letterboxdAvatarHosts = new Set(["a.ltrbxd.com", "secure.gravatar.com"]);

export function verifiedLetterboxdAvatarUrl(
  value: string | null | undefined,
): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return null;
    return letterboxdAvatarHosts.has(url.hostname) ? url.toString() : null;
  } catch {
    return null;
  }
}
