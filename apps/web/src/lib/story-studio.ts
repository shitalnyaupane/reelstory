import type { FilmActivity, Movie, ReviewStyle } from "@reelstory/validation";
import type { FilmWithActivity } from "../data/mockFilms";
import { fallbackActivityForMovie } from "./film-activity";
import { withEffectiveArtwork } from "./artwork";

export interface StudioReviewState {
  filmKey: string;
  draft: string;
  preview: string;
  draftStyle: ReviewStyle;
  previewStyle: ReviewStyle;
}

export interface StudioSelection {
  film: FilmWithActivity;
  mode: "single";
}

export function filmKey(film: FilmWithActivity): string {
  return `${film.movie.id}:${film.activity.id}`;
}

export function reviewForFilm(film: FilmWithActivity): string {
  return film.activity.reviewText ?? "";
}

export function reviewStyleForFilm(film: FilmWithActivity): ReviewStyle {
  return film.activity.reviewStyle ?? {};
}

export function hasReviewStyle(style: ReviewStyle | undefined): boolean {
  if (!style) return false;
  return Boolean(
    style.align ||
    style.font ||
    style.color ||
    style.highlight ||
    style.underline ||
    (style.spans && style.spans.length > 0),
  );
}

export function reviewStylesEqual(
  a: ReviewStyle | undefined,
  b: ReviewStyle | undefined,
): boolean {
  return (
    (a?.align ?? null) === (b?.align ?? null) &&
    (a?.font ?? null) === (b?.font ?? null) &&
    (a?.color ?? null) === (b?.color ?? null) &&
    (a?.highlight ?? null) === (b?.highlight ?? null) &&
    Boolean(a?.underline) === Boolean(b?.underline) &&
    JSON.stringify(a?.spans ?? []) === JSON.stringify(b?.spans ?? [])
  );
}

export function isStudioReviewDirty(state: StudioReviewState): boolean {
  return (
    state.draft !== state.preview ||
    !reviewStylesEqual(state.draftStyle, state.previewStyle)
  );
}

export function previewMatchesFilm(
  state: StudioReviewState,
  film: FilmWithActivity,
): boolean {
  return (
    state.preview === reviewForFilm(film) &&
    reviewStylesEqual(state.previewStyle, film.activity.reviewStyle)
  );
}

export function applyReview(
  film: FilmWithActivity,
  review: string,
  style: ReviewStyle = reviewStyleForFilm(film),
): FilmWithActivity {
  const activity: FilmActivity = { ...film.activity, reviewText: review };

  if (hasReviewStyle(style)) {
    activity.reviewStyle = { ...style };
  } else {
    delete activity.reviewStyle;
  }

  return { ...film, activity };
}

export function openStudioReview(film: FilmWithActivity): StudioReviewState {
  const review = reviewForFilm(film);
  const style = reviewStyleForFilm(film);
  return {
    filmKey: filmKey(film),
    draft: review,
    preview: review,
    draftStyle: { ...style },
    previewStyle: { ...style },
  };
}

export function editStudioReview(
  state: StudioReviewState,
  text: string,
): StudioReviewState {
  return { ...state, draft: text };
}

export function editStudioReviewStyle(
  state: StudioReviewState,
  style: ReviewStyle,
): StudioReviewState {
  return { ...state, draftStyle: { ...state.draftStyle, ...style } };
}

export function commitStudioReview(
  state: StudioReviewState,
): StudioReviewState {
  return {
    ...state,
    preview: state.draft,
    previewStyle: { ...state.draftStyle },
  };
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
    activity: latestActivity ?? fallbackActivityForMovie(movie),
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
  const nextActivity: FilmActivity = {
    ...(existing ?? film.activity),
    reviewText: film.activity.reviewText ?? "",
  };

  if (hasReviewStyle(film.activity.reviewStyle)) {
    nextActivity.reviewStyle = { ...film.activity.reviewStyle };
  } else {
    delete nextActivity.reviewStyle;
  }

  if (!existing) return [nextActivity, ...activities];
  return activities.map((activity) =>
    activity.id === nextActivity.id ? nextActivity : activity,
  );
}

export function previewFilmFor(input: {
  film: FilmWithActivity | null;
  mode: "single" | "top4";
  review: StudioReviewState | null;
  profileUsername?: string;
}): FilmWithActivity | null {
  const { film, mode, review, profileUsername } = input;
  if (!film) return null;

  const base =
    mode !== "single" ||
    !review ||
    review.filmKey !== filmKey(film) ||
    previewMatchesFilm(review, film)
      ? film
      : applyReview(film, review.preview, review.previewStyle);

  const withArtwork: FilmWithActivity = {
    ...base,
    movie: withEffectiveArtwork(base.movie),
  };
  if (!profileUsername) return withArtwork;

  const { activity } = withArtwork;
  return {
    ...withArtwork,
    activity: {
      ...activity,
      letterboxdUsername: activity.letterboxdUsername ?? profileUsername,
    },
  };
}
