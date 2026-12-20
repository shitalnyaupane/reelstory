import { describe, expect, it } from "bun:test";
import {
  fetchLetterboxdRss,
  letterboxdFeedFailureResponse,
  letterboxdRssUrl,
  LetterboxdFeedFailure,
} from "../../../apps/web/src/lib/letterboxd-feed";
import {
  isLetterboxdShortLink,
  mergeFilmRecords,
  normalizeLetterboxdInput,
  parseLetterboxdExportFiles,
  parseLetterboxdRss,
  pickBestTmdbMatch,
  resolveLetterboxdShortLink,
  shouldAutoSync,
} from "../src";

const profileCsv = `\uFEFFDate Joined,Username,Given Name,Family Name
2020-01-01,Elextr,Ele,Extr`;

const watchedCsv = `Date,Name,Year,Letterboxd URI
2024-01-01,Past Lives,2023,https://boxd.it/oNB8
2024-01-02,"Secrets & Lies",1996,https://boxd.it/secrets
2024-01-03,The Thing,1982,https://boxd.it/thing82`;

const diaryCsv = `Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date
2023-09-02,Past Lives,2023,https://boxd.it/4MOmqf,4.5,No,,2023-09-02
2024-05-01,The Thing,2011,https://boxd.it/thing11,3.5,Yes,"horror, rewatch",2024-05-01`;

const ratingsCsv = `Date,Name,Year,Letterboxd URI,Rating
2024-11-01,Past Lives,2023,https://boxd.it/oNB8,4.5`;

const reviewsCsv = `Date,Name,Year,Letterboxd URI,Rating,Rewatch,Review,Tags,Watched Date
2023-09-02,Past Lives,2023,https://boxd.it/4MOmqf,4.5,,In another life I would have really liked just doing laundry and taxes with you.,,2023-09-02
2024-06-01,Amélie,2001,https://boxd.it/amelie,,,"A multi-line review with ""quoted"" words
and a second line ❤️",,2024-06-01`;

const likesCsv = `Date,Name,Year,Letterboxd URI
2024-02-02,Perfect Days,2023,https://boxd.it/perfect`;

function exportFiles(): Map<string, string> {
  return new Map([
    ["profile.csv", profileCsv],
    ["watched.csv", watchedCsv],
    ["diary.csv", diaryCsv],
    ["ratings.csv", ratingsCsv],
    ["reviews.csv", reviewsCsv],
    ["likes/films.csv", likesCsv],
    ["watchlist.csv", "Date,Name,Year\n2024-01-01,Unwatched,2020"],
    ["deleted/diary.csv", "Date,Name,Year\n"],
  ]);
}

const now = "2026-01-01T00:00:00.000Z";

const rssXml = `<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0" xmlns:letterboxd="https://letterboxd.com" xmlns:tmdb="https://themoviedb.org">
  <channel>
    <title>Letterboxd - cineast</title>
    <item>
      <title>Past Lives, 2023 - ★★★★★</title>
      <link>https://letterboxd.com/cineast/film/past-lives/</link>
      <guid isPermaLink="false">letterboxd-watch-1001</guid>
      <pubDate>Fri, 28 Nov 2026 20:00:00 +0000</pubDate>
      <letterboxd:watchedDate>2026-11-28</letterboxd:watchedDate>
      <letterboxd:rewatch>Yes</letterboxd:rewatch>
      <letterboxd:filmTitle>Past Lives</letterboxd:filmTitle>
      <letterboxd:filmYear>2023</letterboxd:filmYear>
      <letterboxd:memberRating>5.0</letterboxd:memberRating>
      <letterboxd:memberLike>Yes</letterboxd:memberLike>
      <tmdb:movieId>666</tmdb:movieId>
      <description><![CDATA[<p><img src="https://a.ltrbxd.com/poster.jpg"/></p><blockquote><p>A quote</p></blockquote><p>Body with &amp; unicode Amélie</p>]]></description>
    </item>
    <item>
      <title>Amélie, 2001 - ★★★★</title>
      <link>https://letterboxd.com/cineast/film/amelie/</link>
      <guid isPermaLink="false">letterboxd-watch-1002</guid>
      <pubDate>Mon, 23 Nov 2026 19:30:00 +0000</pubDate>
      <letterboxd:watchedDate>2026-11-23</letterboxd:watchedDate>
      <letterboxd:rewatch>No</letterboxd:rewatch>
      <letterboxd:filmTitle>Amélie</letterboxd:filmTitle>
      <letterboxd:filmYear>2001</letterboxd:filmYear>
      <letterboxd:memberRating>4.0</letterboxd:memberRating>
      <description><![CDATA[<p>Charming.</p>]]></description>
    </item>
  </channel>
</rss>`;

describe("Letterboxd input normalization", () => {
  it("accepts profile URLs, @handles, and bare usernames", () => {
    for (const [input, username] of [
      ["https://letterboxd.com/Dave/", "dave"],
      ["letterboxd.com/dave", "dave"],
      ["@dave", "dave"],
      ["dave", "dave"],
    ] as const) {
      const result = normalizeLetterboxdInput(input);
      expect(result.username).toBe(username);
      expect(result.profileUrl).toBe(`https://letterboxd.com/${username}/`);
      expect(result.rssUrl).toBe(`https://letterboxd.com/${username}/rss/`);
    }
  });

  it("rejects off-host URLs and invalid usernames", () => {
    for (const input of [
      "https://evil.com/dave",
      "https://letterboxd.com.evil.com/dave",
      "https://letterboxd.com/settings/",
      "dave!",
      "dave space",
      "a".repeat(33),
    ]) {
      expect(() => normalizeLetterboxdInput(input)).toThrow();
    }
  });

  it("resolves boxd.it short links only onto letterboxd.com", async () => {
    const onHost = (async () => ({
      ok: true,
      status: 200,
      url: "https://letterboxd.com/cineast/",
    })) as unknown as typeof fetch;
    expect(isLetterboxdShortLink("https://boxd.it/53rbr")).toBe(true);
    expect(
      await resolveLetterboxdShortLink("https://boxd.it/53rbr", onHost),
    ).toBe("https://letterboxd.com/cineast/");

    const offHost = (async () => ({
      ok: true,
      status: 200,
      url: "https://evil.com/cineast/",
    })) as unknown as typeof fetch;
    await expect(
      resolveLetterboxdShortLink("https://boxd.it/53rbr", offHost),
    ).rejects.toThrow("did not resolve to a letterboxd.com page");

    const redirecting = (async () => ({
      ok: false,
      status: 302,
      url: "https://boxd.it/53rbr",
      headers: new Headers({ location: "https://letterboxd.com/cineast/" }),
    })) as unknown as typeof fetch;
    expect(
      await resolveLetterboxdShortLink("https://boxd.it/53rbr", redirecting),
    ).toBe("https://letterboxd.com/cineast/");

    const redirectingOffHost = (async () => ({
      ok: false,
      status: 302,
      url: "https://boxd.it/53rbr",
      headers: new Headers({ location: "https://evil.com/cineast/" }),
    })) as unknown as typeof fetch;
    await expect(
      resolveLetterboxdShortLink("https://boxd.it/53rbr", redirectingOffHost),
    ).rejects.toThrow("did not resolve to a letterboxd.com page");

    await expect(resolveLetterboxdShortLink("cineast")).resolves.toBe(
      "cineast",
    );
  });
});

describe("Letterboxd export parser", () => {
  it("merges every CSV by film and reports CSV row counts", () => {
    const result = parseLetterboxdExportFiles(exportFiles(), { now });

    expect(result.profile).toEqual({
      username: "elextr",
      displayName: "Ele Extr",
    });
    expect(result.counts).toEqual({
      films: 6,
      watched: 3,
      diaryEntries: 2,
      reviews: 2,
      likes: 1,
    });
    expect(result.rowCounts).toMatchObject({
      watched: 3,
      diary: 2,
      reviews: 2,
      likes: 1,
    });
    expect(result.filesProcessed).not.toContain("deleted/diary.csv");
    expect(result.filesProcessed).not.toContain("watchlist.csv");
    expect(result.filesIgnored).toContain("deleted/diary.csv");
    expect(result.filesIgnored).toContain("watchlist.csv");
  });

  it("merges the same film across files even when boxd.it links differ", () => {
    const result = parseLetterboxdExportFiles(exportFiles(), { now });
    const pastLives = result.films.find((film) => film.title === "Past Lives");

    expect(pastLives).toBeDefined();
    expect(pastLives!.entries).toHaveLength(1);
    expect(pastLives!.entries[0]!.reviewText).toBe(
      "In another life I would have really liked just doing laundry and taxes with you.",
    );
    expect(pastLives!.rating).toBe(4.5);
  });

  it("keeps same-title films with different years apart", () => {
    const result = parseLetterboxdExportFiles(exportFiles(), { now });
    const things = result.films.filter((film) => film.title === "The Thing");

    expect(things.map((film) => film.year).sort()).toEqual([1982, 2011]);
    const rewatch = things.find((film) => film.year === 2011)!;
    expect(rewatch.rewatches).toBe(1);
    expect(rewatch.entries[0]!.tags).toEqual(["horror", "rewatch"]);
  });

  it("parses multi-line quoted reviews and unicode", () => {
    const result = parseLetterboxdExportFiles(exportFiles(), { now });
    const amelie = result.films.find((film) => film.title === "Amélie")!;

    expect(amelie.entries[0]!.reviewText).toBe(
      'A multi-line review with "quoted" words\nand a second line ❤️',
    );
    expect(amelie.rating).toBeNull();
  });

  it("keeps liked-only films without marking them watched", () => {
    const result = parseLetterboxdExportFiles(exportFiles(), { now });
    const perfectDays = result.films.find(
      (film) => film.title === "Perfect Days",
    )!;

    expect(perfectDays.liked).toBe(true);
    expect(perfectDays.watched).toBe(false);
    expect(perfectDays.entries).toHaveLength(1);
  });

  it("is idempotent for the same export", () => {
    const first = parseLetterboxdExportFiles(exportFiles(), { now });
    const second = parseLetterboxdExportFiles(exportFiles(), { now });

    expect(second.films).toEqual(first.films);
    expect(second.counts).toEqual(first.counts);
  });

  it("re-importing the same export through the merge engine changes nothing", () => {
    const first = parseLetterboxdExportFiles(exportFiles(), { now });
    const merged = mergeFilmRecords(first.films, first.films, "export");

    expect(merged.stats.added).toBe(0);
    expect(merged.stats.updated).toBe(0);
    expect(merged.films).toHaveLength(first.films.length);
    expect(
      merged.films.reduce((total, film) => total + film.entries.length, 0),
    ).toBe(first.films.reduce((total, film) => total + film.entries.length, 0));
  });
});

describe("Letterboxd RSS parser", () => {
  it("parses entries, likes, rewatches, TMDB ids, and block quotes", () => {
    const result = parseLetterboxdRss(rssXml, "cineast");
    const pastLives = result.entries.find(
      (entry) => entry.filmKey === "past-lives|2023",
    )!;

    expect(result.totalParsed).toBe(2);
    expect(pastLives.reviewText).toBe(
      "> A quote\n\nBody with & unicode Amélie",
    );
    expect(pastLives.rewatch).toBe(true);
    expect(pastLives.rating).toBe(5);
    expect(pastLives.watchedDate).toBe("2026-11-28");
    expect(
      result.films.find((film) => film.title === "Past Lives")!.liked,
    ).toBe(true);
    expect(
      result.movies.find((movie) => movie.title === "Past Lives")!.tmdbId,
    ).toBe(666);
    expect(
      result.activities.find(
        (activity) =>
          activity.movieId ===
          result.movies.find((movie) => movie.title === "Past Lives")!.id,
      )!.like,
    ).toBe(true);
  });

  it("dedupes repeated entries and updates changed ratings", () => {
    const first = parseLetterboxdRss(rssXml, "cineast");
    const mergedOnce = mergeFilmRecords([], first.films, "rss");
    const mergedTwice = mergeFilmRecords(mergedOnce.films, first.films, "rss");
    expect(mergedTwice.stats.added).toBe(0);
    expect(mergedTwice.stats.updated).toBe(0);

    const changedXml = rssXml.replace(
      "<letterboxd:memberRating>5.0</letterboxd:memberRating>",
      "<letterboxd:memberRating>4.5</letterboxd:memberRating>",
    );
    const changed = parseLetterboxdRss(changedXml, "cineast");
    const mergedChanged = mergeFilmRecords(
      mergedOnce.films,
      changed.films,
      "rss",
    );
    expect(mergedChanged.stats.updated).toBe(1);
    expect(
      mergedChanged.films
        .find((film) => film.title === "Past Lives")!
        .entries.find((entry) => entry.entryId === "letterboxd-watch-1001")!
        .rating,
    ).toBe(4.5);
  });

  it("adds only new RSS entries on incremental sync", () => {
    const first = parseLetterboxdRss(rssXml, "cineast");
    const existing = mergeFilmRecords([], first.films, "rss").films;
    const newItem = rssXml.replace(
      "</channel>",
      `<item>
        <link>https://letterboxd.com/cineast/film/arrival/</link>
        <guid isPermaLink="false">letterboxd-watch-new</guid>
        <pubDate>Tue, 01 Dec 2026 10:00:00 +0000</pubDate>
        <letterboxd:watchedDate>2026-12-01</letterboxd:watchedDate>
        <letterboxd:filmTitle>Arrival</letterboxd:filmTitle>
        <letterboxd:filmYear>2016</letterboxd:filmYear>
        <description><![CDATA[<p>Linguistics.</p>]]></description>
      </item></channel>`,
    );
    const next = parseLetterboxdRss(newItem, "cineast");
    const merged = mergeFilmRecords(existing, next.films, "rss");
    expect(merged.stats.added).toBe(1);
  });
});

describe("auto-sync throttle", () => {
  const nowMs = Date.parse("2026-12-15T12:00:00.000Z");

  it("never runs without a profile", () => {
    expect(
      shouldAutoSync({
        lastSyncedAt: null,
        now: nowMs,
        hasProfile: false,
      }),
    ).toBe(false);
  });

  it("runs when never synced or older than six hours", () => {
    expect(
      shouldAutoSync({ lastSyncedAt: null, now: nowMs, hasProfile: true }),
    ).toBe(true);
    expect(
      shouldAutoSync({
        lastSyncedAt: "2026-12-15T08:00:00.000Z",
        now: nowMs,
        hasProfile: true,
      }),
    ).toBe(false);
    expect(
      shouldAutoSync({
        lastSyncedAt: "2026-12-15T05:00:00.000Z",
        now: nowMs,
        hasProfile: true,
      }),
    ).toBe(true);
    expect(
      shouldAutoSync({
        lastSyncedAt: "2026-12-15T05:59:59.000Z",
        now: nowMs,
        hasProfile: true,
      }),
    ).toBe(true);
  });

  it("backs off after a failed attempt", () => {
    expect(
      shouldAutoSync({
        lastSyncedAt: null,
        lastAttemptAt: "2026-12-15T11:55:00.000Z",
        now: nowMs,
        hasProfile: true,
      }),
    ).toBe(false);
    expect(
      shouldAutoSync({
        lastSyncedAt: null,
        lastAttemptAt: "2026-12-15T11:00:00.000Z",
        now: nowMs,
        hasProfile: true,
      }),
    ).toBe(true);
  });
});

describe("TMDB match picking", () => {
  const candidates = [
    {
      tmdbId: 1,
      title: "The Thing",
      releaseYear: 1982,
      posterPath: null,
      backdropPath: null,
    },
    {
      tmdbId: 2,
      title: "The Thing",
      releaseYear: 2011,
      posterPath: null,
      backdropPath: null,
    },
    {
      tmdbId: 3,
      title: "Things",
      releaseYear: 1982,
      posterPath: null,
      backdropPath: null,
    },
  ];

  it("prefers an exact title and year", () => {
    expect(
      pickBestTmdbMatch(
        { key: "k", title: "The Thing", year: 2011 },
        candidates,
      )?.tmdbId,
    ).toBe(2);
  });

  it("rejects weak matches", () => {
    expect(
      pickBestTmdbMatch(
        { key: "k", title: "Completely Different", year: 1982 },
        candidates,
      ),
    ).toBeNull();
  });

  it("never matches a different release year", () => {
    const sameTitle = [
      {
        tmdbId: 9,
        title: "The Thing",
        releaseYear: 2011,
        posterPath: null,
        backdropPath: null,
      },
    ];
    expect(
      pickBestTmdbMatch(
        { key: "k", title: "The Thing", year: 1982 },
        sameTitle,
      ),
    ).toBeNull();
  });
});

describe("Letterboxd feed route", () => {
  it("builds the RSS URL only on the letterboxd.com host", () => {
    expect(letterboxdRssUrl("@Cineast")).toBe(
      "https://letterboxd.com/cineast/rss/",
    );
    expect(() => letterboxdRssUrl("https://evil.com/dave")).toThrow(
      LetterboxdFeedFailure,
    );
    expect(() => letterboxdRssUrl("../etc")).toThrow(LetterboxdFeedFailure);
  });

  it("fetches without cookies and maps upstream errors", async () => {
    let requestedUrl = "";
    let requestedInit: RequestInit | undefined;
    const fetcher = (async (url: string, init?: RequestInit) => {
      requestedUrl = url;
      requestedInit = init;
      return new Response("<rss></rss>", { status: 200 });
    }) as unknown as typeof fetch;

    const result = await fetchLetterboxdRss("cineast", { fetchImpl: fetcher });
    expect(result.username).toBe("cineast");
    expect(requestedUrl).toBe("https://letterboxd.com/cineast/rss/");
    expect(requestedInit?.credentials).toBe("omit");
    expect(requestedInit?.redirect).toBe("error");

    const notFound = await fetchLetterboxdRss("ghost", {
      fetchImpl: (async () =>
        new Response("", { status: 404 })) as unknown as typeof fetch,
    }).catch((error) => error);
    expect(notFound).toBeInstanceOf(LetterboxdFeedFailure);
    expect(letterboxdFeedFailureResponse(notFound).body.error.code).toBe(
      "letterboxd_profile_not_found",
    );

    const blocked = await fetchLetterboxdRss("blocked", {
      fetchImpl: (async () =>
        new Response("", { status: 403 })) as unknown as typeof fetch,
    }).catch((error) => error);
    expect(letterboxdFeedFailureResponse(blocked).body.error.code).toBe(
      "letterboxd_blocked",
    );

    const limited = await fetchLetterboxdRss("busy", {
      fetchImpl: (async () =>
        new Response("", {
          status: 429,
          headers: { "retry-after": "30" },
        })) as unknown as typeof fetch,
    }).catch((error) => error);
    const limitedResponse = letterboxdFeedFailureResponse(limited);
    expect(limitedResponse.status).toBe(429);
    expect(limitedResponse.headers).toEqual({ "Retry-After": "30" });

    const timedOut = await fetchLetterboxdRss("slow", {
      fetchImpl: (async () => {
        const error = new Error("timed out");
        error.name = "TimeoutError";
        throw error;
      }) as unknown as typeof fetch,
    }).catch((error) => error);
    expect(letterboxdFeedFailureResponse(timedOut).status).toBe(504);

    const tooLarge = await fetchLetterboxdRss("big", {
      fetchImpl: (async () =>
        new Response("x".repeat(100))) as unknown as typeof fetch,
      maxBytes: 10,
    }).catch((error) => error);
    expect(letterboxdFeedFailureResponse(tooLarge).body.error.code).toBe(
      "letterboxd_feed_too_large",
    );

    const notXml = await fetchLetterboxdRss("html", {
      fetchImpl: (async () =>
        new Response("<html></html>")) as unknown as typeof fetch,
    }).catch((error) => error);
    expect(letterboxdFeedFailureResponse(notXml).body.error.code).toBe(
      "letterboxd_invalid_response",
    );

    expect(letterboxdFeedFailureResponse(new Error("boom")).status).toBe(500);
  });
});
