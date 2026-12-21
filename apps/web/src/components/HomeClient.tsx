'use client';

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import dynamic from 'next/dynamic';
import { AppHeader } from '@/components/AppHeader';
import { AppBackground } from '@/components/AppBackground';
import { FilmStrip } from '@/components/FilmStrip';
import { HomeEmpty, HomeHero } from '@/components/HomeHero';
import { TemplateCard } from '@/components/TemplateCard';
import { StoryCardPreview } from '@/components/StoryCardPreview';
import type { SyncOutcome } from '@/components/ImportModal';
import { TmdbAttribution } from '@/components/TmdbAttribution';

const LibraryView = dynamic(
  () => import('@/components/LibraryView').then((mod) => mod.LibraryView),
  { ssr: false }
);
const TemplateGalleryView = dynamic(
  () =>
    import('@/components/TemplateGalleryView').then(
      (mod) => mod.TemplateGalleryView
    ),
  { ssr: false }
);
const ImportModal = dynamic(
  () => import('@/components/ImportModal').then((mod) => mod.ImportModal),
  { ssr: false }
);
const TopFourPickerModal = dynamic(
  () =>
    import('@/components/TopFourPickerModal').then(
      (mod) => mod.TopFourPickerModal
    ),
  { ssr: false }
);
const ReviewComposer = dynamic(
  () => import('@/components/ReviewComposer').then((mod) => mod.ReviewComposer),
  {
    ssr: false,
    loading: () => (
      <div className="flex flex-col gap-3" aria-hidden="true">
        <div className="h-11 w-full animate-pulse rounded-sm bg-surface" />
        <div className="h-36 w-full animate-pulse rounded-sm bg-surface" />
      </div>
    ),
  }
);
import type { FilmWithActivity } from '@/data/mockFilms';
import { storyLayouts, storyTemplates, type TemplatePreset } from '@reelstory/ui-tokens';
import { IndexedDbStorageAdapter } from '@reelstory/storage';
import type { SingleFilmLayout } from '@reelstory/templates';
import type {
  ArtworkOverride,
  FilmActivity,
  ImportedProfile,
  ImportMeta,
  LetterboxdFilmRecord,
  LetterboxdSyncState,
  Movie,
  TmdbMovie,
} from '@reelstory/validation';
import { MovieSchema } from '@reelstory/validation';
import { moviePosterUrl } from '@reelstory/movie-providers';
import { LetterboxdClient, TmdbClient } from '@reelstory/api-client';
import {
  movieIdForFilmKey,
  parseLetterboxdRss,
  shouldAutoSync,
  type LetterboxdExportResult,
} from '@reelstory/profile-import';
import { Clapperboard, Grid2X2, Check } from 'lucide-react';
import {
  addMovieToLibrary,
  commitStudioReview,
  editStudioReview,
  editStudioReviewStyle,
  filmKey,
  isStudioReviewDirty,
  openStudioReview,
  previewMatchesFilm,
  saveReviewForMovie,
  selectStudioFilmAfterTmdbAdd,
  studioFilmForMovie,
  applyReview,
  type StudioReviewState,
} from '@/lib/story-studio';
import { withEffectiveArtwork } from '@/lib/artwork';
import { orderStripFilms } from '@/lib/film-strip';
import { routeSmartFieldInput, shareTargetInput } from '@/lib/smart-field';
import {
  applyExportImport,
  applyRssSync,
  clearImportedData,
  migrateLegacyImportData,
  planClearImportedData,
  recordSyncFailure,
  rederiveLibrary,
  resolveFilmMatches,
} from '@/lib/import-data';

function normalizeTitle(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

interface HomeClientProps {
  heroMode: 'full' | 'compact';
  heroVisual: React.ReactNode;
}

export function HomeClient({ heroMode, heroVisual }: HomeClientProps) {
  const [activeTab, setActiveTab] = useState('home');
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isTopFourModalOpen, setIsTopFourModalOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [migrationNotice, setMigrationNotice] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isLibraryLoading, setIsLibraryLoading] = useState(true);
  const [smartBusy, setSmartBusy] = useState(false);
  const [pendingShare, setPendingShare] = useState<string | null>(null);
  const [importIntent, setImportIntent] = useState<{
    tab: 'export' | 'profile';
    username?: string;
  } | null>(null);

  const [generatorMode, setGeneratorMode] = useState<'single' | 'top4'>('single');
  const [singleLayout, setSingleLayout] = useState<SingleFilmLayout>('poster');
  const [topFourTitle, setTopFourTitle] = useState('TOP FOUR FAVORITES');

  const storage = useMemo(() => new IndexedDbStorageAdapter(), []);
  const [movies, setMovies] = useState<Movie[]>([]);
  const [activities, setActivities] = useState<FilmActivity[]>([]);
  const [importedProfile, setImportedProfile] = useState<ImportedProfile | null>(null);
  const [letterboxdFilms, setLetterboxdFilms] = useState<LetterboxdFilmRecord[]>([]);
  const [importMeta, setImportMeta] = useState<ImportMeta | null>(null);
  const [syncState, setSyncState] = useState<LetterboxdSyncState | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [matchProgress, setMatchProgress] = useState<{ done: number; total: number } | null>(null);

  const [topFourFilms, setTopFourFilms] = useState<Movie[]>([]);

  const [selectedFilm, setSelectedFilm] = useState<FilmWithActivity | null>(null);

  const [selectedTemplate, setSelectedTemplate] = useState<TemplatePreset>(
    storyTemplates.noir!
  );

  const [studioReview, setStudioReview] = useState<StudioReviewState | null>(null);
  const [studioFocusRequest, setStudioFocusRequest] = useState(0);

  const [studioVisible, setStudioVisible] = useState(false);
  const studioRef = useRef<HTMLDivElement>(null);

  const syncInFlight = useRef(false);
  const matchAbortRef = useRef<AbortController | null>(null);
  const matchQueueStarted = useRef(false);

  useEffect(() => {
    if (studioVisible || studioFocusRequest > 0) return;
    const node = studioRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setStudioVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '600px 0px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [studioVisible, studioFocusRequest]);

  const selectFilm = useCallback((film: FilmWithActivity | null) => {
    setSelectedFilm(film);
    setStudioReview(film ? openStudioReview(film) : null);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadStored() {
      try {
        await storage.init();
        const migration = await migrateLegacyImportData(storage);
        const [storedMovies, storedActivities, storedProfile, films, meta, sync] =
          await Promise.all([
            storage.getMovies(),
            storage.getActivities(),
            storage.getProfile(),
            storage.getLetterboxdFilms(),
            storage.getImportMeta(),
            storage.getSyncState(),
          ]);

        if (cancelled) return;
        if (migration.notice) setMigrationNotice(migration.notice);
        setMovies(storedMovies);
        setActivities(storedActivities);
        setImportedProfile(storedProfile);
        setLetterboxdFilms(films);
        setImportMeta(meta);
        setSyncState(sync);
        setTopFourFilms(storedMovies.slice(0, 4));

        const latest = storedActivities[0];
        const latestMovie = latest
          ? storedMovies.find((movie) => movie.id === latest.movieId)
          : undefined;
        if (latest && latestMovie) {
          selectFilm({ movie: latestMovie, activity: latest });
        }
      } catch (err) {
        console.warn('Storage initialization fallback:', err);
      } finally {
        if (!cancelled) setIsLibraryLoading(false);
      }
    }

    void loadStored();
    return () => {
      cancelled = true;
    };
  }, [storage, selectFilm]);

  const showStatus = (message: string, duration = 3500) => {
    setStatusMessage(message);
    setTimeout(() => setStatusMessage(null), duration);
  };

  const flushStudioReview = () => {
    if (!studioReview || !selectedFilm) return;
    if (!isStudioReviewDirty(studioReview)) return;
    const reviewed = applyReview(
      selectedFilm,
      studioReview.draft,
      studioReview.draftStyle
    );
    const nextFilm = {
      ...reviewed,
      activity: { ...reviewed.activity, studioReview: true },
    };
    const nextActivities = saveReviewForMovie(activities, nextFilm);
    setActivities(nextActivities);
    void storage.saveActivities(nextActivities);
    setStudioReview((state) => (state ? commitStudioReview(state) : state));
  };

  const selectStudioFilm = (film: FilmWithActivity) => {
    flushStudioReview();
    selectFilm(film);
  };

  useEffect(() => {
    if (!studioReview || !selectedFilm) return;
    if (!isStudioReviewDirty(studioReview)) return;
    const timer = window.setTimeout(() => {
      const committed = commitStudioReview(studioReview);
      setStudioReview(committed);
      const reviewed = applyReview(
        selectedFilm,
        committed.preview,
        committed.previewStyle
      );
      const nextFilm = {
        ...reviewed,
        activity: { ...reviewed.activity, studioReview: true },
      };
      setSelectedFilm(nextFilm);
      const nextActivities = saveReviewForMovie(activities, nextFilm);
      setActivities(nextActivities);
      void storage.saveActivities(nextActivities);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [studioReview, selectedFilm, activities, storage]);

  useEffect(() => {
    if (studioFocusRequest === 0 || activeTab !== 'home' || generatorMode !== 'single') return;
    const section = document.getElementById('story-studio');
    const field = document.getElementById('studio-review');
    const reduceMotion =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    section?.scrollIntoView({
      behavior: reduceMotion ? 'auto' : 'smooth',
      block: 'start',
    });
    field?.focus({ preventScroll: true });
  }, [studioFocusRequest, activeTab, generatorMode]);

  const previewFilm = useMemo<FilmWithActivity | null>(() => {
    if (!selectedFilm) return null;

    const baseFilm =
      generatorMode !== 'single' ||
      !studioReview ||
      studioReview.filmKey !== filmKey(selectedFilm) ||
      previewMatchesFilm(studioReview, selectedFilm)
        ? selectedFilm
        : applyReview(
            selectedFilm,
            studioReview.preview,
            studioReview.previewStyle
          );

    const profileUsername = importedProfile?.username;
    const filmWithArtwork = {
      ...baseFilm,
      movie: withEffectiveArtwork(baseFilm.movie),
    };

    if (!profileUsername) return filmWithArtwork;

    const { activity } = filmWithArtwork;
    return {
      ...filmWithArtwork,
      activity: {
        ...activity,
        letterboxdUsername: activity.letterboxdUsername ?? profileUsername,
      },
    };
  }, [generatorMode, selectedFilm, studioReview, importedProfile]);

  const previewTopFour = useMemo(
    () => topFourFilms.map(withEffectiveArtwork),
    [topFourFilms]
  );

  const handleArtworkChange = (
    movieId: string,
    next: ArtworkOverride | undefined
  ) => {
    const nextMovies = movies.map((movie) => {
      if (movie.id !== movieId) return movie;
      if (!next) {
        const { artworkOverride, ...rest } = movie;
        return rest;
      }
      return { ...movie, artworkOverride: next };
    });

    setMovies(nextMovies);
    void storage.saveMovies(nextMovies);

    setSelectedFilm((current) => {
      if (!current || current.movie.id !== movieId) return current;
      if (!next) {
        const { artworkOverride, ...rest } = current.movie;
        return { ...current, movie: rest };
      }
      return {
        ...current,
        movie: { ...current.movie, artworkOverride: next },
      };
    });
  };

  const handleCreateStory = (item: FilmWithActivity) => {
    selectStudioFilm(item);
    setGeneratorMode('single');
    setActiveTab('home');
    setStudioFocusRequest((request) => request + 1);
    showStatus(`Loaded "${item.movie.title}" into story studio.`);

    const record = letterboxdFilms.find(
      (film) => movieIdForFilmKey(film.key) === item.movie.id
    );
    if (record && !record.tmdbId) void matchSingleFilm(record.key);
  };

  const refreshLibraryFromStorage = async (
    films: LetterboxdFilmRecord[],
    username: string | null
  ) => {
    const [currentMovies, currentActivities] = await Promise.all([
      storage.getMovies(),
      storage.getActivities(),
    ]);
    const library = rederiveLibrary(
      films,
      { movies: currentMovies, activities: currentActivities },
      username
    );
    await storage.replaceMovies(library.movies);
    await storage.replaceActivities(library.activities);
    setMovies(library.movies);
    setActivities(library.activities);
    setLetterboxdFilms(films);
  };

  const runMatchQueue = async (
    films: LetterboxdFilmRecord[],
    username: string | null
  ) => {
    const pending = films.filter(
      (film) => film.tmdbId === null && film.matchStatus === 'pending'
    );
    if (pending.length === 0) return;

    matchAbortRef.current?.abort();
    const controller = new AbortController();
    matchAbortRef.current = controller;
    setMatchProgress({ done: 0, total: pending.length });

    try {
      await resolveFilmMatches(storage, films, {
        signal: controller.signal,
        onProgress: (done, total) => setMatchProgress({ done, total }),
      });
    } finally {
      if (matchAbortRef.current === controller) matchAbortRef.current = null;
      setMatchProgress(null);
      if (controller.signal.aborted) return;
      const updated = await storage.getLetterboxdFilms();
      await refreshLibraryFromStorage(updated, username);
      const unmatched = updated.filter((film) => film.tmdbId === null).length;
      const meta = await storage.getImportMeta();
      if (meta) {
        const next = { ...meta, unmatchedCount: unmatched };
        await storage.saveImportMeta(next);
        setImportMeta(next);
      }
    }
  };

  const matchSingleFilm = async (key: string) => {
    const film = letterboxdFilms.find((candidate) => candidate.key === key);
    if (!film || film.tmdbId) return;

    const result = await resolveFilmMatches(storage, [film], {});
    if (result.matched === 0) return;

    const updated = await storage.getLetterboxdFilms();
    await refreshLibraryFromStorage(updated, importedProfile?.username ?? null);

    const movieId = movieIdForFilmKey(key);
    const [refreshedMovie, refreshedActivity] = await Promise.all([
      storage.getMovieById(movieId),
      storage.getActivitiesByMovieId(movieId),
    ]);
    if (refreshedMovie && refreshedActivity[0]) {
      setSelectedFilm((current) =>
        current && current.movie.id === movieId
          ? {
              ...current,
              movie: { ...current.movie, ...refreshedMovie },
              activity: { ...current.activity, ...refreshedActivity[0] },
            }
          : current
      );
    }
  };

  const syncProfile = async (
    username: string,
    options: { silent?: boolean } = {}
  ): Promise<SyncOutcome> => {
    if (syncInFlight.current) return { added: 0, updated: 0, error: null };
    matchAbortRef.current?.abort();
    syncInFlight.current = true;
    setIsSyncing(true);
    setSyncError(null);

    try {
      const feed = await new LetterboxdClient().getRss(username);
      const parsed = parseLetterboxdRss(feed.xml, username);
      if (parsed.activities.length === 0) {
        throw new Error(`No recent activity found for @${username}.`);
      }

      const outcome = await applyRssSync(
        storage,
        parsed.films,
        username,
        {
          movies,
          activities,
          films: letterboxdFilms,
          profile: importedProfile,
        },
        parsed.displayName
      );

      setLetterboxdFilms(outcome.films);
      setSyncState(outcome.syncState);
      setImportedProfile(outcome.profile);
      setMovies(outcome.library.movies);
      setActivities(outcome.library.activities);
      setTopFourFilms((current) =>
        current.length > 0 ? current : outcome.library.movies.slice(0, 4)
      );

      if (!selectedFilm) {
        const firstActivity = outcome.library.activities[0];
        const firstMovie = firstActivity
          ? outcome.library.movies.find((movie) => movie.id === firstActivity.movieId)
          : undefined;
        if (firstActivity && firstMovie) {
          selectFilm({ movie: firstMovie, activity: firstActivity });
        }
      }

      if (!options.silent) {
        showStatus(
          `Synced @${username}: ${outcome.added} new, ${outcome.updated} updated.`
        );
      }
      return { added: outcome.added, updated: outcome.updated, error: null };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Could not sync that profile.';
      const failed = await recordSyncFailure(storage, username, message);
      setSyncState(failed);
      if (options.silent) setSyncError(message);
      return { added: 0, updated: 0, error: message };
    } finally {
      syncInFlight.current = false;
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    if (!importedProfile || syncInFlight.current) return;
    if (
      !shouldAutoSync({
        lastSyncedAt:
          syncState?.lastSyncedAt ?? importedProfile.lastSyncedAt ?? null,
        lastAttemptAt: syncState?.lastAttemptAt,
        now: Date.now(),
        hasProfile: true,
      })
    ) {
      return;
    }
    void syncProfile(importedProfile.username, { silent: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [importedProfile, syncState?.lastSyncedAt, syncState?.lastAttemptAt]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      if (!importedProfile || syncInFlight.current) return;
      if (
        !shouldAutoSync({
          lastSyncedAt:
            syncState?.lastSyncedAt ?? importedProfile.lastSyncedAt ?? null,
          lastAttemptAt: syncState?.lastAttemptAt,
          now: Date.now(),
          hasProfile: true,
        })
      ) {
        return;
      }
      void syncProfile(importedProfile.username, { silent: true });
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [importedProfile, syncState]);

  useEffect(() => {
    if (matchQueueStarted.current) return;
    if (letterboxdFilms.length === 0) return;
    if (
      !letterboxdFilms.some(
        (film) => film.tmdbId === null && film.matchStatus === 'pending'
      )
    ) {
      return;
    }
    matchQueueStarted.current = true;
    void runMatchQueue(letterboxdFilms, importedProfile?.username ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [letterboxdFilms]);

  const handleImportExport = async (
    result: LetterboxdExportResult,
    sourceName: string,
    options: { authoritative?: boolean } = {}
  ) => {
    matchAbortRef.current?.abort();
    const outcome = await applyExportImport(
      storage,
      result,
      {
        movies,
        activities,
        films: letterboxdFilms,
        profile: importedProfile,
      },
      sourceName,
      options
    );

    setLetterboxdFilms(outcome.films);
    setImportMeta(outcome.meta);
    setImportedProfile(outcome.profile);
    setMovies(outcome.library.movies);
    setActivities(outcome.library.activities);
    setTopFourFilms(outcome.library.movies.slice(0, 4));

    const firstActivity = outcome.library.activities[0];
    const firstMovie = firstActivity
      ? outcome.library.movies.find(
          (movie) => movie.id === firstActivity.movieId
        )
      : undefined;
    if (firstActivity && firstMovie) {
      selectFilm({ movie: firstMovie, activity: firstActivity });
    }

    showStatus(`Imported ${sourceName}.`, 4000);
    void runMatchQueue(
      outcome.films,
      outcome.profile?.username ?? null
    );
  };

  const handleClearImported = async () => {
    matchAbortRef.current?.abort();
    const plan = await clearImportedData(storage, {
      movies,
      activities,
      films: letterboxdFilms,
      profile: importedProfile,
    });
    setMovies(plan.movies);
    setActivities(plan.activities);
    setTopFourFilms(plan.movies.slice(0, 4));
    setLetterboxdFilms([]);
    setImportedProfile(null);
    setSyncState(null);
    setSyncError(null);
    setMatchProgress(null);
    setImportMeta(await storage.getImportMeta());
    if (
      selectedFilm &&
      !plan.movies.some((movie) => movie.id === selectedFilm.movie.id)
    ) {
      selectFilm(null);
    }
    showStatus('Imported data cleared.', 3000);
  };

  const clearCounts = useMemo(
    () =>
      planClearImportedData(
        movies,
        activities,
        letterboxdFilms,
        importedProfile
      ).counts,
    [movies, activities, letterboxdFilms, importedProfile]
  );

  const handleAddTmdbMovie = async (tmdbMovie: TmdbMovie) => {
    const client = new TmdbClient();
    const movie = MovieSchema.parse(client.toMovieRecord(tmdbMovie, crypto.randomUUID()));
    const library = addMovieToLibrary(movies, movie);

    if (library.added) {
      await storage.saveMovies(library.movies);
      setMovies(library.movies);
    }

    const selection = selectStudioFilmAfterTmdbAdd(
      library.movies,
      movie,
      activities
    );
    selectStudioFilm(selection.film);
    setGeneratorMode(selection.mode);
    setActiveTab('home');
    setStudioFocusRequest((request) => request + 1);
    showStatus(`Loaded "${selection.film.movie.title}" into Story Studio.`);
  };

  const hasLibrary = movies.length > 0;

  const stripItems: FilmWithActivity[] = useMemo(
    () => orderStripFilms(movies, activities),
    [movies, activities]
  );

  const handleSmartSubmit = async (raw: string) => {
    const route = routeSmartFieldInput(raw);

    if (route.kind === 'profile') {
      setImportIntent({ tab: 'profile', username: route.username });
      setIsImportModalOpen(true);
      return;
    }

    if (
      route.kind === 'short-link' ||
      route.kind === 'invalid' ||
      route.kind === 'hostile'
    ) {
      showStatus(route.message, 5000);
      return;
    }

    setSmartBusy(true);
    try {
      const wanted = normalizeTitle(route.title);
      let match = movies.find(
        (movie) => normalizeTitle(movie.title) === wanted
      );

      if (!match) {
        const client = new TmdbClient();
        const found = await client.searchMovies({
          query: route.title,
          page: 1,
        });
        const hit = found.results[0];
        if (hit) {
          const movie = MovieSchema.parse(
            client.toMovieRecord(hit, crypto.randomUUID())
          );
          const library = addMovieToLibrary(movies, movie);
          if (library.added) {
            await storage.saveMovies(library.movies);
            setMovies(library.movies);
          }
          match =
            library.movies.find((item) => item.tmdbId === hit.tmdbId) ?? movie;
        }
      }

      if (!match) {
        showStatus(`No film found for “${route.title}”.`, 4000);
        return;
      }

      const film = studioFilmForMovie(match, activities);
      selectStudioFilm(film);
      setGeneratorMode('single');
      setActiveTab('home');
      setStudioFocusRequest((request) => request + 1);
      showStatus(
        route.kind === 'review'
          ? `Loaded “${film.movie.title}”. Paste the review text to style it.`
          : `Loaded “${film.movie.title}” into the studio.`
      );
    } catch (error) {
      showStatus(
        error instanceof Error ? error.message : 'Film lookup failed.',
        5000
      );
    } finally {
      setSmartBusy(false);
    }
  };

  useEffect(() => {
    const shared = shareTargetInput(window.location.search);
    if (!shared) return;
    const url = new URL(window.location.href);
    url.search = '';
    window.history.replaceState({}, '', url.toString());
    setPendingShare(shared);
  }, []);

  useEffect(() => {
    if (!pendingShare || isLibraryLoading) return;
    const shared = pendingShare;
    setPendingShare(null);
    void handleSmartSubmit(shared);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingShare, isLibraryLoading]);

  return (
    <div className="flex min-h-screen flex-col bg-bg text-text">
      <AppBackground />
      <AppHeader
        activeTab={activeTab}
        onTabChange={setActiveTab}
        profile={importedProfile}
        onConnectProfile={() => setIsImportModalOpen(true)}
      />

      <main className="mx-auto flex w-full max-w-[1240px] flex-1 flex-col gap-10 px-5 pb-24 pt-8 sm:gap-12 sm:px-8 sm:pt-10 md:px-10 md:pb-14">
          {statusMessage && (
            <div
              role="status"
              className="fixed top-6 right-6 z-50 bg-elev border border-accent text-text px-4 py-3 rounded-md shadow-accent text-sm flex items-center gap-2 animate-fade-in"
            >
              <Check className="w-4 h-4 text-accent" aria-hidden="true" />
              <span>{statusMessage}</span>
            </div>
          )}

          {migrationNotice && (
            <div
              role="status"
              className="flex items-start justify-between gap-4 rounded-sm border border-accent/40 bg-accent-soft px-4 py-3 text-sm text-text"
            >
              <span>{migrationNotice}</span>
              <button
                type="button"
                onClick={() => setMigrationNotice(null)}
                className="shrink-0 text-xs font-medium text-accent hover:underline"
              >
                Dismiss
              </button>
            </div>
          )}

          {activeTab === 'movies' ? (
            <LibraryView
              movies={movies}
              activities={activities}
              onSelectFilmForStory={handleCreateStory}
              onAddTmdbMovie={handleAddTmdbMovie}
              onOpenImport={() => setIsImportModalOpen(true)}
              onSyncRecent={
                importedProfile
                  ? () => syncProfile(importedProfile.username)
                  : undefined
              }
              isSyncing={isSyncing}
              canSync={Boolean(importedProfile)}
            />
          ) : activeTab === 'templates' ? (
            <TemplateGalleryView
              selectedTemplateId={selectedTemplate.id}
              selectedLayoutId={singleLayout}
              onSelect={(template) => {
                setSelectedTemplate(template);
                setActiveTab('home');
                setStudioFocusRequest((request) => request + 1);
              }}
              onSelectLayout={(layout) => {
                setSingleLayout(layout.id as SingleFilmLayout);
                const palette = Object.values(storyTemplates).find(
                  (template) => template.id === layout.defaultPaletteId
                );
                if (palette) setSelectedTemplate(palette);
                setActiveTab('home');
                setStudioFocusRequest((request) => request + 1);
              }}
              onBack={() => setActiveTab('home')}
            />
          ) : (
            <>
              {heroMode === 'full' ? (
                <HomeHero
                  visual={heroVisual}
                  onSubmitUrl={handleSmartSubmit}
                  onUploadZip={() => setIsImportModalOpen(true)}
                  onSearchFilm={() => setActiveTab('movies')}
                  busy={smartBusy}
                />
              ) : (
                <HomeEmpty
                  heading={heroVisual}
                  subtitle={
                    hasLibrary
                      ? 'Paste a Letterboxd link or search for a film.'
                      : 'No films yet. Paste a link or search for a film.'
                  }
                  onSubmitUrl={handleSmartSubmit}
                  onUploadZip={() => setIsImportModalOpen(true)}
                  busy={smartBusy}
                />
              )}

              {syncError && (
                <div
                  role="status"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-line bg-elev/40 px-4 py-2 text-xs text-muted"
                >
                  <span>Profile sync failed: {syncError}</span>
                  <span className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!importedProfile) return;
                        setSyncError(null);
                        void syncProfile(importedProfile.username, { silent: true });
                      }}
                      className="min-h-9 rounded-sm border border-line px-3 text-xs text-text hover:border-accent"
                    >
                      Retry
                    </button>
                    <button
                      type="button"
                      onClick={() => setSyncError(null)}
                      className="min-h-9 rounded-sm px-2 text-xs text-muted hover:text-text"
                    >
                      Dismiss
                    </button>
                  </span>
                </div>
              )}

              {(isLibraryLoading || hasLibrary) && (
                <FilmStrip
                  items={stripItems}
                  loading={isLibraryLoading}
                  onSelect={handleCreateStory}
                  onViewAll={() => setActiveTab('movies')}
                />
              )}

              {(hasLibrary || isLibraryLoading) && (
              <div ref={studioRef}>
              {studioVisible || studioFocusRequest > 0 ? (
              <section
                id="story-studio"
                aria-labelledby="story-studio-heading"
                className="grid w-full scroll-mt-20 gap-10 border-b border-line pb-10 lg:grid-cols-[minmax(0,1fr)_minmax(320px,400px)] lg:items-start lg:gap-14"
              >
                <div className="flex w-full min-w-0 flex-col gap-8">
                  <div className="flex flex-col gap-3">
                    <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 border-b border-line pb-4">
                      <h2
                        id="story-studio-heading"
                        className="min-w-0 font-display text-3xl font-medium leading-tight text-text sm:text-4xl"
                      >
                        {generatorMode === 'single'
                          ? selectedFilm?.movie.title ?? 'Story studio'
                          : topFourTitle}
                      </h2>

                      <div
                        role="group"
                        aria-label="Story mode"
                        className="flex items-center gap-1"
                      >
                        <button
                          type="button"
                          aria-pressed={generatorMode === 'single'}
                          onClick={() => setGeneratorMode('single')}
                          className={`min-h-11 rounded-sm px-3 text-sm transition-colors ${
                            generatorMode === 'single'
                              ? 'bg-accent font-semibold text-on-accent'
                              : 'text-muted hover:text-text'
                          }`}
                        >
                          Single Film
                        </button>
                        <button
                          type="button"
                          aria-pressed={generatorMode === 'top4'}
                          onClick={() => setGeneratorMode('top4')}
                          className={`flex min-h-11 items-center gap-1.5 rounded-sm px-3 text-sm transition-colors ${
                            generatorMode === 'top4'
                              ? 'bg-accent font-semibold text-on-accent'
                              : 'text-muted hover:text-text'
                          }`}
                        >
                          <Grid2X2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Top Four</span>
                        </button>
                      </div>
                    </div>

                    <p className="text-sm text-muted">
                      {generatorMode === 'single'
                        ? 'Pick a layout and palette, then write your review.'
                        : 'A 2 × 2 poster grid built from your four chosen films.'}
                    </p>
                  </div>

                  {generatorMode === 'single' && (
                    <div className="flex flex-col gap-3">
                      <h3 className="text-xs font-medium text-muted">Layout</h3>
                      <div className="flex flex-wrap gap-2">
                        {storyLayouts.map((variant) => (
                          <button
                            key={variant.id}
                            type="button"
                            onClick={() => {
                              flushStudioReview();
                              setSingleLayout(variant.id as SingleFilmLayout);
                            }}
                            className={`min-h-11 rounded-sm border px-3 text-sm transition-colors ${
                              singleLayout === variant.id
                                ? 'border-accent bg-accent-soft text-text'
                                : 'border-line text-muted hover:border-muted hover:text-text'
                            }`}
                          >
                            {variant.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {generatorMode === 'top4' && (
                    <div className="flex flex-wrap items-center justify-between gap-3 border-y border-line py-4">
                      <span className="text-sm text-text">
                        {topFourFilms.length} films in the 2 × 2 grid
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsTopFourModalOpen(true)}
                        className="min-h-11 rounded-sm border border-line px-4 text-sm text-accent transition-colors hover:border-accent"
                      >
                        Customize 4 slots
                      </button>
                    </div>
                  )}

                  <div className="flex flex-col gap-3">
                    <h3 className="text-xs font-medium text-muted">Palette</h3>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {Object.values(storyTemplates).map((template) => (
                        <TemplateCard
                          key={template.id}
                          template={template}
                          isSelected={selectedTemplate.id === template.id}
                          onSelect={(tmpl) => {
                            flushStudioReview();
                            setSelectedTemplate(tmpl);
                          }}
                        />
                      ))}
                    </div>
                  </div>

                  {generatorMode === 'single' && studioReview && (
                    <div className="flex flex-col gap-2">
                      <label
                        htmlFor="studio-review"
                        className="text-xs font-medium text-muted"
                      >
                        Your review
                      </label>
                      <ReviewComposer
                        id="studio-review"
                        value={studioReview.draft}
                        style={studioReview.draftStyle}
                        posterUrl={
                          selectedFilm
                            ? moviePosterUrl(selectedFilm.movie, 'thumbnail')
                            : null
                        }
                        paletteText={selectedTemplate.text}
                        paletteAccent={selectedTemplate.accent}
                        onChange={(text) =>
                          setStudioReview((state) =>
                            state ? editStudioReview(state, text) : state
                          )
                        }
                        onStyleChange={(style) =>
                          setStudioReview((state) =>
                            state ? editStudioReviewStyle(state, style) : state
                          )
                        }
                      />
                    </div>
                  )}
                </div>

                <div className="flex w-full justify-center lg:justify-end">
                  {previewFilm ? (
                    <StoryCardPreview
                      mode={generatorMode}
                      singleFilm={previewFilm}
                      topFourFilms={previewTopFour}
                      topFourTitle={topFourTitle}
                      singleLayout={singleLayout}
                      template={selectedTemplate}
                      artwork={{
                        movie: selectedFilm?.movie ?? previewFilm.movie,
                        onChange: (next) => {
                          if (selectedFilm) {
                            handleArtworkChange(selectedFilm.movie.id, next);
                          }
                        },
                      }}
                    />
                  ) : (
                    <div className="flex aspect-[9/16] w-full max-w-[400px] flex-col justify-between rounded-md border border-line bg-surface/50 p-5">
                      <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
                        <Clapperboard
                          className="h-5 w-5 text-muted"
                          aria-hidden="true"
                        />
                        <p className="text-[13px] text-muted">
                          Your 9:16 story preview appears here
                        </p>
                      </div>
                      <span className="font-mono text-[11px] text-muted">
                        1080 x 1920
                      </span>
                    </div>
                  )}
                </div>
              </section>
              ) : (
                <div className="min-h-[640px]" aria-hidden="true" />
              )}
              </div>
              )}

            </>
          )}
      </main>
      <TmdbAttribution />

      <ImportModal
        isOpen={isImportModalOpen}
        onClose={() => {
          setIsImportModalOpen(false);
          setImportIntent(null);
        }}
        profile={importedProfile}
        syncState={syncState}
        clearCounts={clearCounts}
        matchProgress={matchProgress}
        unmatchedCount={importMeta?.unmatchedCount ?? 0}
        isSyncing={isSyncing}
        onImportExport={handleImportExport}
        onSyncProfile={(username) => syncProfile(username)}
        onClearImported={handleClearImported}
        initialTab={importIntent?.tab}
        initialUsername={importIntent?.username}
      />

      <TopFourPickerModal
        isOpen={isTopFourModalOpen}
        onClose={() => setIsTopFourModalOpen(false)}
        movies={movies}
        selectedMovies={topFourFilms}
        onSave={(updated, title) => {
          setTopFourFilms(updated);
          setTopFourTitle(title);
          showStatus('Top Four films updated.', 3000);
        }}
      />
    </div>
  );
}
