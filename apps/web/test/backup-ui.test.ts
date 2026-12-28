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
  BLOB_REVOKE_DELAY_MS,
  backupFileName,
  describeBackupError,
  downloadJson,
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

  it("defers revoking the blob URL until after click completes", () => {
    const originalDocument = (globalThis as Record<string, unknown>).document;
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    const originalSetTimeout = globalThis.setTimeout;

    const events: string[] = [];
    const scheduled: Array<{ fn: () => void; delay?: number }> = [];

    const anchor = {
      href: "",
      download: "",
      click: () => events.push("click"),
      remove: () => events.push("remove"),
    };

    (globalThis as Record<string, unknown>).document = {
      createElement: () => anchor,
      body: {
        appendChild: () => events.push("append"),
      },
    };
    URL.createObjectURL = () => {
      events.push("createObjectURL");
      return "blob:test-backup";
    };
    URL.revokeObjectURL = (url: string) => {
      events.push(`revoke:${url}`);
    };
    globalThis.setTimeout = ((fn: () => void, delay?: number) => {
      scheduled.push({ fn, delay });
      return 0 as unknown as ReturnType<typeof setTimeout>;
    }) as typeof setTimeout;

    try {
      downloadJson("backup.json", { ok: true });
      expect(events).toEqual(["createObjectURL", "append", "click", "remove"]);
      expect(scheduled).toHaveLength(1);
      expect(scheduled[0]?.delay).toBe(BLOB_REVOKE_DELAY_MS);

      scheduled[0]?.fn();
      expect(events).toEqual([
        "createObjectURL",
        "append",
        "click",
        "remove",
        "revoke:blob:test-backup",
      ]);
    } finally {
      if (originalDocument === undefined) {
        delete (globalThis as Record<string, unknown>).document;
      } else {
        (globalThis as Record<string, unknown>).document = originalDocument;
      }
      URL.createObjectURL = originalCreateObjectURL;
      URL.revokeObjectURL = originalRevokeObjectURL;
      globalThis.setTimeout = originalSetTimeout;
    }
  });
});
