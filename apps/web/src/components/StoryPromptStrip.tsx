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
      className="w-full bg-surface border border-line rounded-md p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all duration-300 hover:border-line/80 shadow-level0"
    >
      <div className="flex items-center gap-4 min-w-0">
        <div className="relative w-14 h-20 rounded-sm overflow-hidden bg-elev border border-white/10 shrink-0 shadow-sm">
          {posterUrl ? (
            <img
              src={posterUrl}
              alt={`Poster for ${movie.title}${movie.releaseYear ? ` (${movie.releaseYear})` : ''}`}
              width={56}
              height={80}
              className="w-full h-full object-cover"
            />
          ) : (
            <span className="flex h-full items-center justify-center px-1 text-center text-[9px] text-muted">
              No poster
            </span>
          )}
        </div>

        <div className="flex flex-col min-w-0">
          <span className="font-body text-xs tracking-eyebrow uppercase text-accent font-medium mb-1">
            {dateLabel}
          </span>
          <div className="flex items-baseline gap-2 flex-wrap">
            <h3 className="font-display text-xl sm:text-2xl font-semibold text-text truncate">
              {movie.title}
            </h3>
            <span className="font-mono text-xs text-muted tracking-wide">
              {movie.releaseYear ?? 'Year unavailable'}
              {movie.director ? ` • ${movie.director}` : ''}
            </span>
          </div>
          {activity.rating && (
            <div className="flex items-center gap-1.5 mt-1" aria-label={`Rating: ${activity.rating} out of 5 stars`}>
              <div className="flex text-accent" aria-hidden="true">
                {[...Array(5)].map((_, i) => (
                  <Star
                    key={i}
                    className={`w-3.5 h-3.5 ${
                      i < Math.floor(activity.rating!)
                        ? 'fill-accent text-accent'
                        : i < activity.rating!
                        ? 'fill-accent/50 text-accent'
                        : 'text-muted/30'
                    }`}
                  />
                ))}
              </div>
              <span className="font-mono text-xs text-accent font-medium">
                {activity.rating.toFixed(1)}
              </span>
              {activity.reviewText && (
                <span className="text-muted text-xs truncate max-w-[280px] sm:max-w-md hidden md:inline ml-2 italic">
                  &ldquo;{activity.reviewText}&rdquo;
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="sm:self-center shrink-0">
        <button
          onClick={() => onCreateStory(item)}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-pill bg-accent hover:bg-accent-hover text-on-accent font-body font-semibold text-sm transition-all duration-200 shadow-accent focus-visible:outline-2 focus-visible:outline-accent active:scale-[0.98]"
        >
          <Clapperboard className="w-4 h-4" aria-hidden="true" />
          <span>Turn into Story</span>
        </button>
      </div>
    </section>
  );
}
