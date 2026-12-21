'use client';

import { useState, type FormEvent } from 'react';
import { Search } from 'lucide-react';

interface SmartFieldProps {
  onSubmitUrl: (value: string) => void;
  onUploadZip: () => void;
  onSearchFilm?: () => void;
  compact?: boolean;
  busy?: boolean;
  initialValue?: string;
}

export function SmartField({
  onSubmitUrl,
  onUploadZip,
  onSearchFilm,
  compact = false,
  busy = false,
  initialValue = '',
}: SmartFieldProps) {
  const [value, setValue] = useState(initialValue);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) return;
    onSubmitUrl(trimmed);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={compact ? 'flex flex-col gap-3' : 'flex w-full flex-col gap-4'}
      aria-label="Start a story"
    >
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          {compact && (
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            />
          )}
          <input
            type="text"
            name="letterboxd"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={
              compact
                ? 'Paste a Letterboxd link or search a film'
                : 'Paste a Letterboxd link'
            }
            aria-label="Letterboxd link"
            autoComplete="off"
            spellCheck={false}
            className={`min-h-11 w-full rounded-sm border border-line bg-surface text-sm text-text placeholder:text-muted transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
              compact ? 'pl-11 pr-4' : 'px-4'
            }`}
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="min-h-11 shrink-0 rounded-pill bg-accent px-6 text-sm font-semibold text-on-accent transition-[transform,opacity] duration-200 ease-out hover:opacity-90 disabled:opacity-40 motion-safe:hover:-translate-y-0.5"
        >
          Create story
        </button>
      </div>

      {compact ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
          <span className="text-[13px] text-muted">
            Have a Letterboxd data archive?
          </span>
          <button
            type="button"
            onClick={onUploadZip}
            className="min-h-11 rounded-sm border border-line px-4 text-[13px] text-text transition-colors hover:border-accent"
          >
            Upload export ZIP
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <span className="hidden text-[13px] text-muted sm:inline">
            Profile, review, log entry or film link
          </span>
          <span className="flex items-center gap-5 text-[13px]">
            <button
              type="button"
              onClick={onUploadZip}
              className="min-h-11 text-muted transition-colors hover:text-text"
            >
              Upload export ZIP
            </button>
            {onSearchFilm && (
              <button
                type="button"
                onClick={onSearchFilm}
                className="min-h-11 text-muted transition-colors hover:text-text"
              >
                Search a film
              </button>
            )}
          </span>
        </div>
      )}
    </form>
  );
}
