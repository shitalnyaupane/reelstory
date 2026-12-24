'use client';

import { Check } from 'lucide-react';

export function StatusToast({ message }: { message: string }) {
  return (
    <div
      role="status"
      className="fixed top-6 right-6 z-50 bg-elev border border-accent-text text-text px-4 py-3 rounded-md shadow-level1 text-sm flex items-center gap-2 animate-fade-in"
    >
      <Check className="w-4 h-4 text-accent-text" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}

export function MigrationNotice({
  notice,
  onDismiss,
}: {
  notice: string;
  onDismiss: () => void;
}) {
  return (
    <div
      role="status"
      className="flex items-start justify-between gap-4 rounded-sm border border-accent-text/40 bg-accent-soft px-4 py-3 text-sm text-text"
    >
      <span>{notice}</span>
      <button
        type="button"
        onClick={onDismiss}
        className="min-h-11 shrink-0 text-xs font-medium text-accent-text hover:underline"
      >
        Dismiss
      </button>
    </div>
  );
}

export function SyncErrorBanner({
  error,
  onRetry,
  onDismiss,
}: {
  error: string;
  onRetry: () => void;
  onDismiss: () => void;
}) {
  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-line bg-elev/40 px-4 py-2 text-xs text-muted"
    >
      <span>Profile sync failed: {error}</span>
      <span className="flex gap-2">
        <button
          type="button"
          onClick={onRetry}
          className="min-h-11 rounded-sm border border-control-line px-3 text-xs text-text hover:border-accent-text"
        >
          Retry
        </button>
        <button
          type="button"
          onClick={onDismiss}
          className="min-h-11 rounded-sm px-2 text-xs text-muted hover:text-text"
        >
          Dismiss
        </button>
      </span>
    </div>
  );
}
