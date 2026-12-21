'use client';

import { useMemo, useReducer, useRef, useState, type KeyboardEvent } from 'react';
import type { FilmWithActivity } from '@/data/mockFilms';
import type {
  ArtworkOverride,
  Movie,
  StoryDocument,
} from '@reelstory/validation';
import type { TemplatePreset } from '@reelstory/ui-tokens';
import {
  buildSingleFilmDocument,
  buildTopFourStoryDocument,
  type SingleFilmLayout,
} from '@reelstory/templates';
import {
  exportModesFor,
  exportPanelReducer,
} from '@/lib/studio-export';
import dynamic from 'next/dynamic';
import { StoryCanvas } from '@/components/StoryCanvas';

const StoryExportPanel = dynamic(
  () =>
    import('@/components/StoryExportPanel').then((mod) => mod.StoryExportPanel),
  {
    ssr: false,
    loading: () => (
      <div className="h-24 w-full animate-pulse rounded-sm bg-surface" />
    ),
  }
);
import { ArtworkControls } from '@/components/ArtworkControls';
import { Download, Loader2, Check, ChevronDown } from 'lucide-react';

interface StoryCardPreviewProps {
  mode: 'single' | 'top4';
  singleFilm: FilmWithActivity;
  topFourFilms: Movie[];
  topFourTitle?: string;
  singleLayout: SingleFilmLayout;
  template: TemplatePreset;
  artwork?: {
    movie: Movie;
    onChange: (next: ArtworkOverride | undefined) => void;
  };
}

function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function StoryCardPreview({
  mode,
  singleFilm,
  topFourFilms,
  topFourTitle,
  singleLayout,
  template,
  artwork,
}: StoryCardPreviewProps) {
  const [isExporting, setIsExporting] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);
  const [showSafeZones, setShowSafeZones] = useState(false);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [exportWarning, setExportWarning] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [isPrepareOpen, dispatchPrepare] = useReducer(
    exportPanelReducer,
    false
  );
  const prepareButtonRef = useRef<HTMLButtonElement>(null);

  const templateKey = (
    template.id === 'film-stock'
      ? 'film-stock'
      : template.id === 'midnight'
      ? 'midnight'
      : template.id === 'poster-glow'
      ? 'poster-glow'
      : 'noir'
  ) as 'noir' | 'film-stock' | 'midnight' | 'poster-glow';

  const storyDoc: StoryDocument = useMemo(() => {
    if (mode === 'top4') {
      const top4Key = templateKey === 'poster-glow' ? 'midnight' : templateKey;
      return buildTopFourStoryDocument(topFourFilms, top4Key, {
        title: topFourTitle || 'TOP FOUR FAVORITES',
      });
    }

    return buildSingleFilmDocument(singleFilm.movie, singleFilm.activity, {
      layout: singleLayout,
      templateId: templateKey,
    });
  }, [mode, singleFilm, topFourFilms, topFourTitle, singleLayout, templateKey]);

  const handleExport = async () => {
    setIsExporting(true);
    setDownloadSuccess(false);
    setExportMessage(null);
    setExportWarning(null);
    setExportError(null);

    try {
      const { downloadStoryExport } = await import('@/lib/export-story');
      const result = await downloadStoryExport(storyDoc, { mode: 'complete' });
      setDownloadSuccess(true);
      setExportMessage(`Downloaded ${result.width} × ${result.height}px.`);
      setExportWarning(
        result.warnings.length > 0 ? result.warnings.join(' ') : null
      );
      setTimeout(() => setDownloadSuccess(false), 3000);
    } catch {
      setExportError('Export failed. Let the preview finish loading and try again.');
    } finally {
      setIsExporting(false);
    }
  };

  const handlePrepareKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !isPrepareOpen) return;
    event.stopPropagation();
    dispatchPrepare({ type: 'close' });
    prepareButtonRef.current?.focus();
  };

  return (
    <div className="relative flex w-full flex-col items-center gap-3">
      <StoryCanvas
        document={storyDoc}
        showSafeZones={showSafeZones}
        className="max-w-[340px]"
      >
        <button
          type="button"
          onClick={() => setShowSafeZones((prev) => !prev)}
          className={`absolute bottom-3 right-3 min-h-8 rounded-sm border px-2 py-1 font-mono text-[10px] backdrop-blur-md transition-colors ${
            showSafeZones
              ? 'border-accent/60 bg-accent/20 text-accent'
              : 'border-white/15 bg-black/50 text-muted hover:text-text'
          }`}
          title={`Toggle Instagram Safe Zones (${storyDoc.canvas.safeZones.top}px top & ${storyDoc.canvas.safeZones.bottom}px bottom)`}
        >
          {showSafeZones ? 'Zones On' : 'Safe Zones'}
        </button>
      </StoryCanvas>

      <div className="flex w-full max-w-[340px] items-center justify-between gap-3">
        <span className="flex items-baseline gap-3 font-mono text-[11px] text-muted">
          <span>
            {storyDoc.canvas.width} × {storyDoc.canvas.height}
          </span>
          <span className="font-body">9:16 story</span>
        </span>

        <button
          type="button"
          onClick={handleExport}
          disabled={isExporting}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-pill bg-accent px-4 text-xs font-semibold text-on-accent shadow-accent transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50"
          title="Download full 1080x1920 PNG for Instagram Story"
        >
          {isExporting ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Exporting...</span>
            </>
          ) : downloadSuccess ? (
            <>
              <Check className="w-3.5 h-3.5 text-on-accent" />
              <span>Saved!</span>
            </>
          ) : (
            <>
              <Download className="w-3.5 h-3.5" />
              <span>Export PNG</span>
            </>
          )}
        </button>
      </div>

      {artwork && (
        <div className="w-full max-w-[340px]">
          <ArtworkControls
            mode={mode}
            movie={artwork.movie}
            film={singleFilm}
            layout={singleLayout}
            templateId={templateKey}
            onChange={artwork.onChange}
          />
        </div>
      )}

      <div
        className="w-full max-w-[340px]"
        onKeyDown={handlePrepareKeyDown}
      >
        <button
          ref={prepareButtonRef}
          type="button"
          aria-expanded={isPrepareOpen}
          aria-controls="prepare-for-instagram-panel"
          onClick={() => dispatchPrepare({ type: 'toggle' })}
          className="group flex min-h-11 w-full items-center gap-2 rounded-sm border border-accent/40 bg-transparent px-3.5 text-sm font-medium text-accent hover:border-accent/70 hover:shadow-[0_0_22px_-8px_var(--accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent motion-safe:transition-[border-color,box-shadow,transform] motion-safe:duration-200 motion-safe:ease-out motion-safe:active:scale-[0.98]"
        >
          <InstagramIcon className="h-[18px] w-[18px] shrink-0 motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover:-rotate-6" />
          <span>Prepare for Instagram</span>
          <ChevronDown
            aria-hidden="true"
            className={`ml-auto h-4 w-4 motion-safe:transition-transform motion-safe:duration-[180ms] motion-safe:ease-out ${
              isPrepareOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        <div
          id="prepare-for-instagram-panel"
          aria-hidden={!isPrepareOpen}
          inert={!isPrepareOpen}
          className="grid motion-safe:transition-[grid-template-rows,opacity] motion-safe:duration-[220ms] motion-safe:ease-out"
          style={{
            gridTemplateRows: isPrepareOpen ? '1fr' : '0fr',
            opacity: isPrepareOpen ? 1 : 0,
          }}
        >
          <div className="min-h-0 overflow-hidden">
            <div className="px-1.5 pb-2 pt-4">
              <StoryExportPanel
                document={storyDoc}
                modes={exportModesFor(mode)}
              />
            </div>
          </div>
        </div>
      </div>

      {exportMessage && (
        <p className="w-full max-w-[340px] text-center text-xs text-muted">
          {exportMessage}
        </p>
      )}

      {exportWarning && (
        <p
          role="alert"
          className="w-full max-w-[340px] border border-amber-700 bg-amber-950/40 px-2 py-1 text-center text-xs text-amber-100"
        >
          Export warning: {exportWarning}
        </p>
      )}

      {exportError && (
        <p
          role="alert"
          className="w-full max-w-[340px] border border-red-700 bg-red-950/40 px-2 py-1 text-center text-xs text-red-100"
        >
          {exportError}
        </p>
      )}
    </div>
  );
}
