import { describe, expect, it } from "bun:test";
import type {
  FilmActivity,
  ImportedProfile,
  ImportMeta,
  LetterboxdFilmRecord,
  LetterboxdSyncState,
  Movie,
  StoryDocument,
} from "@reelstory/validation";
import {
  BACKUP_FORMAT,
  BACKUP_VERSION,
  BackupError,
  createBackup,
  parseBackup,
  restoreBackup,
  type BackupErrorCode,
} from "../src/backup";
import { InMemoryStorageAdapter } from "../src/inmemory-adapter";
import type { StoryProject, UserSettings } from "../src/storage-adapter";

const now = new Date("2026-01-02T03:04:05.000Z");

const movies: Movie[] = [
  {
    id: "movie-1",
    title: "Past Lives",
    releaseYear: 2023,
    posterUrl: "https://example.com/past-lives.jpg",
    genres: ["Drama", "Romance"],
    director: "Celine Song",
    runtimeMinutes: 105,
  },
  {
    id: "movie-2",
    title: "The Thing",
    releaseYear: 1982,
    posterUrl: "",
    genres: ["Horror"],
    tmdbId: 1091,
  },
];

const activities: FilmActivity[] = [
  {
    id: "activity-1",
    movieId: "movie-1",
    type: "watch",
    watchedDate: "2024-01-01",
    loggedDate: "2024-01-01T00:00:00.000Z",
    rating: 4.5,
    reviewText: "Quiet and precise.",
    isRewatch: false,
    like: true,
    tags: ["favorite"],
    source: "letterboxd_csv",
    letterboxdUsername: "tester",
  },
  {
    id: "activity-2",
    movieId: "movie-2",
    type: "review",
    loggedDate: "2024-02-01T00:00:00.000Z",
    isRewatch: true,
    like: false,
    tags: [],
    source: "manual",
    studioReview: true,
  },
];

const profile: ImportedProfile = {
  id: "letterboxd-profile",
  username: "tester",
  displayName: "Test User",
  letterboxdUrl: "https://letterboxd.com/tester/",
  avatarUrl: "https://example.com/avatar.png",
  streakCount: 3,
  yearFilmCount: 12,
  totalLogged: 42,
  lastSyncedAt: "2026-01-01T00:00:00.000Z",
};

const films: LetterboxdFilmRecord[] = [
  {
    key: "past-lives|2023",
    uri: "https://letterboxd.com/tester/film/past-lives/",
    title: "Past Lives",
    year: 2023,
    watched: true,
    liked: true,
    rating: 4.5,
    rewatches: 0,
    tmdbId: 666,
    matchStatus: "matched",
    matchedAt: "2026-01-01T00:00:00.000Z",
    posterPath: "/past-lives.jpg",
    backdropPath: null,
    posterUrl: "https://example.com/past-lives.jpg",
    entries: [
      {
        id: "entry-1",
        watchedDate: "2024-01-01",
        loggedDate: "2024-01-01T00:00:00.000Z",
        rating: 4.5,
        rewatch: false,
        tags: ["favorite"],
        reviewText: "Quiet and precise.",
        source: "export",
        entryId: null,
      },
    ],
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    key: "the-thing|1982",
    uri: null,
    title: "The Thing",
    year: 1982,
    watched: true,
    liked: false,
    rating: null,
    rewatches: 1,
    tmdbId: null,
    matchStatus: "pending",
    matchedAt: null,
    posterPath: null,
    backdropPath: null,
    posterUrl: null,
    entries: [],
    updatedAt: "2026-01-02T00:00:00.000Z",
  },
];

const importMeta: ImportMeta = {
  id: "letterboxd-import",
  schemaVersion: 2,
  importedAt: "2026-01-01T00:00:00.000Z",
  source: "export.zip",
  counts: {
    films: 2,
    watched: 2,
    diaryEntries: 1,
    reviews: 1,
    likes: 1,
  },
  unmatchedCount: 1,
  warnings: ["One film was unmatched."],
};

const syncState: LetterboxdSyncState = {
  id: "letterboxd-sync",
  username: "tester",
  lastSyncedAt: "2026-01-01T00:00:00.000Z",
  lastAttemptAt: "2026-01-01T00:00:00.000Z",
  lastResult: { added: 1, updated: 2, total: 3, error: null },
};

const settings: UserSettings = {
  theme: "light",
  defaultTemplateId: "editorial",
  lastBackupAt: "2026-01-03T00:00:00.000Z",
};

const document: StoryDocument = {
  version: "1.0.0",
  id: "doc-1",
  templateId: "noir",
  title: "Past Lives Story",
  canvas: {
    width: 1080,
    height: 1920,
    aspectRatio: "9:16",
    backgroundColor: "#0A0A0C",
    safeZones: { top: 250, bottom: 250, left: 65, right: 65 },
  },
  elements: [],
  metadata: {
    movieId: "movie-1",
    activityId: "activity-1",
    primaryArtwork: "poster",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-02T00:00:00.000Z",
  },
};

const project: StoryProject = {
  id: "project-1",
  title: "Past Lives Story",
  document,
  updatedAt: "2026-01-02T00:00:00.000Z",
};

async function seed(adapter: InMemoryStorageAdapter): Promise<void> {
  await adapter.saveMovies(movies);
  await adapter.saveActivities(activities);
  await adapter.saveProfile(profile);
  await adapter.saveLetterboxdFilms(films);
  await adapter.saveImportMeta(importMeta);
  await adapter.saveSyncState(syncState);
  await adapter.saveSettings(settings);
  await adapter.saveProject(project);
}

function expectBackupError(run: () => unknown, code: BackupErrorCode): void {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(BackupError);
    expect((error as BackupError).code).toBe(code);
    return;
  }

  throw new Error(`Expected a BackupError with code ${code}`);
}

describe("backup export and import", () => {
  it("round-trips every store through JSON", async () => {
    const source = new InMemoryStorageAdapter();
    await seed(source);

    const backup = await createBackup(source, {
      appVersion: "0.1.0",
      now,
    });

    expect(backup.format).toBe(BACKUP_FORMAT);
    expect(backup.version).toBe(BACKUP_VERSION);
    expect(backup.exportedAt).toBe(now.toISOString());
    expect(backup.appVersion).toBe("0.1.0");

    const parsed = parseBackup(JSON.stringify(backup));
    expect(parsed).toEqual(backup);

    const restored = new InMemoryStorageAdapter();
    await restoreBackup(restored, parsed);

    expect(await restored.getMovies()).toEqual(await source.getMovies());
    expect(await restored.getActivities()).toEqual(
      await source.getActivities(),
    );
    expect(await restored.getProfile()).toEqual(await source.getProfile());
    expect(await restored.getLetterboxdFilms()).toEqual(
      await source.getLetterboxdFilms(),
    );
    expect(await restored.getImportMeta()).toEqual(
      await source.getImportMeta(),
    );
    expect(await restored.getSyncState()).toEqual(await source.getSyncState());
    expect(await restored.getSettings()).toEqual(await source.getSettings());
    expect(await restored.getProjects()).toEqual(await source.getProjects());
  });

  it("round-trips an empty adapter", async () => {
    const source = new InMemoryStorageAdapter();
    const backup = await createBackup(source, { now });
    const restored = new InMemoryStorageAdapter();

    await restoreBackup(restored, parseBackup(JSON.stringify(backup)));

    expect(await restored.getMovies()).toEqual([]);
    expect(await restored.getActivities()).toEqual([]);
    expect(await restored.getProfile()).toBeNull();
    expect(await restored.getLetterboxdFilms()).toEqual([]);
    expect(await restored.getImportMeta()).toBeNull();
    expect(await restored.getSyncState()).toBeNull();
    expect(await restored.getSettings()).toEqual({
      theme: "dark",
      defaultTemplateId: "noir",
    });
    expect(await restored.getProjects()).toEqual([]);
  });

  it("rejects malformed JSON", () => {
    expectBackupError(() => parseBackup('{"format":'), "invalid_json");
  });

  it("rejects a different backup format", async () => {
    const backup = await createBackup(new InMemoryStorageAdapter(), { now });

    expectBackupError(
      () => parseBackup({ ...backup, format: "other-backup" }),
      "invalid_format",
    );
  });

  it("rejects a future backup version", async () => {
    const backup = await createBackup(new InMemoryStorageAdapter(), { now });

    expectBackupError(
      () => parseBackup({ ...backup, version: BACKUP_VERSION + 1 }),
      "unsupported_version",
    );
  });

  it("replaces every store and clears stale data", async () => {
    const source = new InMemoryStorageAdapter();
    await seed(source);
    const backup = parseBackup(
      JSON.stringify(await createBackup(source, { now })),
    );

    const target = new InMemoryStorageAdapter();
    await target.saveMovies([{ ...movies[0]!, id: "stale", title: "Stale" }]);
    await target.saveProfile({ ...profile, username: "stale" });
    await target.saveProject({ ...project, id: "stale-project" });

    await restoreBackup(target, backup);

    expect(await target.getMovies()).toEqual(await source.getMovies());
    expect((await target.getProfile())?.username).toBe("tester");
    expect((await target.getProjects()).map((item) => item.id)).toEqual([
      "project-1",
    ]);
  });

  it("keeps existing data when the restore fails", async () => {
    const source = new InMemoryStorageAdapter();
    await seed(source);
    const backup = parseBackup(
      JSON.stringify(await createBackup(source, { now })),
    );

    const target = new InMemoryStorageAdapter();
    await seed(target);
    const moviesBefore = await target.getMovies();
    const activitiesBefore = await target.getActivities();

    target.replaceAll = async () => {
      throw new Error("restore failed");
    };

    await expect(restoreBackup(target, backup)).rejects.toThrow(
      "restore failed",
    );
    expect(await target.getMovies()).toEqual(moviesBefore);
    expect(await target.getActivities()).toEqual(activitiesBefore);
  });

  it("never includes non-user settings in a backup", async () => {
    const adapter = new InMemoryStorageAdapter();
    await adapter.saveSettings({
      theme: "light",
      defaultTemplateId: "noir",
      tmdbApiKey: "SECRET",
    } as UserSettings);

    const backup = await createBackup(adapter, { now });

    expect(JSON.stringify(backup)).not.toContain("SECRET");
    expect(backup.data.settings).toEqual({
      theme: "light",
      defaultTemplateId: "noir",
    });
  });
});
