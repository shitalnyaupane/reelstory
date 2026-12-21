'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FileArchive,
  Info,
  Loader2,
  RefreshCw,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  extractExportFilesAsync,
  formatLastSynced,
  normalizeLetterboxdInput,
  parseLetterboxdExportAsync,
  type LetterboxdExportResult,
} from '@reelstory/profile-import';
import type {
  ImportedProfile,
  LetterboxdSyncState,
} from '@reelstory/validation';

export interface ClearCounts {
  films: number;
  diaryEntries: number;
  reviews: number;
  likes: number;
  tmdbMatches: number;
}

export interface SyncOutcome {
  added: number;
  updated: number;
  error: string | null;
}

interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: ImportedProfile | null;
  syncState: LetterboxdSyncState | null;
  clearCounts: ClearCounts;
  matchProgress: { done: number; total: number } | null;
  unmatchedCount: number;
  isSyncing: boolean;
  onImportExport: (
    result: LetterboxdExportResult,
    sourceName: string,
    options?: { authoritative?: boolean }
  ) => Promise<void>;
  onSyncProfile: (username: string) => Promise<SyncOutcome>;
  onClearImported: () => Promise<void>;
  initialTab?: 'export' | 'profile';
  initialUsername?: string;
}

type ImportPhase = 'idle' | 'reading' | 'parsing' | 'saving' | 'done';

export function ImportModal({
  isOpen,
  onClose,
  profile,
  syncState,
  clearCounts,
  matchProgress,
  unmatchedCount,
  isSyncing,
  onImportExport,
  onSyncProfile,
  onClearImported,
  initialTab,
  initialUsername,
}: ImportModalProps) {
  const [activeTab, setActiveTab] = useState<'export' | 'profile'>(
    initialTab ?? 'export'
  );
  const [phase, setPhase] = useState<ImportPhase>('idle');
  const [progress, setProgress] = useState<{
    processed: number;
    total: number;
  } | null>(null);
  const [summary, setSummary] = useState<{
    sourceName: string;
    counts: LetterboxdExportResult['counts'];
    warnings: string[];
    filesIgnored: string[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [profileInput, setProfileInput] = useState(initialUsername ?? '');
  const [syncOutcome, setSyncOutcome] = useState<SyncOutcome | null>(null);
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [lastAttempt, setLastAttempt] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    const dialog = dialogRef.current;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog?.focus();

    const focusables = () =>
      Array.from(
        dialog?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]):not(.sr-only), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        ) ?? []
      ).filter((element) => element.getClientRects().length > 0);

    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = focusables();
      if (items.length === 0) return;
      const first = items[0]!;
      const last = items[items.length - 1]!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const busy = phase === 'reading' || phase === 'parsing' || phase === 'saving';
  const hasImportedData = clearCounts.films > 0 || profile !== null;

  const resetMessages = () => {
    setError(null);
    setSummary(null);
    setSyncOutcome(null);
  };

  const handleFiles = async (selected: File[]) => {
    const zip = selected.find((file) => file.name.toLowerCase().endsWith('.zip'));
    const csvFiles = selected.filter((file) =>
      file.name.toLowerCase().endsWith('.csv')
    );
    if (!zip && csvFiles.length === 0) {
      setError('Choose a Letterboxd export ZIP or CSV files.');
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setError(null);
    setSummary(null);
    setProgress(null);
    setPhase('reading');

    try {
      const files = new Map<string, string>();
      if (zip) {
        const bytes = new Uint8Array(await zip.arrayBuffer());
        if (controller.signal.aborted) return;
        setPhase('parsing');
        for (const [path, content] of await extractExportFilesAsync(bytes)) {
          files.set(path, content);
        }
      } else {
        for (const file of csvFiles) {
          files.set(file.name, await file.text());
        }
      }

      if (controller.signal.aborted) return;

      const result = await parseLetterboxdExportAsync(files, {
        signal: controller.signal,
        onProgress: (processed, total) => setProgress({ processed, total }),
      });

      if (controller.signal.aborted) return;

      const sourceName = zip
        ? zip.name
        : csvFiles.map((file) => file.name).join(', ');
      setPhase('saving');
      await onImportExport(result, sourceName, {
        authoritative: Boolean(zip) || csvFiles.length > 1,
      });
      setSummary({
        sourceName,
        counts: result.counts,
        warnings: result.warnings,
        filesIgnored: result.filesIgnored,
      });
      setPhase('done');
    } catch (err) {
      if (controller.signal.aborted) {
        setPhase('idle');
        setProgress(null);
        return;
      }
      setError(
        err instanceof Error ? err.message : 'Failed to import the Letterboxd export.'
      );
      setPhase('idle');
    } finally {
      abortRef.current = null;
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setPhase('idle');
    setProgress(null);
  };

  const runSync = async (username: string) => {
    setLastAttempt(username);
    setError(null);
    setSyncOutcome(null);
    const outcome = await onSyncProfile(username);
    setSyncOutcome(outcome);
    if (outcome.error) setError(outcome.error);
  };

  const handleProfileSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const raw = profileInput.trim();
    if (!raw) return;

    setError(null);
    setSyncOutcome(null);

    try {
      if (/(?:https?:\/\/)?boxd\.it\//i.test(raw)) {
        throw new Error(
          'Short links are not supported. Paste the full Letterboxd URL.'
        );
      }

      const { username } = normalizeLetterboxdInput(raw);
      await runSync(username);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not connect that profile.'
      );
    }
  };

  const handleClear = async () => {
    setIsClearing(true);
    try {
      await onClearImported();
      setConfirmingClear(false);
      setSummary(null);
      setSyncOutcome(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not clear imported data.');
    } finally {
      setIsClearing(false);
    }
  };

  const progressLabel = (() => {
    if (phase === 'reading') return 'Reading file…';
    if (phase === 'parsing')
      return progress
        ? `Parsing export… ${progress.processed}/${progress.total} files`
        : 'Parsing export…';
    if (phase === 'saving') return 'Saving to this browser…';
    return null;
  })();

  const matchPercent =
    matchProgress && matchProgress.total > 0
      ? Math.round((matchProgress.done / matchProgress.total) * 100)
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="import-dialog-title"
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
        className="relative flex max-h-[90vh] w-full max-w-[680px] flex-col overflow-y-auto rounded-md border border-line bg-surface shadow-level2 focus-visible:outline-none"
      >
        <header className="flex items-start justify-between gap-4 px-5 pt-5 sm:px-6 sm:pt-6">
          <div>
            <h2
              id="import-dialog-title"
              className="font-display text-3xl font-medium text-text"
            >
              Import from Letterboxd
            </h2>
            <p className="mt-1.5 text-sm text-muted">
              Everything stays in this browser. Nothing is uploaded to a server.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-pill border border-line bg-elev text-muted transition-colors hover:border-muted hover:text-text focus-visible:outline-2 focus-visible:outline-accent"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        <div
          role="tablist"
          aria-label="Import method"
          className="mt-4 flex items-center gap-1 border-b border-line bg-elev/40 px-5 sm:gap-6 sm:px-6"
          onKeyDown={(event) => {
            if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
            event.preventDefault();
            const next = activeTab === 'export' ? 'profile' : 'export';
            setActiveTab(next);
            resetMessages();
            document
              .getElementById(
                next === 'export' ? 'import-tab-export' : 'import-tab-profile'
              )
              ?.focus();
          }}
        >
          <button
            id="import-tab-export"
            role="tab"
            type="button"
            aria-selected={activeTab === 'export'}
            aria-controls="import-panel-export"
            tabIndex={activeTab === 'export' ? 0 : -1}
            onClick={() => {
              setActiveTab('export');
              resetMessages();
            }}
            className={`-mb-px min-h-12 border-b-2 px-1 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
              activeTab === 'export'
                ? 'border-accent text-text'
                : 'border-transparent text-muted hover:text-text'
            }`}
          >
            Data export (full history)
          </button>
          <button
            id="import-tab-profile"
            role="tab"
            type="button"
            aria-selected={activeTab === 'profile'}
            aria-controls="import-panel-profile"
            tabIndex={activeTab === 'profile' ? 0 : -1}
            onClick={() => {
              setActiveTab('profile');
              resetMessages();
            }}
            className={`-mb-px min-h-12 border-b-2 px-1 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
              activeTab === 'profile'
                ? 'border-accent text-text'
                : 'border-transparent text-muted hover:text-text'
            }`}
          >
            Profile link (recent and sync)
          </button>
        </div>

        {activeTab === 'export' && (
          <div
            id="import-panel-export"
            role="tabpanel"
            aria-labelledby="import-tab-export"
            className="flex flex-col gap-5 p-5 sm:p-6"
          >
            <div
              onClick={() => {
                if (!busy) fileInputRef.current?.click();
              }}
              onDragOver={(event) => {
                event.preventDefault();
                if (!busy) setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(event) => {
                event.preventDefault();
                setDragging(false);
                const files = [...(event.dataTransfer.files ?? [])];
                if (files.length > 0 && !busy) void handleFiles(files);
              }}
              className={`flex flex-col items-center justify-center gap-3 rounded-sm border border-dashed p-6 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:p-8 ${
                dragging
                  ? 'border-accent bg-accent-soft'
                  : 'border-line bg-elev/30 hover:border-accent'
              } ${busy ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.zip"
                multiple
                onChange={(event) => {
                  const files = [...(event.target.files ?? [])];
                  if (files.length > 0) void handleFiles(files);
                }}
                className="sr-only"
                disabled={busy}
                tabIndex={-1}
              />
              <span className="flex h-11 w-11 items-center justify-center text-accent">
                {busy ? (
                  <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
                ) : (
                  <FileArchive className="h-6 w-6" aria-hidden="true" />
                )}
              </span>
              <div>
                <p className="text-base font-medium text-text">
                  Drop letterboxd-export.zip here
                </p>
                <p className="mt-1 text-xs text-muted">
                  Or select several CSVs at once (diary, watched, ratings,
                  reviews).
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={(event) => {
                  event.stopPropagation();
                  fileInputRef.current?.click();
                }}
                className="inline-flex min-h-11 items-center gap-2 rounded-pill bg-accent px-5 text-sm font-semibold text-on-accent shadow-accent transition-colors hover:bg-accent-hover disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <UploadCloud className="h-4 w-4" aria-hidden="true" />
                <span>Choose ZIP file</span>
              </button>
            </div>

            <div className="flex items-start gap-3 rounded-sm border border-line bg-elev/30 px-4 py-3 text-xs leading-relaxed text-muted">
              <Info
                className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                aria-hidden="true"
              />
              <span>
                Request your export at{' '}
                <a
                  href="https://letterboxd.com/settings/data/"
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-accent"
                >
                  letterboxd.com/settings/data/
                </a>{' '}
                and upload the ZIP it emails you. It contains your complete
                watched history, diary, ratings, reviews, and likes.
              </span>
            </div>

            <ol className="flex flex-col gap-2.5 text-sm">
              {[
                'Open Letterboxd Settings and choose Data.',
                'Select Export your data to download the ZIP archive.',
                'Drop the archive above to match your full diary.',
              ].map((step, index) => (
                <li key={step} className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-pill border border-line bg-elev font-mono text-[11px] text-muted">
                    {index + 1}
                  </span>
                  <span className="pt-0.5 text-text">{step}</span>
                </li>
              ))}
            </ol>

            {progressLabel && (
              <div
                role="status"
                className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-line bg-elev/40 p-3 text-xs text-muted"
              >
                <span className="flex items-center gap-2">
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                  {progressLabel}
                </span>
                <button
                  type="button"
                  onClick={handleCancel}
                  className="min-h-11 rounded-sm border border-line px-3 text-xs text-text hover:border-accent focus-visible:outline-2 focus-visible:outline-accent"
                >
                  Cancel
                </button>
              </div>
            )}

            {matchProgress && (
              <div className="flex flex-col gap-2 rounded-sm border border-line bg-elev/30 p-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-xs text-muted tabular-nums">
                    Matching films, {matchProgress.done} of{' '}
                    {matchProgress.total}
                  </span>
                  {matchPercent !== null && (
                    <span className="font-mono text-[11px] text-muted tabular-nums">
                      {matchPercent}%
                    </span>
                  )}
                </div>
                <div
                  role="progressbar"
                  aria-label="Matching films on TMDB"
                  aria-valuemin={0}
                  aria-valuemax={matchProgress.total}
                  aria-valuenow={matchProgress.done}
                  className="h-2 w-full overflow-hidden rounded-pill bg-line"
                >
                  <span
                    className="block h-full rounded-pill bg-accent transition-[width] duration-300"
                    style={{ width: `${matchPercent ?? 0}%` }}
                  />
                </div>
              </div>
            )}

            {summary && (
              <div className="flex flex-col gap-4 rounded-sm border border-success/30 bg-success/10 p-4 text-xs">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-success"
                    aria-hidden="true"
                  />
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="text-sm font-semibold text-text">
                      Imported {summary.sourceName}.
                    </span>
                    {matchProgress ? (
                      <span className="text-muted">
                        Matching films, {matchProgress.done} of{' '}
                        {matchProgress.total}
                      </span>
                    ) : unmatchedCount > 0 ? (
                      <span className="text-muted">
                        {unmatchedCount} films still unmatched on TMDB. Match
                        them from the Library search.
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 border-y border-success/20 py-3">
                  {[
                    ['Films', summary.counts.films],
                    ['Diary entries', summary.counts.diaryEntries],
                    ['Reviews', summary.counts.reviews],
                  ].map(([label, count]) => (
                    <div key={label} className="flex flex-col gap-0.5">
                      <span className="font-mono text-lg font-medium text-text tabular-nums">
                        {count}
                      </span>
                      <span className="text-[11px] text-muted">{label}</span>
                    </div>
                  ))}
                </div>
                <p className="font-mono text-[11px] text-muted">
                  {summary.counts.watched} watched · {summary.counts.likes} likes
                </p>

                {summary.warnings.length > 0 && (
                  <div className="rounded-sm border border-warning/30 bg-surface/60 p-3">
                    <p className="font-medium text-text">
                      Warnings ({summary.warnings.length})
                    </p>
                    <ul className="mt-2 flex max-h-32 list-disc flex-col gap-1 overflow-y-auto pl-4 text-muted">
                      {summary.warnings.slice(0, 50).map((warning, index) => (
                        <li key={index}>{warning}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {summary.filesIgnored.length > 0 && (
                  <details className="text-muted">
                    <summary className="min-h-11 cursor-pointer py-2 font-medium text-text">
                      {summary.filesIgnored.length} files ignored
                    </summary>
                    <p className="font-mono text-[11px]">
                      {summary.filesIgnored.join(', ')}
                    </p>
                  </details>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'profile' && (
          <div
            id="import-panel-profile"
            role="tabpanel"
            aria-labelledby="import-tab-profile"
            className="flex flex-col gap-5 p-5 sm:p-6"
          >
            <div className="flex items-start gap-3 rounded-sm border border-line bg-elev/30 px-4 py-3 text-xs leading-relaxed text-muted">
              <Info
                className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                aria-hidden="true"
              />
              <span>
                <strong className="text-text">Recent activity only.</strong> The
                RSS feed carries your latest ~50 entries. For your complete
                history, import your data export.
              </span>
            </div>

            <form onSubmit={handleProfileSubmit} className="flex flex-col gap-2">
              <label
                htmlFor="modal-profile-input"
                className="text-xs font-medium text-muted"
              >
                Letterboxd username or profile URL
              </label>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  id="modal-profile-input"
                  type="text"
                  placeholder="letterboxd.com/username or @username"
                  value={profileInput}
                  onChange={(event) => setProfileInput(event.target.value)}
                  disabled={isSyncing}
                  className="min-h-12 flex-1 rounded-sm border border-line bg-elev px-4 py-3 text-sm text-text placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={isSyncing || !profileInput.trim()}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-pill bg-accent px-6 text-sm font-semibold text-on-accent shadow-accent transition-colors hover:bg-accent-hover disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  {isSyncing ? (
                    <>
                      <Loader2
                        className="h-4 w-4 animate-spin"
                        aria-hidden="true"
                      />
                      <span>Syncing…</span>
                    </>
                  ) : (
                    <span>Sync</span>
                  )}
                </button>
              </div>
            </form>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-muted">
              <span className="inline-flex items-center gap-1.5">
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                {formatLastSynced(syncState?.lastSyncedAt, Date.now())}
              </span>
              {syncState?.lastResult && !syncState.lastResult.error && (
                <span>
                  {syncState.lastResult.added} new entries ·{' '}
                  {syncState.lastResult.updated} updated
                </span>
              )}
            </div>

            {syncOutcome && !syncOutcome.error && (
              <div className="flex items-start gap-2.5 rounded-sm border border-success/30 bg-success/10 p-3.5 text-xs text-success">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <span>
                  Synced {syncOutcome.added} new entries and updated{' '}
                  {syncOutcome.updated}. Likes for older films appear when you
                  re-import your export.
                </span>
              </div>
            )}

            <p className="flex items-start gap-2 text-xs leading-relaxed text-muted">
              <ArrowRight
                className="mt-0.5 h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
              />
              Auto-sync runs when the app opens or the tab becomes visible
              again, and only if the last sync is older than 6 hours.
            </p>
          </div>
        )}

        {error && (
          <div className="mx-5 mb-5 flex items-start gap-2.5 rounded-sm border border-error/30 bg-error/10 p-3.5 text-xs text-error animate-fade-in sm:mx-6 sm:mb-6">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span className="flex-1">{error}</span>
            {activeTab === 'profile' && (
              <button
                type="button"
                onClick={() => {
                  if (lastAttempt) void runSync(lastAttempt);
                }}
                className="min-h-11 rounded-sm border border-error/40 px-3 text-[11px] font-semibold hover:bg-error/10 focus-visible:outline-2 focus-visible:outline-accent"
              >
                Retry
              </button>
            )}
          </div>
        )}

        {hasImportedData && (
          <div className="border-t border-line px-5 py-5 sm:px-6">
            {!confirmingClear ? (
              <button
                type="button"
                onClick={() => setConfirmingClear(true)}
                className="inline-flex min-h-11 items-center gap-2 rounded-sm text-xs text-muted transition-colors hover:text-error focus-visible:outline-2 focus-visible:outline-accent"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Clear imported data
              </button>
            ) : (
              <div
                role="alertdialog"
                aria-labelledby="clear-import-title"
                className="flex flex-col gap-3 rounded-sm border border-error/30 bg-error/5 p-4"
              >
                <div>
                  <h3
                    id="clear-import-title"
                    className="text-sm font-semibold text-text"
                  >
                    Clear imported data?
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    This removes {clearCounts.films} films,{' '}
                    {clearCounts.diaryEntries} diary entries,{' '}
                    {clearCounts.reviews} reviews, {clearCounts.likes} likes,{' '}
                    {clearCounts.tmdbMatches} TMDB matches, sync state and cached
                    profile data. Manually added films, Studio reviews, saved
                    stories and artwork choices are kept.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={isClearing}
                    onClick={() => void handleClear()}
                    className="inline-flex min-h-11 items-center gap-2 rounded-pill bg-error px-4 text-xs font-semibold text-white disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-accent"
                  >
                    {isClearing ? (
                      <Loader2
                        className="h-3.5 w-3.5 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    Clear imported data
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingClear(false)}
                    className="min-h-11 rounded-pill border border-line px-4 text-xs text-text hover:border-muted focus-visible:outline-2 focus-visible:outline-accent"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
