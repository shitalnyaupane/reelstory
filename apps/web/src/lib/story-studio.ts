import type { FilmActivity, Movie } from "@reelstory/validation";
import type { FilmWithActivity } from "../data/mockFilms";

export const STUDIO_REVIEW_MAX_LENGTH = 260;

export interface StudioReviewState {
  filmKey: string;
  draft: string;
  preview: string;
}

export interface StudioSelection {
  film: FilmWithActivity;
  mode: "single";
}

export function clampReview(
  text: string,
  maxLength: number = STUDIO_REVIEW_MAX_LENGTH,
): string {
  return text.length > maxLength ? text.slice(0, maxLength) : text;
}

export function filmKey(film: FilmWithActivity): string {
  return `${film.movie.id}:${film.activity.id}`;
}

export function reviewForFilm(film: FilmWithActivity): string {
  return film.activity.reviewText ?? "";
}

export function applyReview(
  film: FilmWithActivity,
  review: string,
): FilmWithActivity {
  return {
    ...film,
    activity: {
      ...film.activity,
      reviewText: clampReview(review),
    },
  };
}

export function openStudioReview(film: FilmWithActivity): StudioReviewState {
  const review = reviewForFilm(film);
  return { filmKey: filmKey(film), draft: review, preview: review };
}

export function editStudioReview(
  state: StudioReviewState,
  text: string,
): StudioReviewState {
  return { ...state, draft: clampReview(text) };
}

export function commitStudioReview(
  state: StudioReviewState,
): StudioReviewState {
  return { ...state, preview: state.draft };
}

export function addMovieToLibrary(
  movies: Movie[],
  movie: Movie,
): { movies: Movie[]; added: boolean } {
  const existing =
    movie.tmdbId === undefined
      ? undefined
      : movies.find((item) => item.tmdbId === movie.tmdbId);

  if (existing) return { movies, added: false };
  return { movies: [movie, ...movies], added: true };
}

export function studioFilmForMovie(
  movie: Movie,
  activities: FilmActivity[],
): FilmWithActivity {
  const latestActivity = activities
    .filter((activity) => activity.movieId === movie.id)
    .sort((a, b) =>
      (b.watchedDate || b.loggedDate).localeCompare(
        a.watchedDate || a.loggedDate,
      ),
    )[0];

  return {
    movie,
    activity: latestActivity ?? {
      id: `act-${movie.id}`,
      movieId: movie.id,
      type: "watch",
      loggedDate: new Date().toISOString(),
      isRewatch: false,
      like: false,
      tags: [],
      source: "manual",
    },
  };
}

export function selectStudioFilmAfterTmdbAdd(
  movies: Movie[],
  addedMovie: Movie,
  activities: FilmActivity[],
): StudioSelection {
  const existing =
    addedMovie.tmdbId === undefined
      ? undefined
      : movies.find((movie) => movie.tmdbId === addedMovie.tmdbId);
  const film = studioFilmForMovie(existing ?? addedMovie, activities);

  return { film, mode: "single" };
}

export function saveReviewForMovie(
  activities: FilmActivity[],
  film: FilmWithActivity,
): FilmActivity[] {
  const existing = activities.find(
    (activity) => activity.id === film.activity.id,
  );
  const nextActivity = {
    ...(existing ?? film.activity),
    reviewText: clampReview(film.activity.reviewText ?? ""),
  };

  if (!existing) return [nextActivity, ...activities];
  return activities.map((activity) =>
    activity.id === nextActivity.id ? nextActivity : activity,
  );
}
