'use client';

import { useReducer, useRef, useState, type KeyboardEvent } from 'react';
import dynamic from 'next/dynamic';
import type { StoryDocument } from '@reelstory/validation';
import { exportModesFor, exportPanelReducer } from '@/lib/studio-export';
import { StoryCanvas } from '@/components/StoryCanvas';
import {
  Check,
  ChevronDown,
  Download,
  Loader2,
} from 'lucide-react';

const StoryExportPanel = dynamic(
  () =>
    import('@/components/StoryExportPanel').then(
      (mod) => mod.StoryExportPanel
    ),
  {
    ssr: false,
    loading: () => (
      <div
        className="h-40 w-full animate-pulse rounded-sm bg-elev"
        aria-hidden="true"
      />
    ),
  }
);

interface StoryCardPreviewProps {
  mode: 'single' | 'top4';
  storyDoc: StoryDocument;
  mobileTitle: string;
  mobileYear?: number;
  mobileExpanded: boolean;
  onToggleMobileExpanded: () => void;
}

export function StoryCardPreview({
  mode,
  storyDoc,
  mobileTitle,
  mobileYear,
  mobileExpanded,
  onToggleMobileExpanded,
}: StoryCardPreviewProps) {
  const [isExporting, setIsExporting] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);
  const [showSafeZones, setShowSafeZones] = useState(false);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [exportWarning, setExportWarning] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [isPrepareOpen, dispatchPrepare] = useReducer(
    exportPanelReducer,
    true
  );
  const prepareButtonRef = useRef<HTMLButtonElement>(null);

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
    <div className="relative flex w-full max-w-[400px] flex-col items-center gap-0 lg:gap-4">
      <div
        className={`relative w-full transition-[max-width] duration-200 ease-out motion-reduce:transition-none ${
          mobileExpanded
            ? 'max-w-[190px] sm:max-w-[220px]'
            : 'max-w-[112px] sm:max-w-[132px]'
        } lg:max-w-[400px]`}
      >
        <StoryCanvas
          document={storyDoc}
          showSafeZones={showSafeZones}
          className="max-w-none"
        >
          {mobileExpanded && (
            <button
              type="button"
              onClick={() => setShowSafeZones((prev) => !prev)}
              className={`absolute bottom-2 right-2 min-h-11 rounded-sm border px-3 font-mono text-[10px] backdrop-blur-md transition-colors focus-visible:outline-2 focus-visible:outline-accent lg:hidden ${
                showSafeZones
                  ? 'border-accent/60 bg-accent/20 text-accent'
                  : 'border-line bg-bg/75 text-text'
              }`}
              title={`Toggle Instagram Safe Zones (${storyDoc.canvas.safeZones.top}px top & ${storyDoc.canvas.safeZones.bottom}px bottom)`}
            >
              {showSafeZones ? 'Zones On' : 'Safe Zones'}
            </button>
          )}
        </StoryCanvas>
      </div>

      <div className="flex w-full flex-col items-center gap-1 pt-2 lg:hidden">
        <button
          type="button"
          onClick={onToggleMobileExpanded}
          aria-expanded={mobileExpanded}
          aria-label={
            mobileExpanded ? 'Collapse story preview' : 'Expand story preview'
          }
          className="flex min-h-11 w-full items-center justify-center focus-visible:outline-2 focus-visible:outline-accent"
        >
          <span aria-hidden="true" className="h-1 w-9 rounded-pill bg-line" />
        </button>
        <div className="flex w-full items-baseline justify-between gap-3">
          <span className="min-w-0 truncate font-display text-2xl font-medium leading-none text-text">
            {mobileTitle}
          </span>
          {typeof mobileYear === 'number' && (
            <span className="shrink-0 font-mono text-xs text-muted tabular-nums">
              {mobileYear}
            </span>
          )}
        </div>
      </div>

      <div className="hidden w-full flex-col gap-4 lg:flex">
        <div className="flex items-center justify-between gap-3">
          <span className="font-mono text-[11px] text-muted tabular-nums">
            {storyDoc.canvas.width} × {storyDoc.canvas.height}
          </span>

          <button
            type="button"
            role="switch"
            aria-checked={showSafeZones}
            onClick={() => setShowSafeZones((prev) => !prev)}
            className="inline-flex min-h-11 items-center gap-2 rounded-sm px-1 text-xs text-muted transition-colors hover:text-text focus-visible:outline-2 focus-visible:outline-accent"
          >
            <span>Safe zones</span>
            <span
              aria-hidden="true"
              className={`relative h-5 w-9 rounded-pill border transition-colors ${
                showSafeZones
                  ? 'border-accent bg-accent/20'
                  : 'border-line bg-elev'
              }`}
            >
              <span
                className={`absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full transition-[left,background-color] duration-200 ${
                  showSafeZones
                    ? 'left-[18px] bg-accent'
                    : 'left-[3px] bg-muted'
                }`}
              />
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleExport}
          disabled={isExporting}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-pill bg-accent px-4 text-sm font-semibold text-on-accent shadow-accent transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-50"
          title="Download full 1080x1920 PNG for Instagram Story"
        >
          {isExporting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Exporting…</span>
            </>
          ) : downloadSuccess ? (
            <>
              <Check className="h-4 w-4 text-on-accent" aria-hidden="true" />
              <span>Saved</span>
            </>
          ) : (
            <>
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Export PNG</span>
            </>
          )}
        </button>

        {exportMessage && (
          <p className="text-center text-xs text-muted">{exportMessage}</p>
        )}

        {exportWarning && (
          <p
            role="alert"
            className="rounded-sm border border-warning/40 bg-warning/10 px-3 py-2 text-center text-xs text-warning"
          >
            Export warning: {exportWarning}
          </p>
        )}

        {exportError && (
          <p
            role="alert"
            className="rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-center text-xs text-error"
          >
            {exportError}
          </p>
        )}

        <div onKeyDown={handlePrepareKeyDown}>
          <button
            ref={prepareButtonRef}
            type="button"
            aria-expanded={isPrepareOpen}
            aria-controls="prepare-for-instagram-panel"
            onClick={() => dispatchPrepare({ type: 'toggle' })}
            className={`flex min-h-12 w-full items-center justify-between gap-2 border border-line bg-surface px-4 py-3 text-sm font-medium text-text transition-colors hover:border-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
              isPrepareOpen ? 'rounded-t-sm' : 'rounded-sm'
            }`}
          >
            <span>Prepare for Instagram</span>
            <ChevronDown
              aria-hidden="true"
              className={`h-4 w-4 text-muted transition-transform duration-200 ${
                isPrepareOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          <div
            id="prepare-for-instagram-panel"
            aria-hidden={!isPrepareOpen}
            inert={!isPrepareOpen}
            className="grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none"
            style={{
              gridTemplateRows: isPrepareOpen ? '1fr' : '0fr',
              opacity: isPrepareOpen ? 1 : 0,
            }}
          >
            <div className="min-h-0 overflow-hidden">
              <div
                className={`border border-t-0 border-line bg-surface px-4 pb-4 pt-2 ${
                  isPrepareOpen ? 'rounded-b-sm' : ''
                }`}
              >
                <StoryExportPanel
                  document={storyDoc}
                  modes={exportModesFor(mode)}
                  compact
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
