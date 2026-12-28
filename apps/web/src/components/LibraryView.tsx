'use client';

import React, { useState, useMemo, useEffect } from 'react';
import type {
  BackupBundle,
  Movie,
  FilmActivity,
  TmdbMovie,
} from '@reelstory/validation';
import type { FilmWithActivity } from '@/data/mockFilms';
import { moviePosterUrl, tmdbPosterImageUrl } from '@reelstory/movie-providers';
import { TmdbClient } from '@reelstory/api-client';
import {
  Search,
  SlidersHorizontal,
  Star,
  Sparkles,
  Calendar,
  History,
  Film,
  RefreshCw,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { fallbackActivityForMovie } from '@/lib/film-activity';
import { DataBackupSection } from '@/components/DataBackupSection';
import type { SyncOutcome } from '@/components/ImportModal';

interface LibraryViewProps {
  movies: Movie[];
  activities: FilmActivity[];
  onSelectFilmForStory: (item: FilmWithActivity) => void;
  onAddTmdbMovie: (movie: TmdbMovie) => Promise<void>;
  onOpenImport: () => void;
  onSyncRecent?: () => Promise<SyncOutcome>;
  isSyncing?: boolean;
  canSync?: boolean;
  lastBackupAt?: string;
  onDownloadBackup: () => Promise<void>;
  onDownloadSafetyBackup: () => Promise<void>;
  onRestoreBackup: (bundle: BackupBundle) => Promise<void>;
}

export function LibraryView({
  movies,
  activities,
  onSelectFilmForStory,
  onAddTmdbMovie,
  onOpenImport,
  onSyncRecent,
  isSyncing = false,
  canSync = false,
  lastBackupAt,
  onDownloadBackup,
  onDownloadSafetyBackup,
  onRestoreBackup,
}: LibraryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [tmdbYear, setTmdbYear] = useState('');
  const [tmdbResults, setTmdbResults] = useState<TmdbMovie[]>([]);
  const [tmdbPage, setTmdbPage] = useState(1);
  const [tmdbTotalPages, setTmdbTotalPages] = useState(0);
  const [tmdbSearchState, setTmdbSearchState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [tmdbSearchError, setTmdbSearchError] = useState<string | null>(null);
  const [tmdbAddError, setTmdbAddError] = useState<string | null>(null);
  const [addingTmdbId, setAddingTmdbId] = useState<number | null>(null);
  const tmdbClient = useMemo(() => new TmdbClient(), []);
  const [selectedCategory, setSelectedCategory] = useState<
    'all' | 'watched' | 'reviewed' | 'liked'
  >('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'rating' | 'title'>('newest');
  const [selectedMovieForHistory, setSelectedMovieForHistory] = useState<Movie | null>(null);
  const [syncOutcome, setSyncOutcome] = useState<SyncOutcome | null>(null);

  const handleSyncRecent = async () => {
    if (!onSyncRecent || isSyncing) return;
    setSyncOutcome(null);
    try {
      setSyncOutcome(await onSyncRecent());
    } catch (error) {
      setSyncOutcome({
        added: 0,
        updated: 0,
        error: error instanceof Error ? error.message : 'Could not sync recent events.',
      });
    }
  };

  useEffect(() => {
    const query = searchQuery.trim();
    if (query.length < 2) {
      setTmdbResults([]);
      setTmdbTotalPages(0);
      setTmdbSearchState('idle');
      setTmdbSearchError(null);
      return;
    }

    const controller = new AbortController();
    setTmdbResults([]);
    setTmdbTotalPages(0);
    setTmdbSearchState('loading');
    setTmdbSearchError(null);
    const timeoutId = window.setTimeout(() => {
      const year = tmdbYear.trim() ? Number(tmdbYear) : undefined;

      tmdbClient
        .searchMovies({ query, page: tmdbPage, year }, controller.signal)
        .then((response) => {
          setTmdbResults(response.results);
          setTmdbTotalPages(Math.min(response.totalPages, 100));
          setTmdbSearchState('ready');
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return;
          setTmdbResults([]);
          setTmdbSearchError(
            error instanceof Error ? error.message : 'TMDB search failed. Try again.'
          );
          setTmdbSearchState('error');
        });
    }, 300);

    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [searchQuery, tmdbYear, tmdbPage, tmdbClient]);

  const handleAddTmdbMovie = async (movie: TmdbMovie) => {
    setAddingTmdbId(movie.tmdbId);
    setTmdbAddError(null);
    try {
      const details = await tmdbClient.getMovieDetails(movie.tmdbId);
      await onAddTmdbMovie(details);
    } catch (error) {
      setTmdbAddError(
        error instanceof Error ? error.message : 'Could not add this movie. Try again.'
      );
    } finally {
      setAddingTmdbId(null);
    }
  };

  const activitiesByMovieId = useMemo(() => {
    const map = new Map<string, FilmActivity[]>();
    for (const act of activities) {
      if (!map.has(act.movieId)) {
        map.set(act.movieId, []);
      }
      map.get(act.movieId)!.push(act);
    }
    map.forEach((list) => {
      list.sort((a, b) => (b.watchedDate || b.loggedDate).localeCompare(a.watchedDate || a.loggedDate));
    });
    return map;
  }, [activities]);

  const filteredMovies = useMemo(() => {
    return movies.filter((movie) => {
      const movieActs = activitiesByMovieId.get(movie.id) || [];

      if (selectedCategory === 'reviewed') {
        const hasReview = movieActs.some((a) => Boolean(a.reviewText && a.reviewText.trim().length > 0));
        if (!hasReview) return false;
      } else if (selectedCategory === 'liked') {
        const hasLike = movieActs.some((a) => a.like);
        if (!hasLike) return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = movie.title.toLowerCase().includes(q);
        const matchesYear = movie.releaseYear?.toString().includes(q) ?? false;
        const matchesDirector = movie.director?.toLowerCase().includes(q);
        if (!matchesTitle && !matchesYear && !matchesDirector) {
          return false;
        }
      }

      return true;
    }).sort((a, b) => {
      const actsA = activitiesByMovieId.get(a.id) || [];
      const actsB = activitiesByMovieId.get(b.id) || [];
      const latestA = actsA[0]?.watchedDate || actsA[0]?.loggedDate || '';
      const latestB = actsB[0]?.watchedDate || actsB[0]?.loggedDate || '';
      const ratingA = actsA[0]?.rating || 0;
      const ratingB = actsB[0]?.rating || 0;

      if (sortBy === 'newest') return latestB.localeCompare(latestA);
      if (sortBy === 'oldest') return latestA.localeCompare(latestB);
      if (sortBy === 'rating') return ratingB - ratingA;
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      return 0;
    });
  }, [movies, activitiesByMovieId, selectedCategory, searchQuery, sortBy]);

  return (
    <div className="w-full flex flex-col gap-8 animate-fade-in">
      <DataBackupSection
        lastBackupAt={lastBackupAt}
        onDownloadBackup={onDownloadBackup}
        onDownloadSafetyBackup={onDownloadSafetyBackup}
        onRestoreBackup={onRestoreBackup}
      />

      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <h1 className="font-display text-4xl font-medium leading-[0.98] text-text sm:text-5xl">
            Film Archive
          </h1>
          <p className="mt-2 text-sm text-muted">
            Browse and filter {movies.length} films across {activities.length} total logged viewings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
          <button
            type="button"
            onClick={() => void handleSyncRecent()}
            disabled={!canSync || isSyncing || !onSyncRecent}
            title={canSync ? 'Sync recent Letterboxd activity' : 'Connect a Letterboxd profile to sync recent events'}
            aria-busy={isSyncing}
            className="inline-flex min-h-11 items-center gap-2 rounded-sm border border-control-line px-4 text-sm font-medium text-text transition-colors hover:border-accent-text hover:text-accent-text focus-visible:outline-2 focus-visible:outline-accent-text disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSyncing ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{isSyncing ? 'Syncing…' : 'Sync Recent Events'}</span>
          </button>

          <button
            onClick={onOpenImport}
            className="inline-flex min-h-11 items-center gap-2 rounded-sm border border-control-line px-4 text-sm font-medium text-text transition-colors hover:border-accent-text hover:text-accent-text focus-visible:outline-2 focus-visible:outline-accent-text"
          >
            <Film className="w-4 h-4" />
            <span>Import More Films</span>
          </button>
        </div>
      </div>

      {syncOutcome && (
        <div
          role={syncOutcome.error ? 'alert' : 'status'}
          className={`flex items-start gap-2.5 rounded-sm border p-3.5 text-xs ${
            syncOutcome.error
              ? 'border-error/30 bg-error/10 text-error'
              : 'border-success/30 bg-success/10 text-success'
          }`}
        >
          {syncOutcome.error ? (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span className="flex-1">
            {syncOutcome.error
              ? syncOutcome.error
              : `Synced ${syncOutcome.added} new entries and updated ${syncOutcome.updated}.`}
          </span>
          <button
            type="button"
            onClick={() => setSyncOutcome(null)}
            className="shrink-0 text-[11px] font-medium hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-4 items-stretch sm:items-center justify-between">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          {(
            [
              { id: 'all', label: `All (${movies.length})` },
              { id: 'watched', label: 'Watched' },
              { id: 'reviewed', label: 'Reviewed' },
              { id: 'liked', label: 'Liked' },
            ] as const
          ).map((cat) => {
            const isActive = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                aria-pressed={isActive}
                className={`inline-flex min-h-11 items-center whitespace-nowrap border-b-2 px-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-accent-text ${
                  isActive
                    ? 'border-accent-text font-medium text-text'
                    : 'border-transparent text-muted hover:text-text'
                }`}
              >
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <label
            htmlFor="library-search"
            className="flex flex-1 flex-col gap-1 text-xs text-muted sm:w-64"
          >
            Search library and TMDB
            <span className="relative">
              <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              <input
                id="library-search"
                name="library-search"
                type="text"
                placeholder="Title, year, or director"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setTmdbPage(1);
                }}
                className="min-h-11 w-full rounded-sm border border-control-line bg-surface pl-9 pr-4 text-sm text-text placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text"
              />
            </span>
          </label>

          <label className="flex flex-col gap-1 text-xs text-muted">
            TMDB release year
            <input
              id="tmdb-release-year"
              name="tmdb-release-year"
              type="number"
              min={1880}
              max={2100}
              inputMode="numeric"
              value={tmdbYear}
              onChange={(event) => {
                setTmdbYear(event.target.value);
                setTmdbPage(1);
              }}
              className="min-h-11 w-full rounded-sm border border-control-line bg-surface px-3 text-sm text-text sm:w-36"
            />
          </label>

          <div className="flex min-h-11 shrink-0 items-center gap-2 rounded-sm border border-control-line bg-surface px-3 text-xs text-muted">
            <SlidersHorizontal className="h-3.5 w-3.5 text-accent-text" />
            <label htmlFor="library-sort" className="text-xs text-muted">
              Sort
            </label>
            <select
              id="library-sort"
              name="library-sort"
              aria-label="Sort films by"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'newest' | 'oldest' | 'rating' | 'title')}
              className="bg-transparent text-text text-xs focus:outline-none cursor-pointer"
            >
              <option value="newest" className="bg-surface text-text">Newest Watched</option>
              <option value="oldest" className="bg-surface text-text">Oldest Watched</option>
              <option value="rating" className="bg-surface text-text">Highest Rated</option>
              <option value="title" className="bg-surface text-text">Title (A-Z)</option>
            </select>
          </div>
        </div>
      </div>

      {searchQuery.trim().length >= 2 && (
        <section aria-labelledby="tmdb-results-heading" className="flex flex-col gap-4">
          <div className="border-b border-line pb-3">
            <h2 id="tmdb-results-heading" className="font-display text-2xl font-medium text-text">
              TMDB matches
            </h2>
            <p className="mt-1 text-sm text-muted">
              Add a movie to this browser’s local library.
            </p>
          </div>

          {tmdbSearchState === 'loading' && (
            <p role="status" className="border border-line p-4 text-sm text-muted">
              Searching TMDB…
            </p>
          )}
          {tmdbSearchState === 'error' && (
            <p role="alert" className="rounded-sm border border-error/40 bg-error/10 p-4 text-sm text-error">
              {tmdbSearchError}
            </p>
          )}
          {tmdbSearchState === 'ready' && tmdbResults.length === 0 && (
            <p className="border border-line p-4 text-sm text-muted">
              No TMDB matches. Try another title or release year.
            </p>
          )}
          {tmdbAddError && (
            <p role="alert" className="rounded-sm border border-error/40 bg-error/10 p-4 text-sm text-error">
              {tmdbAddError}
            </p>
          )}
          {tmdbResults.length > 0 && (
            <ul className="grid gap-3 sm:grid-cols-2">
              {tmdbResults.map((movie) => {
                const posterUrl = tmdbPosterImageUrl(movie.posterPath, 'thumbnail');
                const alreadyAdded = movies.some((localMovie) => localMovie.tmdbId === movie.tmdbId);
                return (
                  <li
                    key={movie.tmdbId}
                    className="flex min-w-0 gap-4 border-b border-line pb-4"
                  >
                    <div className="h-[96px] w-16 shrink-0 overflow-hidden rounded-sm border border-line bg-elev">
                      {posterUrl ? (
                        <img
                          src={posterUrl}
                          alt={`Poster for ${movie.title}${movie.releaseYear ? ` (${movie.releaseYear})` : ''}`}
                          width={64}
                          height={96}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="flex h-full items-center justify-center px-1 text-center text-[10px] text-muted">
                          No poster
                        </span>
                      )}
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col items-start">
                      <p className="font-display text-xl leading-tight text-text">{movie.title}</p>
                      <p className="mt-0.5 flex flex-wrap items-baseline gap-x-3 text-xs text-muted">
                        <span>{movie.releaseYear ?? 'Year unavailable'}</span>
                        {movie.originalTitle !== movie.title && (
                          <span>{movie.originalTitle}</span>
                        )}
                      </p>
                      {movie.overview && (
                        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-muted">
                          {movie.overview}
                        </p>
                      )}
                      <button
                        type="button"
                        disabled={alreadyAdded || addingTmdbId === movie.tmdbId}
                        onClick={() => handleAddTmdbMovie(movie)}
                        className="mt-auto min-h-11 rounded-sm border border-accent-text px-3 text-xs font-semibold text-accent-text hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {alreadyAdded
                          ? 'In library'
                          : addingTmdbId === movie.tmdbId
                            ? 'Adding…'
                            : 'Add to library'}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {tmdbSearchState === 'ready' && tmdbTotalPages > 1 && (
            <nav aria-label="TMDB search pages" className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setTmdbPage((page) => Math.max(1, page - 1))}
                disabled={tmdbPage <= 1}
                className="min-h-11 rounded-sm border border-control-line px-4 text-sm text-text hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50"
              >
                Previous
              </button>
              <span aria-live="polite" className="text-sm text-muted">
                Page {tmdbPage} of {tmdbTotalPages}
              </span>
              <button
                type="button"
                onClick={() => setTmdbPage((page) => Math.min(tmdbTotalPages, page + 1))}
                disabled={tmdbPage >= tmdbTotalPages}
                className="min-h-11 rounded-sm border border-control-line px-4 text-sm text-text hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next
              </button>
            </nav>
          )}
        </section>
      )}

      {filteredMovies.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 border-y border-line py-20 text-center">
          <Film className="mb-1 h-8 w-8 text-muted/50" aria-hidden="true" />
          <h3 className="font-display text-2xl font-medium text-text">No movies found</h3>
          <p className="text-sm text-muted">Try another search or filter.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-5">
          {filteredMovies.map((movie) => {
            const movieActs = activitiesByMovieId.get(movie.id) || [];
            const latestAct = movieActs[0] || fallbackActivityForMovie(movie);
            const watchCount = movieActs.length;

            return (
              <article
                key={movie.id}
                className="group relative flex min-w-0 flex-col"
              >
                <div className="poster-frame relative aspect-[2/3] w-full shrink-0 overflow-hidden rounded-sm bg-elev transition-transform duration-300 ease-out group-hover:-translate-y-1">
                  {moviePosterUrl(movie, 'thumbnail') ? (
                    <img
                      src={moviePosterUrl(movie, 'thumbnail')}
                      alt={`Poster for ${movie.title}${movie.releaseYear ? ` (${movie.releaseYear})` : ''}`}
                      width={600}
                      height={900}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      loading="lazy"
                    />
                  ) : (
                    <span className="flex h-full items-center justify-center px-2 text-center text-xs text-muted">
                      Poster unavailable
                    </span>
                  )}

                  {watchCount > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedMovieForHistory(movie);
                      }}
                      title={`Watched ${watchCount} times. View history.`}
                      className="absolute top-2 right-2 px-2 py-0.5 rounded-pill bg-elev/90 border border-control-line text-accent-text font-mono text-[10px] font-semibold flex items-center gap-1 backdrop-blur-sm hover:scale-105 transition-transform"
                    >
                      <History className="w-3 h-3" />
                      <span>{watchCount}×</span>
                    </button>
                  )}

                  <div className="absolute inset-0 bg-gradient-to-t from-bg/95 via-bg/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end p-3">
                    <div className="flex w-full flex-col gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectFilmForStory({ movie, activity: latestAct })}
                        className="rs-primary w-full"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Create Story</span>
                      </button>
                      {!movie.tmdbId && (
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            setSearchQuery(movie.title);
                            setTmdbYear(
                              movie.releaseYear ? String(movie.releaseYear) : ''
                            );
                            setTmdbPage(1);
                          }}
                          className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-pill border border-control-line bg-bg/90 py-2 text-xs font-medium text-text backdrop-blur-sm transition-colors hover:border-accent-text hover:text-accent-text"
                        >
                          <Search className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Find on TMDB</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex min-w-0 flex-col gap-1">
                  <h4 className="truncate font-display text-xl leading-tight text-text transition-colors group-hover:text-accent-text">
                    {movie.title}
                  </h4>
                  <div className="flex items-center justify-between text-xs font-mono text-muted">
                    <span>{movie.releaseYear ?? 'Year unavailable'}</span>
                    {latestAct.rating && (
                      <div className="flex items-center gap-1 text-accent-text font-medium">
                        <Star className="w-3 h-3 fill-accent-text" />
                        <span>{latestAct.rating.toFixed(1)}</span>
                      </div>
                    )}
                  </div>
                  {latestAct.watchedDate && (
                    <span className="font-mono text-[10px] text-muted flex items-center gap-1">
                      <Calendar className="w-2.5 h-2.5" />
                      <span>{latestAct.watchedDate}</span>
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {selectedMovieForHistory && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in"
          onClick={() => setSelectedMovieForHistory(null)}
        >
          <div
            className="relative flex max-h-[85vh] w-full max-w-lg flex-col gap-5 overflow-y-auto rounded-md border border-line bg-surface p-6 shadow-level2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-3xl font-medium text-text">
                   {selectedMovieForHistory.title}
                   {selectedMovieForHistory.releaseYear
                     ? ` (${selectedMovieForHistory.releaseYear})`
                     : ''}
                </h3>
                <p className="mt-1 text-xs text-muted">
                  Every separate viewing and diary note is kept.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close watch history"
                onClick={() => setSelectedMovieForHistory(null)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm text-muted transition-colors hover:bg-elev hover:text-text focus-visible:outline-2 focus-visible:outline-accent-text"
              >
                ✕
              </button>
            </div>

            <div className="flex flex-col gap-3">
              {(activitiesByMovieId.get(selectedMovieForHistory.id) || []).map((act) => (
                <div
                  key={act.id}
                  className="flex flex-col gap-2 border-l-2 border-accent-text/30 py-2 pl-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-text font-semibold flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-accent-text" />
                      <span>{act.watchedDate || act.loggedDate.slice(0, 10)}</span>
                      {act.isRewatch && (
                        <span className="text-[10px] text-accent-text px-1.5 py-0.2 rounded bg-accent-soft">
                          Rewatch
                        </span>
                      )}
                    </span>
                    {act.rating && (
                      <div className="flex items-center gap-1 text-accent-text font-mono text-xs font-semibold">
                        <Star className="w-3 h-3 fill-accent-text" />
                        <span>{act.rating.toFixed(1)}</span>
                      </div>
                    )}
                  </div>
                  {act.reviewText && (
                    <p className="text-xs leading-relaxed text-muted">
                      &ldquo;{act.reviewText}&rdquo;
                    </p>
                  )}
                  <div className="flex items-center justify-between pt-1">
                    <span className="font-mono text-[10px] text-muted">
                      Source: {act.source}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectFilmForStory({ movie: selectedMovieForHistory, activity: act });
                        setSelectedMovieForHistory(null);
                      }}
                      className="rs-primary"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>Use this watch</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
