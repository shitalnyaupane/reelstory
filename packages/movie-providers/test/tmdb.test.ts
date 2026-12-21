import { afterEach, beforeEach, describe, expect, it, mock } from "bun:test";
import {
  moviePosterUrl,
  tmdbBackdropImageUrl,
  tmdbPosterImageUrl,
} from "../src";
import { TmdbClient } from "../../api-client/src";

mock.module("server-only", () => ({}));

const { GET: searchGet } =
  await import("../../../apps/web/src/app/api/v1/tmdb/search/route");
const { GET: detailsGet } =
  await import("../../../apps/web/src/app/api/v1/tmdb/movies/[tmdbId]/route");
const { GET: imagesGet } =
  await import("../../../apps/web/src/app/api/v1/tmdb/movies/[tmdbId]/images/route");

const tokenSentinel = "test-token-never-return-this";
const originalToken = process.env.TMDB_ACCESS_TOKEN;
const originalFetch = globalThis.fetch;
let fetchMock: ReturnType<typeof mock>;

function request(url: string) {
  return {
    nextUrl: new URL(url),
  } as unknown as import("next/server").NextRequest;
}

function jsonResponse(body: unknown, status = 200, headers?: HeadersInit) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...Object.fromEntries(new Headers(headers)),
    },
  });
}

function searchPayload() {
  return {
    page: 2,
    total_pages: 4,
    total_results: 71,
    results: [
      {
        id: 501,
        title: "The Example",
        original_title: "L'exemple",
        release_date: "2022-05-12",
        overview: "A film summary.",
        poster_path: "/poster.jpg",
        backdrop_path: "/backdrop.jpg",
        adult: false,
        vote_average: 8,
      },
    ],
  };
}

beforeEach(() => {
  process.env.TMDB_ACCESS_TOKEN = tokenSentinel;
  fetchMock = mock(async () => jsonResponse(searchPayload()));
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalToken === undefined) delete process.env.TMDB_ACCESS_TOKEN;
  else process.env.TMDB_ACCESS_TOKEN = originalToken;
  mock.restore();
});

describe("TMDB image URLs", () => {
  it("uses the prescribed poster and backdrop sizes", () => {
    expect(tmdbPosterImageUrl("/poster.jpg", "thumbnail")).toBe(
      "https://image.tmdb.org/t/p/w342/poster.jpg",
    );
    expect(tmdbPosterImageUrl("/poster.jpg", "preview")).toBe(
      "https://image.tmdb.org/t/p/w780/poster.jpg",
    );
    expect(tmdbPosterImageUrl("/poster.jpg", "export")).toBe(
      "https://image.tmdb.org/t/p/original/poster.jpg",
    );
    expect(tmdbBackdropImageUrl("/backdrop.jpg", "thumbnail")).toBe(
      "https://image.tmdb.org/t/p/w780/backdrop.jpg",
    );
    expect(tmdbBackdropImageUrl("/backdrop.jpg", "preview")).toBe(
      "https://image.tmdb.org/t/p/w1280/backdrop.jpg",
    );
    expect(tmdbBackdropImageUrl("/backdrop.jpg", "export")).toBe(
      "https://image.tmdb.org/t/p/original/backdrop.jpg",
    );
  });

  it("rejects paths that could escape the TMDB image path", () => {
    expect(
      tmdbPosterImageUrl("//example.com/poster.jpg", "thumbnail"),
    ).toBeUndefined();
    expect(tmdbPosterImageUrl("/../poster.jpg", "thumbnail")).toBeUndefined();
    expect(
      tmdbPosterImageUrl("/poster.jpg?size=original", "thumbnail"),
    ).toBeUndefined();
  });

  it("falls back to existing non-TMDB poster URLs", () => {
    expect(
      moviePosterUrl(
        { posterPath: null, posterUrl: "https://a.ltrbxd.com/poster.jpg" },
        "thumbnail",
      ),
    ).toBe("https://a.ltrbxd.com/poster.jpg");
  });
});

describe("TMDB gateway search route", () => {
  it("normalizes search results and forwards query, page, and year", async () => {
    const response = await searchGet(
      request(
        "http://localhost/api/v1/tmdb/search?query=The%20Example&page=2&year=2022",
      ),
    );
    const body = await response.json();
    const [input, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit & { next?: { revalidate?: number } },
    ];
    const upstreamUrl = new URL(input);

    expect(response.status).toBe(200);
    expect(upstreamUrl.pathname).toBe("/3/search/movie");
    expect(upstreamUrl.searchParams.get("query")).toBe("The Example");
    expect(upstreamUrl.searchParams.get("page")).toBe("2");
    expect(upstreamUrl.searchParams.get("year")).toBe("2022");
    expect(upstreamUrl.searchParams.has("api_key")).toBe(false);
    expect(new Headers(init.headers).get("authorization")).toBe(
      `Bearer ${tokenSentinel}`,
    );
    expect(init.next?.revalidate).toBe(300);
    expect(body).toMatchObject({
      page: 2,
      totalPages: 4,
      totalResults: 71,
      results: [
        {
          tmdbId: 501,
          title: "The Example",
          originalTitle: "L'exemple",
          releaseDate: "2022-05-12",
          releaseYear: 2022,
          posterPath: "/poster.jpg",
          backdropPath: "/backdrop.jpg",
        },
      ],
    });
    expect(JSON.stringify(body)).not.toContain(tokenSentinel);
    expect(JSON.stringify(body)).not.toContain("credits");
  });

  it("rejects invalid query and pagination without calling TMDB", async () => {
    const emptyQuery = await searchGet(
      request("http://localhost/api/v1/tmdb/search?query="),
    );
    const invalidPage = await searchGet(
      request("http://localhost/api/v1/tmdb/search?query=film&page=101"),
    );
    const longQuery = await searchGet(
      request(`http://localhost/api/v1/tmdb/search?query=${"a".repeat(101)}`),
    );

    expect(emptyQuery.status).toBe(400);
    expect(invalidPage.status).toBe(400);
    expect(longQuery.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns a clear configuration error when the central token is missing", async () => {
    delete process.env.TMDB_ACCESS_TOKEN;

    const response = await searchGet(
      request("http://localhost/api/v1/tmdb/search?query=film"),
    );
    const body = await response.text();

    expect(response.status).toBe(503);
    expect(body).toContain("not configured");
    expect(body).not.toContain(tokenSentinel);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("maps TMDB rate limits and forwards Retry-After", async () => {
    globalThis.fetch = mock(async () =>
      jsonResponse({ status_message: "private upstream detail" }, 429, {
        "Retry-After": "9",
      }),
    ) as unknown as typeof fetch;

    const response = await searchGet(
      request("http://localhost/api/v1/tmdb/search?query=film"),
    );
    const body = await response.text();

    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("9");
    expect(body).toContain("Try again shortly.");
    expect(body).not.toContain("private upstream detail");
    expect(body).not.toContain(tokenSentinel);
  });

  it("maps upstream failures without returning their body", async () => {
    globalThis.fetch = mock(async () =>
      jsonResponse({ status_message: "upstream internal details" }, 503),
    ) as unknown as typeof fetch;

    const response = await searchGet(
      request("http://localhost/api/v1/tmdb/search?query=film"),
    );
    const body = await response.text();

    expect(response.status).toBe(502);
    expect(body).toContain("returned an error");
    expect(body).not.toContain("upstream internal details");
    expect(body).not.toContain(tokenSentinel);
  });

  it("maps upstream timeouts to 504", async () => {
    globalThis.fetch = mock(async () => {
      throw new DOMException("timeout", "TimeoutError");
    }) as unknown as typeof fetch;

    const response = await searchGet(
      request("http://localhost/api/v1/tmdb/search?query=film"),
    );

    expect(response.status).toBe(504);
    expect((await response.text()).toLowerCase()).toContain("too long");
  });
});

describe("TMDB movie details route", () => {
  it("extracts directors and excludes cast and full crew", async () => {
    globalThis.fetch = mock(async () =>
      jsonResponse({
        id: 501,
        title: "The Example",
        original_title: "L'exemple",
        release_date: "2022-05-12",
        overview: "A film summary.",
        poster_path: "/poster.jpg",
        backdrop_path: "/backdrop.jpg",
        runtime: 102,
        genres: [{ id: 18, name: "Drama" }],
        credits: {
          cast: [{ name: "Private Cast Name" }],
          crew: [
            { job: "Director", name: "A. Director" },
            { job: "Director", name: "B. Director" },
            { job: "Writer", name: "C. Writer" },
          ],
        },
      }),
    ) as unknown as typeof fetch;

    const response = await detailsGet(
      new Request("http://localhost/api/v1/tmdb/movies/501"),
      { params: Promise.resolve({ tmdbId: "501" }) },
    );
    const body = await response.json();
    const [input, init] = globalThis.fetch.mock.calls[0] as unknown as [
      string,
      RequestInit & { next?: { revalidate?: number } },
    ];
    const upstreamUrl = new URL(input);

    expect(response.status).toBe(200);
    expect(upstreamUrl.pathname).toBe("/3/movie/501");
    expect(upstreamUrl.searchParams.get("append_to_response")).toBe("credits");
    expect(new Headers(init.headers).get("authorization")).toBe(
      `Bearer ${tokenSentinel}`,
    );
    expect(init.next?.revalidate).toBe(86400);
    expect(body.director).toBe("A. Director, B. Director");
    expect(body.runtimeMinutes).toBe(102);
    expect(body.genres).toEqual(["Drama"]);
    expect(JSON.stringify(body)).not.toContain("Private Cast Name");
    expect(JSON.stringify(body)).not.toContain("C. Writer");
    expect(JSON.stringify(body)).not.toContain("credits");
    expect(JSON.stringify(body)).not.toContain(tokenSentinel);
  });

  it("rejects invalid TMDB IDs", async () => {
    const response = await detailsGet(
      new Request("http://localhost/api/v1/tmdb/movies/abc"),
      { params: Promise.resolve({ tmdbId: "abc" }) },
    );

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("TMDB movie images route", () => {
  const detailsPayload = {
    id: 501,
    title: "The Example",
    original_title: "L'exemple",
    original_language: "ko",
    release_date: "2022-05-12",
    overview: "A film summary.",
    poster_path: "/poster.jpg",
    backdrop_path: "/backdrop.jpg",
    runtime: 102,
    genres: [{ id: 18, name: "Drama" }],
    credits: { crew: [] },
  };

  function imagesPayload() {
    return {
      id: 501,
      posters: [
        {
          file_path: "/ko-poster.jpg",
          width: 1000,
          height: 1500,
          iso_639_1: "ko",
          vote_average: 5,
          vote_count: 10,
        },
        {
          file_path: "/en-poster.jpg",
          width: 2000,
          height: 3000,
          iso_639_1: "en",
          vote_average: 7,
          vote_count: 20,
        },
        {
          file_path: "/textless-poster.jpg",
          width: 1500,
          height: 2250,
          iso_639_1: null,
          vote_average: 8,
          vote_count: 30,
        },
        {
          file_path: "/fr-poster.jpg",
          width: 1200,
          height: 1800,
          iso_639_1: "fr",
          vote_average: 9,
          vote_count: 40,
        },
      ],
      backdrops: [
        {
          file_path: "/textless-backdrop.jpg",
          width: 1920,
          height: 1080,
          iso_639_1: null,
          vote_average: 6,
          vote_count: 5,
        },
        {
          file_path: "/en-backdrop.jpg",
          width: 1280,
          height: 720,
          iso_639_1: "en",
          vote_average: 4,
          vote_count: 2,
        },
      ],
    };
  }

  function routeFetch(images: unknown = imagesPayload()) {
    return mock(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/movie/501/images")) return jsonResponse(images);
      if (url.includes("/movie/501")) return jsonResponse(detailsPayload);
      throw new Error(`unexpected fetch: ${url}`);
    }) as unknown as typeof fetch;
  }

  function imagesRequest(tmdbId: string, query = "") {
    return [
      new Request(`http://localhost/api/v1/tmdb/movies/${tmdbId}/images${query}`),
      { params: Promise.resolve({ tmdbId }) },
    ] as const;
  }

  it("normalizes images and requests the original language, English and textless", async () => {
    globalThis.fetch = routeFetch();

    const response = await imagesGet(...imagesRequest("501"));
    const body = await response.json();
    const calls = globalThis.fetch.mock.calls as unknown as [
      string,
      RequestInit & { next?: { revalidate?: number } },
    ][];
    const imagesCall = calls.find(([input]) =>
      String(input).includes("/images"),
    )!;
    const upstreamUrl = new URL(imagesCall[0]);

    expect(response.status).toBe(200);
    expect(upstreamUrl.pathname).toBe("/3/movie/501/images");
    expect(upstreamUrl.searchParams.get("include_image_language")).toBe(
      "ko,en,null",
    );
    expect(upstreamUrl.searchParams.has("api_key")).toBe(false);
    expect(new Headers(imagesCall[1].headers).get("authorization")).toBe(
      `Bearer ${tokenSentinel}`,
    );
    expect(imagesCall[1].next?.revalidate).toBe(86400);
    expect(
      body.posters.map((image: { filePath: string }) => image.filePath),
    ).toEqual(["/ko-poster.jpg", "/en-poster.jpg", "/textless-poster.jpg"]);
    expect(body.posters[0]).toEqual({
      filePath: "/ko-poster.jpg",
      width: 1000,
      height: 1500,
      language: "ko",
      voteAverage: 5,
      voteCount: 10,
    });
    expect(
      body.backdrops.map((image: { filePath: string }) => image.filePath),
    ).toEqual(["/en-backdrop.jpg", "/textless-backdrop.jpg"]);
    expect(JSON.stringify(body)).not.toContain(tokenSentinel);
  });

  it("returns empty arrays when TMDB has no images", async () => {
    globalThis.fetch = routeFetch({ id: 501, posters: [], backdrops: [] });

    const response = await imagesGet(...imagesRequest("501"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({ posters: [], backdrops: [] });
  });

  it("rejects invalid movie IDs and language flags without calling TMDB", async () => {
    globalThis.fetch = routeFetch();

    const invalidId = await imagesGet(...imagesRequest("abc"));
    const zeroId = await imagesGet(...imagesRequest("0"));
    const invalidFlag = await imagesGet(
      ...imagesRequest("501", "?allLanguages=yes"),
    );

    expect(invalidId.status).toBe(400);
    expect(zeroId.status).toBe(400);
    expect(invalidFlag.status).toBe(400);
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it("omits the language filter when all languages are requested", async () => {
    globalThis.fetch = routeFetch();

    const response = await imagesGet(
      ...imagesRequest("501", "?allLanguages=true"),
    );
    const body = await response.json();
    const calls = globalThis.fetch.mock.calls as unknown as [string][];
    const imagesUrl = new URL(
      calls.find(([input]) => String(input).includes("/images"))![0],
    );

    expect(response.status).toBe(200);
    expect(imagesUrl.searchParams.has("include_image_language")).toBe(false);
    expect(
      body.posters.map((image: { filePath: string }) => image.filePath),
    ).toEqual([
      "/ko-poster.jpg",
      "/en-poster.jpg",
      "/textless-poster.jpg",
      "/fr-poster.jpg",
    ]);
  });

  it("sorts by language match, then votes, then width, and caps each kind", async () => {
    const manyPosters = Array.from({ length: 45 }, (_, index) => ({
      file_path: `/poster-${index}.jpg`,
      width: 1000 + index,
      height: 1500,
      iso_639_1: index % 2 === 0 ? "en" : "xx",
      vote_average: index === 2 ? 10 : 1,
      vote_count: 1,
    }));
    manyPosters.push(
      {
        file_path: "/en-low-votes-wide.jpg",
        width: 3000,
        height: 4500,
        iso_639_1: "en",
        vote_average: 1,
        vote_count: 1,
      },
      {
        file_path: "/en-low-votes-narrow.jpg",
        width: 500,
        height: 750,
        iso_639_1: "en",
        vote_average: 1,
        vote_count: 1,
      },
    );
    globalThis.fetch = routeFetch({
      id: 501,
      posters: manyPosters,
      backdrops: [],
    });

    const response = await imagesGet(
      ...imagesRequest("501", "?allLanguages=true"),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.posters).toHaveLength(40);
    expect(body.posters[0].filePath).toBe("/poster-2.jpg");

    const enImages = body.posters.filter(
      (image: { language: string | null }) => image.language === "en",
    );
    expect(enImages[0].filePath).toBe("/poster-2.jpg");
    const sameVotes = enImages.filter(
      (image: { voteAverage: number }) => image.voteAverage === 1,
    );
    expect(sameVotes[0].width).toBeGreaterThanOrEqual(sameVotes[1].width);
  });

  it("maps TMDB rate limits and forwards Retry-After", async () => {
    globalThis.fetch = mock(async (input: RequestInfo | URL) => {
      if (String(input).includes("/images")) {
        return jsonResponse(
          { status_message: "private upstream detail" },
          429,
          {
            "Retry-After": "7",
          },
        );
      }
      return jsonResponse(detailsPayload);
    }) as unknown as typeof fetch;

    const response = await imagesGet(...imagesRequest("501"));
    const body = await response.text();

    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("7");
    expect(body).toContain("Try again shortly.");
    expect(body).not.toContain("private upstream detail");
    expect(body).not.toContain(tokenSentinel);
  });

  it("maps upstream failures without returning their body", async () => {
    globalThis.fetch = mock(async (input: RequestInfo | URL) => {
      if (String(input).includes("/images")) {
        return jsonResponse(
          { status_message: "upstream internal details" },
          503,
        );
      }
      return jsonResponse(detailsPayload);
    }) as unknown as typeof fetch;

    const response = await imagesGet(...imagesRequest("501"));
    const body = await response.text();

    expect(response.status).toBe(502);
    expect(body).toContain("returned an error");
    expect(body).not.toContain("upstream internal details");
    expect(body).not.toContain(tokenSentinel);
  });

  it("maps image request timeouts to 504", async () => {
    globalThis.fetch = mock(async (input: RequestInfo | URL) => {
      if (String(input).includes("/images")) {
        throw new DOMException("timeout", "TimeoutError");
      }
      return jsonResponse(detailsPayload);
    }) as unknown as typeof fetch;

    const response = await imagesGet(...imagesRequest("501"));

    expect(response.status).toBe(504);
    expect((await response.text()).toLowerCase()).toContain("too long");
  });
});

describe("TMDB gateway client", () => {
  it("calls only the ReelStory gateway and forwards the optional year", async () => {
    const clientFetch = mock(async () =>
      jsonResponse({
        page: 1,
        totalPages: 1,
        totalResults: 0,
        results: [],
      }),
    );
    const client = new TmdbClient({
      fetcher: clientFetch as unknown as typeof fetch,
    });

    await client.searchMovies({ query: "film", page: 1, year: 2020 });

    const [input] = clientFetch.mock.calls[0] as unknown as [string];
    expect(input).toStartWith("/api/v1/tmdb/search?");
    expect(
      new URL(input, "https://reelstory.test").searchParams.get("year"),
    ).toBe("2020");
    expect(input).not.toContain(tokenSentinel);
  });

  it("calls the fetcher without binding the client as this", async () => {
    let receivedThis: unknown = "not-called";
    const clientFetch = function (this: unknown) {
      receivedThis = this;
      return Promise.resolve(
        jsonResponse({
          page: 1,
          totalPages: 1,
          totalResults: 0,
          results: [],
        }),
      );
    };
    const client = new TmdbClient({
      fetcher: clientFetch as unknown as typeof fetch,
    });

    await client.searchMovies({ query: "film", page: 1 });

    expect(receivedThis).toBeUndefined();
  });
});
