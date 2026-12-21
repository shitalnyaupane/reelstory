import { describe, expect, it, mock } from "bun:test";
import { ApiClientError, LetterboxdClient, TmdbClient } from "../src";

function jsonResponse(body: unknown, status = 200, headers?: HeadersInit) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...Object.fromEntries(new Headers(headers)),
    },
  });
}

const searchPayload = {
  page: 1,
  totalPages: 2,
  totalResults: 1,
  results: [
    {
      tmdbId: 42,
      title: "A Film",
      originalTitle: "A Film",
      releaseDate: "2020-01-01",
      releaseYear: 2020,
      overview: "",
      posterPath: "/poster.jpg",
      backdropPath: null,
      genres: [],
    },
  ],
};

describe("TmdbClient", () => {
  it("calls only the API v1 search route and forwards the year", async () => {
    const fetcher = mock(async () => jsonResponse(searchPayload));
    const client = new TmdbClient({
      fetcher: fetcher as unknown as typeof fetch,
    });

    const result = await client.searchMovies({
      query: "film",
      page: 1,
      year: 2020,
    });

    const [input] = fetcher.mock.calls[0] as unknown as [string];
    const url = new URL(input, "https://reelstory.test");
    expect(url.pathname).toBe("/api/v1/tmdb/search");
    expect(url.searchParams.get("query")).toBe("film");
    expect(url.searchParams.get("year")).toBe("2020");
    expect(result.results[0]?.title).toBe("A Film");
  });

  it("requests trending from the v1 trending route", async () => {
    const fetcher = mock(async () => jsonResponse(searchPayload));
    const client = new TmdbClient({
      fetcher: fetcher as unknown as typeof fetch,
    });

    await client.getTrendingMovies({ page: 2, window: "day" });

    const [input] = fetcher.mock.calls[0] as unknown as [string];
    const url = new URL(input, "https://reelstory.test");
    expect(url.pathname).toBe("/api/v1/tmdb/trending");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("window")).toBe("day");
  });

  it("maps the API error envelope to ApiClientError", async () => {
    const fetcher = mock(async () =>
      jsonResponse(
        {
          error: {
            code: "tmdb_rate_limited",
            message: "Movie service is busy.",
            retryAfterSeconds: 9,
          },
        },
        429,
        { "Retry-After": "9" },
      ),
    );
    const client = new TmdbClient({
      fetcher: fetcher as unknown as typeof fetch,
    });

    const failure = client.searchMovies({ query: "film", page: 1 });
    await expect(failure).rejects.toBeInstanceOf(ApiClientError);
    await expect(failure).rejects.toMatchObject({
      status: 429,
      code: "tmdb_rate_limited",
      retryAfterSeconds: 9,
    });
  });

  it("reports invalid response bodies", async () => {
    const fetcher = mock(async () => jsonResponse({ nonsense: true }));
    const client = new TmdbClient({
      fetcher: fetcher as unknown as typeof fetch,
    });

    await expect(
      client.searchMovies({ query: "film", page: 1 }),
    ).rejects.toMatchObject({ code: "invalid_response" });
  });

  it("reports network failures", async () => {
    const fetcher = mock(async () => {
      throw new TypeError("connection refused");
    });
    const client = new TmdbClient({
      fetcher: fetcher as unknown as typeof fetch,
    });

    await expect(
      client.searchMovies({ query: "film", page: 1 }),
    ).rejects.toMatchObject({ status: 0, code: "network_error" });
  });
});

describe("LetterboxdClient", () => {
  it("reads the feed and its normalized username header", async () => {
    const fetcher = mock(
      async () =>
        new Response("<rss></rss>", {
          status: 200,
          headers: {
            "Content-Type": "application/rss+xml",
            "X-Letterboxd-Username": encodeURIComponent("dave"),
          },
        }),
    );
    const client = new LetterboxdClient({
      fetcher: fetcher as unknown as typeof fetch,
    });

    const feed = await client.getRss("Dave");

    const [input] = fetcher.mock.calls[0] as unknown as [string];
    expect(input).toBe("/api/v1/letterboxd/rss?username=Dave");
    expect(feed).toEqual({ username: "dave", xml: "<rss></rss>" });
  });

  it("builds the avatar proxy URL without fetching", () => {
    const client = new LetterboxdClient();
    expect(client.avatarUrl("https://a.ltrbxd.com/a.jpg")).toBe(
      `/api/v1/letterboxd/avatar?url=${encodeURIComponent("https://a.ltrbxd.com/a.jpg")}`,
    );
  });
});
