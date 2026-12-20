'use client';

import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Info,
  Link2,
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
}: ImportModalProps) {
  const [activeTab, setActiveTab] = useState<'export' | 'profile'>('export');
  const [phase, setPhase] = useState<ImportPhase>('idle');
  const [progress, setProgress] = useState<{ processed: number; total: number } | null>(null);
  const [summary, setSummary] = useState<{
    counts: LetterboxdExportResult['counts'];
    warnings: string[];
    filesIgnored: string[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [profileInput, setProfileInput] = useState('');
  const [syncOutcome, setSyncOutcome] = useState<SyncOutcome | null>(null);
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [lastAttempt, setLastAttempt] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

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

      setPhase('saving');
      await onImportExport(
        result,
        zip ? zip.name : csvFiles.map((file) => file.name).join(', '),
        { authoritative: Boolean(zip) || csvFiles.length > 1 }
      );
      setSummary({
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
      let resolved = raw;
      if (/(?:https?:\/\/)?boxd\.it\//i.test(raw)) {
        const response = await fetch(
          `/api/letterboxd-resolve?url=${encodeURIComponent(raw)}`
        );
        const json = (await response.json().catch(() => ({}))) as {
          username?: string;
          error?: string;
        };
        if (!response.ok || !json.username) {
          throw new Error(json.error || 'Could not resolve that Letterboxd link.');
        }
        resolved = json.username;
      }

      const { username } = normalizeLetterboxdInput(resolved);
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[90vh] w-full max-w-xl flex-col gap-6 overflow-y-auto rounded-md border border-line bg-surface p-6 shadow-level2 sm:p-8"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          onClick={onClose}
          aria-label="Close dialog"
          className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-sm text-muted transition-colors hover:bg-elev hover:text-text focus-visible:outline-2 focus-visible:outline-accent"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="max-w-md">
          <h2 id="import-dialog-title" className="font-display text-3xl font-medium text-text sm:text-4xl">
            Letterboxd import
          </h2>
          <p className="mt-2 text-sm text-muted">
            Everything stays in this browser. Nothing is uploaded to a server.
          </p>
        </div>

        <div role="tablist" aria-label="Import method" className="flex flex-wrap gap-6 border-b border-line">
          <button
            role="tab"
            aria-selected={activeTab === 'export'}
            type="button"
            onClick={() => {
              setActiveTab('export');
              resetMessages();
            }}
            className={`-mb-px flex items-center gap-2 border-b-2 pb-3 text-sm font-medium transition-colors ${
              activeTab === 'export'
                ? 'border-accent text-accent'
                : 'border-transparent text-muted hover:text-text'
            }`}
          >
            <UploadCloud className="h-4 w-4" aria-hidden="true" />
            <span>Import data export (full history)</span>
          </button>
          <button
            role="tab"
            aria-selected={activeTab === 'profile'}
            type="button"
            onClick={() => {
              setActiveTab('profile');
              resetMessages();
            }}
            className={`-mb-px flex items-center gap-2 border-b-2 pb-3 text-sm font-medium transition-colors ${
              activeTab === 'profile'
                ? 'border-accent text-accent'
                : 'border-transparent text-muted hover:text-text'
            }`}
          >
            <Link2 className="h-4 w-4" aria-hidden="true" />
            <span>Connect profile URL (recent + sync)</span>
          </button>
        </div>

        {activeTab === 'export' && (
          <div className="flex flex-col gap-4">
            <div className="flex items-start gap-3 border-l-2 border-accent/40 pl-4 text-xs leading-relaxed text-muted">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              <span>
                Request your export at{' '}
                <a
                  href="https://letterboxd.com/settings/data/"
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-accent hover:underline"
                >
                  letterboxd.com/settings/data/
                </a>{' '}
                and upload the ZIP it emails you. It contains your complete watched
                history, diary, ratings, reviews, and likes.
              </span>
            </div>

            <div
              onClick={() => {
                if (!busy) fileInputRef.current?.click();
              }}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                const files = [...(event.dataTransfer.files ?? [])];
                if (files.length > 0 && !busy) void handleFiles(files);
              }}
              className={`group flex flex-col items-center justify-center gap-3 rounded-sm border border-dashed border-line p-8 text-center transition-colors ${
                busy ? 'opacity-60' : 'cursor-pointer hover:border-accent hover:bg-elev/30'
              }`}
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
                className="hidden"
                disabled={busy}
              />
              <div className="flex h-10 w-10 items-center justify-center text-accent">
                {busy ? (
                  <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
                ) : (
                  <UploadCloud className="h-6 w-6" aria-hidden="true" />
                )}
              </div>
              <div>
                <p className="text-sm font-medium text-text">
                  Click or drop your Letterboxd export ZIP
                </p>
                <p className="mt-1 font-mono text-xs text-muted">
                  .zip, or select several CSVs at once (diary, watched, ratings, reviews)
                </p>
              </div>
            </div>

            {progressLabel && (
              <div role="status" className="flex items-center justify-between gap-3 rounded-sm border border-line bg-elev/40 p-3 text-xs text-muted">
                <span className="flex items-center gap-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  {progressLabel}
                </span>
                <button
                  type="button"
                  onClick={handleCancel}
                  className="min-h-9 rounded-sm border border-line px-3 text-xs text-text hover:border-accent"
                >
                  Cancel
                </button>
              </div>
            )}

            {summary && (
              <div className="flex flex-col gap-3 rounded-sm border border-success/30 bg-success/10 p-4 text-xs text-success">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <div className="flex flex-col gap-1">
                    <span className="font-semibold">Import complete</span>
                    <span className="text-text/80">
                      {summary.counts.films} films · {summary.counts.watched} watched ·{' '}
                      {summary.counts.diaryEntries} diary entries ·{' '}
                      {summary.counts.reviews} reviews · {summary.counts.likes} likes
                    </span>
                    {matchProgress ? (
                      <span className="text-text/80">
                        Matching on TMDB: {matchProgress.done}/{matchProgress.total}
                      </span>
                    ) : unmatchedCount > 0 ? (
                      <span className="text-text/80">
                        {unmatchedCount} films still unmatched on TMDB. Match them from
                        the Library search.
                      </span>
                    ) : null}
                  </div>
                </div>
                {summary.warnings.length > 0 && (
                  <details className="text-text/80">
                    <summary className="cursor-pointer font-medium">
                      {summary.warnings.length} warnings
                    </summary>
                    <ul className="mt-2 flex max-h-32 list-disc flex-col gap-1 overflow-y-auto pl-4">
                      {summary.warnings.slice(0, 50).map((warning, index) => (
                        <li key={index}>{warning}</li>
                      ))}
                    </ul>
                  </details>
                )}
                {summary.filesIgnored.length > 0 && (
                  <details className="text-text/80">
                    <summary className="cursor-pointer font-medium">
                      {summary.filesIgnored.length} files ignored
                    </summary>
                    <p className="mt-2 font-mono">
                      {summary.filesIgnored.join(', ')}
                    </p>
                  </details>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'profile' && (
          <div className="flex flex-col gap-4">
            <div className="flex items-start gap-3 border-l-2 border-accent/40 pl-4 text-xs leading-relaxed text-muted">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              <span>
                <strong className="text-text">Recent activity only.</strong> The RSS
                feed carries your latest ~50 entries. For your complete history,
                import your data export.
              </span>
            </div>

            <form onSubmit={handleProfileSubmit} className="flex flex-col gap-3">
              <label htmlFor="modal-profile-input" className="text-xs font-medium text-muted">
                Letterboxd profile URL or username
              </label>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  id="modal-profile-input"
                  type="text"
                  placeholder="letterboxd.com/username or @username"
                  value={profileInput}
                  onChange={(event) => setProfileInput(event.target.value)}
                  disabled={isSyncing}
                  className="min-h-11 flex-1 rounded-sm border border-line bg-elev px-4 py-3 text-sm text-text placeholder:text-muted/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                />
                <button
                  type="submit"
                  disabled={isSyncing || !profileInput.trim()}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-pill bg-accent px-6 py-3 text-sm font-semibold text-on-accent shadow-accent transition-all hover:bg-accent-hover disabled:opacity-50"
                >
                  {isSyncing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Syncing…</span>
                    </>
                  ) : (
                    <>
                      <RefreshCw className="h-4 w-4" aria-hidden="true" />
                      <span>{syncState ? 'Sync profile' : 'Connect profile'}</span>
                    </>
                  )}
                </button>
              </div>
            </form>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-muted">
              <span>{formatLastSynced(syncState?.lastSyncedAt, Date.now())}</span>
              {syncState?.lastResult && !syncState.lastResult.error && (
                <span>
                  {syncState.lastResult.added} new entries ·{' '}
                  {syncState.lastResult.updated} updated
                </span>
              )}
            </div>

            {syncOutcome && !syncOutcome.error && (
              <div className="flex items-start gap-2.5 rounded-sm border border-success/30 bg-success/10 p-3.5 text-xs text-success">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Synced {syncOutcome.added} new entries and updated{' '}
                  {syncOutcome.updated}. Likes for older films appear when you
                  re-import your export.
                </span>
              </div>
            )}

            <p className="text-xs leading-relaxed text-muted/80">
              Auto-sync runs when the app opens or the tab becomes visible again,
              and only if the last sync is older than 6 hours.
            </p>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2.5 rounded-sm border border-error/30 bg-error/10 p-3.5 text-xs text-error animate-fade-in">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="flex-1">{error}</span>
            {activeTab === 'profile' && (
              <button
                type="button"
                onClick={() => {
                  if (lastAttempt) void runSync(lastAttempt);
                }}
                className="rounded-sm border border-error/40 px-2 py-1 text-[11px] font-semibold hover:bg-error/10"
              >
                Retry
              </button>
            )}
          </div>
        )}

        {hasImportedData && (
          <div className="mt-1 flex flex-col gap-3 border-t border-line pt-4">
            {!confirmingClear ? (
              <button
                type="button"
                onClick={() => setConfirmingClear(true)}
                className="inline-flex min-h-11 items-center gap-2 self-start rounded-sm text-xs text-muted transition-colors hover:text-error"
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
                  <h3 id="clear-import-title" className="text-sm font-semibold text-text">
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
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={isClearing}
                    onClick={() => void handleClear()}
                    className="inline-flex min-h-11 items-center gap-2 rounded-sm bg-error px-4 text-xs font-semibold text-white disabled:opacity-50"
                  >
                    {isClearing ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    Clear imported data
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingClear(false)}
                    className="min-h-11 rounded-sm border border-line px-4 text-xs text-text hover:border-muted"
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
