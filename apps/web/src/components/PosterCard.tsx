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
    <article>
      <button
        type="button"
        onClick={() => onSelect(item)}
        aria-label={`Create a story for ${filmLabel}`}
        className="group relative flex w-full flex-col rounded-sm text-left focus-visible:outline-2 focus-visible:outline-accent"
      >
        <span className="relative block aspect-[2/3] w-full overflow-hidden rounded-sm border border-white/10 bg-surface shadow-level0 transition-all duration-300 ease-out group-hover:-translate-y-1.5 group-hover:shadow-level1">
          {posterUrl ? (
            <img
              src={posterUrl}
              alt=""
              width={600}
              height={900}
              className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
              loading="lazy"
            />
          ) : (
            <span className="flex h-full items-center justify-center px-3 text-center text-xs text-muted">
              Poster unavailable
            </span>
          )}

          <span className="pointer-events-none absolute inset-0 rounded-sm ring-1 ring-inset ring-white/10" />

          <span
            aria-hidden="true"
            className="absolute inset-0 flex items-end bg-gradient-to-t from-bg/95 via-bg/40 to-transparent p-3 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          >
            <span className="flex items-center gap-1.5 font-body text-xs font-semibold uppercase tracking-wider text-accent">
              <Clapperboard className="h-3.5 w-3.5" />
              <span>Create story</span>
            </span>
          </span>
        </span>

        <span className="mt-2.5 flex flex-col gap-0.5">
          <span className="truncate font-body text-sm font-medium text-text transition-colors group-hover:text-accent">
            {movie.title}
          </span>
          <span className="flex items-center justify-between font-mono text-xs text-muted">
            <span>{movie.releaseYear ?? 'Year unavailable'}</span>
            {activity.rating && (
              <span className="flex items-center gap-1 font-medium text-accent">
                <Star className="h-3 w-3 fill-accent" aria-hidden="true" />
                <span>{activity.rating.toFixed(1)}</span>
              </span>
            )}
          </span>
        </span>
      </button>
    </article>
  );
}
