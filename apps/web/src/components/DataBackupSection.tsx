'use client';

import { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Download, Upload } from 'lucide-react';
import type { BackupBundle } from '@reelstory/validation';
import { parseBackup } from '@reelstory/storage';
import {
  describeBackupError,
  restoreWithSafetyBackup,
  summarizeBackup,
} from '@/lib/backup-ui';

interface DataBackupSectionProps {
  lastBackupAt?: string;
  onDownloadBackup: () => Promise<void>;
  onDownloadSafetyBackup: () => Promise<void>;
  onRestoreBackup: (bundle: BackupBundle) => Promise<void>;
}

function formatDate(value?: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(
    date
  );
}

export function DataBackupSection({
  lastBackupAt,
  onDownloadBackup,
  onDownloadSafetyBackup,
  onRestoreBackup,
}: DataBackupSectionProps) {
  const [pending, setPending] = useState<BackupBundle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [downloaded, setDownloaded] = useState(false);

  const dialogRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const restoreButtonRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const summary = pending ? summarizeBackup(pending) : null;
  const lastBackup = formatDate(lastBackupAt);
  const restoringRef = useRef(restoring);

  useEffect(() => {
    restoringRef.current = restoring;
  }, [restoring]);

  useEffect(() => {
    if (!pending) return;
    const dialog = dialogRef.current;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();

    const focusables = () =>
      Array.from(
        dialog?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]):not(.sr-only), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        ) ?? []
      ).filter((element) => element.getClientRects().length > 0);

    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (!restoringRef.current) setPending(null);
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
      restoreButtonRef.current?.focus();
    };
  }, [pending]);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setRestoreError(null);
    try {
      const bundle = parseBackup(await file.text());
      setPending(bundle);
    } catch (parseError) {
      setError(describeBackupError(parseError));
    }
  };

  const handleDownload = async () => {
    setDownloading(true);
    setError(null);
    setDownloaded(false);
    try {
      await onDownloadBackup();
      setDownloaded(true);
    } catch {
      setError('Could not download a backup. Try again.');
    } finally {
      setDownloading(false);
    }
  };

  const handleRestore = async () => {
    if (!pending) return;
    setRestoring(true);
    setRestoreError(null);
    try {
      await restoreWithSafetyBackup({
        downloadSafetyBackup: onDownloadSafetyBackup,
        restore: () => onRestoreBackup(pending),
      });
      setPending(null);
    } catch {
      setRestoreError(
        'Restore failed. Your existing data was not changed.'
      );
    } finally {
      setRestoring(false);
    }
  };

  return (
    <section
      aria-labelledby="your-data-heading"
      className="flex flex-col gap-4 rounded-sm border border-line bg-surface p-4 sm:p-5"
    >
      <div className="flex flex-col gap-1">
        <h2
          id="your-data-heading"
          className="font-display text-2xl font-medium text-text"
        >
          Your data
        </h2>
        <p className="text-[13px] text-muted">
          Backups stay in this browser. Download one before clearing site data.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void handleDownload()}
          disabled={downloading}
          className="inline-flex min-h-11 items-center gap-2 rounded-sm border border-line px-4 text-sm font-medium text-text transition-colors hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>{downloading ? 'Preparing…' : 'Download backup'}</span>
        </button>

        <button
          ref={restoreButtonRef}
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex min-h-11 items-center gap-2 rounded-sm border border-line px-4 text-sm font-medium text-text transition-colors hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-accent"
        >
          <Upload className="h-4 w-4" aria-hidden="true" />
          <span>Restore backup</span>
        </button>
        <input
          ref={fileInputRef}
          id="backup-file"
          type="file"
          accept=".json,application/json"
          aria-label="Restore from backup file"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            void handleFile(file);
            event.target.value = '';
          }}
        />

        {lastBackup && (
          <span className="font-mono text-[11px] text-muted">
            Last backup: {lastBackup}
          </span>
        )}
        {downloaded && (
          <span
            role="status"
            className="inline-flex items-center gap-1.5 text-[11px] text-success"
          >
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Backup downloaded
          </span>
        )}
      </div>

      {error && (
        <p
          role="alert"
          className="flex items-center gap-2 text-xs text-error"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}

      {pending && summary && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => {
            if (!restoring) setPending(null);
          }}
        >
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="backup-dialog-title"
            onClick={(event) => event.stopPropagation()}
            className="flex max-h-[90vh] w-full flex-col gap-4 overflow-y-auto rounded-t-md border border-line bg-surface p-5 shadow-level2 sm:max-w-[520px] sm:rounded-md sm:p-6"
          >
            <div className="flex flex-col gap-1">
              <h2
                id="backup-dialog-title"
                className="font-display text-2xl font-medium text-text"
              >
                Restore backup
              </h2>
              <p className="text-xs text-muted">
                Exported {formatDate(summary.exportedAt) ?? 'on an unknown date'}
              </p>
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 border-y border-line py-3 text-sm">
              {[
                ['Films', summary.films],
                ['Activities', summary.activities],
                ['Reviews', summary.reviews],
                ['Artwork choices', summary.artworkChoices],
                ['Profile', summary.hasProfile ? 'Included' : 'None'],
              ].map(([label, value]) => (
                <div key={String(label)} className="flex items-baseline justify-between gap-2">
                  <dt className="text-xs text-muted">{label}</dt>
                  <dd className="font-mono text-xs text-text tabular-nums">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>

            <p className="text-xs leading-relaxed text-muted">
              This replaces every film, review, profile and setting in this
              browser. A safety backup of your current data downloads first.
            </p>

            {restoreError && (
              <p
                role="alert"
                className="rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error"
              >
                {restoreError}
              </p>
            )}

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                ref={closeRef}
                type="button"
                onClick={() => setPending(null)}
                disabled={restoring}
                className="min-h-11 rounded-sm border border-line px-4 text-sm text-text transition-colors hover:border-muted focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleRestore()}
                disabled={restoring}
                className="min-h-11 rounded-pill bg-accent px-5 text-sm font-semibold text-on-accent transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-50"
              >
                {restoring ? 'Restoring…' : 'Replace everything'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
