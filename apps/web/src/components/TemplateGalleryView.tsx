'use client';

import type { StoryLayoutPreset, TemplatePreset } from '@reelstory/ui-tokens';
import { storyLayouts, storyTemplates } from '@reelstory/ui-tokens';

interface TemplateGalleryViewProps {
  selectedTemplateId: string;
  selectedLayoutId: string;
  onSelect: (template: TemplatePreset) => void;
  onSelectLayout: (layout: StoryLayoutPreset) => void;
  onBack: () => void;
}

function LayoutThumb({ layout }: { layout: StoryLayoutPreset }) {
  if (layout.id === 'side-review') {
    return (
      <div className="flex h-full w-full flex-col items-center bg-[#F3EBDD] px-8 pt-8">
        <span className="block h-32 w-20 border border-[#1C1A17]/15 bg-[#2B3230] shadow-sm" />
        <span className="mt-6 block h-1 w-10 bg-[#A63D25]" />
        <span className="mt-2 block h-2 w-24 bg-[#1C1A17]" />
        <span className="mt-2 block h-1 w-16 bg-[#6F675C]" />
        <span className="mt-4 block h-1 w-full bg-[#1C1A17]/20" />
        <span className="mt-1 block h-1 w-full bg-[#1C1A17]/20" />
        <span className="mt-1 block h-1 w-2/3 bg-[#1C1A17]/20" />
      </div>
    );
  }

  if (layout.id === 'half-and-half') {
    return (
      <div className="flex h-full w-full flex-col bg-[#F3EBDD]">
        <span className="block h-[52%] w-full bg-[#2B3230]" />
        <div className="flex-1 px-3 pt-3">
          <span className="block h-1 w-8 bg-[#A63D25]" />
          <span className="mt-2 block h-2 w-20 bg-[#1C1A17]" />
          <span className="mt-1 block h-1 w-12 bg-[#6F675C]" />
          <span className="mt-3 block h-1 w-full bg-[#1C1A17]/20" />
          <span className="mt-1 block h-1 w-full bg-[#1C1A17]/20" />
          <span className="mt-1 block h-1 w-3/4 bg-[#1C1A17]/20" />
        </div>
      </div>
    );
  }

  if (layout.id === 'review-card') {
    return (
      <div className="relative h-full w-full bg-[#2B3230]">
        <span className="absolute left-1/2 top-6 h-16 w-10 -translate-x-1/2 bg-[#17191D]" />
        <div className="absolute inset-x-3 top-20 rounded-sm bg-[#F2EFE8] p-3">
          <span className="mx-auto block h-2 w-20 bg-[#17191D]" />
          <span className="mx-auto mt-2 block h-1 w-10 bg-[#E6A94B]" />
          <span className="mt-3 block h-1 w-full bg-[#17191D]/20" />
          <span className="mt-1 block h-1 w-full bg-[#17191D]/20" />
          <span className="mt-1 block h-1 w-2/3 bg-[#17191D]/20" />
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full bg-[#2B3230]">
      <span className="absolute inset-x-0 top-0 h-full bg-[radial-gradient(circle_at_50%_35%,rgba(230,169,75,0.35),transparent_60%)]" />
      <span className="absolute left-1/2 top-10 h-32 w-20 -translate-x-1/2 border border-white/20 bg-[#17191D]" />
      <span className="absolute inset-x-4 bottom-6 text-center">
        <span className="mx-auto block h-2 w-24 bg-[#F2EFE8]" />
        <span className="mx-auto mt-2 block h-1 w-16 bg-[#F2EFE8]/60" />
      </span>
    </div>
  );
}

export function TemplateGalleryView({
  selectedTemplateId,
  selectedLayoutId,
  onSelect,
  onSelectLayout,
  onBack,
}: TemplateGalleryViewProps) {
  const cinematicLayouts = storyLayouts.filter((layout) => layout.cinematic);

  return (
    <section
      className="screen-enter flex flex-col gap-12"
      aria-labelledby="template-gallery-heading"
    >
      <header className="flex flex-col gap-5 border-b border-line pb-8">
        <button
          type="button"
          onClick={onBack}
          className="min-h-11 w-fit text-sm text-muted transition-colors hover:text-text"
        >
          Back to studio
        </button>
        <div>
          <h1
            id="template-gallery-heading"
            className="font-display text-4xl font-medium leading-[0.98] text-text sm:text-5xl"
          >
            Find a frame for the film.
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">
            Compositions built around a poster, a backdrop, or both. Artwork
            stays a separate, unflattened layer.
          </p>
        </div>
      </header>

      <section aria-labelledby="layout-gallery-heading" className="flex flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="layout-gallery-heading" className="font-display text-3xl text-text">
            Cinematic compositions
          </h2>
          <span className="font-mono text-[11px] text-muted">
            {cinematicLayouts.length} layouts
          </span>
        </div>

        <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 xl:grid-cols-4">
          {cinematicLayouts.map((layout) => (
            <article key={layout.id} className="group flex min-w-0 flex-col">
              <div className="aspect-[9/16] max-h-72 overflow-hidden border border-line bg-surface transition-transform duration-300 ease-out group-hover:-translate-y-1">
                <LayoutThumb layout={layout} />
              </div>
              <div className="mt-4 flex flex-1 flex-col items-start gap-3">
                <div>
                  <h3 className="font-display text-2xl text-text">{layout.name}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted">
                    {layout.description}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectLayout(layout)}
                  aria-pressed={selectedLayoutId === layout.id}
                  className="mt-auto min-h-11 w-full border-b border-line pb-2 text-left text-sm text-accent-text transition-colors hover:border-accent-text"
                >
                  {selectedLayoutId === layout.id
                    ? 'Selected, back to studio'
                    : 'Use this layout'}
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="palette-gallery-heading" className="flex flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="palette-gallery-heading" className="font-display text-3xl text-text">
            Color palettes
          </h2>
          <span className="font-mono text-[11px] text-muted">
            {Object.values(storyTemplates).length} palettes
          </span>
        </div>

        <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 xl:grid-cols-4">
          {Object.values(storyTemplates).map((template) => (
            <article key={template.id} className="group flex min-w-0 flex-col">
              <div
                className="flex aspect-[4/3] flex-col justify-between p-5 transition-transform duration-300 ease-out group-hover:-translate-y-1"
                style={{ backgroundColor: template.bg, color: template.text }}
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="font-display text-3xl">{template.name}</span>
                  <span
                    aria-hidden="true"
                    className="h-4 w-4 rounded-full border border-white/30"
                    style={{ backgroundColor: template.accent }}
                  />
                </div>
                <div>
                  <p className="font-display text-2xl">Poster artwork</p>
                  <p className="mt-1 font-mono text-[10px] opacity-80">
                    1080 × 1920
                  </p>
                </div>
              </div>
              <div className="mt-4 flex flex-1 flex-col items-start gap-3">
                <p className="text-sm text-muted">{template.bestFor}</p>
                <button
                  type="button"
                  onClick={() => onSelect(template)}
                  aria-pressed={selectedTemplateId === template.id}
                  className="mt-auto min-h-11 w-full border-b border-line pb-2 text-left text-sm text-accent-text transition-colors hover:border-accent-text"
                >
                  {selectedTemplateId === template.id
                    ? 'Selected, back to studio'
                    : 'Use this palette'}
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </section>
  );
}
