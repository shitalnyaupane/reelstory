import type { FilmActivity, Movie } from "@reelstory/validation";

export function fallbackActivityForMovie(movie: Movie): FilmActivity {
  return {
    id: `act-${movie.id}`,
    movieId: movie.id,
    type: "watch",
    loggedDate: new Date().toISOString(),
    isRewatch: false,
    like: false,
    tags: [],
    source: "manual",
  };
}
