import { isValidLetterboxdUsername } from "@reelstory/profile-import";

const LETTERBOXD_ORIGIN = "https://letterboxd.com";
const UPSTREAM_TIMEOUT_MS = 8000;
const MAX_FEED_BYTES = 2 * 1024 * 1024;
const REVALIDATE_SECONDS = 300;

export class LetterboxdFeedFailure extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = "LetterboxdFeedFailure";
  }
}

export function letterboxdRssUrl(username: string): string {
  const normalized = username.trim().toLowerCase().replace(/^@/, "");
  if (!isValidLetterboxdUsername(normalized)) {
    throw new LetterboxdFeedFailure(
      400,
      "invalid_username",
      "Enter a valid Letterboxd username.",
    );
  }
  return `${LETTERBOXD_ORIGIN}/${encodeURIComponent(normalized)}/rss/`;
}

const inFlight = new Map<string, Promise<string>>();

export interface FeedFetchDeps {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  maxBytes?: number;
}

async function readCapped(
  response: Response,
  maxBytes: number,
): Promise<string> {
  const declared = Number(response.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) {
    throw new LetterboxdFeedFailure(
      502,
      "letterboxd_feed_too_large",
      "Letterboxd returned a feed that is too large to import.",
    );
  }

  if (!response.body) return "";

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new LetterboxdFeedFailure(
        502,
        "letterboxd_feed_too_large",
        "Letterboxd returned a feed that is too large to import.",
      );
    }
    chunks.push(value);
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8").decode(bytes);
}

async function requestFeed(url: string, deps: FeedFetchDeps): Promise<string> {
  const fetcher = deps.fetchImpl ?? fetch;
  const timeoutMs = deps.timeoutMs ?? UPSTREAM_TIMEOUT_MS;
  const maxBytes = deps.maxBytes ?? MAX_FEED_BYTES;

  let response: Response;
  try {
    response = await fetcher(url, {
      headers: {
        Accept: "application/rss+xml, application/xml, text/xml",
        "User-Agent": "ReelStory/0.1.0 (Open Source Movie Storyteller)",
      },
      credentials: "omit",
      redirect: "error",
      signal: AbortSignal.timeout(timeoutMs),
      next: { revalidate: REVALIDATE_SECONDS },
    } as RequestInit);
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new LetterboxdFeedFailure(
        504,
        "letterboxd_timeout",
        "Letterboxd took too long to respond.",
      );
    }
    throw new LetterboxdFeedFailure(
      502,
      "letterboxd_unavailable",
      "Letterboxd could not be reached.",
    );
  }

  if (response.status === 404) {
    throw new LetterboxdFeedFailure(
      404,
      "letterboxd_profile_not_found",
      "That Letterboxd profile was not found.",
    );
  }

  if (response.status === 429) {
    const retryAfter = Number(response.headers.get("retry-after"));
    throw new LetterboxdFeedFailure(
      429,
      "letterboxd_rate_limited",
      "Letterboxd is rate limiting requests. Try again shortly.",
      Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : undefined,
    );
  }

  if (response.status === 403) {
    throw new LetterboxdFeedFailure(
      502,
      "letterboxd_blocked",
      "Letterboxd refused this request. Try again later.",
    );
  }

  if (!response.ok) {
    throw new LetterboxdFeedFailure(
      502,
      "letterboxd_upstream_failure",
      `Letterboxd returned an error (HTTP ${response.status}).`,
    );
  }

  const xml = await readCapped(response, maxBytes);
  if (!xml.includes("<rss") && !xml.includes("<feed")) {
    throw new LetterboxdFeedFailure(
      502,
      "letterboxd_invalid_response",
      "Letterboxd returned an unexpected response.",
    );
  }
  return xml;
}

export async function fetchLetterboxdRss(
  username: string,
  deps: FeedFetchDeps = {},
): Promise<{ username: string; xml: string }> {
  const url = letterboxdRssUrl(username);
  const normalized = username.trim().toLowerCase().replace(/^@/, "");

  const existing = inFlight.get(url);
  const xml = existing
    ? await existing
    : await (() => {
        const request = requestFeed(url, deps);
        inFlight.set(url, request);
        return request.finally(() => {
          if (inFlight.get(url) === request) inFlight.delete(url);
        });
      })();

  return { username: normalized, xml };
}

export function letterboxdFeedFailureResponse(error: unknown): {
  status: number;
  body: {
    error: { code: string; message: string; retryAfterSeconds?: number };
  };
  headers?: Record<string, string>;
} {
  if (error instanceof LetterboxdFeedFailure) {
    return {
      status: error.status,
      body: {
        error: {
          code: error.code,
          message: error.message,
          ...(error.retryAfterSeconds !== undefined
            ? { retryAfterSeconds: error.retryAfterSeconds }
            : {}),
        },
      },
      ...(error.retryAfterSeconds !== undefined
        ? { headers: { "Retry-After": String(error.retryAfterSeconds) } }
        : {}),
    };
  }
  return {
    status: 500,
    body: {
      error: {
        code: "server_error",
        message: "The Letterboxd feed could not be loaded.",
      },
    },
  };
}
