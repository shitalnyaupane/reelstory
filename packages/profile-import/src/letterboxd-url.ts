export type LetterboxdUrlClassification =
  | { kind: "profile"; username: string }
  | { kind: "review"; username: string; filmSlug: string }
  | { kind: "diary"; username: string; filmSlug: string; entryNumber: number }
  | { kind: "film"; filmSlug: string }
  | { kind: "short-link"; url: string }
  | { kind: "invalid"; reason: string }
  | { kind: "hostile"; reason: string };

const MAX_URL_LENGTH = 2048;
const LETTERBOXD_HOST = "letterboxd.com";
const SHORT_LINK_HOST = "boxd.it";
const USERNAME_PATTERN = /^[a-z0-9_-]{1,32}$/;
const FILM_SLUG_PATTERN = /^[a-z0-9][a-z0-9_-]*$/i;
const DIARY_ENTRY_PATTERN = /^\d{1,9}$/;
const SHORT_LINK_CODE_PATTERN = /^[a-z0-9]+$/i;
const CONTROL_CHARACTER_PATTERN = /[\u0000-\u001f\u007f-\u009f]/;
const HTTP_SCHEME_PATTERN = /^https?:\/\//i;
const HOSTILE_SCHEME_PATTERN = /^(javascript|data|vbscript):/i;
const GENERIC_SCHEME_PATTERN = /^[a-z][a-z0-9+.-]*:\/\//i;
const NON_NETWORK_SCHEME_PATTERN = /^(mailto|tel|sms|file|ftp):/i;

const RESERVED_SEGMENTS = new Set([
  "about",
  "account",
  "activity",
  "actor",
  "api",
  "apps",
  "comments",
  "contact",
  "country",
  "crew",
  "diary",
  "director",
  "export",
  "film",
  "films",
  "followers",
  "following",
  "friends",
  "genre",
  "gift",
  "help",
  "import",
  "incoming",
  "jobs",
  "join",
  "legal",
  "likes",
  "list",
  "lists",
  "login",
  "logout",
  "member",
  "members",
  "newsletter",
  "outgoing",
  "podcast",
  "popular",
  "privacy",
  "pro",
  "profile",
  "review",
  "reviews",
  "rss",
  "search",
  "settings",
  "signup",
  "statistics",
  "studio",
  "tags",
  "watchlist",
  "welcome",
  "year",
]);

function invalid(reason: string): LetterboxdUrlClassification {
  return { kind: "invalid", reason };
}

function hostile(reason: string): LetterboxdUrlClassification {
  return { kind: "hostile", reason };
}

function looksLikeHost(raw: string): boolean {
  const authority = raw.split(/[/?#]/)[0] ?? "";
  return authority.includes(".") && !/\s/.test(authority);
}

function splitPath(pathname: string): string[] | null {
  try {
    return pathname
      .split("/")
      .filter(Boolean)
      .map((segment) => decodeURIComponent(segment));
  } catch {
    return null;
  }
}

function normalizeUsername(value: string): string | null {
  const username = value.trim().toLowerCase();
  return USERNAME_PATTERN.test(username) ? username : null;
}

function normalizeSlug(value: string | undefined): string | null {
  if (value === undefined) return null;
  const slug = value.trim();
  if (!slug || CONTROL_CHARACTER_PATTERN.test(slug)) return null;
  return FILM_SLUG_PATTERN.test(slug) ? slug : null;
}

function classifyPath(segments: string[]): LetterboxdUrlClassification {
  const first = segments[0];
  if (first === undefined) {
    return invalid("URL has no path");
  }

  const lowerFirst = first.toLowerCase();

  if (lowerFirst === "film") {
    if (segments.length !== 2) {
      return invalid("film URL must be /film/<slug>/");
    }
    const filmSlug = normalizeSlug(segments[1]);
    return filmSlug
      ? { kind: "film", filmSlug }
      : invalid("film URL is missing its slug");
  }

  if (RESERVED_SEGMENTS.has(lowerFirst)) {
    return invalid(`unsupported Letterboxd path: ${lowerFirst}`);
  }

  const username = normalizeUsername(first);
  if (username === null) {
    return invalid("invalid username");
  }

  if (segments.length === 1) {
    return { kind: "profile", username };
  }

  if (segments[1]?.toLowerCase() !== "film") {
    return invalid("unsupported profile path");
  }

  const filmSlug = normalizeSlug(segments[2]);
  if (filmSlug === null) {
    return invalid("review URL is missing its film slug");
  }

  if (segments.length === 3) {
    return { kind: "review", username, filmSlug };
  }

  if (segments.length === 4) {
    const entry = segments[3];
    if (entry === undefined || !DIARY_ENTRY_PATTERN.test(entry)) {
      return invalid("invalid diary entry number");
    }
    const entryNumber = Number.parseInt(entry, 10);
    return entryNumber >= 1
      ? { kind: "diary", username, filmSlug, entryNumber }
      : invalid("invalid diary entry number");
  }

  return invalid("unsupported review path");
}

export function classifyLetterboxdUrl(
  input: string,
): LetterboxdUrlClassification {
  if (typeof input !== "string") {
    return invalid("input must be a string");
  }

  const raw = input.trim();
  if (raw.length === 0) {
    return invalid("empty input");
  }
  if (raw.length > MAX_URL_LENGTH) {
    return hostile(`input exceeds ${MAX_URL_LENGTH} characters`);
  }
  if (CONTROL_CHARACTER_PATTERN.test(raw)) {
    return hostile("input contains control characters");
  }

  if (raw.startsWith("@")) {
    const username = normalizeUsername(raw.slice(1));
    return username !== null
      ? { kind: "profile", username }
      : invalid("invalid username");
  }

  let candidate = raw;
  if (!HTTP_SCHEME_PATTERN.test(raw)) {
    if (HOSTILE_SCHEME_PATTERN.test(raw)) {
      return hostile("hostile URL scheme");
    }
    if (
      GENERIC_SCHEME_PATTERN.test(raw) ||
      NON_NETWORK_SCHEME_PATTERN.test(raw)
    ) {
      return invalid("unsupported URL scheme");
    }
    if (!looksLikeHost(raw)) {
      return invalid("input is not a Letterboxd URL or @username");
    }
    candidate = `https://${raw}`;
  }

  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return invalid("malformed URL");
  }

  if (url.username.length > 0 || url.password.length > 0) {
    return hostile("URL contains embedded credentials");
  }
  if (url.port.length > 0) {
    return hostile("URL uses a non-standard port");
  }

  const hostname = url.hostname.toLowerCase();

  if (hostname === SHORT_LINK_HOST || hostname === `www.${SHORT_LINK_HOST}`) {
    const segments = splitPath(url.pathname);
    if (segments === null) {
      return invalid("malformed path encoding");
    }
    const code = segments[0];
    if (
      segments.length !== 1 ||
      code === undefined ||
      !SHORT_LINK_CODE_PATTERN.test(code)
    ) {
      return invalid("malformed boxd.it short link");
    }
    return { kind: "short-link", url: raw };
  }

  if (hostname !== LETTERBOXD_HOST && hostname !== `www.${LETTERBOXD_HOST}`) {
    return hostile(`untrusted host: ${hostname}`);
  }

  const segments = splitPath(url.pathname);
  if (segments === null) {
    return invalid("malformed path encoding");
  }

  return classifyPath(segments);
}
