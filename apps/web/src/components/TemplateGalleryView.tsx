'use client';

import {
  storyLayouts,
  storyTemplates,
  type StoryLayoutPreset,
  type TemplatePreset,
} from '@reelstory/ui-tokens';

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
        <div className="absolute inset-x-3 top-20 rounded-md bg-[#F2EFE8] p-3">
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
    <section className="flex flex-col gap-8" aria-labelledby="template-gallery-heading">
      <header className="flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="mb-3 min-h-11 text-sm text-muted hover:text-text"
          >
            Back to studio
          </button>
          <p className="text-sm text-accent">Template library</p>
          <h1
            id="template-gallery-heading"
            className="font-display text-4xl font-medium text-text sm:text-5xl"
          >
            Find a frame for the film.
          </h1>
        </div>
      </header>

      <section aria-labelledby="layout-gallery-heading" className="flex flex-col gap-4">
        <div>
          <h2 id="layout-gallery-heading" className="font-display text-3xl text-text">
            Cinematic compositions
          </h2>
          <p className="mt-1 text-sm text-muted">
            Four compositions built around a poster, a backdrop, or both.
            Artwork stays a separate, unflattened layer.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {cinematicLayouts.map((layout) => (
            <article key={layout.id} className="flex min-w-0 flex-col border border-line bg-surface">
              <div className="aspect-[9/16] max-h-72 overflow-hidden">
                <LayoutThumb layout={layout} />
              </div>
              <div className="flex flex-1 flex-col items-start gap-4 p-4">
                <div>
                  <h3 className="font-display text-2xl text-text">{layout.name}</h3>
                  <p className="mt-1 text-sm text-muted">{layout.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectLayout(layout)}
                  aria-pressed={selectedLayoutId === layout.id}
                  className="mt-auto min-h-11 w-full border border-accent px-4 text-sm font-medium text-accent hover:bg-accent/10"
                >
                  {selectedLayoutId === layout.id ? 'Selected · Edit story' : 'Use this layout'}
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="palette-gallery-heading" className="flex flex-col gap-4">
        <div>
          <h2 id="palette-gallery-heading" className="font-display text-3xl text-text">
            Color palettes
          </h2>
          <p className="mt-1 text-sm text-muted">
            Apply a palette to the selected composition without replacing your text.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Object.values(storyTemplates).map((template) => (
            <article key={template.id} className="flex min-w-0 flex-col border border-line bg-surface">
              <div
                className="flex aspect-[4/3] flex-col justify-between p-5"
                style={{ backgroundColor: template.bg, color: template.text }}
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="font-mono text-xs">{template.name}</span>
                  <span aria-hidden="true" className="h-5 w-5 rounded-full border border-white/30"
                    style={{ backgroundColor: template.accent }}
                  />
                </div>
                <div>
                  <p className="font-display text-2xl">[Poster artwork]</p>
                  <p className="mt-1 font-mono text-xs">[Film title]</p>
                </div>
                <span className="font-mono text-xs opacity-80">9:16 · 1080 × 1920</span>
              </div>
              <div className="flex flex-1 flex-col items-start gap-4 p-4">
                <div>
                  <h3 className="font-display text-2xl text-text">{template.name}</h3>
                  <p className="mt-1 text-sm text-muted">{template.bestFor}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onSelect(template)}
                  aria-pressed={selectedTemplateId === template.id}
                  className="mt-auto min-h-11 w-full border border-accent px-4 text-sm font-medium text-accent hover:bg-accent/10"
                >
                  {selectedTemplateId === template.id ? 'Selected · Edit story' : 'Use this palette'}
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </section>
  );
}
