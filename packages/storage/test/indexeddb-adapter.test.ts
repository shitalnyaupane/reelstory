import { afterEach, describe, expect, it } from "bun:test";
import type { FilmActivity, LetterboxdFilmRecord, Movie } from "@reelstory/validation";
import { IndexedDbStorageAdapter } from "../src/indexeddb-adapter";

interface FakeStoreConfig {
  keyPath: string;
}

type FaultHook = (storeName: string, op: string, value: unknown) => Error | null;

class FakeIndexedDb {
  stores = new Map<string, Map<string, unknown>>();
  storeConfigs = new Map<string, FakeStoreConfig>();
  faultHook: FaultHook | null = null;
  blockNextOpen = false;
  lateOpenAfterBlock = false;
  closedCount = 0;
  openedConnections: Array<{
    db: IDBDatabase;
    closed: boolean;
    triggerVersionChange: () => void;
    triggerClose: () => void;
  }> = [];

  ensureStore(name: string, keyPath: string) {
    if (!this.stores.has(name)) {
      this.stores.set(name, new Map());
      this.storeConfigs.set(name, { keyPath });
    }
  }

  snapshot(): Map<string, Map<string, unknown>> {
    const copy = new Map<string, Map<string, unknown>>();
    for (const [name, data] of this.stores) {
      copy.set(name, new Map(data));
    }
    return copy;
  }

  restore(snap: Map<string, Map<string, unknown>>) {
    this.stores = snap;
  }

  createDatabase(): IDBDatabase {
    const self = this;
    const handle: {
      db: IDBDatabase;
      closed: boolean;
      triggerVersionChange: () => void;
      triggerClose: () => void;
    } = {
      db: null as unknown as IDBDatabase,
      closed: false,
      triggerVersionChange: () => {
        (handle.db.onversionchange as (() => void) | null)?.();
      },
      triggerClose: () => {
        (handle.db.onclose as (() => void) | null)?.();
      },
    };
    const db = {
      onversionchange: null as (() => void) | null,
      onclose: null as (() => void) | null,
      objectStoreNames: {
        contains: (name: string) => self.stores.has(name),
      },
      createObjectStore: (name: string, opts: { keyPath: string }) => {
        self.ensureStore(name, opts.keyPath);
        return {
          createIndex: () => {},
        };
      },
      close: () => {
        handle.closed = true;
        self.closedCount++;
      },
      transaction: (storeNames: string | string[]) => {
        const names = Array.isArray(storeNames) ? storeNames : [storeNames];
        const snap = self.snapshot();
        let aborted = false;
        let scheduled = false;

        const tx: Record<string, unknown> = {
          error: null as Error | null,
          oncomplete: null as (() => void) | null,
          onerror: null as (() => void) | null,
          onabort: null as (() => void) | null,
          abort: () => {
            if (aborted) return;
            aborted = true;
            self.restore(snap);
            queueMicrotask(() => {
              (tx.onabort as (() => void) | null)?.();
            });
          },
        };

        const scheduleFinish = () => {
          if (scheduled || aborted) return;
          scheduled = true;
          queueMicrotask(() => {
            if (aborted) return;
            if (tx.error) {
              self.restore(snap);
              (tx.onerror as (() => void) | null)?.();
            } else {
              (tx.oncomplete as (() => void) | null)?.();
            }
          });
        };

        tx.objectStore = (storeName: string) => {
          if (!names.includes(storeName)) {
            throw new Error(`Store ${storeName} not in transaction`);
          }
          const keyPath = self.storeConfigs.get(storeName)?.keyPath ?? "id";
          const data = () => self.stores.get(storeName)!;

          return {
            get: (key: string) => {
              const req: Record<string, unknown> = {
                result: undefined,
                error: null,
                onsuccess: null,
                onerror: null,
              };
              queueMicrotask(() => {
                if (aborted) return;
                const fault = self.faultHook?.(storeName, "get", key);
                if (fault) {
                  req.error = fault;
                  tx.error = fault;
                  (req.onerror as (() => void) | null)?.();
                  scheduleFinish();
                  return;
                }
                req.result = data().get(key);
                (req.onsuccess as (() => void) | null)?.();
                scheduleFinish();
              });
              return req;
            },
            getAll: () => {
              const req: Record<string, unknown> = {
                result: undefined,
                error: null,
                onsuccess: null,
                onerror: null,
              };
              queueMicrotask(() => {
                if (aborted) return;
                req.result = Array.from(data().values());
                (req.onsuccess as (() => void) | null)?.();
                scheduleFinish();
              });
              return req;
            },
            put: (value: Record<string, unknown>) => {
              const fault = self.faultHook?.(storeName, "put", value);
              if (fault) {
                throw fault;
              }
              data().set(String(value[keyPath]), value);
              const req: Record<string, unknown> = {
                result: value[keyPath],
                error: null,
                onsuccess: null,
                onerror: null,
              };
              queueMicrotask(() => {
                if (aborted) return;
                (req.onsuccess as (() => void) | null)?.();
              });
              scheduleFinish();
              return req;
            },
            clear: () => {
              const fault = self.faultHook?.(storeName, "clear", null);
              if (fault) {
                throw fault;
              }
              data().clear();
              scheduleFinish();
            },
            delete: (key: string) => {
              data().delete(key);
              scheduleFinish();
            },
          };
        };

        return tx;
      },
    } as unknown as IDBDatabase;
    handle.db = db;
    self.openedConnections.push(handle);
    return db;
  }

  installGlobal() {
    const self = this;
    (globalThis as Record<string, unknown>).window = {
      indexedDB: {
        open: () => {
          const req: Record<string, unknown> = {
            result: null,
            error: null,
            onupgradeneeded: null,
            onsuccess: null,
            onerror: null,
            onblocked: null,
          };
          queueMicrotask(() => {
            if (self.blockNextOpen) {
              self.blockNextOpen = false;
              (req.onblocked as (() => void) | null)?.();
              if (self.lateOpenAfterBlock) {
                self.lateOpenAfterBlock = false;
                queueMicrotask(() => {
                  req.result = self.createDatabase();
                  (req.onsuccess as (() => void) | null)?.();
                });
              }
              return;
            }
            const db = self.createDatabase();
            req.result = db;
            (req.onupgradeneeded as ((e: unknown) => void) | null)?.({
              target: req,
            });
            (req.onsuccess as (() => void) | null)?.();
          });
          return req;
        },
      },
    };
  }
}

const originalWindow = (globalThis as Record<string, unknown>).window;

afterEach(() => {
  if (originalWindow === undefined) {
    delete (globalThis as Record<string, unknown>).window;
  } else {
    (globalThis as Record<string, unknown>).window = originalWindow;
  }
});

const movieA: Movie = {
  id: "movie-a",
  title: "Past Lives",
  releaseYear: 2023,
  genres: ["Drama"],
};

const movieB: Movie = {
  id: "movie-b",
  title: "Aftersun",
  releaseYear: 2022,
  genres: ["Drama"],
};

const activityA: FilmActivity = {
  id: "act-a",
  movieId: "movie-a",
  type: "watch",
  loggedDate: "2026-01-01T00:00:00.000Z",
  isRewatch: false,
  like: true,
  tags: [],
  source: "manual",
};

const lbFilmA: LetterboxdFilmRecord = {
  key: "past-lives|2023",
  uri: null,
  title: "Past Lives",
  year: 2023,
  watched: true,
  liked: true,
  rating: 5,
  rewatches: 0,
  tmdbId: null,
  matchStatus: "pending",
  matchedAt: null,
  posterPath: null,
  backdropPath: null,
  posterUrl: null,
  entries: [],
  updatedAt: "2026-01-01T00:00:00.000Z",
};

async function openAdapter(fake: FakeIndexedDb): Promise<IndexedDbStorageAdapter> {
  fake.installGlobal();
  const adapter = new IndexedDbStorageAdapter();
  await adapter.init();
  return adapter;
}

describe("IndexedDbStorageAdapter reliability", () => {
  it("rejects replaceAll and clearAll when uninitialized", async () => {
    const adapter = new IndexedDbStorageAdapter();

    await expect(
      adapter.replaceAll({
        movies: [],
        activities: [],
        profile: null,
        letterboxdFilms: [],
        importMeta: null,
        syncState: null,
        settings: null,
        projects: [],
      }),
    ).rejects.toThrow("DB not initialized");

    await expect(adapter.clearAll()).rejects.toThrow("DB not initialized");
    await expect(adapter.saveSettings({ theme: "light" })).rejects.toThrow(
      "DB not initialized",
    );
  });

  it("rejects init when upgrade is blocked and closes a late success handle", async () => {
    const fake = new FakeIndexedDb();
    fake.blockNextOpen = true;
    fake.lateOpenAfterBlock = true;
    fake.installGlobal();

    const adapter = new IndexedDbStorageAdapter();
    await expect(adapter.init()).rejects.toThrow(/blocked/i);

    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(fake.closedCount).toBe(1);
  });

  it("preserves both concurrent saveSettings updates atomically", async () => {
    const fake = new FakeIndexedDb();
    const adapter = await openAdapter(fake);

    await Promise.all([
      adapter.saveSettings({ theme: "light" }),
      adapter.saveSettings({ lastBackupAt: "2026-12-29T00:00:00.000Z" }),
    ]);

    expect(await adapter.getSettings()).toEqual({
      theme: "light",
      defaultTemplateId: "noir",
      lastBackupAt: "2026-12-29T00:00:00.000Z",
    });
  });

  it("rejects saveSettings on transaction read failure without hanging", async () => {
    const fake = new FakeIndexedDb();
    const adapter = await openAdapter(fake);

    fake.faultHook = (store, op) =>
      store === "settings" && op === "get" ? new Error("read failed") : null;

    await expect(adapter.saveSettings({ theme: "light" })).rejects.toThrow(
      "read failed",
    );
  });

  it("preserves existing movies, activities and letterboxd films when QuotaExceededError aborts replacement", async () => {
    const fake = new FakeIndexedDb();
    const adapter = await openAdapter(fake);

    await adapter.saveMovies([movieA]);
    await adapter.saveActivities([activityA]);
    await adapter.saveLetterboxdFilms([lbFilmA]);

    fake.faultHook = (_store, op) => {
      if (op === "put") {
        const err = new Error("Storage quota exceeded");
        err.name = "QuotaExceededError";
        return err;
      }
      return null;
    };

    await expect(adapter.replaceMovies([movieB])).rejects.toThrow(
      /quota exceeded/i,
    );
    await expect(
      adapter.replaceActivities([{ ...activityA, id: "act-b" }]),
    ).rejects.toThrow(/quota exceeded/i);
    await expect(
      adapter.replaceLetterboxdFilms([{ ...lbFilmA, key: "aftersun|2022" }]),
    ).rejects.toThrow(/quota exceeded/i);

    fake.faultHook = null;

    expect(await adapter.getMovies()).toEqual([movieA]);
    expect(await adapter.getActivities()).toEqual([activityA]);
    expect(await adapter.getLetterboxdFilms()).toEqual([lbFilmA]);
  });

  it("rolls back clearLetterboxdData atomically if clearing a store fails", async () => {
    const fake = new FakeIndexedDb();
    const adapter = await openAdapter(fake);

    await adapter.saveLetterboxdFilms([lbFilmA]);
    await adapter.saveProfile({
      id: "letterboxd-profile",
      username: "tester",
      displayName: "Tester",
      letterboxdUrl: "https://letterboxd.com/tester/",
      streakCount: 1,
      yearFilmCount: 1,
    });

    fake.faultHook = (store, op) =>
      store === "profile" && op === "clear" ? new Error("abort clear") : null;

    await expect(adapter.clearLetterboxdData()).rejects.toThrow("abort clear");

    fake.faultHook = null;

    expect(await adapter.getLetterboxdFilms()).toEqual([lbFilmA]);
    expect((await adapter.getProfile())?.username).toBe("tester");
  });

  it("closes the database and clears the reference on versionchange", async () => {
    const fake = new FakeIndexedDb();
    const adapter = await openAdapter(fake);
    const conn = fake.openedConnections[0]!;

    conn.triggerVersionChange();

    expect(conn.closed).toBe(true);
    await expect(adapter.clearAll()).rejects.toThrow("DB not initialized");
  });

  it("clears the connection reference on onclose and allows retrying init", async () => {
    const fake = new FakeIndexedDb();
    const adapter = await openAdapter(fake);
    const first = fake.openedConnections[0]!;

    first.triggerClose();
    await expect(adapter.saveSettings({ theme: "light" })).rejects.toThrow(
      "DB not initialized",
    );

    await adapter.init();
    const second = fake.openedConnections[1]!;
    expect(second).not.toBe(first);

    await adapter.saveSettings({ theme: "light" });
    expect(await adapter.getSettings()).toEqual({
      theme: "light",
      defaultTemplateId: "noir",
    });
  });

  it("does not allow an old connection's close event to clear a newer connection", async () => {
    const fake = new FakeIndexedDb();
    const adapter = await openAdapter(fake);
    const oldConn = fake.openedConnections[0]!;

    oldConn.triggerVersionChange();
    await adapter.init();

    // Delayed close event arrives from the previous connection after retry.
    oldConn.triggerClose();

    await adapter.saveSettings({ theme: "light" });
    expect(await adapter.getSettings()).toEqual({
      theme: "light",
      defaultTemplateId: "noir",
    });
  });

  it("ignores malformed non-object settings records without spreading indices", async () => {
    const fake = new FakeIndexedDb();
    const adapter = await openAdapter(fake);

    const malformedValues: unknown[] = [
      null,
      ["a", "b", "c"],
      "bad",
      42,
      true,
    ];

    for (const value of malformedValues) {
      fake.stores.get("settings")!.set("main", value);
      await adapter.saveSettings({ theme: "light" });
      const saved = fake.stores.get("settings")!.get("main") as Record<
        string,
        unknown
      >;
      expect(saved).toEqual({
        key: "main",
        theme: "light",
        defaultTemplateId: "noir",
      });
      expect(Object.keys(saved).sort()).toEqual([
        "defaultTemplateId",
        "key",
        "theme",
      ]);
    }
  });

  it("preserves existing valid settings during partial updates and strips tmdbApiKey", async () => {
    const fake = new FakeIndexedDb();
    const adapter = await openAdapter(fake);

    fake.stores.get("settings")!.set("main", {
      key: "main",
      theme: "light",
      defaultTemplateId: "editorial",
      lastBackupAt: "2026-12-01T00:00:00.000Z",
      tmdbApiKey: "SECRET",
    });

    await adapter.saveSettings({ lastBackupAt: "2026-12-29T00:00:00.000Z" });
    expect(await adapter.getSettings()).toEqual({
      theme: "light",
      defaultTemplateId: "editorial",
      lastBackupAt: "2026-12-29T00:00:00.000Z",
    });

    const raw = fake.stores.get("settings")!.get("main") as Record<
      string,
      unknown
    >;
    expect(raw.tmdbApiKey).toBeUndefined();
  });
});
