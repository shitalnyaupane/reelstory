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

export class InMemoryStorageAdapter implements IStorageAdapter {
  private movies = new Map<string, Movie>();
  private activities = new Map<string, FilmActivity>();
  private projects = new Map<string, StoryProject>();
  private profile: ImportedProfile | null = null;
  private letterboxdFilms = new Map<string, LetterboxdFilmRecord>();
  private importMeta: ImportMeta | null = null;
  private syncState: LetterboxdSyncState | null = null;
  private settings: UserSettings = {
    theme: "dark",
    defaultTemplateId: "noir",
  };

  async init(): Promise<void> {}

  async saveMovies(movies: Movie[]): Promise<void> {
    movies.forEach((m) => this.movies.set(m.id, m));
  }

  async getMovies(): Promise<Movie[]> {
    return Array.from(this.movies.values());
  }

  async getMovieById(id: string): Promise<Movie | null> {
    return this.movies.get(id) || null;
  }

  async replaceMovies(movies: Movie[]): Promise<void> {
    this.movies.clear();
    await this.saveMovies(movies);
  }

  async saveActivities(activities: FilmActivity[]): Promise<void> {
    activities.forEach((a) => this.activities.set(a.id, a));
  }

  async getActivities(): Promise<FilmActivity[]> {
    return Array.from(this.activities.values());
  }

  async getActivitiesByMovieId(movieId: string): Promise<FilmActivity[]> {
    return Array.from(this.activities.values()).filter(
      (a) => a.movieId === movieId,
    );
  }

  async replaceActivities(activities: FilmActivity[]): Promise<void> {
    this.activities.clear();
    await this.saveActivities(activities);
  }

  async saveProfile(profile: ImportedProfile): Promise<void> {
    this.profile = profile;
  }

  async getProfile(): Promise<ImportedProfile | null> {
    return this.profile;
  }

  async clearProfile(): Promise<void> {
    this.profile = null;
  }

  async replaceAll(data: BackupData): Promise<void> {
    const movies = new Map(data.movies.map((movie) => [movie.id, movie]));
    const activities = new Map(
      data.activities.map((activity) => [activity.id, activity]),
    );
    const letterboxdFilms = new Map(
      data.letterboxdFilms.map((film) => [film.key, film]),
    );
    const projects = new Map(
      data.projects.map((project) => [project.id, project]),
    );
    const settings: UserSettings = data.settings
      ? { ...data.settings }
      : { theme: "dark", defaultTemplateId: "noir" };

    this.movies = movies;
    this.activities = activities;
    this.letterboxdFilms = letterboxdFilms;
    this.projects = projects;
    this.profile = data.profile;
    this.importMeta = data.importMeta;
    this.syncState = data.syncState;
    this.settings = settings;
  }

  async saveLetterboxdFilms(films: LetterboxdFilmRecord[]): Promise<void> {
    films.forEach((film) => this.letterboxdFilms.set(film.key, film));
  }

  async replaceLetterboxdFilms(films: LetterboxdFilmRecord[]): Promise<void> {
    this.letterboxdFilms.clear();
    await this.saveLetterboxdFilms(films);
  }

  async saveLetterboxdFilm(film: LetterboxdFilmRecord): Promise<void> {
    this.letterboxdFilms.set(film.key, film);
  }

  async getLetterboxdFilms(): Promise<LetterboxdFilmRecord[]> {
    return Array.from(this.letterboxdFilms.values());
  }

  async saveImportMeta(meta: ImportMeta): Promise<void> {
    this.importMeta = meta;
  }

  async getImportMeta(): Promise<ImportMeta | null> {
    return this.importMeta;
  }

  async saveSyncState(state: LetterboxdSyncState): Promise<void> {
    this.syncState = state;
  }

  async getSyncState(): Promise<LetterboxdSyncState | null> {
    return this.syncState;
  }

  async clearLetterboxdData(): Promise<void> {
    this.letterboxdFilms.clear();
    this.importMeta = null;
    this.syncState = null;
    this.profile = null;
  }

  async saveSettings(settings: Partial<UserSettings>): Promise<void> {
    this.settings = { ...this.settings, ...settings };
  }

  async getSettings(): Promise<UserSettings> {
    return { ...this.settings };
  }

  async saveProject(project: StoryProject): Promise<void> {
    this.projects.set(project.id, project);
  }

  async getProjects(): Promise<StoryProject[]> {
    return Array.from(this.projects.values()).sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt),
    );
  }

  async getProjectById(id: string): Promise<StoryProject | null> {
    return this.projects.get(id) || null;
  }

  async deleteProject(id: string): Promise<void> {
    this.projects.delete(id);
  }

  async clearAll(): Promise<void> {
    this.movies.clear();
    this.activities.clear();
    this.projects.clear();
    this.profile = null;
    this.letterboxdFilms.clear();
    this.importMeta = null;
    this.syncState = null;
  }
}
