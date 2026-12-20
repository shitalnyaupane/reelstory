import type {
  ArtworkOverride,
  FilmActivity,
  LetterboxdFilmRecord,
  Movie,
} from "@reelstory/validation";
import { activityIdForEntryId, movieIdForFilmKey } from "./ids";

export interface DeriveLibraryOptions {
  username?: string | null;
  existingActivities?: FilmActivity[];
  artworkOverrides?: Record<string, ArtworkOverride>;
}

export interface DerivedLibrary {
  movies: Movie[];
  activities: FilmActivity[];
  unmatchedMovieIds: string[];
}

export function deriveLibrary(
  films: LetterboxdFilmRecord[],
  options: DeriveLibraryOptions = {},
): DerivedLibrary {
  const existingActivities = options.existingActivities ?? [];
  const artworkOverrides = options.artworkOverrides ?? {};
  const movies: Movie[] = [];
  const activities: FilmActivity[] = [];
  const unmatchedMovieIds: string[] = [];

  for (const film of films) {
    const movieId = movieIdForFilmKey(film.key);
    const movie: Movie = {
      id: movieId,
      title: film.title,
      releaseYear: film.year ?? undefined,
      tmdbId: film.tmdbId ?? undefined,
      letterboxdUri: film.uri ?? undefined,
      posterPath: film.posterPath,
      backdropPath: film.backdropPath,
      posterUrl: film.posterUrl ?? "",
      genres: [],
    };
    const artworkOverride = artworkOverrides[film.key];
    if (artworkOverride) movie.artworkOverride = artworkOverride;

    movies.push(movie);

    if (!film.tmdbId) unmatchedMovieIds.push(movieId);

    for (const entry of film.entries) {
      const id = activityIdForEntryId(entry.id);
      activities.push({
        id,
        movieId,
        type: entry.reviewText
          ? "review"
          : entry.rating !== null
            ? "rating"
            : "watch",
        watchedDate: entry.watchedDate ?? undefined,
        loggedDate: entry.loggedDate,
        rating: entry.rating ?? undefined,
        reviewText: entry.reviewText ?? undefined,
        isRewatch: entry.rewatch,
        like: film.liked,
        tags: entry.tags,
        source: entry.source === "export" ? "letterboxd_csv" : "letterboxd_rss",
        letterboxdUsername: options.username ?? undefined,
      });
    }
  }

  const derivedIds = new Set(activities.map((activity) => activity.id));
  const keptStudioActivities = existingActivities.filter(
    (activity) => activity.studioReview === true,
  );

  const mergedActivities = activities.map((activity) => {
    const studio = keptStudioActivities.find(
      (candidate) => candidate.id === activity.id,
    );
    return studio ?? activity;
  });

  for (const studio of keptStudioActivities) {
    if (!derivedIds.has(studio.id)) mergedActivities.push(studio);
  }

  movies.sort((a, b) => a.title.localeCompare(b.title));
  mergedActivities.sort((a, b) =>
    (b.watchedDate ?? b.loggedDate).localeCompare(
      a.watchedDate ?? a.loggedDate,
    ),
  );

  return { movies, activities: mergedActivities, unmatchedMovieIds };
}
