import type {
  BackupData,
  Movie,
  FilmActivity,
  ImportedProfile,
  ImportMeta,
  LetterboxdFilmRecord,
  LetterboxdSyncState,
} from "@reelstory/validation";
import type {
  IStorageAdapter,
  StoryProject,
  UserSettings,
} from "./storage-adapter";
import { InMemoryStorageAdapter } from "./inmemory-adapter";

const DB_NAME = "reelstory_db";
const DB_VERSION = 3;
const WRITE_CHUNK_SIZE = 200;

function nextTask(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export class IndexedDbStorageAdapter implements IStorageAdapter {
  private db: IDBDatabase | null = null;
  private fallback: InMemoryStorageAdapter | null = null;

  async init(): Promise<void> {
    if (typeof window === "undefined" || !window.indexedDB) {
      this.fallback = new InMemoryStorageAdapter();
      return this.fallback.init();
    }

    return new Promise((resolve) => {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event: IDBVersionChangeEvent) => {
        const db = (event.target as IDBOpenDBRequest).result;

        if (!db.objectStoreNames.contains("movies")) {
          db.createObjectStore("movies", { keyPath: "id" });
        }

        if (!db.objectStoreNames.contains("activities")) {
          const actStore = db.createObjectStore("activities", {
            keyPath: "id",
          });
          actStore.createIndex("movieId", "movieId", { unique: false });
          actStore.createIndex("watchedDate", "watchedDate", { unique: false });
        }

        if (!db.objectStoreNames.contains("profile")) {
          db.createObjectStore("profile", { keyPath: "id" });
        }

        if (!db.objectStoreNames.contains("settings")) {
          db.createObjectStore("settings", { keyPath: "key" });
        }

        if (!db.objectStoreNames.contains("projects")) {
          db.createObjectStore("projects", { keyPath: "id" });
        }

        if (!db.objectStoreNames.contains("letterboxdFilms")) {
          db.createObjectStore("letterboxdFilms", { keyPath: "key" });
        }

        if (!db.objectStoreNames.contains("importMeta")) {
          db.createObjectStore("importMeta", { keyPath: "id" });
        }

        if (!db.objectStoreNames.contains("syncState")) {
          db.createObjectStore("syncState", { keyPath: "id" });
        }
      };

      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };

      request.onerror = () => {
        console.warn("IndexedDB failed to open, falling back to memory store.");
        this.fallback = new InMemoryStorageAdapter();
        resolve();
      };
    });
  }

  private getStore(
    storeName: string,
    mode: IDBTransactionMode,
  ): IDBObjectStore {
    if (!this.db) {
      throw new Error("Database not initialized. Call init() first.");
    }
    const tx = this.db.transaction(storeName, mode);
    return tx.objectStore(storeName);
  }

  private async putMany(
    storeName: string,
    items: unknown[],
    chunkSize = WRITE_CHUNK_SIZE,
  ): Promise<void> {
    if (this.fallback) return;
    for (let start = 0; start < items.length; start += chunkSize) {
      const chunk = items.slice(start, start + chunkSize);
      await new Promise<void>((resolve, reject) => {
        if (!this.db) {
          reject(new Error("DB not initialized"));
          return;
        }
        const tx = this.db.transaction(storeName, "readwrite");
        const store = tx.objectStore(storeName);
        for (const item of chunk) store.put(item);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      if (start + chunkSize < items.length) await nextTask();
    }
  }

  private async clearStore(storeName: string): Promise<void> {
    if (this.fallback) return;
    await new Promise<void>((resolve, reject) => {
      if (!this.db) {
        resolve();
        return;
      }
      const tx = this.db.transaction(storeName, "readwrite");
      tx.objectStore(storeName).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async saveMovies(movies: Movie[]): Promise<void> {
    if (this.fallback) return this.fallback.saveMovies(movies);

    return new Promise((resolve, reject) => {
      if (!this.db) return reject(new Error("DB not initialized"));
      const tx = this.db.transaction("movies", "readwrite");
      const store = tx.objectStore("movies");

      for (const m of movies) {
        store.put(m);
      }

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async getMovies(): Promise<Movie[]> {
    if (this.fallback) return this.fallback.getMovies();

    return new Promise((resolve, reject) => {
      try {
        const store = this.getStore("movies", "readonly");
        const req = store.getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      } catch (err) {
        reject(err);
      }
    });
  }

  async getMovieById(id: string): Promise<Movie | null> {
    if (this.fallback) return this.fallback.getMovieById(id);

    return new Promise((resolve, reject) => {
      try {
        const store = this.getStore("movies", "readonly");
        const req = store.get(id);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      } catch (err) {
        reject(err);
      }
    });
  }

  async saveActivities(activities: FilmActivity[]): Promise<void> {
    if (this.fallback) return this.fallback.saveActivities(activities);

    return new Promise((resolve, reject) => {
      if (!this.db) return reject(new Error("DB not initialized"));
      const tx = this.db.transaction("activities", "readwrite");
      const store = tx.objectStore("activities");

      for (const act of activities) {
        store.put(act);
      }

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async getActivities(): Promise<FilmActivity[]> {
    if (this.fallback) return this.fallback.getActivities();

    return new Promise((resolve, reject) => {
      try {
        const store = this.getStore("activities", "readonly");
        const req = store.getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      } catch (err) {
        reject(err);
      }
    });
  }

  async getActivitiesByMovieId(movieId: string): Promise<FilmActivity[]> {
    if (this.fallback) return this.fallback.getActivitiesByMovieId(movieId);

    return new Promise((resolve, reject) => {
      try {
        const store = this.getStore("activities", "readonly");
        const index = store.index("movieId");
        const req = index.getAll(movieId);
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      } catch (err) {
        reject(err);
      }
    });
  }

  async saveProfile(profile: ImportedProfile): Promise<void> {
    if (this.fallback) return this.fallback.saveProfile(profile);

    return new Promise((resolve, reject) => {
      try {
        const store = this.getStore("profile", "readwrite");
        const req = store.put(profile);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      } catch (err) {
        reject(err);
      }
    });
  }

  async getProfile(): Promise<ImportedProfile | null> {
    if (this.fallback) return this.fallback.getProfile();

    return new Promise((resolve, reject) => {
      try {
        const store = this.getStore("profile", "readonly");
        const req = store.getAll();
        req.onsuccess = () => {
          const list = req.result || [];
          resolve(list[0] || null);
        };
        req.onerror = () => reject(req.error);
      } catch (err) {
        reject(err);
      }
    });
  }

  async saveSettings(settings: Partial<UserSettings>): Promise<void> {
    if (this.fallback) return this.fallback.saveSettings(settings);

    return new Promise((resolve, reject) => {
      try {
        const current = this.getSettings();
        current.then((curr) => {
          const updated = { ...curr, ...settings };
          const store = this.getStore("settings", "readwrite");
          const req = store.put({ key: "main", ...updated });
          req.onsuccess = () => resolve();
          req.onerror = () => reject(req.error);
        });
      } catch (err) {
        reject(err);
      }
    });
  }

  async getSettings(): Promise<UserSettings> {
    if (this.fallback) return this.fallback.getSettings();

    return new Promise((resolve, reject) => {
      try {
        const store = this.getStore("settings", "readonly");
        const req = store.get("main");
        req.onsuccess = () => {
          if (req.result) {
            const rest = { ...req.result };
            delete rest.key;
            delete rest.tmdbApiKey;
            resolve(rest as UserSettings);
          } else {
            resolve({
              theme: "dark",
              defaultTemplateId: "noir",
            });
          }
        };
        req.onerror = () => reject(req.error);
      } catch (err) {
        reject(err);
      }
    });
  }

  async saveProject(project: StoryProject): Promise<void> {
    if (this.fallback) return this.fallback.saveProject(project);

    return new Promise((resolve, reject) => {
      try {
        const store = this.getStore("projects", "readwrite");
        const request = store.put(project);
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
      } catch (error) {
        reject(error);
      }
    });
  }

  async getProjects(): Promise<StoryProject[]> {
    if (this.fallback) return this.fallback.getProjects();

    return new Promise((resolve, reject) => {
      try {
        const store = this.getStore("projects", "readonly");
        const request = store.getAll();
        request.onsuccess = () => {
          const projects = (request.result || []) as StoryProject[];
          resolve(
            projects.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
          );
        };
        request.onerror = () => reject(request.error);
      } catch (error) {
        reject(error);
      }
    });
  }

  async getProjectById(id: string): Promise<StoryProject | null> {
    if (this.fallback) return this.fallback.getProjectById(id);

    return new Promise((resolve, reject) => {
      try {
        const store = this.getStore("projects", "readonly");
        const request = store.get(id);
        request.onsuccess = () =>
          resolve((request.result as StoryProject | undefined) || null);
        request.onerror = () => reject(request.error);
      } catch (error) {
        reject(error);
      }
    });
  }

  async deleteProject(id: string): Promise<void> {
    if (this.fallback) return this.fallback.deleteProject(id);

    return new Promise((resolve, reject) => {
      try {
        const store = this.getStore("projects", "readwrite");
        const request = store.delete(id);
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
      } catch (error) {
        reject(error);
      }
    });
  }

  async replaceMovies(movies: Movie[]): Promise<void> {
    if (this.fallback) return this.fallback.replaceMovies(movies);
    await this.clearStore("movies");
    await this.putMany("movies", movies);
  }

  async replaceActivities(activities: FilmActivity[]): Promise<void> {
    if (this.fallback) return this.fallback.replaceActivities(activities);
    await this.clearStore("activities");
    await this.putMany("activities", activities);
  }

  async clearProfile(): Promise<void> {
    if (this.fallback) return this.fallback.clearProfile();
    await this.clearStore("profile");
  }

  async saveLetterboxdFilms(films: LetterboxdFilmRecord[]): Promise<void> {
    if (this.fallback) return this.fallback.saveLetterboxdFilms(films);
    await this.putMany("letterboxdFilms", films);
  }

  async replaceLetterboxdFilms(films: LetterboxdFilmRecord[]): Promise<void> {
    if (this.fallback) return this.fallback.replaceLetterboxdFilms(films);
    await this.clearStore("letterboxdFilms");
    await this.putMany("letterboxdFilms", films);
  }

  async saveLetterboxdFilm(film: LetterboxdFilmRecord): Promise<void> {
    if (this.fallback) return this.fallback.saveLetterboxdFilm(film);
    await this.putMany("letterboxdFilms", [film]);
  }

  async getLetterboxdFilms(): Promise<LetterboxdFilmRecord[]> {
    if (this.fallback) return this.fallback.getLetterboxdFilms();

    return new Promise((resolve, reject) => {
      try {
        const store = this.getStore("letterboxdFilms", "readonly");
        const request = store.getAll();
        request.onsuccess = () =>
          resolve((request.result as LetterboxdFilmRecord[] | undefined) ?? []);
        request.onerror = () => reject(request.error);
      } catch (error) {
        reject(error);
      }
    });
  }

  async saveImportMeta(meta: ImportMeta): Promise<void> {
    if (this.fallback) return this.fallback.saveImportMeta(meta);
    await this.putMany("importMeta", [meta]);
  }

  async getImportMeta(): Promise<ImportMeta | null> {
    if (this.fallback) return this.fallback.getImportMeta();

    return new Promise((resolve, reject) => {
      try {
        const store = this.getStore("importMeta", "readonly");
        const request = store.get("letterboxd-import");
        request.onsuccess = () =>
          resolve((request.result as ImportMeta | undefined) ?? null);
        request.onerror = () => reject(request.error);
      } catch (error) {
        reject(error);
      }
    });
  }

  async saveSyncState(state: LetterboxdSyncState): Promise<void> {
    if (this.fallback) return this.fallback.saveSyncState(state);
    await this.putMany("syncState", [state]);
  }

  async getSyncState(): Promise<LetterboxdSyncState | null> {
    if (this.fallback) return this.fallback.getSyncState();

    return new Promise((resolve, reject) => {
      try {
        const store = this.getStore("syncState", "readonly");
        const request = store.get("letterboxd-sync");
        request.onsuccess = () =>
          resolve((request.result as LetterboxdSyncState | undefined) ?? null);
        request.onerror = () => reject(request.error);
      } catch (error) {
        reject(error);
      }
    });
  }

  async clearLetterboxdData(): Promise<void> {
    if (this.fallback) return this.fallback.clearLetterboxdData();
    await this.clearStore("letterboxdFilms");
    await this.clearStore("importMeta");
    await this.clearStore("syncState");
    await this.clearStore("profile");
  }

  async replaceAll(data: BackupData): Promise<void> {
    if (this.fallback) return this.fallback.replaceAll(data);

    return new Promise((resolve, reject) => {
      if (!this.db) return resolve();
      const stores = [
        "movies",
        "activities",
        "profile",
        "projects",
        "letterboxdFilms",
        "importMeta",
        "syncState",
        "settings",
      ];
      const tx = this.db.transaction(stores, "readwrite");
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () =>
        reject(tx.error ?? new Error("Restore transaction aborted."));

      try {
        for (const name of stores) tx.objectStore(name).clear();
        const movies = tx.objectStore("movies");
        for (const movie of data.movies) movies.put(movie);
        const activities = tx.objectStore("activities");
        for (const activity of data.activities) activities.put(activity);
        const letterboxdFilms = tx.objectStore("letterboxdFilms");
        for (const film of data.letterboxdFilms) letterboxdFilms.put(film);
        const projects = tx.objectStore("projects");
        for (const project of data.projects) projects.put(project);
        if (data.profile) tx.objectStore("profile").put(data.profile);
        if (data.importMeta) tx.objectStore("importMeta").put(data.importMeta);
        if (data.syncState) tx.objectStore("syncState").put(data.syncState);
        if (data.settings) {
          tx.objectStore("settings").put({ key: "main", ...data.settings });
        }
      } catch (error) {
        tx.abort();
        reject(error);
      }
    });
  }

  async clearAll(): Promise<void> {
    if (this.fallback) return this.fallback.clearAll();

    return new Promise((resolve, reject) => {
      if (!this.db) return resolve();
      const tx = this.db.transaction(
        [
          "movies",
          "activities",
          "profile",
          "projects",
          "letterboxdFilms",
          "importMeta",
          "syncState",
        ],
        "readwrite",
      );
      tx.objectStore("movies").clear();
      tx.objectStore("activities").clear();
      tx.objectStore("profile").clear();
      tx.objectStore("projects").clear();
      tx.objectStore("letterboxdFilms").clear();
      tx.objectStore("importMeta").clear();
      tx.objectStore("syncState").clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }
}
