'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { SidebarRail } from '@/components/SidebarRail';
import { StoryPromptStrip } from '@/components/StoryPromptStrip';
import { ImportStrip } from '@/components/ImportStrip';
import { PosterCard } from '@/components/PosterCard';
import { TemplateCard } from '@/components/TemplateCard';
import { StoryCardPreview } from '@/components/StoryCardPreview';
import { ImportModal } from '@/components/ImportModal';
import { LibraryView } from '@/components/LibraryView';
import { TopFourPickerModal } from '@/components/TopFourPickerModal';
import { StoryEditor } from '@/components/StoryEditor';
import { TemplateGalleryView } from '@/components/TemplateGalleryView';
import { SavedProjectsView } from '@/components/SavedProjectsView';
import { TmdbAttribution } from '@/components/TmdbAttribution';
import { mockRecentWatches, type FilmWithActivity } from '@/data/mockFilms';
import { storyLayouts, storyTemplates, type TemplatePreset } from '@reelstory/ui-tokens';
import { IndexedDbStorageAdapter, type StoryProject } from '@reelstory/storage';
import type { SingleFilmLayout } from '@reelstory/templates';
import { MovieSchema, type Movie, type FilmActivity, type TmdbMovie } from '@reelstory/validation';
import { TmdbClient } from '@reelstory/movie-providers';
import { Film, Database, Grid2X2, Check } from 'lucide-react';
import {
  STUDIO_REVIEW_MAX_LENGTH,
  addMovieToLibrary,
  commitStudioReview,
  editStudioReview,
  filmKey,
  openStudioReview,
  reviewForFilm,
  saveReviewForMovie,
  selectStudioFilmAfterTmdbAdd,
  applyReview,
  type StudioReviewState,
} from '@/lib/story-studio';

export default function HomePage() {
  const [activeTab, setActiveTab] = useState('home');
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isTopFourModalOpen, setIsTopFourModalOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [storageReady, setStorageReady] = useState(false);
  const [openedProject, setOpenedProject] = useState<StoryProject | null>(null);

  const [generatorMode, setGeneratorMode] = useState<'single' | 'top4'>('single');
  const [singleLayout, setSingleLayout] = useState<SingleFilmLayout>('poster');
  const [topFourTitle, setTopFourTitle] = useState('TOP FOUR FAVORITES');

  const storage = useMemo(() => new IndexedDbStorageAdapter(), []);
  const [movies, setMovies] = useState<Movie[]>(() => mockRecentWatches.map((w) => w.movie));
  const [activities, setActivities] = useState<FilmActivity[]>(() =>
    mockRecentWatches.map((w) => w.activity)
  );

  const [topFourFilms, setTopFourFilms] = useState<Movie[]>(() =>
    mockRecentWatches.slice(0, 4).map((w) => w.movie)
  );

  const [selectedFilm, setSelectedFilm] = useState<FilmWithActivity>(
    mockRecentWatches[0] || {
      movie: {
        id: 'film-1',
        title: 'Past Lives',
        releaseYear: 2023,
        posterUrl: 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&w=800&q=80',
        genres: [],
      },
      activity: {
        id: 'act-1',
        movieId: 'film-1',
        type: 'watch',
        loggedDate: '2026-11-28',
        rating: 5.0,
        isRewatch: false,
        like: true,
        tags: [],
        source: 'letterboxd_rss',
      },
    }
  );

  const [selectedTemplate, setSelectedTemplate] = useState<TemplatePreset>(
    storyTemplates.noir || {
      id: 'noir',
      name: 'Noir',
      bestFor: 'Default, any poster',
      bg: '#0A0A0C',
      text: '#F2EFE8',
      accent: '#E6A94B',
      canvas: { width: 1080, height: 1920, aspectRatio: '9:16' },
    }
  );

  const [studioReview, setStudioReview] = useState<StudioReviewState>(() =>
    openStudioReview(selectedFilm)
  );
  const [studioFocusRequest, setStudioFocusRequest] = useState(0);

  useEffect(() => {
    async function loadStored() {
      try {
        await storage.init();
        setStorageReady(true);
        const storedMovies = await storage.getMovies();
        const storedActivities = await storage.getActivities();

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
      } catch (err) {
        setStorageReady(true);
        console.warn('Storage initialization fallback:', err);
      }
    }
    loadStored();
  }, [storage]);

  const flushStudioReview = () => {
    if (studioReview.draft === studioReview.preview) return;
    const nextFilm = applyReview(selectedFilm, studioReview.draft);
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
    if (studioReview.draft === studioReview.preview) return;
    const timer = window.setTimeout(() => {
      const committed = commitStudioReview(studioReview);
      setStudioReview(committed);
      const nextFilm = applyReview(selectedFilm, committed.preview);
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
    if (
      generatorMode !== 'single' ||
      studioReview.filmKey !== filmKey(selectedFilm) ||
      studioReview.preview === reviewForFilm(selectedFilm)
    ) {
      return selectedFilm;
    }
    return applyReview(selectedFilm, studioReview.preview);
  }, [generatorMode, selectedFilm, studioReview]);

  const handleCreateStory = (item: FilmWithActivity) => {
    selectStudioFilm(item);
    setGeneratorMode('single');
    setOpenedProject(null);
    setActiveTab('create');
    setStatusMessage(`Loaded "${item.movie.title}" into story studio.`);
    setTimeout(() => setStatusMessage(null), 3500);
  };

  const handleImportComplete = async (
    mergedMovies: Movie[],
    mergedActivities: FilmActivity[],
    summary: { newCount: number; skippedCount: number; source: string }
  ) => {
    setMovies(mergedMovies);
    setActivities(mergedActivities);

    try {
      await storage.saveMovies(mergedMovies);
      await storage.saveActivities(mergedActivities);
    } catch (e) {
      console.warn('Failed to save to IndexedDB:', e);
    }

    if (mergedActivities[0]) {
      const topMovie = mergedMovies.find((m) => m.id === mergedActivities[0]?.movieId);
      if (topMovie) {
        const film = { movie: topMovie, activity: mergedActivities[0] };
        setSelectedFilm(film);
        setStudioReview(openStudioReview(film));
      }
    }

    setStatusMessage(`Library updated: +${summary.newCount} activities from ${summary.source}`);
    setTimeout(() => setStatusMessage(null), 4000);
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
    setStatusMessage(`Loaded "${selection.film.movie.title}" into Story Studio.`);
    setTimeout(() => setStatusMessage(null), 3500);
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
    <div className="min-h-screen bg-bg text-text flex flex-col md:flex-row">
      <SidebarRail activeTab={activeTab} onTabChange={setActiveTab} />

      <div className="flex-1 md:pl-[76px] flex flex-col">
        <main className="w-full max-w-[1180px] mx-auto px-5 sm:px-8 md:px-10 py-10 pb-24 sm:py-14 md:pb-14 flex flex-col gap-12 sm:gap-14">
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
          ) : activeTab === 'create' ? (
            <StoryEditor
              key={`${openedProject?.id ?? selectedFilm.activity.id}-${openedProject?.updatedAt ?? selectedTemplate.id}`}
              film={selectedFilm}
              mode={generatorMode}
              topFourFilms={topFourFilms}
              topFourTitle={topFourTitle}
              singleLayout={singleLayout}
              templateId={selectedTemplate.id}
              storage={storage}
              storageReady={storageReady}
              initialProject={openedProject}
              onBack={() => {
                setOpenedProject(null);
                setActiveTab('home');
              }}
            />
          ) : activeTab === 'templates' ? (
            <TemplateGalleryView
              selectedTemplateId={selectedTemplate.id}
              selectedLayoutId={singleLayout}
              onSelect={(template) => {
                setSelectedTemplate(template);
                setOpenedProject(null);
                setActiveTab('create');
              }}
              onSelectLayout={(layout) => {
                setSingleLayout(layout.id as SingleFilmLayout);
                const palette = Object.values(storyTemplates).find(
                  (template) => template.id === layout.defaultPaletteId
                );
                if (palette) setSelectedTemplate(palette);
                setOpenedProject(null);
                setActiveTab('create');
              }}
              onBack={() => setActiveTab('home')}
            />
          ) : activeTab === 'projects' ? (
            <SavedProjectsView
              storage={storage}
              storageReady={storageReady}
              onOpen={(project) => {
                setOpenedProject(project);
                setActiveTab('create');
              }}
              onBack={() => setActiveTab('home')}
            />
          ) : (
            <>
              <header className="relative pt-2 pb-4">
                <div
                  className="absolute -top-12 -left-12 w-96 h-96 rounded-full bg-glow blur-[100px] pointer-events-none -z-10"
                  aria-hidden="true"
                />

                <div className="flex flex-col gap-4 max-w-3xl">
                  <span className="font-body text-xs tracking-eyebrow uppercase text-accent font-medium">
                    Independent Film Storytelling Studio
                  </span>

                  <h1 className="font-display text-[46px] sm:text-6xl md:text-[76px] font-medium leading-[0.96] tracking-[-0.02em] text-text">
                    Your movies.{' '}
                    <span className="italic text-accent font-normal">Your stories.</span>
                  </h1>

                  <p className="font-body text-muted text-base sm:text-lg max-w-xl leading-relaxed mt-2">
                    Transform your Letterboxd watches, reviews, and top four films into
                    cinematic Instagram stories. Local-first, completely free, without watermarks.
                  </p>

                  <div className="flex items-center gap-6 sm:gap-8 pt-4 border-t border-line/60 mt-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <Film className="w-4 h-4 text-muted" aria-hidden="true" />
                      <span className="font-mono text-sm font-semibold text-text">
                        {movies.length} Films
                      </span>
                      <span className="text-muted text-xs">In Library</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Database className="w-4 h-4 text-muted" aria-hidden="true" />
                      <span className="font-mono text-sm font-semibold text-text">Browser storage</span>
                      <span className="text-muted text-xs">IndexedDB when available</span>
                    </div>
                  </div>
                </div>
              </header>

              {recentWatchesList[0] && (
                <StoryPromptStrip
                  item={recentWatchesList[0]}
                  onCreateStory={handleCreateStory}
                />
              )}

              <section
                id="story-studio"
                aria-labelledby="story-studio-heading"
                className="w-full scroll-mt-6 bg-surface/50 border border-line rounded-lg p-6 sm:p-8 flex flex-col lg:flex-row gap-10 items-center justify-between"
              >
                <div className="flex-1 flex flex-col gap-6 w-full">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-body text-xs tracking-eyebrow uppercase text-accent font-medium block">
                        Story Studio Engine
                      </span>

                      <div className="flex items-center gap-1.5 bg-elev border border-line rounded-pill p-1">
                        <button
                          type="button"
                          onClick={() => setGeneratorMode('single')}
                          className={`px-3 py-1 rounded-pill text-xs font-medium transition-all ${
                            generatorMode === 'single'
                              ? 'bg-accent text-on-accent font-semibold shadow-sm'
                              : 'text-muted hover:text-text'
                          }`}
                        >
                          Single Film
                        </button>
                        <button
                          type="button"
                          onClick={() => setGeneratorMode('top4')}
                          className={`px-3 py-1 rounded-pill text-xs font-medium transition-all flex items-center gap-1 ${
                            generatorMode === 'top4'
                              ? 'bg-accent text-on-accent font-semibold shadow-sm'
                              : 'text-muted hover:text-text'
                          }`}
                        >
                          <Grid2X2 className="w-3 h-3" />
                          <span>Top Four</span>
                        </button>
                      </div>
                    </div>

                    <h2 id="story-studio-heading" className="font-display text-3xl font-medium text-text">
                      {generatorMode === 'single'
                        ? selectedFilm.movie.title
                        : topFourTitle}
                    </h2>
                    <p className="text-muted text-sm mt-0.5">
                      {generatorMode === 'single'
                        ? 'Pick a layout and color template, then write your review.'
                        : '2 × 2 poster grid composition featuring your 4 chosen films.'}
                    </p>
                  </div>

                  {generatorMode === 'single' && (
                    <div className="flex flex-col gap-2">
                      <span className="text-xs font-mono uppercase text-muted tracking-wider">
                        Layout Composition
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {storyLayouts.map((variant) => (
                          <button
                            key={variant.id}
                            type="button"
                            onClick={() => {
                              flushStudioReview();
                              setSingleLayout(variant.id as SingleFilmLayout);
                            }}
                            className={`py-2 px-3 rounded-md border text-xs font-medium transition-all text-center ${
                              singleLayout === variant.id
                                ? 'bg-surface border-accent text-accent font-semibold shadow-sm'
                                : 'bg-surface/50 border-line text-muted hover:text-text hover:border-line/80'
                            }`}
                          >
                            {variant.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {generatorMode === 'top4' && (
                    <div className="flex items-center justify-between p-3.5 rounded-md bg-elev/60 border border-line">
                      <div className="flex items-center gap-2">
                        <Grid2X2 className="w-4 h-4 text-accent" />
                        <span className="text-xs text-text font-medium">
                          {topFourFilms.length} films loaded into 2 × 2 grid
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsTopFourModalOpen(true)}
                        className="px-3.5 py-1.5 rounded-pill bg-surface border border-line hover:border-accent text-accent text-xs font-semibold transition-colors"
                      >
                        Customize 4 Slots
                      </button>
                    </div>
                  )}

                  <div className="flex flex-col gap-2">
                    <span className="text-xs font-mono uppercase text-muted tracking-wider">
                      Color Palette & Ambiance
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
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
                      <div className="flex items-baseline justify-between gap-3">
                        <label
                          htmlFor="studio-review"
                          className="text-xs font-mono uppercase text-muted tracking-wider"
                        >
                          Your Review
                        </label>
                        <span aria-hidden="true" className="font-mono text-[11px] text-muted">
                          {studioReview.draft.length}/{STUDIO_REVIEW_MAX_LENGTH}
                        </span>
                      </div>
                      <textarea
                        id="studio-review"
                        name="studio-review"
                        value={studioReview.draft}
                        maxLength={STUDIO_REVIEW_MAX_LENGTH}
                        rows={4}
                        onChange={(event) =>
                          setStudioReview((state) =>
                            editStudioReview(state, event.target.value)
                          )
                        }
                        placeholder="What stayed with you?"
                        className="min-h-24 resize-y rounded-sm border border-line bg-bg px-3 py-2 text-sm text-text placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                      />
                      <span className="sr-only" aria-live="polite">
                        {STUDIO_REVIEW_MAX_LENGTH - studioReview.draft.length === 0
                          ? `Review limit reached: ${STUDIO_REVIEW_MAX_LENGTH} characters.`
                          : STUDIO_REVIEW_MAX_LENGTH - studioReview.draft.length <= 40
                            ? `${STUDIO_REVIEW_MAX_LENGTH - studioReview.draft.length} characters remaining.`
                            : ''}
                      </span>
                    </div>
                  )}
                </div>

                <div className="shrink-0 w-full lg:w-auto flex justify-center">
                  <StoryCardPreview
                    mode={generatorMode}
                    singleFilm={previewFilm}
                    topFourFilms={topFourFilms}
                    topFourTitle={topFourTitle}
                    singleLayout={singleLayout}
                    template={selectedTemplate}
                  />
                </div>
              </section>

              <section aria-labelledby="recent-watches-heading" className="flex flex-col gap-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 id="recent-watches-heading" className="font-display text-3xl font-medium text-text">
                      Recent Diary Watches
                    </h2>
                    <p className="text-muted text-sm mt-0.5">
                      Pick any film from your recent activity to compose a fresh story card.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('movies')}
                    className="text-xs font-mono text-muted hover:text-accent transition-colors hidden sm:block tracking-wide uppercase"
                  >
                    View all {movies.length} films &rarr;
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4 sm:gap-5">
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
      </div>

      <ImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        existingMovies={movies}
        existingActivities={activities}
        onImportComplete={handleImportComplete}
      />

      <TopFourPickerModal
        isOpen={isTopFourModalOpen}
        onClose={() => setIsTopFourModalOpen(false)}
        movies={movies}
        selectedMovies={topFourFilms}
        onSave={(updated, title) => {
          setTopFourFilms(updated);
          setTopFourTitle(title);
          setStatusMessage('Top Four films updated.');
          setTimeout(() => setStatusMessage(null), 3000);
        }}
      />
    </div>
  );
}
