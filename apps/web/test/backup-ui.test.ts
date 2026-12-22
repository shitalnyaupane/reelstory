import { describe, expect, it } from "bun:test";
import type { BackupBundle, Movie } from "@reelstory/validation";
import {
  BackupError,
  InMemoryStorageAdapter,
  createBackup,
  parseBackup,
  restoreBackup,
} from "@reelstory/storage";
import {
  backupFileName,
  describeBackupError,
  restoreWithSafetyBackup,
  safetyBackupFileName,
  summarizeBackup,
} from "../src/lib/backup-ui";

const date = new Date("2026-12-22T10:00:00.000Z");

const movies: Movie[] = [
  {
    id: "movie-1",
    title: "Past Lives",
    releaseYear: 2023,
    posterUrl: "https://example.com/one.jpg",
    genres: ["Drama"],
    artworkOverride: { posterPath: "/one.jpg" },
  },
  {
    id: "movie-2",
    title: "Dune",
    releaseYear: 2021,
    posterUrl: "https://example.com/two.jpg",
    genres: ["Sci-Fi"],
  },
];

const bundle: BackupBundle = {
  format: "reelstory-backup",
  version: 1,
  exportedAt: "2026-12-20T00:00:00.000Z",
  data: {
    movies,
    activities: [
      {
        id: "activity-1",
        movieId: "movie-1",
        type: "watch",
        loggedDate: "2026-12-01T00:00:00.000Z",
        rating: 4.5,
        reviewText: "Quiet and precise.",
        isRewatch: false,
        like: true,
        tags: [],
        source: "manual",
      },
      {
        id: "activity-2",
        movieId: "movie-2",
        type: "watch",
        loggedDate: "2026-12-02T00:00:00.000Z",
        isRewatch: true,
        like: false,
        tags: [],
        source: "manual",
      },
      {
        id: "activity-3",
        movieId: "movie-2",
        type: "watch",
        loggedDate: "2026-12-03T00:00:00.000Z",
        reviewText: "",
        isRewatch: false,
        like: false,
        tags: [],
        source: "manual",
      },
    ],
    profile: {
      id: "letterboxd-profile",
      username: "tester",
      displayName: "Test User",
      letterboxdUrl: "https://letterboxd.com/tester/",
      streakCount: 1,
      yearFilmCount: 2,
    },
    letterboxdFilms: [],
    importMeta: null,
    syncState: null,
    settings: { theme: "dark", defaultTemplateId: "noir" },
    projects: [],
  },
};

describe("backup ui helpers", () => {
  it("names backups by date", () => {
    expect(backupFileName(date)).toBe("reelstory-backup-2026-12-22.json");
    expect(safetyBackupFileName(date)).toBe(
      "reelstory-backup-pre-restore-2026-12-22.json",
    );
  });

  it("turns backup error codes into plain messages", () => {
    expect(
      describeBackupError(new BackupError("invalid_json", "bad json")),
    ).toBe("That file is not valid JSON.");
    expect(
      describeBackupError(new BackupError("invalid_format", "bad format")),
    ).toBe("That is not a ReelStory backup.");
    expect(
      describeBackupError(new BackupError("unsupported_version", "too new")),
    ).toBe("That backup was made by a newer version of ReelStory.");
    expect(describeBackupError(new Error("boom"))).toBe(
      "Could not read that backup file.",
    );
  });

  it("summarizes films, activities, reviews, artwork and profile", () => {
    expect(summarizeBackup(bundle)).toEqual({
      films: 2,
      activities: 3,
      reviews: 1,
      artworkChoices: 1,
      hasProfile: true,
      exportedAt: "2026-12-20T00:00:00.000Z",
    });
  });

  it("downloads the safety backup before restoring", async () => {
    const order: string[] = [];
    await restoreWithSafetyBackup({
      downloadSafetyBackup: async () => {
        order.push("safety");
      },
      restore: async () => {
        order.push("restore");
      },
    });
    expect(order).toEqual(["safety", "restore"]);
  });

  it("does not restore when the safety backup fails", async () => {
    let restored = false;
    await expect(
      restoreWithSafetyBackup({
        downloadSafetyBackup: async () => {
          throw new Error("download failed");
        },
        restore: async () => {
          restored = true;
        },
      }),
    ).rejects.toThrow("download failed");
    expect(restored).toBe(false);
  });

  it("round-trips a backup through the ui logic", async () => {
    const source = new InMemoryStorageAdapter();
    await source.saveMovies(movies);
    await source.saveSettings({ theme: "light", defaultTemplateId: "noir" });

    const exported = await createBackup(source, { now: date });
    const parsed = parseBackup(JSON.stringify(exported));
    expect(summarizeBackup(parsed).films).toBe(2);

    const target = new InMemoryStorageAdapter();
    await restoreBackup(target, parsed);

    expect(await target.getMovies()).toEqual(await source.getMovies());
    expect(await target.getSettings()).toEqual(await source.getSettings());
  });
});
