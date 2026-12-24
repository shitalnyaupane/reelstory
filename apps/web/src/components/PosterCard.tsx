import type { FilmWithActivity } from '../data/mockFilms';
import { Clapperboard, Star } from 'lucide-react';
import { moviePosterUrl } from '@reelstory/movie-providers';

interface PosterCardProps {
  item: FilmWithActivity;
  onSelect: (item: FilmWithActivity) => void;
}

export function PosterCard({ item, onSelect }: PosterCardProps) {
  const { movie, activity } = item;
  const posterUrl = moviePosterUrl(movie, 'thumbnail');
  const filmLabel = movie.releaseYear
    ? `${movie.title} (${movie.releaseYear})`
    : movie.title;

  return (
    <article className="min-w-0">
      <button
        type="button"
        onClick={() => onSelect(item)}
        aria-label={`Create a story for ${filmLabel}`}
        className="group flex w-full flex-col text-left focus-visible:outline-2 focus-visible:outline-accent-text"
      >
        <span className="poster-frame relative block aspect-[2/3] w-full overflow-hidden rounded-sm bg-surface transition-transform duration-300 ease-out group-hover:-translate-y-1">
          {posterUrl ? (
            <img
              src={posterUrl}
              alt=""
              width={600}
              height={900}
              className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
              loading="lazy"
            />
          ) : (
            <span className="flex h-full items-center justify-center px-3 text-center text-xs text-muted">
              Poster unavailable
            </span>
          )}

          <span
            aria-hidden="true"
            className="absolute inset-0 flex items-end bg-gradient-to-t from-black/80 via-black/20 to-transparent p-3 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          >
            <span className="flex items-center gap-1.5 text-xs font-medium text-accent-text">
              <Clapperboard className="h-3.5 w-3.5" />
              <span>Make a story</span>
            </span>
          </span>
        </span>

        <span className="mt-3 flex min-w-0 flex-col gap-1">
          <span className="truncate font-display text-xl leading-tight text-text transition-colors group-hover:text-accent-text">
            {movie.title}
          </span>
          <span className="flex items-center justify-between gap-2 font-mono text-[11px] text-muted">
            <span>{movie.releaseYear ?? 'Year unavailable'}</span>
            {activity.rating && (
              <span className="flex items-center gap-1 text-accent-text">
                <Star className="h-3 w-3 fill-accent-text" aria-hidden="true" />
                <span>{activity.rating.toFixed(1)}</span>
              </span>
            )}
          </span>
        </span>
      </button>
    </article>
  );
}
