import type { FilmWithActivity } from '../data/mockFilms';
import { Clapperboard, Star } from 'lucide-react';
import { moviePosterUrl } from '@reelstory/movie-providers';

interface StoryPromptStripProps {
  item: FilmWithActivity;
  onCreateStory: (item: FilmWithActivity) => void;
}

export function StoryPromptStrip({ item, onCreateStory }: StoryPromptStripProps) {
  const { movie, activity } = item;
  const posterUrl = moviePosterUrl(movie, 'thumbnail');
  const loggedDate = activity.watchedDate || activity.loggedDate.slice(0, 10);
  const parsedDate = new Date(`${loggedDate}T00:00:00Z`);
  const dateLabel = Number.isNaN(parsedDate.getTime())
    ? 'Latest diary entry'
    : `Watched ${new Intl.DateTimeFormat('en', {
        dateStyle: 'medium',
        timeZone: 'UTC',
      }).format(parsedDate)}`;

  return (
    <section
      aria-label="Latest watch story prompt"
      className="flex flex-col gap-5 border-b border-line pb-8 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex min-w-0 items-center gap-5">
        <div className="relative h-24 w-16 shrink-0 overflow-hidden rounded-sm border border-rule bg-elev">
          {posterUrl ? (
            <img
              src={posterUrl}
              alt={`Poster for ${movie.title}${movie.releaseYear ? ` (${movie.releaseYear})` : ''}`}
              width={64}
              height={96}
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="flex h-full items-center justify-center px-1 text-center text-[9px] text-muted">
              No poster
            </span>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-xs text-muted">{dateLabel}</span>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h3 className="truncate font-display text-2xl font-medium leading-tight text-text sm:text-3xl">
              {movie.title}
            </h3>
            <span className="font-mono text-[11px] text-muted">
              {movie.releaseYear ?? 'Year unavailable'}
            </span>
            {movie.director && (
              <span className="text-xs text-muted">{movie.director}</span>
            )}
          </div>
          {activity.rating && (
            <div
              className="flex items-center gap-1.5"
              aria-label={`Rating: ${activity.rating} out of 5 stars`}
            >
              <div className="flex text-accent" aria-hidden="true">
                {[...Array(5)].map((_, i) => (
                  <Star
                    key={i}
                    className={`h-3.5 w-3.5 ${
                      i < Math.floor(activity.rating!)
                        ? 'fill-accent text-accent'
                        : i < activity.rating!
                          ? 'fill-accent/50 text-accent'
                          : 'text-muted/30'
                    }`}
                  />
                ))}
              </div>
              <span className="font-mono text-[11px] font-medium text-accent">
                {activity.rating.toFixed(1)}
              </span>
              {activity.reviewText && (
                <span className="ml-2 hidden max-w-[280px] truncate text-xs text-muted md:inline sm:max-w-md">
                  &ldquo;{activity.reviewText}&rdquo;
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="shrink-0 sm:self-center">
        <button
          type="button"
          onClick={() => onCreateStory(item)}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-pill bg-accent px-6 text-sm font-semibold text-on-accent shadow-accent transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-accent sm:w-auto"
        >
          <Clapperboard className="h-4 w-4" aria-hidden="true" />
          <span>Turn into story</span>
        </button>
      </div>
    </section>
  );
}
