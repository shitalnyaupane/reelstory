import type {
  BackupData,
  FilmActivity,
  ImportedProfile,
  ImportMeta,
  LetterboxdFilmRecord,
  LetterboxdSyncState,
  Movie,
  StoryDocument,
} from "@reelstory/validation";

export interface StoryProject {
  id: string;
  title: string;
  document: StoryDocument;
  updatedAt: string;
}

export interface UserSettings {
  theme: "dark" | "light";
  defaultTemplateId: string;
  lastBackupAt?: string;
}

export interface IStorageAdapter {
  init(): Promise<void>;
  saveMovies(movies: Movie[]): Promise<void>;
  getMovies(): Promise<Movie[]>;
  getMovieById(id: string): Promise<Movie | null>;
  replaceMovies(movies: Movie[]): Promise<void>;

  saveActivities(activities: FilmActivity[]): Promise<void>;
  getActivities(): Promise<FilmActivity[]>;
  getActivitiesByMovieId(movieId: string): Promise<FilmActivity[]>;
  replaceActivities(activities: FilmActivity[]): Promise<void>;

  saveProfile(profile: ImportedProfile): Promise<void>;
  getProfile(): Promise<ImportedProfile | null>;
  clearProfile(): Promise<void>;

  saveLetterboxdFilms(films: LetterboxdFilmRecord[]): Promise<void>;
  replaceLetterboxdFilms(films: LetterboxdFilmRecord[]): Promise<void>;
  getLetterboxdFilms(): Promise<LetterboxdFilmRecord[]>;
  saveLetterboxdFilm(film: LetterboxdFilmRecord): Promise<void>;

  saveImportMeta(meta: ImportMeta): Promise<void>;
  getImportMeta(): Promise<ImportMeta | null>;

  saveSyncState(state: LetterboxdSyncState): Promise<void>;
  getSyncState(): Promise<LetterboxdSyncState | null>;

  clearLetterboxdData(): Promise<void>;

  saveSettings(settings: Partial<UserSettings>): Promise<void>;
  getSettings(): Promise<UserSettings>;

  saveProject(project: StoryProject): Promise<void>;
  getProjects(): Promise<StoryProject[]>;
  getProjectById(id: string): Promise<StoryProject | null>;
  deleteProject(id: string): Promise<void>;

  replaceAll(data: BackupData): Promise<void>;
  clearAll(): Promise<void>;
}
