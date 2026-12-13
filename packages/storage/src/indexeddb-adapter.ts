import type {
  Movie,
  FilmActivity,
  ImportedProfile,
} from "@reelstory/validation";
import type {
  IStorageAdapter,
  StoryProject,
  UserSettings,
} from "./storage-adapter";
import { InMemoryStorageAdapter } from "./inmemory-adapter";

const DB_NAME = "reelstory_db";
const DB_VERSION = 2;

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

  async clearAll(): Promise<void> {
    if (this.fallback) return this.fallback.clearAll();

    return new Promise((resolve, reject) => {
      if (!this.db) return resolve();
      const tx = this.db.transaction(
        ["movies", "activities", "profile", "projects"],
        "readwrite",
      );
      tx.objectStore("movies").clear();
      tx.objectStore("activities").clear();
      tx.objectStore("profile").clear();
      tx.objectStore("projects").clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }
}
