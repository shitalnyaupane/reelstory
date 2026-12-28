import type { Movie, FilmActivity } from '@reelstory/validation';

export interface FilmWithActivity {
  movie: Movie;
  activity: FilmActivity;
}
