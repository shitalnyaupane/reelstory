import {
  IMPORT_SCHEMA_VERSION,
  type ArtworkOverride,
  type FilmActivity,
  type ImportedProfile,
  type ImportMeta,
  type LetterboxdExportProfile,
  type LetterboxdFilmRecord,
  type LetterboxdImportCounts,
  type LetterboxdSyncState,
  type Movie,
} from "@reelstory/validation";
import type { IStorageAdapter } from "@reelstory/storage";
import type { LetterboxdExportResult } from "@reelstory/profile-import";
import { hasReviewStyle } from "./story-studio";
import { TmdbClient } from "@reelstory/movie-providers";
import {
  countUnmatchedFilms,
  deriveLibrary,
  isImportedActivityId,
  isImportedMovieId,
  mergeFilmRecords,
  movieIdForFilmKey,
  resolvePendingTmdbMatches,
  summarizeFilms,
} from "@reelstory/profile-import";

export const PROFILE_ID = "letterboxd-profile";

export const EMPTY_COUNTS: LetterboxdImportCounts = {
  films: 0,
  watched: 0,
  diaryEntries: 0,
  reviews: 0,
  likes: 0,
};

export function emptyImportMeta(
  now = new Date().toISOString(),
  legacyMigratedAt: string | null = null,
): ImportMeta {
  return {
    id: "letterboxd-import",
    schemaVersion: IMPORT_SCHEMA_VERSION,
    importedAt: null,
    source: null,
    counts: EMPTY_COUNTS,
    unmatchedCount: 0,
    warnings: [],
    legacyMigratedAt,
  };
}

export function profileFromExport(
  profile: LetterboxdExportProfile,
  now = new Date().toISOString(),
): ImportedProfile {
  return {
    id: PROFILE_ID,
    username: profile.username,
    ...(profile.displayName ? { displayName: profile.displayName } : {}),
    letterboxdUrl: `https://letterboxd.com/${profile.username}/`,
    streakCount: 0,
    yearFilmCount: 0,
    totalLogged: 0,
    lastSyncedAt: now,
  };
}

export function profileFromUsername(
  username: string,
  existing: ImportedProfile | null,
  now = new Date().toISOString(),
  displayName?: string | null,
): ImportedProfile {
  const name = displayName ?? existing?.displayName;
  return {
    id: PROFILE_ID,
    username,
    ...(name ? { displayName: name } : {}),
    ...(existing?.avatarUrl ? { avatarUrl: existing.avatarUrl } : {}),
    letterboxdUrl: `https://letterboxd.com/${username}/`,
    streakCount: 0,
    yearFilmCount: 0,
    totalLogged: existing?.totalLogged ?? 0,
    lastSyncedAt: now,
  };
}

export interface LegacyMigrationPlan {
  hasLegacyData: boolean;
  movies: Movie[];
  activities: FilmActivity[];
  removedMovies: number;
  removedActivities: number;
  removedProfile: boolean;
}

function isStudioOwnedActivity(activity: FilmActivity): boolean {
  return (
    activity.studioReview === true ||
    hasReviewStyle(activity.reviewStyle) ||
    activity.source === "manual" ||
    activity.source === "tmdb"
  );
}

export function planLegacyMigration(
  movies: Movie[],
  activities: FilmActivity[],
  profile: ImportedProfile | null,
): LegacyMigrationPlan {
  const keptActivities = activities.filter(isStudioOwnedActivity);
  const keptActivityMovieIds = new Set(
    keptActivities.map((activity) => activity.movieId),
  );
  const importedMovieIds = new Set(
    activities
      .filter(
        (activity) =>
          activity.source === "letterboxd_csv" ||
          activity.source === "letterboxd_rss" ||
          activity.source === "letterboxd_api",
      )
      .map((activity) => activity.movieId),
  );

  const keptMovies = movies.filter(
    (movie) =>
      keptActivityMovieIds.has(movie.id) ||
      (movie.tmdbId !== undefined && !importedMovieIds.has(movie.id)),
  );
  const keptMovieIds = new Set(keptMovies.map((movie) => movie.id));
  const finalActivities = keptActivities.filter((activity) =>
    keptMovieIds.has(activity.movieId),
  );

  return {
    hasLegacyData:
      movies.length > 0 || activities.length > 0 || profile !== null,
    movies: keptMovies,
    activities: finalActivities,
    removedMovies: movies.length - keptMovies.length,
    removedActivities: activities.length - finalActivities.length,
    removedProfile: profile !== null,
  };
}

export interface MigrationOutcome {
  notice: string | null;
}

export async function migrateLegacyImportData(
  storage: IStorageAdapter,
): Promise<MigrationOutcome> {
  const meta = await storage.getImportMeta();
  if (meta) return { notice: null };

  const [movies, activities, profile] = await Promise.all([
    storage.getMovies(),
    storage.getActivities(),
    storage.getProfile(),
  ]);
  const plan = planLegacyMigration(movies, activities, profile);
  if (!plan.hasLegacyData) return { notice: null };

  await storage.replaceMovies(plan.movies);
  await storage.replaceActivities(plan.activities);
  if (profile) await storage.clearProfile();
  await storage.saveImportMeta(emptyImportMeta());

  if (
    plan.removedMovies === 0 &&
    plan.removedActivities === 0 &&
    !plan.removedProfile
  ) {
    return { notice: null };
  }

  return {
    notice:
      "Imported Letterboxd data was stored in an older format and was reset once. Import your data export to restore your history. Manually added films and Studio reviews were kept.",
  };
}

export interface ImportLibraryState {
  movies: Movie[];
  activities: FilmActivity[];
}

function artworkOverridesFor(
  films: LetterboxdFilmRecord[],
  movies: Movie[],
): Record<string, ArtworkOverride> {
  const byId = new Map(movies.map((movie) => [movie.id, movie]));
  const overrides: Record<string, ArtworkOverride> = {};
  for (const film of films) {
    const current = byId.get(movieIdForFilmKey(film.key));
    if (current?.artworkOverride) overrides[film.key] = current.artworkOverride;
  }
  return overrides;
}

export function rederiveLibrary(
  films: LetterboxdFilmRecord[],
  current: ImportLibraryState,
  username: string | null,
): ImportLibraryState {
  const manualMovies = current.movies.filter(
    (movie) => !isImportedMovieId(movie.id),
  );
  const preservedActivities = current.activities.filter(
    (activity) =>
      activity.studioReview === true || !isImportedActivityId(activity.id),
  );

  const overrides = artworkOverridesFor(films, current.movies);

  const derived = deriveLibrary(films, {
    username,
    existingActivities: preservedActivities,
    artworkOverrides: overrides,
  });

  return {
    movies: [...manualMovies, ...derived.movies],
    activities: derived.activities,
  };
}

export interface ExportImportOutcome {
  films: LetterboxdFilmRecord[];
  meta: ImportMeta;
  profile: ImportedProfile | null;
  library: ImportLibraryState;
}

export async function applyExportImport(
  storage: IStorageAdapter,
  result: LetterboxdExportResult,
  current: ImportLibraryState & {
    films: LetterboxdFilmRecord[];
    profile: ImportedProfile | null;
  },
  sourceName: string,
  options: { authoritative?: boolean } = {},
): Promise<ExportImportOutcome> {
  const now = new Date().toISOString();
  const merged = mergeFilmRecords(current.films, result.films, "export");
  const films = options.authoritative
    ? selectAuthoritativeFilms(merged.films, result.films, current.activities)
    : merged.films;

  if (options.authoritative) {
    await storage.replaceLetterboxdFilms(films);
  } else {
    await storage.saveLetterboxdFilms(films);
  }

  const profile = result.profile
    ? profileFromExport(result.profile, now)
    : current.profile;
  if (profile) {
    profile.totalLogged = merged.stats.total;
    await storage.saveProfile(profile);
  }

  const meta: ImportMeta = {
    id: "letterboxd-import",
    schemaVersion: IMPORT_SCHEMA_VERSION,
    importedAt: now,
    source: sourceName,
    counts: result.counts,
    unmatchedCount: countUnmatchedFilms(films),
    warnings: result.warnings,
    legacyMigratedAt: null,
  };
  await storage.saveImportMeta(meta);

  const library = rederiveLibrary(films, current, profile?.username ?? null);
  await storage.replaceMovies(library.movies);
  await storage.replaceActivities(library.activities);

  return { films, meta, profile, library };
}

export function selectAuthoritativeFilms(
  merged: LetterboxdFilmRecord[],
  incoming: LetterboxdFilmRecord[],
  activities: FilmActivity[],
): LetterboxdFilmRecord[] {
  const incomingKeys = new Set(incoming.map((film) => film.key));
  const studioMovieIds = new Set(
    activities
      .filter((activity) => activity.studioReview === true)
      .map((activity) => activity.movieId),
  );
  const newestExportDate = incoming
    .flatMap((film) => film.entries.map((entry) => entry.watchedDate ?? ""))
    .reduce((max, date) => (date > max ? date : max), "");

  return merged.filter(
    (film) =>
      incomingKeys.has(film.key) ||
      studioMovieIds.has(movieIdForFilmKey(film.key)) ||
      film.entries.some(
        (entry) =>
          entry.source === "rss" &&
          (entry.watchedDate ?? "") > newestExportDate,
      ),
  );
}

export interface RssSyncOutcome {
  films: LetterboxdFilmRecord[];
  syncState: LetterboxdSyncState;
  profile: ImportedProfile;
  library: ImportLibraryState;
  added: number;
  updated: number;
}

export async function applyRssSync(
  storage: IStorageAdapter,
  incoming: LetterboxdFilmRecord[],
  username: string,
  current: ImportLibraryState & {
    films: LetterboxdFilmRecord[];
    profile: ImportedProfile | null;
  },
  displayName?: string | null,
): Promise<RssSyncOutcome> {
  const now = new Date().toISOString();
  const merged = mergeFilmRecords(current.films, incoming, "rss");
  await storage.saveLetterboxdFilms(merged.films);

  const profile = profileFromUsername(
    username,
    current.profile,
    now,
    displayName,
  );
  profile.totalLogged = merged.stats.total;
  await storage.saveProfile(profile);

  const syncState: LetterboxdSyncState = {
    id: "letterboxd-sync",
    username,
    lastSyncedAt: now,
    lastAttemptAt: now,
    lastResult: {
      added: merged.stats.added,
      updated: merged.stats.updated,
      total: merged.stats.total,
      error: null,
    },
  };
  await storage.saveSyncState(syncState);

  const library = rederiveLibrary(merged.films, current, username);
  await storage.replaceMovies(library.movies);
  await storage.replaceActivities(library.activities);

  return {
    films: merged.films,
    syncState,
    profile,
    library,
    added: merged.stats.added,
    updated: merged.stats.updated,
  };
}

export async function recordSyncFailure(
  storage: IStorageAdapter,
  username: string,
  message: string,
): Promise<LetterboxdSyncState> {
  const now = new Date().toISOString();
  const previous = await storage.getSyncState();
  const syncState: LetterboxdSyncState = {
    id: "letterboxd-sync",
    username,
    lastSyncedAt: previous?.lastSyncedAt ?? null,
    lastAttemptAt: now,
    lastResult: {
      added: 0,
      updated: 0,
      total: previous?.lastResult?.total ?? 0,
      error: message,
    },
  };
  await storage.saveSyncState(syncState);
  return syncState;
}

export interface ClearPlan {
  movies: Movie[];
  activities: FilmActivity[];
  counts: {
    films: number;
    diaryEntries: number;
    reviews: number;
    likes: number;
    tmdbMatches: number;
  };
  hasProfile: boolean;
}

export function planClearImportedData(
  movies: Movie[],
  activities: FilmActivity[],
  films: LetterboxdFilmRecord[],
  profile: ImportedProfile | null,
): ClearPlan {
  const keptStudioActivities = activities.filter(
    (activity) => activity.studioReview === true,
  );
  const keptStudioMovieIds = new Set(
    keptStudioActivities.map((activity) => activity.movieId),
  );
  const keptMovies = movies.filter(
    (movie) => !isImportedMovieId(movie.id) || keptStudioMovieIds.has(movie.id),
  );
  const keptMovieIds = new Set(keptMovies.map((movie) => movie.id));
  const keptActivities = activities.filter(
    (activity) =>
      !isImportedActivityId(activity.id) ||
      (activity.studioReview === true && keptMovieIds.has(activity.movieId)),
  );

  const summary = summarizeFilms(films);
  return {
    movies: keptMovies,
    activities: keptActivities,
    counts: {
      films: summary.films,
      diaryEntries: summary.diaryEntries,
      reviews: summary.reviews,
      likes: summary.likes,
      tmdbMatches: films.filter((film) => film.tmdbId !== null).length,
    },
    hasProfile: profile !== null,
  };
}

export async function clearImportedData(
  storage: IStorageAdapter,
  current: ImportLibraryState & {
    films: LetterboxdFilmRecord[];
    profile: ImportedProfile | null;
  },
): Promise<ClearPlan> {
  const plan = planClearImportedData(
    current.movies,
    current.activities,
    current.films,
    current.profile,
  );
  await storage.replaceMovies(plan.movies);
  await storage.replaceActivities(plan.activities);
  await storage.clearLetterboxdData();
  await storage.saveImportMeta(
    emptyImportMeta(new Date().toISOString(), new Date().toISOString()),
  );
  return plan;
}

export interface MatchQueueCallbacks {
  onMatch?: (film: LetterboxdFilmRecord) => void;
  onProgress?: (done: number, total: number) => void;
  signal?: AbortSignal;
}

export async function resolveFilmMatches(
  storage: IStorageAdapter,
  films: LetterboxdFilmRecord[],
  callbacks: MatchQueueCallbacks = {},
): Promise<{
  matched: number;
  notFound: number;
  failed: number;
  cancelled: boolean;
}> {
  const client = new TmdbClient();
  const pending = films.filter(
    (film) => film.tmdbId === null && film.matchStatus === "pending",
  );
  if (pending.length === 0) {
    return { matched: 0, notFound: 0, failed: 0, cancelled: false };
  }

  return resolvePendingTmdbMatches(
    pending.map((film) => ({
      key: film.key,
      title: film.title,
      year: film.year,
    })),
    {
      signal: callbacks.signal,
      concurrency: 4,
      onProgress: callbacks.onProgress,
      search: async (film) => {
        const response = await client.searchMovies({
          query: film.title,
          page: 1,
          ...(film.year ? { year: film.year } : {}),
        });
        return response.results.map((candidate) => ({
          tmdbId: candidate.tmdbId,
          title: candidate.title,
          releaseYear: candidate.releaseYear,
          posterPath: candidate.posterPath,
          backdropPath: candidate.backdropPath,
        }));
      },
      saveMatch: async (key, match) => {
        if (callbacks.signal?.aborted) return;
        const film = films.find((candidate) => candidate.key === key);
        if (!film) return;
        const next: LetterboxdFilmRecord = {
          ...film,
          tmdbId: match.tmdbId,
          posterPath: match.posterPath,
          backdropPath: match.backdropPath,
          matchStatus: "matched",
          matchedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        await storage.saveLetterboxdFilm(next);
        callbacks.onMatch?.(next);
      },
      saveMiss: async (key) => {
        if (callbacks.signal?.aborted) return;
        const film = films.find((candidate) => candidate.key === key);
        if (!film) return;
        const next: LetterboxdFilmRecord = {
          ...film,
          matchStatus: "not_found",
          matchedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        await storage.saveLetterboxdFilm(next);
        callbacks.onMatch?.(next);
      },
    },
  );
}
