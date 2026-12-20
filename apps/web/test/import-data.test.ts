import { describe, expect, it } from "bun:test";
import { InMemoryStorageAdapter } from "@reelstory/storage";
import type {
  FilmActivity,
  ImportedProfile,
  Movie,
} from "@reelstory/validation";
import { parseLetterboxdExportFiles } from "@reelstory/profile-import";
import { movieIdForFilmKey } from "@reelstory/profile-import";
import {
  applyExportImport,
  applyRssSync,
  clearImportedData,
  migrateLegacyImportData,
  planClearImportedData,
  planLegacyMigration,
  selectAuthoritativeFilms,
} from "../src/lib/import-data";

const now = "2026-01-01T00:00:00.000Z";

const movie = (id: string, overrides: Partial<Movie> = {}): Movie => ({
  id,
  title: id,
  posterUrl: "",
  genres: [],
  ...overrides,
});

const activity = (
  id: string,
  movieId: string,
  overrides: Partial<FilmActivity> = {},
): FilmActivity => ({
  id,
  movieId,
  type: "watch",
  loggedDate: "2024-01-01T00:00:00.000Z",
  isRewatch: false,
  like: false,
  tags: [],
  source: "letterboxd_csv",
  ...overrides,
});

const profile: ImportedProfile = {
  id: "letterboxd-profile",
  username: "elextr",
  letterboxdUrl: "https://letterboxd.com/elextr/",
  streakCount: 0,
  yearFilmCount: 0,
  totalLogged: 10,
};

const exportCsv = new Map([
  [
    "profile.csv",
    "Date Joined,Username,Given Name,Family Name\n2020-01-01,elextr,Ele,Extr",
  ],
  [
    "watched.csv",
    "Date,Name,Year,Letterboxd URI\n2024-01-01,Past Lives,2023,https://boxd.it/oNB8\n2024-01-02,The Thing,1982,https://boxd.it/thing",
  ],
  [
    "reviews.csv",
    'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Review,Tags,Watched Date\n2023-09-02,Past Lives,2023,https://boxd.it/4MOmqf,4.5,,"A review, with a comma",,2023-09-02',
  ],
  [
    "likes/films.csv",
    "Date,Name,Year,Letterboxd URI\n2024-02-02,The Thing,1982,https://boxd.it/thing",
  ],
]);

describe("legacy import migration", () => {
  const movies = [
    movie("movie-old-import"),
    movie("movie-manual", { tmdbId: 42 }),
    movie("movie-studio"),
  ];
  const activities = [
    activity("act-old", "movie-old-import"),
    activity("act-manual", "movie-manual", { source: "manual" }),
    activity("act-studio", "movie-studio", {
      reviewStyle: { align: "center" },
    }),
  ];

  it("keeps manual films, Studio reviews, and their films", () => {
    const plan = planLegacyMigration(movies, activities, profile);

    expect(plan.hasLegacyData).toBe(true);
    expect(plan.movies.map((item) => item.id).sort()).toEqual([
      "movie-manual",
      "movie-studio",
    ]);
    expect(plan.activities.map((item) => item.id).sort()).toEqual([
      "act-manual",
      "act-studio",
    ]);
    expect(plan.removedMovies).toBe(1);
    expect(plan.removedActivities).toBe(1);
    expect(plan.removedProfile).toBe(true);
  });

  it("discards old import data once and never again", async () => {
    const storage = new InMemoryStorageAdapter();
    await storage.saveMovies(movies);
    await storage.saveActivities(activities);
    await storage.saveProfile(profile);

    const first = await migrateLegacyImportData(storage);
    expect(first.notice).toContain("older format");
    expect((await storage.getMovies()).map((item) => item.id).sort()).toEqual([
      "movie-manual",
      "movie-studio",
    ]);
    expect(await storage.getProfile()).toBeNull();
    expect((await storage.getImportMeta())?.schemaVersion).toBe(2);

    const second = await migrateLegacyImportData(storage);
    expect(second.notice).toBeNull();
    expect((await storage.getMovies()).length).toBe(2);
  });

  it("does nothing on an empty or fresh install", async () => {
    const storage = new InMemoryStorageAdapter();
    const outcome = await migrateLegacyImportData(storage);
    expect(outcome.notice).toBeNull();
    expect(await storage.getImportMeta()).toBeNull();
  });
});

describe("clearing imported data", () => {
  const parsed = parseLetterboxdExportFiles(exportCsv, { now });
  const importedMovie = movie("movie-lb-imported");
  const studioMovie = movie("movie-lb-studio", {
    artworkOverride: { posterPath: "/chosen.jpg" },
  });
  const manualMovie = movie("movie-manual", { tmdbId: 7 });
  const movies = [importedMovie, studioMovie, manualMovie];
  const activities = [
    activity("act-lb-imported", importedMovie.id),
    activity("act-lb-studio", studioMovie.id, { studioReview: true }),
    activity("act-manual", manualMovie.id, { source: "manual" }),
  ];

  it("plans what to keep and reports counts", () => {
    const plan = planClearImportedData(
      movies,
      activities,
      parsed.films,
      profile,
    );

    expect(plan.movies.map((item) => item.id).sort()).toEqual([
      "movie-lb-studio",
      "movie-manual",
    ]);
    expect(
      plan.movies.find((item) => item.id === "movie-lb-studio")
        ?.artworkOverride,
    ).toEqual({
      posterPath: "/chosen.jpg",
    });
    expect(plan.activities.map((item) => item.id).sort()).toEqual([
      "act-lb-studio",
      "act-manual",
    ]);
    expect(plan.counts).toEqual({
      films: parsed.counts.films,
      diaryEntries: parsed.counts.diaryEntries,
      reviews: parsed.counts.reviews,
      likes: parsed.counts.likes,
      tmdbMatches: 0,
    });
    expect(plan.hasProfile).toBe(true);
  });

  it("keeps manual films, Studio reviews, and saved projects", async () => {
    const storage = new InMemoryStorageAdapter();
    await storage.saveMovies(movies);
    await storage.saveActivities(activities);
    await storage.saveLetterboxdFilms(parsed.films);
    await storage.saveProfile(profile);
    await storage.saveProject({
      id: "project-1",
      title: "Saved story",
      document: {
        version: "1.0.0",
        id: "doc-1",
        templateId: "noir",
        title: "Saved story",
        canvas: { width: 1080, height: 1920, background: "#000000" },
        elements: [],
      },
      updatedAt: now,
    });

    await clearImportedData(storage, {
      movies,
      activities,
      films: parsed.films,
      profile,
    });

    expect((await storage.getMovies()).map((item) => item.id).sort()).toEqual([
      "movie-lb-studio",
      "movie-manual",
    ]);
    expect(
      (await storage.getActivities()).map((item) => item.id).sort(),
    ).toEqual(["act-lb-studio", "act-manual"]);
    expect(await storage.getLetterboxdFilms()).toEqual([]);
    expect(await storage.getProfile()).toBeNull();
    expect(await storage.getSyncState()).toBeNull();
    expect((await storage.getImportMeta())?.counts.films).toBe(0);
    expect((await storage.getProjects()).map((item) => item.id)).toEqual([
      "project-1",
    ]);
  });
});

describe("export import and RSS sync", () => {
  it("imports an export idempotently and derives the library", async () => {
    const storage = new InMemoryStorageAdapter();
    const parsed = parseLetterboxdExportFiles(exportCsv, { now });
    const base = {
      movies: [],
      activities: [],
      films: [],
      profile: null,
    };

    const first = await applyExportImport(storage, parsed, base, "export.zip");
    expect(first.meta.counts).toEqual(parsed.counts);
    expect(first.profile?.username).toBe("elextr");
    expect(first.library.movies.length).toBe(parsed.films.length);
    expect(
      first.library.activities.filter((item) => item.reviewText).length,
    ).toBe(1);

    const second = await applyExportImport(
      storage,
      parsed,
      {
        movies: first.library.movies,
        activities: first.library.activities,
        films: first.films,
        profile: first.profile,
      },
      "export.zip",
    );

    expect(second.meta.counts).toEqual(first.meta.counts);
    expect((await storage.getMovies()).length).toBe(
      first.library.movies.length,
    );
    expect((await storage.getActivities()).length).toBe(
      first.library.activities.length,
    );
    expect(await storage.getLetterboxdFilms()).toHaveLength(
      parsed.films.length,
    );
  });

  it("merges RSS entries into an existing export without duplicates", async () => {
    const storage = new InMemoryStorageAdapter();
    const parsed = parseLetterboxdExportFiles(exportCsv, { now });
    const imported = await applyExportImport(
      storage,
      parsed,
      { movies: [], activities: [], films: [], profile: null },
      "export.zip",
    );

    const rssFilms = [
      {
        key: "past-lives|2023",
        uri: "https://letterboxd.com/elextr/film/past-lives/",
        title: "Past Lives",
        year: 2023,
        watched: true,
        liked: true,
        rating: 5,
        rewatches: 0,
        tmdbId: 666,
        matchStatus: "matched" as const,
        matchedAt: now,
        posterPath: "/poster.jpg",
        backdropPath: null,
        posterUrl: null,
        entries: [
          {
            id: "rss|guid-1",
            watchedDate: "2023-09-02",
            loggedDate: "2023-09-02T00:00:00.000Z",
            rating: 4.5,
            rewatch: false,
            tags: [],
            reviewText: "A review, with a comma",
            source: "rss" as const,
            entryId: "guid-1",
          },
        ],
        updatedAt: now,
      },
    ];

    const synced = await applyRssSync(storage, rssFilms, "elextr", {
      movies: imported.library.movies,
      activities: imported.library.activities,
      films: imported.films,
      profile: imported.profile,
    });

    expect(synced.added).toBe(0);
    expect(synced.updated).toBe(0);
    expect(synced.syncState.lastResult).toEqual({
      added: 0,
      updated: 0,
      total: expect.any(Number),
      error: null,
    });
    expect(synced.films).toHaveLength(parsed.films.length);
    expect(
      synced.films.find((film) => film.key === "past-lives|2023")?.tmdbId,
    ).toBe(666);
  });
});

describe("authoritative export re-import", () => {
  const entry = (
    id: string,
    watchedDate: string,
    source: "export" | "rss",
  ) => ({
    id,
    watchedDate,
    loggedDate: `${watchedDate}T00:00:00.000Z`,
    rating: null,
    rewatch: false,
    tags: [],
    reviewText: null,
    source,
    entryId: source === "rss" ? id : null,
  });

  const film = (key: string, entries: ReturnType<typeof entry>[]) => ({
    key,
    uri: null,
    title: key,
    year: null,
    watched: true,
    liked: false,
    rating: null,
    rewatches: 0,
    tmdbId: null,
    matchStatus: "pending" as const,
    matchedAt: null,
    posterPath: null,
    backdropPath: null,
    posterUrl: null,
    entries,
    updatedAt: now,
  });

  it("prunes films missing from a newer export but keeps Studio and newer RSS films", () => {
    const incoming = [film("kept|2020", [entry("e1", "2026-01-01", "export")])];
    const merged = [
      ...incoming,
      film("removed|2019", [entry("e2", "2020-01-01", "export")]),
      film("studio|2018", [entry("e3", "2020-01-01", "export")]),
      film("recent-rss|2017", [entry("rss-new", "2026-02-01", "rss")]),
      film("old-rss|2016", [entry("rss-old", "2025-12-01", "rss")]),
    ];
    const activities = [
      activity("act-studio", movieIdForFilmKey("studio|2018"), {
        studioReview: true,
      }),
    ];

    const kept = selectAuthoritativeFilms(merged, incoming, activities);
    expect(kept.map((item) => item.key).sort()).toEqual([
      "kept|2020",
      "recent-rss|2017",
      "studio|2018",
    ]);
  });

  it("replaces the stored export set for a ZIP but merges loose CSVs", async () => {
    const storage = new InMemoryStorageAdapter();
    const full = parseLetterboxdExportFiles(exportCsv, { now });
    const first = await applyExportImport(
      storage,
      full,
      { movies: [], activities: [], films: [], profile: null },
      "full.zip",
      { authoritative: true },
    );
    expect(await storage.getLetterboxdFilms()).toHaveLength(2);

    const oneFilm = parseLetterboxdExportFiles(
      new Map([
        [
          "watched.csv",
          "Date,Name,Year,Letterboxd URI\n2024-01-01,Past Lives,2023,https://boxd.it/oNB8",
        ],
      ]),
      { now },
    );

    const replaced = await applyExportImport(
      storage,
      oneFilm,
      {
        movies: first.library.movies,
        activities: first.library.activities,
        films: first.films,
        profile: first.profile,
      },
      "new.zip",
      { authoritative: true },
    );
    expect(replaced.films.map((item) => item.title)).toEqual(["Past Lives"]);

    const merged = await applyExportImport(
      storage,
      parseLetterboxdExportFiles(
        new Map([
          [
            "diary.csv",
            "Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date\n2024-02-02,The Thing,1982,https://boxd.it/thing,4,No,,2024-02-02",
          ],
        ]),
        { now },
      ),
      {
        movies: replaced.library.movies,
        activities: replaced.library.activities,
        films: replaced.films,
        profile: replaced.profile,
      },
      "diary.csv",
      { authoritative: false },
    );
    expect(merged.films.map((item) => item.title).sort()).toEqual([
      "Past Lives",
      "The Thing",
    ]);
    expect(await storage.getLetterboxdFilms()).toHaveLength(2);
  });
});
