'use client';

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import dynamic from 'next/dynamic';
import { Clapperboard } from 'lucide-react';
import type {
  ArtworkOverride,
  Movie,
  ReviewStyle,
  StoryDocument,
} from '@reelstory/validation';
import {
  reviewFonts,
  storyLayouts,
  storyTemplates,
  type TemplatePreset,
} from '@reelstory/ui-tokens';
import {
  buildSingleFilmDocument,
  buildTopFourStoryDocument,
  type SingleFilmLayout,
} from '@reelstory/templates';
import { moviePosterUrl } from '@reelstory/movie-providers';
import type { FilmWithActivity } from '@/data/mockFilms';
import type { StudioReviewState } from '@/lib/story-studio';
import { artworkState } from '@/lib/artwork';
import { exportModesFor } from '@/lib/studio-export';
import { TemplateCard } from '@/components/TemplateCard';
import { StoryCardPreview } from '@/components/StoryCardPreview';

const ReviewComposer = dynamic(
  () => import('@/components/ReviewComposer').then((mod) => mod.ReviewComposer),
  {
    ssr: false,
    loading: () => (
      <div className="flex flex-col gap-3" aria-hidden="true">
        <div className="h-12 w-full animate-pulse rounded-sm bg-surface" />
        <div className="h-72 w-full animate-pulse rounded-sm bg-surface" />
      </div>
    ),
  }
);

const ArtworkControls = dynamic(
  () =>
    import('@/components/ArtworkControls').then(
      (mod) => mod.ArtworkControls
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex flex-col gap-3" aria-hidden="true">
        <div className="h-16 w-full animate-pulse rounded-sm bg-surface" />
        <div className="h-16 w-full animate-pulse rounded-sm bg-surface" />
      </div>
    ),
  }
);

const StoryExportPanel = dynamic(
  () =>
    import('@/components/StoryExportPanel').then(
      (mod) => mod.StoryExportPanel
    ),
  {
    ssr: false,
    loading: () => (
      <div
        className="h-48 w-full animate-pulse rounded-sm bg-surface"
        aria-hidden="true"
      />
    ),
  }
);

const FontPicker = dynamic(
  () => import('@/components/FontPicker').then((mod) => mod.FontPicker),
  {
    ssr: false,
    loading: () => (
      <div
        className="h-11 w-40 animate-pulse rounded-sm bg-surface"
        aria-hidden="true"
      />
    ),
  }
);

export type StudioTab = 'layout' | 'artwork' | 'review' | 'style' | 'export';

const studioTabs: { id: StudioTab; label: string }[] = [
  { id: 'layout', label: 'Layout' },
  { id: 'artwork', label: 'Artwork' },
  { id: 'review', label: 'Review' },
  { id: 'style', label: 'Style' },
  { id: 'export', label: 'Export' },
];

type StudioTemplateKey = 'noir' | 'film-stock' | 'midnight' | 'poster-glow';

function templateKeyFor(templateId: string): StudioTemplateKey {
  if (templateId === 'film-stock') return 'film-stock';
  if (templateId === 'midnight') return 'midnight';
  if (templateId === 'poster-glow') return 'poster-glow';
  return 'noir';
}

function fontLabelFor(font: string | undefined): string {
  if (!font || font === 'display') return 'Cormorant';
  if (font === 'body') return 'Inter';
  if (font === 'mono') return 'JetBrains Mono';
  return reviewFonts.find((item) => item.id === font)?.label ?? font;
}

function LayoutSchematic({ id }: { id: string }) {
  const bar = 'block rounded-[2px] bg-line';
  if (id === 'side-review') {
    return (
      <span aria-hidden="true" className="flex h-full w-full items-center gap-2">
        <span className="block h-1/2 w-2/5 rounded-[2px] border border-line bg-elev" />
        <span className="flex flex-1 flex-col gap-1.5">
          <span className={`${bar} h-[3px] w-3/4`} />
          <span className={`${bar} h-[3px] w-full`} />
          <span className={`${bar} h-[3px] w-2/3`} />
        </span>
      </span>
    );
  }
  if (id === 'half-and-half') {
    return (
      <span aria-hidden="true" className="flex h-full w-full flex-col gap-2">
        <span className="block h-1/2 w-full rounded-[2px] border border-line bg-elev" />
        <span className="flex flex-col gap-1.5 px-1">
          <span className={`${bar} h-[3px] w-1/2`} />
          <span className={`${bar} h-[3px] w-full`} />
          <span className={`${bar} h-[3px] w-3/4`} />
        </span>
      </span>
    );
  }
  if (id === 'review-card') {
    return (
      <span aria-hidden="true" className="flex h-full w-full flex-col justify-end gap-1.5">
        <span className={`${bar} h-[3px] w-full`} />
        <span className={`${bar} h-[3px] w-11/12`} />
        <span className={`${bar} h-[3px] w-3/4`} />
        <span className="mt-1 block h-[3px] w-1/3 rounded-[2px] bg-accent-text/60" />
      </span>
    );
  }
  if (id === 'spotlight') {
    return (
      <span aria-hidden="true" className="flex h-full w-full flex-col items-center justify-center gap-2">
        <span className="block h-7 w-7 rounded-full border border-line bg-elev" />
        <span className={`${bar} h-[3px] w-3/5`} />
      </span>
    );
  }
  if (id === 'cinematic') {
    return (
      <span aria-hidden="true" className="flex h-full w-full flex-col gap-1.5">
        <span className={`${bar} h-[3px] w-1/3`} />
        <span className="block h-1/2 w-full rounded-[2px] border border-line bg-elev" />
        <span className={`${bar} h-[3px] w-3/4`} />
        <span className={`${bar} h-[3px] w-1/2`} />
      </span>
    );
  }
  if (id === 'review') {
    return (
      <span aria-hidden="true" className="flex h-full w-full flex-col items-center justify-between gap-1.5 px-1 py-1">
        <span className={`${bar} h-[3px] w-full`} />
        <span className="block h-1/2 w-2/5 rounded-[2px] border border-line bg-elev" />
        <span className={`${bar} h-[3px] w-2/3`} />
      </span>
    );
  }
  if (id === 'minimal') {
    return (
      <span aria-hidden="true" className="flex h-full w-full flex-col items-center justify-between gap-1.5">
        <span className={`${bar} h-[3px] w-1/3`} />
        <span className="block h-1/2 w-1/3 rounded-[2px] border border-line bg-elev" />
        <span className={`${bar} h-[3px] w-1/2`} />
      </span>
    );
  }
  return (
    <span aria-hidden="true" className="flex h-full w-full flex-col items-center justify-center gap-2">
      <span className="block h-1/2 w-1/4 rounded-[2px] border border-line bg-elev" />
      <span className={`${bar} h-[3px] w-1/3`} />
    </span>
  );
}

interface StoryBuilderProps {
  generatorMode: 'single' | 'top4';
  onGeneratorModeChange: (mode: 'single' | 'top4') => void;
  singleLayout: SingleFilmLayout;
  onSingleLayoutChange: (layout: SingleFilmLayout) => void;
  selectedTemplate: TemplatePreset;
  onTemplateChange: (template: TemplatePreset) => void;
  topFourTitle: string;
  topFourFilms: Movie[];
  previewTopFour: Movie[];
  previewFilm: FilmWithActivity | null;
  selectedFilm: FilmWithActivity | null;
  studioReview: StudioReviewState | null;
  onReviewChange: (value: string) => void;
  onReviewStyleChange: (style: StudioReviewState['draftStyle']) => void;
  onArtworkChange: (movieId: string, next: ArtworkOverride | undefined) => void;
  onOpenTopFourPicker: () => void;
  activeTab: StudioTab;
  onTabChange: (tab: StudioTab) => void;
}

export function StoryBuilder({
  generatorMode,
  onGeneratorModeChange,
  singleLayout,
  onSingleLayoutChange,
  selectedTemplate,
  onTemplateChange,
  topFourTitle,
  topFourFilms,
  previewTopFour,
  previewFilm,
  selectedFilm,
  studioReview,
  onReviewChange,
  onReviewStyleChange,
  onArtworkChange,
  onOpenTopFourPicker,
  activeTab,
  onTabChange,
}: StoryBuilderProps) {
  const [previewExpanded, setPreviewExpanded] = useState(false);
  const [navVisible, setNavVisible] = useState(true);
  const sectionRef = useRef<HTMLElement>(null);
  const isSingle = generatorMode === 'single';
  const templateKey = templateKeyFor(selectedTemplate.id);

  useEffect(() => {
    const node = sectionRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNavVisible(true);
        } else {
          setNavVisible(false);
        }
      },
      { threshold: 0 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const viewport = window.visualViewport;
    const root = document.documentElement;
    const update = () => {
      const height = viewport?.height ?? window.innerHeight;
      const offset = viewport
        ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)
        : 0;
      root.style.setProperty('--studio-vvh', `${Math.round(height)}px`);
      root.style.setProperty('--studio-kb-offset', `${Math.round(offset)}px`);
    };
    update();
    viewport?.addEventListener('resize', update);
    viewport?.addEventListener('scroll', update);
    window.addEventListener('resize', update);
    return () => {
      viewport?.removeEventListener('resize', update);
      viewport?.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      root.style.removeProperty('--studio-vvh');
      root.style.removeProperty('--studio-kb-offset');
    };
  }, []);

  const storyDoc = useMemo<StoryDocument | null>(() => {
    if (generatorMode === 'top4') {
      if (previewTopFour.length === 0) return null;
      const top4Key = templateKey === 'poster-glow' ? 'midnight' : templateKey;
      return buildTopFourStoryDocument(previewTopFour, top4Key, {
        title: topFourTitle || 'TOP FOUR FAVORITES',
      });
    }
    if (!previewFilm) return null;
    return buildSingleFilmDocument(previewFilm.movie, previewFilm.activity, {
      layout: singleLayout,
      templateId: templateKey,
    });
  }, [
    generatorMode,
    previewFilm,
    previewTopFour,
    singleLayout,
    templateKey,
    topFourTitle,
  ]);

  const movie = selectedFilm?.movie;
  const title = isSingle ? movie?.title ?? 'Story studio' : topFourTitle;
  const layoutName = isSingle
    ? storyLayouts.find((layout) => layout.id === singleLayout)?.name ?? 'Poster'
    : 'Top Four';
  const posterSummary = !isSingle || !movie
    ? 'Auto'
    : artworkState(movie, 'poster') === 'custom'
      ? 'Custom'
      : 'Default';
  const fontSummary = isSingle
    ? fontLabelFor(studioReview?.draftStyle.font)
    : 'Template';

  const handleTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End'];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    const current = studioTabs.findIndex((tab) => tab.id === activeTab);
    let next = current;
    if (event.key === 'ArrowRight') next = (current + 1) % studioTabs.length;
    else if (event.key === 'ArrowLeft')
      next = (current - 1 + studioTabs.length) % studioTabs.length;
    else if (event.key === 'Home') next = 0;
    else next = studioTabs.length - 1;
    const nextId = studioTabs[next]!.id;
    onTabChange(nextId);
    const container = event.currentTarget;
    requestAnimationFrame(() => {
      const buttons = Array.from(
        container.querySelectorAll<HTMLButtonElement>(
          `[data-tab="${nextId}"]`
        )
      );
      buttons.find((button) => button.getClientRects().length > 0)?.focus();
    });
  };

  const modeSwitch = (
    <div
      role="group"
      aria-label="Story mode"
      className="inline-flex items-center gap-1 self-start rounded-sm border border-control-line bg-surface p-1"
    >
      <button
        type="button"
        aria-pressed={generatorMode === 'single'}
        onClick={() => onGeneratorModeChange('single')}
        className={`min-h-11 rounded-sm px-4 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-accent-text ${
          generatorMode === 'single'
            ? 'bg-accent-soft font-semibold text-accent-text'
            : 'text-muted hover:text-text'
        }`}
      >
        Single film
      </button>
      <button
        type="button"
        aria-pressed={generatorMode === 'top4'}
        onClick={() => onGeneratorModeChange('top4')}
        className={`min-h-11 rounded-sm px-4 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-accent-text ${
          generatorMode === 'top4'
            ? 'bg-accent-soft font-semibold text-accent-text'
            : 'text-muted hover:text-text'
        }`}
      >
        Top four
      </button>
    </div>
  );

  const palettePills = (
    <div className="flex flex-col gap-3 border-t border-line pt-6">
      <span id="studio-palette-label" className="text-xs text-muted">
        Palette
      </span>
      <div
        role="group"
        aria-labelledby="studio-palette-label"
        className="flex flex-wrap gap-2"
      >
        {Object.values(storyTemplates).map((template) => {
          const active = selectedTemplate.id === template.id;
          return (
            <button
              key={template.id}
              type="button"
              aria-pressed={active}
              aria-label={`${template.name} palette, ${template.bestFor}`}
              onClick={() => onTemplateChange(template)}
              className={`inline-flex min-h-11 items-center gap-2 rounded-sm border-2 px-3.5 py-2 text-[13px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text ${
                active
                  ? 'border-accent-text bg-accent-soft text-text'
                  : 'border-control-line bg-surface text-muted hover:border-muted hover:text-text'
              }`}
            >
              <span
                aria-hidden="true"
                className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-line"
                style={{ backgroundColor: template.bg }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: template.accent }}
                />
              </span>
              <span>{template.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <section
      ref={sectionRef}
      id="story-studio"
      aria-labelledby="story-studio-heading"
      className="grid w-full scroll-mt-20 grid-cols-1 border-b border-line pb-10 lg:grid-cols-[minmax(0,1fr)_minmax(320px,400px)] lg:grid-rows-[auto_1fr] lg:items-start lg:gap-x-14"
    >
      <div className="order-1 sticky top-16 z-20 -mx-5 max-h-[calc(var(--studio-vvh,100dvh)-4.5rem)] overflow-y-auto border-b border-line bg-bg/95 px-5 py-3 backdrop-blur sm:-mx-8 sm:px-8 md:-mx-10 md:px-10 lg:order-none lg:static lg:z-auto lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mx-0 lg:max-h-none lg:self-start lg:overflow-visible lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
        <div className="flex w-full justify-center lg:sticky lg:top-24 lg:justify-end">
          {storyDoc ? (
            <StoryCardPreview
              mode={generatorMode}
              storyDoc={storyDoc}
              mobileTitle={title}
              mobileYear={isSingle ? movie?.releaseYear : undefined}
              mobileExpanded={previewExpanded}
              onToggleMobileExpanded={() =>
                setPreviewExpanded((expanded) => !expanded)
              }
            />
          ) : (
            <div className="rs-violet-panel flex aspect-[9/16] w-full max-w-[400px] flex-col justify-between rounded-sm border border-line p-5">
              <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
                <Clapperboard
                  className="h-5 w-5 text-text-soft"
                  aria-hidden="true"
                />
                <p className="text-[13px] text-text-soft">
                  Your 9:16 story preview appears here
                </p>
              </div>
              <span className="font-mono text-[11px] text-text-soft tabular-nums">
                1080 × 1920
              </span>
            </div>
          )}
        </div>
      </div>

      <header className="order-2 flex flex-col gap-4 lg:order-none lg:col-start-1 lg:row-start-1 lg:flex-row lg:items-start lg:justify-between lg:gap-6">
        <div className="hidden min-w-0 lg:block">
          <h2
            id="story-studio-heading"
            className="font-display text-4xl font-medium leading-[1.02] tracking-[-0.025em] text-text xl:text-5xl"
          >
            {title}
          </h2>
          {isSingle && movie ? (
            <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-1.5 text-sm text-muted">
              {movie.releaseYear && (
                <span className="font-mono text-xs tabular-nums">
                  {movie.releaseYear}
                </span>
              )}
              {movie.director && <span>{movie.director}</span>}
              {movie.runtimeMinutes && (
                <span className="font-mono text-xs tabular-nums">
                  {movie.runtimeMinutes} min
                </span>
              )}
            </div>
          ) : (
            <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-1.5 text-sm text-muted">
              <span>2 × 2 grid</span>
              <span className="font-mono text-xs tabular-nums">
                {topFourFilms.length} films
              </span>
            </div>
          )}
        </div>

        <div className="hidden lg:ml-auto lg:block">{modeSwitch}</div>
      </header>

      <div className="order-3 flex min-w-0 flex-col gap-5 pt-4 pb-24 lg:order-none lg:col-start-1 lg:row-start-2 lg:gap-0 lg:pt-6 lg:pb-0">
        <dl className="hidden flex-wrap items-center gap-x-8 gap-y-2 border-y border-line py-3 sm:flex">
          {[
            ['Layout', layoutName],
            ['Palette', selectedTemplate.name],
            ['Font', fontSummary],
            ['Poster', posterSummary],
          ].map(([label, value]) => (
            <div key={label} className="inline-flex items-baseline gap-2">
              <dt className="text-xs text-muted">{label}</dt>
              <dd className="text-sm text-text">{value}</dd>
            </div>
          ))}
        </dl>

        <div
          role="tablist"
          aria-label="Story builder sections"
          onKeyDown={handleTabKeyDown}
          className="hidden border-b border-line lg:flex"
        >
          {studioTabs.map((tab) => {
            const active = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                id={`studio-tab-desktop-${tab.id}`}
                data-tab={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls="studio-panel"
                tabIndex={active ? 0 : -1}
                onClick={() => onTabChange(tab.id)}
                className={`min-h-11 border-b-2 px-4 text-sm transition-colors first:pl-0 focus-visible:outline-2 focus-visible:outline-accent-text ${
                  active
                    ? 'border-accent-text font-medium text-text'
                    : 'border-transparent text-muted hover:text-text'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div
          id="studio-panel"
          role="tabpanel"
          aria-label={`${studioTabs.find((tab) => tab.id === activeTab)?.label ?? 'Builder'} section`}
          className="pt-1 lg:pt-6"
        >
          {activeTab === 'layout' && (
            <div className="flex flex-col gap-8">
              <div className="lg:hidden">{modeSwitch}</div>
              {isSingle ? (
                <div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-4">
                  {storyLayouts.map((layout) => {
                    const active = singleLayout === layout.id;
                    return (
                      <button
                        key={layout.id}
                        type="button"
                        aria-pressed={active}
                        aria-label={`${layout.name}: ${layout.description}`}
                        onClick={() =>
                          onSingleLayoutChange(layout.id as SingleFilmLayout)
                        }
                        className="group flex flex-col items-start gap-2 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent-text"
                      >
                        <span
                          className={`flex aspect-[9/12] w-full overflow-hidden rounded-sm border-2 p-2.5 transition-colors ${
                            active
                              ? 'border-accent-text bg-accent-soft'
                              : 'border-control-line bg-surface group-hover:border-muted'
                          }`}
                        >
                          <LayoutSchematic id={layout.id} />
                        </span>
                        <span
                          className={`text-[13px] leading-tight transition-colors ${
                            active
                              ? 'font-medium text-accent-text'
                              : 'text-muted group-hover:text-text'
                          }`}
                        >
                          {layout.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-col gap-4 rounded-sm border border-line bg-surface p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm text-text">
                        {topFourFilms.length} films in the 2 × 2 grid
                      </p>
                      <p className="mt-1 text-xs text-muted">{topFourTitle}</p>
                    </div>
                    <button
                      type="button"
                      onClick={onOpenTopFourPicker}
                      className="min-h-11 rounded-pill border border-control-line px-4 text-sm text-text transition-colors hover:border-accent-text hover:text-accent-text focus-visible:outline-2 focus-visible:outline-accent-text"
                    >
                      Customize 4 slots
                    </button>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {[0, 1, 2, 3].map((index) => {
                      const slot = topFourFilms[index];
                      const posterUrl = slot
                        ? moviePosterUrl(slot, 'thumbnail')
                        : null;
                      return (
                        <div
                          key={index}
                          className="flex aspect-[2/3] items-center justify-center overflow-hidden rounded-[4px] border border-line bg-elev text-[10px] text-muted"
                        >
                          {slot && posterUrl ? (
                            <img
                              src={posterUrl}
                              alt={`Poster for ${slot.title}`}
                              loading="lazy"
                              decoding="async"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span>Slot {index + 1}</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {palettePills}
            </div>
          )}

          {activeTab === 'artwork' && (
            <div className="flex flex-col gap-4">
              {isSingle && selectedFilm && previewFilm ? (
                <>
                  <p className="text-sm text-muted">
                    Pick a TMDB poster or backdrop. Backdrops apply only to
                    layouts that use them.
                  </p>
                  <ArtworkControls
                    mode={generatorMode}
                    movie={selectedFilm.movie}
                    film={previewFilm}
                    layout={singleLayout}
                    templateId={templateKey}
                    onChange={(next: ArtworkOverride | undefined) =>
                      onArtworkChange(selectedFilm.movie.id, next)
                    }
                  />
                </>
              ) : (
                <p className="text-sm text-muted">
                  Artwork choices apply to single-film stories.
                </p>
              )}
            </div>
          )}

          {activeTab === 'review' && (
            <div className="flex flex-col gap-3">
              {isSingle && studioReview && previewFilm ? (
                <>
                  <label htmlFor="studio-review" className="sr-only">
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
                    onChange={onReviewChange}
                    onStyleChange={onReviewStyleChange}
                  />
                </>
              ) : (
                <p className="text-sm text-muted">
                  {isSingle
                    ? 'Select a film to write a review.'
                    : 'Reviews are available on single-film stories. Switch to Single film to edit your review.'}
                </p>
              )}
            </div>
          )}

          {activeTab === 'style' && (
            <div className="flex flex-col gap-6">
              <div className="grid gap-3 sm:grid-cols-2">
                {Object.values(storyTemplates).map((template) => (
                  <TemplateCard
                    key={template.id}
                    template={template}
                    isSelected={selectedTemplate.id === template.id}
                    onSelect={onTemplateChange}
                  />
                ))}
              </div>

              <div className="flex flex-col gap-5 border-t border-line pt-6">
                <div>
                  <h3 className="text-xs text-muted">Selected palette</h3>
                  <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="font-display text-2xl font-semibold leading-none text-text">
                      {selectedTemplate.name}
                    </span>
                    <span className="text-xs text-muted">
                      {selectedTemplate.bestFor}
                    </span>
                  </div>
                  <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-xs text-muted">
                    {[
                      ['Background', selectedTemplate.bg],
                      ['Text', selectedTemplate.text],
                      ['Accent', selectedTemplate.accent],
                    ].map(([label, color]) => (
                      <div key={label} className="inline-flex items-center gap-2">
                        <dt>{label}</dt>
                        <dd className="inline-flex items-center gap-1.5 font-mono text-[11px] text-text">
                          <span
                            aria-hidden="true"
                            className="h-4 w-4 rounded-full border border-line"
                            style={{ backgroundColor: color }}
                          />
                          {color}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>

                <div className="flex flex-col gap-2">
                  <span className="text-xs text-muted">Typography</span>
                  {isSingle && studioReview ? (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                      <FontPicker
                        value={studioReview.draftStyle.font}
                        onChange={(font: string | undefined) =>
                          onReviewStyleChange({
                            ...studioReview.draftStyle,
                            font: font as ReviewStyle['font'],
                          })
                        }
                      />
                      <p className="text-xs text-muted">
                        {fontSummary}. Alignment and colors live in Review.
                      </p>
                    </div>
                  ) : (
                    <p className="text-sm text-text">
                      {isSingle
                        ? 'Select a film to choose a review font.'
                        : 'Top Four uses the template typography.'}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'export' && (
            <div className="flex flex-col gap-4">
              {storyDoc ? (
                <StoryExportPanel
                  document={storyDoc}
                  modes={exportModesFor(generatorMode)}
                />
              ) : (
                <p className="text-sm text-muted">
                  Select a film to prepare export files.
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {navVisible && (
      <nav
        aria-label="Story builder sections"
        className="fixed inset-x-0 z-30 border-t border-line bg-surface/95 px-2 pt-1.5 backdrop-blur-md lg:hidden"
        style={{
          bottom: 'var(--studio-kb-offset, 0px)',
          paddingBottom: 'calc(0.375rem + env(safe-area-inset-bottom, 0px))',
        }}
      >
        <div
          role="tablist"
          aria-label="Story builder sections"
          onKeyDown={handleTabKeyDown}
          className="grid grid-cols-5 gap-1"
        >
          {studioTabs.map((tab) => {
            const active = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                id={`studio-tab-mobile-${tab.id}`}
                data-tab={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls="studio-panel"
                tabIndex={active ? 0 : -1}
                onClick={() => onTabChange(tab.id)}
                className={`min-h-11 rounded-sm px-1 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-accent-text ${
                  active
                    ? 'bg-accent-soft font-semibold text-accent-text'
                    : 'text-muted hover:text-text'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </nav>
      )}
    </section>
  );
}
