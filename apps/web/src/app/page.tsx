'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { AppHeader } from '@/components/AppHeader';
import { StoryPromptStrip } from '@/components/StoryPromptStrip';
import { ImportStrip } from '@/components/ImportStrip';
import { PosterCard } from '@/components/PosterCard';
import { TemplateCard } from '@/components/TemplateCard';
import { StoryCardPreview } from '@/components/StoryCardPreview';
import { ImportModal } from '@/components/ImportModal';
import { ReviewComposer } from '@/components/ReviewComposer';
import { LetterboxdProfileBadge } from '@/components/LetterboxdProfileBadge';
import { LibraryView } from '@/components/LibraryView';
import { TopFourPickerModal } from '@/components/TopFourPickerModal';
import { TemplateGalleryView } from '@/components/TemplateGalleryView';
import { TmdbAttribution } from '@/components/TmdbAttribution';
import { mockRecentWatches, type FilmWithActivity } from '@/data/mockFilms';
import { storyLayouts, storyTemplates, type TemplatePreset } from '@reelstory/ui-tokens';
import { IndexedDbStorageAdapter } from '@reelstory/storage';
import type { SingleFilmLayout } from '@reelstory/templates';
import { MovieSchema, type Movie, type FilmActivity, type ImportedProfile, type TmdbMovie, type ArtworkOverride } from '@reelstory/validation';
import { TmdbClient } from '@reelstory/movie-providers';
import { Grid2X2, Check } from 'lucide-react';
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
  applyReview,
  type StudioReviewState,
} from '@/lib/story-studio';
import { withEffectiveArtwork } from '@/lib/artwork';

export default function HomePage() {
  const [activeTab, setActiveTab] = useState('home');
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isTopFourModalOpen, setIsTopFourModalOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [generatorMode, setGeneratorMode] = useState<'single' | 'top4'>('single');
  const [singleLayout, setSingleLayout] = useState<SingleFilmLayout>('poster');
  const [topFourTitle, setTopFourTitle] = useState('TOP FOUR FAVORITES');

  const storage = useMemo(() => new IndexedDbStorageAdapter(), []);
  const [movies, setMovies] = useState<Movie[]>(() => mockRecentWatches.map((w) => w.movie));
  const [activities, setActivities] = useState<FilmActivity[]>(() =>
    mockRecentWatches.map((w) => w.activity)
  );

  const [importedProfile, setImportedProfile] = useState<ImportedProfile | null>(null);

  const [topFourFilms, setTopFourFilms] = useState<Movie[]>(() =>
    mockRecentWatches.slice(0, 4).map((w) => w.movie)
  );

  const [selectedFilm, setSelectedFilm] = useState<FilmWithActivity>(
    mockRecentWatches[0]!
  );

  const [selectedTemplate, setSelectedTemplate] = useState<TemplatePreset>(
    storyTemplates.noir!
  );

  const [studioReview, setStudioReview] = useState<StudioReviewState>(() =>
    openStudioReview(selectedFilm)
  );
  const [studioFocusRequest, setStudioFocusRequest] = useState(0);

  useEffect(() => {
    async function loadStored() {
      try {
        await storage.init();
        const storedMovies = await storage.getMovies();
        const storedActivities = await storage.getActivities();
        const storedProfile = await storage.getProfile();

        if (storedMovies.length > 0 && storedActivities.length > 0) {
          setMovies(storedMovies);
          setActivities(storedActivities);
          setTopFourFilms(storedMovies.slice(0, 4));

          const latestAct = storedActivities[0];
          if (latestAct) {
            const correspondingMovie = storedMovies.find((m) => m.id === latestAct.movieId);
            if (correspondingMovie) {
              const film = { movie: correspondingMovie, activity: latestAct };
              setSelectedFilm(film);
              setStudioReview(openStudioReview(film));
            }
          }
        } else {
          const seedMovies = mockRecentWatches.map((w) => w.movie);
          const seedActivities = mockRecentWatches.map((w) => w.activity);
          await storage.saveMovies(seedMovies);
          await storage.saveActivities(seedActivities);
        }

        if (storedProfile) setImportedProfile(storedProfile);
      } catch (err) {
        console.warn('Storage initialization fallback:', err);
      }
    }
    loadStored();
  }, [storage]);

  const showStatus = (message: string, duration = 3500) => {
    setStatusMessage(message);
    setTimeout(() => setStatusMessage(null), duration);
  };

  const flushStudioReview = () => {
    if (!isStudioReviewDirty(studioReview)) return;
    const nextFilm = applyReview(
      selectedFilm,
      studioReview.draft,
      studioReview.draftStyle
    );
    const nextActivities = saveReviewForMovie(activities, nextFilm);
    setActivities(nextActivities);
    void storage.saveActivities(nextActivities);
    setStudioReview((state) => commitStudioReview(state));
  };

  const selectStudioFilm = (film: FilmWithActivity) => {
    flushStudioReview();
    setSelectedFilm(film);
    setStudioReview(openStudioReview(film));
  };

  useEffect(() => {
    if (!isStudioReviewDirty(studioReview)) return;
    const timer = window.setTimeout(() => {
      const committed = commitStudioReview(studioReview);
      setStudioReview(committed);
      const nextFilm = applyReview(
        selectedFilm,
        committed.preview,
        committed.previewStyle
      );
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

  const previewFilm = useMemo<FilmWithActivity>(() => {
    const baseFilm =
      generatorMode !== 'single' ||
      studioReview.filmKey !== filmKey(selectedFilm) ||
      previewMatchesFilm(studioReview, selectedFilm)
        ? selectedFilm
        : applyReview(
            selectedFilm,
            studioReview.preview,
            studioReview.previewStyle
          );

    return { ...baseFilm, movie: withEffectiveArtwork(baseFilm.movie) };
  }, [generatorMode, selectedFilm, studioReview]);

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
      if (current.movie.id !== movieId) return current;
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
  };

  const handleImportComplete = async (
    mergedMovies: Movie[],
    mergedActivities: FilmActivity[],
    summary: {
      newCount: number;
      skippedCount: number;
      source: string;
      profile?: { username: string; letterboxdUrl: string; avatarUrl?: string };
    }
  ) => {
    setMovies(mergedMovies);
    setActivities(mergedActivities);

    try {
      await storage.saveMovies(mergedMovies);
      await storage.saveActivities(mergedActivities);
    } catch (e) {
      console.warn('Failed to save to IndexedDB:', e);
    }

    if (summary.profile) {
      const profile: ImportedProfile = {
        id: 'letterboxd-profile',
        username: summary.profile.username,
        letterboxdUrl: summary.profile.letterboxdUrl,
        avatarUrl: summary.profile.avatarUrl,
        streakCount: 0,
        yearFilmCount: 0,
        totalLogged: mergedActivities.length,
        lastSyncedAt: new Date().toISOString(),
      };
      setImportedProfile(profile);
      try {
        await storage.saveProfile(profile);
      } catch (e) {
        console.warn('Failed to save Letterboxd profile:', e);
      }
    }

    if (mergedActivities[0]) {
      const topMovie = mergedMovies.find((m) => m.id === mergedActivities[0]?.movieId);
      if (topMovie) {
        const film = { movie: topMovie, activity: mergedActivities[0] };
        setSelectedFilm(film);
        setStudioReview(openStudioReview(film));
      }
    }

    showStatus(`Library updated: +${summary.newCount} activities from ${summary.source}`, 4000);
  };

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

  const recentWatchesList: FilmWithActivity[] = useMemo(() => {
    const movieMap = new Map(movies.map((m) => [m.id, m]));
    const result: FilmWithActivity[] = [];
    const seenMovieIds = new Set<string>();

    for (const act of activities) {
      if (!seenMovieIds.has(act.movieId) && movieMap.has(act.movieId)) {
        seenMovieIds.add(act.movieId);
        result.push({ movie: movieMap.get(act.movieId)!, activity: act });
      }
      if (result.length >= 5) break;
    }
    return result;
  }, [movies, activities]);

  return (
    <div className="flex min-h-screen flex-col bg-bg text-text">
      <AppHeader activeTab={activeTab} onTabChange={setActiveTab} />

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

          {activeTab === 'movies' ? (
            <LibraryView
              movies={movies}
              activities={activities}
              onSelectFilmForStory={handleCreateStory}
              onAddTmdbMovie={handleAddTmdbMovie}
              onOpenImport={() => setIsImportModalOpen(true)}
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
              <header className="relative flex flex-col gap-5 border-b border-line pb-8 sm:flex-row sm:items-end sm:justify-between">
                <div
                  className="pointer-events-none absolute -left-12 -top-16 -z-10 h-80 w-80 rounded-full bg-glow blur-[110px]"
                  aria-hidden="true"
                />

                <div className="max-w-2xl">
                  <h1 className="font-display text-[42px] font-medium leading-[0.98] tracking-[-0.01em] text-text sm:text-5xl">
                    Your movies. Your stories.
                  </h1>
                  <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
                    Turn your Letterboxd diary into cinematic story cards.
                    Local-first, no watermarks, ready for Instagram.
                  </p>
                </div>

                <div className="flex items-center gap-5 font-mono text-[11px] text-muted">
                  {importedProfile && (
                    <LetterboxdProfileBadge profile={importedProfile} />
                  )}
                  <span>{movies.length} films in library</span>
                  <span className="h-3 w-px bg-line" aria-hidden="true" />
                  <span>Browser storage</span>
                </div>
              </header>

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
                          ? selectedFilm.movie.title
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

                  {generatorMode === 'single' && (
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
                        onChange={(text) =>
                          setStudioReview((state) =>
                            editStudioReview(state, text)
                          )
                        }
                        onStyleChange={(style) =>
                          setStudioReview((state) =>
                            editStudioReviewStyle(state, style)
                          )
                        }
                      />
                    </div>
                  )}
                </div>

                <div className="flex w-full justify-center lg:justify-end">
                  <StoryCardPreview
                    mode={generatorMode}
                    singleFilm={previewFilm}
                    topFourFilms={topFourFilms}
                    topFourTitle={topFourTitle}
                    singleLayout={singleLayout}
                    template={selectedTemplate}
                    artwork={{
                      movie: selectedFilm.movie,
                      onChange: (next) =>
                        handleArtworkChange(selectedFilm.movie.id, next),
                    }}
                  />
                </div>
              </section>

              {recentWatchesList[0] && (
                <StoryPromptStrip
                  item={recentWatchesList[0]}
                  onCreateStory={handleCreateStory}
                />
              )}

              <section aria-labelledby="recent-watches-heading" className="flex flex-col gap-6">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h2 id="recent-watches-heading" className="font-display text-3xl font-medium text-text">
                      Recent watches
                    </h2>
                    <p className="mt-1 text-sm text-muted">
                      Choose a film from your diary to compose a story card.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('movies')}
                    className="min-h-11 text-sm text-accent transition-colors hover:text-accent-hover"
                  >
                    View all {movies.length} films
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-5">
                  {recentWatchesList.map((item) => (
                    <PosterCard
                      key={item.movie.id}
                      item={item}
                      onSelect={handleCreateStory}
                    />
                  ))}
                </div>
              </section>

              <ImportStrip
                onImportUrl={() => setIsImportModalOpen(true)}
                onUploadCsv={() => setIsImportModalOpen(true)}
              />
            </>
          )}
      </main>
      <TmdbAttribution />

      <ImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        existingMovies={movies}
        existingActivities={activities}
        onImportComplete={handleImportComplete}
        onPullFilm={handleAddTmdbMovie}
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
