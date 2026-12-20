import { ProfileInputSchema } from "@reelstory/validation";

export interface NormalizedProfileSource {
  username: string;
  profileUrl: string;
  rssUrl: string;
}

export const LETTERBOXD_USERNAME_PATTERN = /^[a-z0-9_-]{1,32}$/i;
const LETTERBOXD_HOST_PATTERN = /(^|\.)letterboxd\.com$/i;
const LETTERBOXD_SHORT_LINK_PATTERN =
  /(?:https?:\/\/)?boxd\.it\/([a-zA-Z0-9]+)/i;
const SHORT_LINK_TIMEOUT_MS = 8000;

export function isValidLetterboxdUsername(value: string): boolean {
  return LETTERBOXD_USERNAME_PATTERN.test(value.trim());
}

export function isLetterboxdHost(hostname: string): boolean {
  return LETTERBOXD_HOST_PATTERN.test(hostname);
}

export function isLetterboxdShortLink(raw: string): boolean {
  return LETTERBOXD_SHORT_LINK_PATTERN.test(raw.trim());
}

export async function resolveLetterboxdShortLink(
  raw: string,
  fetchImpl: typeof fetch = fetch,
): Promise<string> {
  const match = raw.trim().match(LETTERBOXD_SHORT_LINK_PATTERN);
  if (!match?.[1]) {
    return raw;
  }

  const response = await fetchImpl(`https://boxd.it/${match[1]}`, {
    redirect: "manual",
    headers: {
      "User-Agent": "ReelStory/0.1.0 (Open Source Movie Storyteller)",
      Accept: "text/html",
    },
    signal: AbortSignal.timeout(SHORT_LINK_TIMEOUT_MS),
  });

  const location = response.headers?.get("location");
  if (location) {
    let target: URL;
    try {
      target = new URL(location, "https://boxd.it/");
    } catch {
      throw new Error(
        `Letterboxd short link "${raw}" had an invalid redirect.`,
      );
    }
    if (!isLetterboxdHost(target.hostname)) {
      throw new Error(
        `Letterboxd short link "${raw}" did not resolve to a letterboxd.com page.`,
      );
    }
    return target.toString();
  }

  if (response.ok && response.url) {
    try {
      if (!isLetterboxdHost(new URL(response.url).hostname)) {
        throw new Error("off-host");
      }
      return response.url;
    } catch {
      throw new Error(
        `Letterboxd short link "${raw}" did not resolve to a letterboxd.com page.`,
      );
    }
  }

  throw new Error(
    `Unable to resolve Letterboxd short link "${raw}" (HTTP ${response.status}).`,
  );
}

export function normalizeLetterboxdInput(raw: string): NormalizedProfileSource {
  const result = ProfileInputSchema.safeParse(raw);
  if (!result.success) {
    throw new Error(`Invalid Letterboxd profile or username: ${raw}`);
  }
  if (!isValidLetterboxdUsername(result.data.username)) {
    throw new Error(`Invalid Letterboxd username: ${result.data.username}`);
  }
  return result.data;
}
