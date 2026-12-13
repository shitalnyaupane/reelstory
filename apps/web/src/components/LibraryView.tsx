'use client';

import React, { useState, useMemo, useEffect } from 'react';
import type { Movie, FilmActivity, TmdbMovie } from '@reelstory/validation';
import type { FilmWithActivity } from '@/data/mockFilms';
import { moviePosterUrl, tmdbPosterImageUrl, TmdbClient } from '@reelstory/movie-providers';
import {
  Search,
  SlidersHorizontal,
  Star,
  Sparkles,
  Calendar,
  History,
  Heart,
  MessageSquare,
  Eye,
  Film,
} from 'lucide-react';
import { fallbackActivityForMovie } from '@/lib/film-activity';

interface LibraryViewProps {
  movies: Movie[];
  activities: FilmActivity[];
  onSelectFilmForStory: (item: FilmWithActivity) => void;
  onAddTmdbMovie: (movie: TmdbMovie) => Promise<void>;
  onOpenImport: () => void;
}

export function LibraryView({
  movies,
  activities,
  onSelectFilmForStory,
  onAddTmdbMovie,
  onOpenImport,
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
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <span className="font-body text-xs tracking-eyebrow uppercase text-accent font-medium mb-1 block">
            Movie Activity Library
          </span>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-text">
            Film Archive
          </h1>
          <p className="text-muted text-sm mt-1">
            Browse and filter {movies.length} films across {activities.length} total logged viewings.
          </p>
        </div>

        <button
          onClick={onOpenImport}
          className="self-start md:self-auto px-5 py-2.5 rounded-pill bg-elev border border-line hover:border-accent text-text hover:text-accent text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-accent inline-flex items-center gap-2"
        >
          <Film className="w-4 h-4" />
          <span>Import More Films</span>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 items-stretch sm:items-center justify-between">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          {(
            [
              { id: 'all', label: `All (${movies.length})`, icon: Eye },
              { id: 'watched', label: 'Watched', icon: Film },
              { id: 'reviewed', label: 'Reviewed', icon: MessageSquare },
              { id: 'liked', label: 'Liked', icon: Heart },
            ] as const
          ).map((cat) => {
            const Icon = cat.icon;
            const isActive = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3.5 py-1.5 rounded-pill text-xs font-medium transition-all inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-accent whitespace-nowrap ${
                  isActive
                    ? 'bg-accent text-on-accent font-semibold shadow-sm'
                    : 'bg-surface border border-line text-muted hover:text-text hover:border-line/80'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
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
                className="min-h-11 w-full rounded-pill border border-line bg-surface pl-9 pr-4 text-xs text-text placeholder:text-muted/60 focus:outline-none focus:ring-2 focus:ring-accent"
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
              className="min-h-11 w-full rounded-pill border border-line bg-surface px-3 text-sm text-text sm:w-36"
            />
          </label>

          <div className="flex items-center gap-1 bg-surface border border-line rounded-pill px-3 py-1.5 text-xs text-muted shrink-0">
            <SlidersHorizontal className="w-3.5 h-3.5 text-accent" />
            <label htmlFor="library-sort" className="text-xs text-muted">
              Sort
            </label>
            <select
              id="library-sort"
              name="library-sort"
              aria-label="Sort films by"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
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
            <p role="alert" className="border border-red-800 bg-red-950/30 p-4 text-sm text-red-100">
              {tmdbSearchError}
            </p>
          )}
          {tmdbSearchState === 'ready' && tmdbResults.length === 0 && (
            <p className="border border-line p-4 text-sm text-muted">
              No TMDB matches. Try another title or release year.
            </p>
          )}
          {tmdbAddError && (
            <p role="alert" className="border border-red-800 bg-red-950/30 p-4 text-sm text-red-100">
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
                    className="flex min-w-0 gap-3 border border-line bg-surface p-3"
                  >
                    <div className="h-[96px] w-16 shrink-0 overflow-hidden bg-elev">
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
                      <p className="mt-0.5 text-xs text-muted">
                        {movie.releaseYear ?? 'Year unavailable'}
                        {movie.originalTitle !== movie.title ? ` · ${movie.originalTitle}` : ''}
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
                        className="mt-auto min-h-11 border border-accent px-3 text-xs font-semibold text-accent hover:bg-accent/10 disabled:cursor-not-allowed disabled:opacity-50"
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
                className="min-h-11 border border-line px-4 text-sm text-text hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50"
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
                className="min-h-11 border border-line px-4 text-sm text-text hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next
              </button>
            </nav>
          )}
        </section>
      )}

      {filteredMovies.length === 0 ? (
        <div className="py-20 text-center flex flex-col items-center justify-center border border-dashed border-line rounded-md">
          <Film className="w-10 h-10 text-muted/40 mb-3" />
          <h3 className="font-display text-2xl font-medium text-text">No movies found</h3>
          <p className="text-muted text-sm mt-1">Try adjusting your search query or category filters.</p>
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
                className="group relative flex flex-col bg-surface border border-line rounded-md p-2.5 transition-all duration-300 hover:border-accent hover:-translate-y-1 shadow-level0 hover:shadow-level1"
              >
                <div className="relative aspect-[2/3] w-full rounded-sm overflow-hidden bg-elev border border-white/10 shrink-0">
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
                      className="absolute top-2 right-2 px-2 py-0.5 rounded-pill bg-elev/90 border border-line text-accent font-mono text-[10px] font-semibold flex items-center gap-1 backdrop-blur-sm hover:scale-105 transition-transform"
                    >
                      <History className="w-3 h-3" />
                      <span>{watchCount}×</span>
                    </button>
                  )}

                  <div className="absolute inset-0 bg-gradient-to-t from-bg/95 via-bg/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end p-3">
                    <button
                      type="button"
                      onClick={() => onSelectFilmForStory({ movie, activity: latestAct })}
                      className="w-full py-2 rounded-pill bg-accent hover:bg-accent-hover text-on-accent font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 shadow-accent"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Create Story</span>
                    </button>
                  </div>
                </div>

                <div className="mt-2.5 flex flex-col gap-1 px-1">
                  <h4 className="font-body font-medium text-sm text-text truncate group-hover:text-accent transition-colors">
                    {movie.title}
                  </h4>
                  <div className="flex items-center justify-between text-xs font-mono text-muted">
                    <span>{movie.releaseYear ?? 'Year unavailable'}</span>
                    {latestAct.rating && (
                      <div className="flex items-center gap-1 text-accent font-medium">
                        <Star className="w-3 h-3 fill-accent" />
                        <span>{latestAct.rating.toFixed(1)}</span>
                      </div>
                    )}
                  </div>
                  {latestAct.watchedDate && (
                    <span className="font-mono text-[10px] text-muted/70 flex items-center gap-1">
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
            className="relative w-full max-w-lg bg-surface border border-line rounded-lg p-6 shadow-level2 flex flex-col gap-5 max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <span className="font-body text-xs tracking-eyebrow uppercase text-accent font-medium">
                  Viewing History
                </span>
                <h3 className="font-display text-2xl font-semibold text-text">
                   {selectedMovieForHistory.title}
                   {selectedMovieForHistory.releaseYear
                     ? ` (${selectedMovieForHistory.releaseYear})`
                     : ''}
                </h3>
                <p className="text-muted text-xs mt-0.5">
                  Preserving all separate viewings and personal diary notes.
                </p>
              </div>
              <button
                onClick={() => setSelectedMovieForHistory(null)}
                className="p-1.5 rounded-sm text-muted hover:text-text hover:bg-elev"
              >
                ✕
              </button>
            </div>

            <div className="flex flex-col gap-3">
              {(activitiesByMovieId.get(selectedMovieForHistory.id) || []).map((act) => (
                <div
                  key={act.id}
                  className="bg-elev/60 border border-line rounded-md p-4 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-text font-semibold flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-accent" />
                      <span>{act.watchedDate || act.loggedDate.slice(0, 10)}</span>
                      {act.isRewatch && (
                        <span className="text-[10px] text-accent px-1.5 py-0.2 rounded bg-accent/15">
                          Rewatch
                        </span>
                      )}
                    </span>
                    {act.rating && (
                      <div className="flex items-center gap-1 text-accent font-mono text-xs font-semibold">
                        <Star className="w-3 h-3 fill-accent" />
                        <span>{act.rating.toFixed(1)}</span>
                      </div>
                    )}
                  </div>
                  {act.reviewText && (
                    <p className="text-xs text-muted italic leading-relaxed bg-surface/50 p-2.5 rounded border border-line/40">
                      &ldquo;{act.reviewText}&rdquo;
                    </p>
                  )}
                  <div className="flex items-center justify-between pt-1">
                    <span className="font-mono text-[10px] text-muted/60 uppercase">
                      Source: {act.source}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectFilmForStory({ movie: selectedMovieForHistory, activity: act });
                        setSelectedMovieForHistory(null);
                      }}
                      className="px-3 py-1 rounded-pill bg-accent hover:bg-accent-hover text-on-accent text-xs font-semibold inline-flex items-center gap-1"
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
