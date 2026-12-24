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
import {
  MigrationNotice,
  StatusToast,
  SyncErrorBanner,
} from '@/components/StudioNotices';
import { AppBackground } from '@/components/AppBackground';
import { FilmStrip } from '@/components/FilmStrip';
import { HomeEmpty, HomeHero } from '@/components/HomeHero';
import { HomeSearch } from '@/components/HomeSearch';
import type { StudioTab } from '@/components/StoryBuilder';
import type { SyncOutcome } from '@/components/ImportModal';
import { TmdbAttribution } from '@/components/TmdbAttribution';

const StoryBuilder = dynamic(
  () =>
    import('@/components/StoryBuilder').then((mod) => mod.StoryBuilder),
  {
    ssr: false,
    loading: () => (
      <div className="min-h-[640px]" aria-hidden="true" />
    ),
  }
);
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
import type { FilmWithActivity } from '@/data/mockFilms';
import { storyTemplates, type TemplatePreset } from '@reelstory/ui-tokens';
import {
  IndexedDbStorageAdapter,
  createBackup,
  restoreBackup,
} from '@reelstory/storage';
import type { SingleFilmLayout } from '@reelstory/templates';
import type {
  ArtworkOverride,
  BackupBundle,
  FilmActivity,
  ImportedProfile,
  ImportMeta,
  LetterboxdFilmRecord,
  LetterboxdSyncState,
  Movie,
  TmdbMovie,
} from '@reelstory/validation';
import { MovieSchema } from '@reelstory/validation';
import { LetterboxdClient, TmdbClient } from '@reelstory/api-client';
import {
  movieIdForFilmKey,
  parseLetterboxdRss,
  shouldAutoSync,
  type LetterboxdExportResult,
} from '@reelstory/profile-import';
import {
  addMovieToLibrary,
  commitStudioReview,
  editStudioReview,
  editStudioReviewStyle,
  isStudioReviewDirty,
  openStudioReview,
  previewFilmFor,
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
  backupFileName,
  downloadJson,
  safetyBackupFileName,
} from '@/lib/backup-ui';
import { useDeferredMount } from '@/lib/use-deferred-mount';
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
  const [studioTab, setStudioTab] = useState<StudioTab>('layout');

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

  const [lastBackupAt, setLastBackupAt] = useState<string | undefined>();
  const [studioVisible, setStudioVisible] = useState(false);
  const studioRef = useRef<HTMLDivElement>(null);
  const deferredReady = useDeferredMount(2000);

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
        const [
          storedMovies,
          storedActivities,
          storedProfile,
          films,
          meta,
          sync,
          storedSettings,
        ] = await Promise.all([
          storage.getMovies(),
          storage.getActivities(),
          storage.getProfile(),
          storage.getLetterboxdFilms(),
          storage.getImportMeta(),
          storage.getSyncState(),
          storage.getSettings(),
        ]);

        if (cancelled) return;
        if (migration.notice) setMigrationNotice(migration.notice);
        setMovies(storedMovies);
        setActivities(storedActivities);
        setImportedProfile(storedProfile);
        setLetterboxdFilms(films);
        setImportMeta(meta);
        setSyncState(sync);
        setLastBackupAt(storedSettings.lastBackupAt);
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

  const previewFilm = useMemo(
    () =>
      previewFilmFor({
        film: selectedFilm,
        mode: generatorMode,
        review: studioReview,
        profileUsername: importedProfile?.username,
      }),
    [generatorMode, selectedFilm, studioReview, importedProfile]
  );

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
    setStudioTab('review');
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
    setStudioTab(selection.mode === 'single' ? 'review' : 'layout');
    setStudioFocusRequest((request) => request + 1);
    showStatus(`Loaded "${selection.film.movie.title}" into Story Studio.`);
  };

  const handleBackupDownload = async () => {
    const bundle = await createBackup(storage);
    downloadJson(backupFileName(), bundle);
    const savedAt = new Date().toISOString();
    await storage.saveSettings({ lastBackupAt: savedAt });
    setLastBackupAt(savedAt);
  };

  const handleSafetyBackupDownload = async () => {
    const bundle = await createBackup(storage);
    downloadJson(safetyBackupFileName(), bundle);
  };

  const handleRestoreBackup = async (bundle: BackupBundle) => {
    await restoreBackup(storage, bundle);
    const [movies, activities, profile, films, meta, sync, settings] =
      await Promise.all([
        storage.getMovies(),
        storage.getActivities(),
        storage.getProfile(),
        storage.getLetterboxdFilms(),
        storage.getImportMeta(),
        storage.getSyncState(),
        storage.getSettings(),
      ]);
    setMovies(movies);
    setActivities(activities);
    setImportedProfile(profile);
    setLetterboxdFilms(films);
    setImportMeta(meta);
    setSyncState(sync);
    const safetyBackupAt = new Date().toISOString();
    await storage.saveSettings({ lastBackupAt: safetyBackupAt });
    setLastBackupAt(safetyBackupAt);
    setTopFourFilms(movies.slice(0, 4));
    setSyncError(null);
    setMatchProgress(null);
    matchQueueStarted.current = false;

    const template = Object.values(storyTemplates).find(
      (item) => item.id === settings.defaultTemplateId
    );
    if (template) setSelectedTemplate(template);

    const firstActivity = activities[0];
    const firstMovie = firstActivity
      ? movies.find((movie) => movie.id === firstActivity.movieId)
      : undefined;
    selectFilm(
      firstActivity && firstMovie
        ? { movie: firstMovie, activity: firstActivity }
        : null
    );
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
      setStudioTab('review');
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

  const openImport = useCallback(() => setIsImportModalOpen(true), []);
  const openLibrary = useCallback(() => setActiveTab('movies'), []);
  const submitRef = useRef(handleSmartSubmit);
  useEffect(() => {
    submitRef.current = handleSmartSubmit;
  });
  const submitSmart = useCallback((raw: string) => submitRef.current(raw), []);

  const handleDiscoveryMovie = async (tmdbMovie: TmdbMovie) => {
    const client = new TmdbClient();
    const details = await client.getMovieDetails(tmdbMovie.tmdbId);
    await handleAddTmdbMovie(details);
  };
  const discoveryRef = useRef(handleDiscoveryMovie);
  useEffect(() => {
    discoveryRef.current = handleDiscoveryMovie;
  });
  const selectDiscoveryMovie = useCallback(
    (movie: TmdbMovie) => discoveryRef.current(movie),
    []
  );
  const openProfileImport = useCallback((username?: string) => {
    setImportIntent({ tab: 'profile', username });
    setIsImportModalOpen(true);
  }, []);
  const discovery = useMemo(
    () => (
      <HomeSearch
        onSelectMovie={selectDiscoveryMovie}
        onImportProfile={openProfileImport}
        onOpenLink={submitSmart}
      />
    ),
    [selectDiscoveryMovie, openProfileImport, submitSmart]
  );

  const hero = useMemo(
    () =>
      heroMode === 'full' ? (
        <HomeHero
          visual={heroVisual}
          discovery={discovery}
          onSubmitUrl={submitSmart}
          onUploadZip={openImport}
          onSearchFilm={openLibrary}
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
          discovery={discovery}
          onSubmitUrl={submitSmart}
          onUploadZip={openImport}
          busy={smartBusy}
        />
      ),
    [
      heroMode,
      heroVisual,
      discovery,
      hasLibrary,
      smartBusy,
      submitSmart,
      openImport,
      openLibrary,
    ]
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const shared = params.get('share') ?? shareTargetInput(window.location.search);
    const notice = params.get('shareNotice');
    if (!shared && !notice) return;

    const url = new URL(window.location.href);
    url.search = '';
    window.history.replaceState({}, '', url.toString());

    if (shared) {
      setPendingShare(shared);
      return;
    }

    const messages: Record<string, string> = {
      'short-link': 'Short links cannot be opened here. Paste the full Letterboxd URL.',
      hostile: 'That link is not a trusted Letterboxd URL.',
      invalid: 'That does not look like a Letterboxd link.',
      empty: 'Nothing was shared.',
    };
    showStatus(messages[notice ?? ''] ?? 'Could not open that share link.', 5000);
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
          {statusMessage && <StatusToast message={statusMessage} />}

          {migrationNotice && (
            <MigrationNotice
              notice={migrationNotice}
              onDismiss={() => setMigrationNotice(null)}
            />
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
              lastBackupAt={lastBackupAt}
              onDownloadBackup={handleBackupDownload}
              onDownloadSafetyBackup={handleSafetyBackupDownload}
              onRestoreBackup={handleRestoreBackup}
            />
          ) : activeTab === 'templates' ? (
            <TemplateGalleryView
              selectedTemplateId={selectedTemplate.id}
              selectedLayoutId={singleLayout}
              onSelect={(template) => {
                setSelectedTemplate(template);
                setActiveTab('home');
                setStudioTab('style');
                setStudioFocusRequest((request) => request + 1);
              }}
              onSelectLayout={(layout) => {
                setSingleLayout(layout.id as SingleFilmLayout);
                const palette = Object.values(storyTemplates).find(
                  (template) => template.id === layout.defaultPaletteId
                );
                if (palette) setSelectedTemplate(palette);
                setActiveTab('home');
                setStudioTab('layout');
                setStudioFocusRequest((request) => request + 1);
              }}
              onBack={() => setActiveTab('home')}
            />
          ) : (
            <>
              {hero}

              {syncError && (
                <SyncErrorBanner
                  error={syncError}
                  onRetry={() => {
                    if (!importedProfile) return;
                    setSyncError(null);
                    void syncProfile(importedProfile.username, { silent: true });
                  }}
                  onDismiss={() => setSyncError(null)}
                />
              )}

              {(isLibraryLoading || hasLibrary) &&
                (deferredReady ? (
                  <FilmStrip
                    items={stripItems}
                    loading={isLibraryLoading}
                    onSelect={handleCreateStory}
                    onViewAll={() => setActiveTab('movies')}
                  />
                ) : (
                  <div className="min-h-[300px]" aria-hidden="true" />
                ))}

              {(hasLibrary || isLibraryLoading) && (
                <div ref={studioRef}>
                  {studioFocusRequest > 0 ||
                  (deferredReady && studioVisible) ? (
                    <StoryBuilder
                      generatorMode={generatorMode}
                      onGeneratorModeChange={setGeneratorMode}
                      singleLayout={singleLayout}
                      onSingleLayoutChange={(layout) => {
                        flushStudioReview();
                        setSingleLayout(layout);
                      }}
                      selectedTemplate={selectedTemplate}
                      onTemplateChange={(template) => {
                        flushStudioReview();
                        setSelectedTemplate(template);
                      }}
                      topFourTitle={topFourTitle}
                      topFourFilms={topFourFilms}
                      previewTopFour={previewTopFour}
                      previewFilm={previewFilm}
                      selectedFilm={selectedFilm}
                      studioReview={studioReview}
                      onReviewChange={(text) =>
                        setStudioReview((state) =>
                          state ? editStudioReview(state, text) : state
                        )
                      }
                      onReviewStyleChange={(style) =>
                        setStudioReview((state) =>
                          state ? editStudioReviewStyle(state, style) : state
                        )
                      }
                      onArtworkChange={handleArtworkChange}
                      onOpenTopFourPicker={() => setIsTopFourModalOpen(true)}
                      activeTab={studioTab}
                      onTabChange={setStudioTab}
                    />
                  ) : (
                    <div className="min-h-[640px]" aria-hidden="true" />
                  )}
                </div>
              )}

            </>
          )}
      </main>
      <TmdbAttribution />

      {isImportModalOpen && (
        <ImportModal
          isOpen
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
      )}

      {isTopFourModalOpen && (
        <TopFourPickerModal
          isOpen
          onClose={() => setIsTopFourModalOpen(false)}
          movies={movies}
          selectedMovies={topFourFilms}
          onSave={(updated, title) => {
            setTopFourFilms(updated);
            setTopFourTitle(title);
            showStatus('Top Four films updated.', 3000);
          }}
        />
      )}
    </div>
  );
}
