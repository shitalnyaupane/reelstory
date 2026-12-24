'use client';

import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from 'react';
import { Clapperboard, Loader2, Search, UserRound } from 'lucide-react';
import { TmdbClient } from '@reelstory/api-client';
import { tmdbPosterImageUrl } from '@reelstory/movie-providers';
import type { TmdbMovie } from '@reelstory/validation';
import { classifyHomeSearch } from '@/lib/home-search';

interface HomeSearchProps {
  onSelectMovie: (movie: TmdbMovie) => Promise<void>;
  onImportProfile: (username?: string) => void;
  onOpenLink: (raw: string) => void;
  busy?: boolean;
}

export function HomeSearch({
  onSelectMovie,
  onImportProfile,
  onOpenLink,
  busy = false,
}: HomeSearchProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<TmdbMovie[]>([]);
  const [state, setState] = useState<'idle' | 'loading' | 'ready' | 'error'>(
    'idle'
  );
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [selectingId, setSelectingId] = useState<number | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const tmdbClient = useMemo(() => new TmdbClient(), []);
  const classification = useMemo(() => classifyHomeSearch(query), [query]);

  useEffect(() => {
    setFormError(null);
    if (
      classification?.kind !== 'films' ||
      classification.query.length < 2
    ) {
      setResults([]);
      setError(null);
      setState('idle');
      return;
    }

    const controller = new AbortController();
    setResults([]);
    setError(null);
    setState('loading');
    const timeoutId = window.setTimeout(() => {
      tmdbClient
        .searchMovies(
          { query: classification.query, page: 1 },
          controller.signal
        )
        .then((response) => {
          if (controller.signal.aborted) return;
          setResults(response.results.slice(0, 8));
          setState('ready');
        })
        .catch((searchError: unknown) => {
          if (controller.signal.aborted) return;
          setResults([]);
          setError(
            searchError instanceof Error
              ? searchError.message
              : 'Film search failed. Try again.'
          );
          setState('error');
        });
    }, 300);

    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [classification, retryKey, tmdbClient]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const route = classifyHomeSearch(query);
    if (!route) {
      setFormError('Enter a film title or a Letterboxd link or profile.');
      return;
    }
    if (route.kind === 'profile') {
      setFormError(null);
      onImportProfile(route.username);
      return;
    }
    if (route.kind === 'message') {
      setFormError(route.message);
      return;
    }
    if (route.kind === 'link') {
      setFormError(null);
      onOpenLink(route.raw);
      return;
    }
    if (route.query.length < 2) {
      setFormError('Type at least 2 characters to search films.');
      return;
    }
    setFormError(null);
    if (state === 'error') setRetryKey((key) => key + 1);
  };

  const handleImportClick = () => {
    const route = classifyHomeSearch(query);
    onImportProfile(route?.kind === 'profile' ? route.username : undefined);
  };

  const handleSelectMovie = async (movie: TmdbMovie) => {
    setSelectingId(movie.tmdbId);
    setFormError(null);
    try {
      await onSelectMovie(movie);
      setQuery('');
      setResults([]);
      setState('idle');
    } catch (selectError) {
      setFormError(
        selectError instanceof Error
          ? selectError.message
          : 'Could not load that film into the Studio.'
      );
    } finally {
      setSelectingId(null);
    }
  };

  const showResults =
    classification?.kind === 'films' &&
    classification.query.length >= 2 &&
    state !== 'idle';
  const opensStory = classification?.kind === 'link';

  return (
    <form
      role="search"
      aria-label="Search films, import a Letterboxd profile, or open a Letterboxd link"
      onSubmit={handleSubmit}
      className="flex w-full flex-col gap-2.5"
    >
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <label htmlFor="home-search" className="sr-only">
            Search films or paste a Letterboxd link or profile
          </label>
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            id="home-search"
            name="home-search"
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search films or paste a Letterboxd link"
            autoComplete="off"
            spellCheck={false}
            className="min-h-12 w-full rounded-pill border border-line bg-surface pl-11 pr-4 text-sm text-text placeholder:text-muted transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          />
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-pill bg-accent px-5 text-sm font-semibold text-on-accent shadow-accent transition-[transform,opacity] duration-200 ease-out hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60 motion-safe:hover:-translate-y-0.5"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : opensStory ? (
              <Clapperboard className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Search className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{busy ? 'Creating…' : opensStory ? 'Create story' : 'Search'}</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleImportClick}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-pill border border-line bg-surface px-5 text-sm font-medium text-text transition-colors hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60"
          >
            <UserRound className="h-4 w-4" aria-hidden="true" />
            <span>Import profile</span>
          </button>
        </div>
      </div>

      {formError && (
        <p
          role="alert"
          className="rounded-sm border border-error/30 bg-error/10 px-3 py-2 text-xs text-error"
        >
          {formError}
        </p>
      )}

      {showResults && (
        <section
          aria-label="Film search results"
          className="flex flex-col gap-1 rounded-md border border-line bg-surface p-2 shadow-level1"
        >
          {state === 'loading' && (
            <p
              role="status"
              className="flex items-center gap-2 px-2 py-3 text-xs text-muted"
            >
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              Searching TMDB…
            </p>
          )}
          {state === 'error' && (
            <p
              role="alert"
              className="rounded-sm border border-error/30 bg-error/10 px-3 py-2 text-xs text-error"
            >
              {error}
            </p>
          )}
          {state === 'ready' && results.length === 0 && (
            <p className="px-2 py-3 text-xs text-muted">
              No films found. Try another title.
            </p>
          )}
          {state === 'ready' && results.length > 0 && (
            <ul className="flex max-h-[340px] flex-col overflow-y-auto">
              {results.map((movie) => {
                const posterUrl = tmdbPosterImageUrl(
                  movie.posterPath,
                  'thumbnail'
                );
                const selecting = selectingId === movie.tmdbId;
                return (
                  <li
                    key={movie.tmdbId}
                    className="flex items-center gap-3 border-b border-line px-2 py-2 last:border-b-0"
                  >
                    <div className="h-[72px] w-12 shrink-0 overflow-hidden rounded-sm border border-line bg-elev">
                      {posterUrl ? (
                        <img
                          src={posterUrl}
                          alt={`Poster for ${movie.title}${movie.releaseYear ? ` (${movie.releaseYear})` : ''}`}
                          width={48}
                          height={72}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="flex h-full items-center justify-center px-1 text-center text-[10px] text-muted">
                          No poster
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-lg leading-tight text-text">
                        {movie.title}
                      </p>
                      <p className="text-xs text-muted">
                        {movie.releaseYear ?? 'Year unavailable'}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={selectingId !== null}
                      onClick={() => void handleSelectMovie(movie)}
                      className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-pill border border-accent px-4 text-xs font-semibold text-accent transition-colors hover:bg-accent/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {selecting ? (
                        <Loader2
                          className="h-3.5 w-3.5 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <Clapperboard
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                      )}
                      <span>{selecting ? 'Loading…' : 'Use film'}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </form>
  );
}
