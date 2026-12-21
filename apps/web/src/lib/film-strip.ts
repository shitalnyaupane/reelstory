import type { FilmActivity, Movie } from "@reelstory/validation";
import type { FilmWithActivity } from "../data/mockFilms";
import { studioFilmForMovie } from "./story-studio";

export function orderStripFilms(
  movies: Movie[],
  activities: FilmActivity[],
  limit = 12,
): FilmWithActivity[] {
  const dateOf = (item: FilmWithActivity) =>
    item.activity.watchedDate || item.activity.loggedDate;

  return movies
    .map((movie) => studioFilmForMovie(movie, activities))
    .sort((a, b) => dateOf(b).localeCompare(dateOf(a)))
    .slice(0, limit);
}
