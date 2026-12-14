'use client';

import { useState, type FormEvent } from 'react';
import { ArrowRight, Link2, UploadCloud } from 'lucide-react';

interface ImportStripProps {
  onImportUrl: (url: string) => void;
  onUploadCsv: () => void;
}

export function ImportStrip({ onImportUrl, onUploadCsv }: ImportStripProps) {
  const [url, setUrl] = useState('');

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (url.trim()) {
      onImportUrl(url.trim());
    }
  };

  return (
    <section
      aria-label="Letterboxd profile import"
      className="flex flex-col gap-6 border-t border-line pt-8 md:flex-row md:items-end md:justify-between"
    >
      <div className="flex max-w-md flex-col gap-2">
        <h3 className="flex items-center gap-2 font-display text-2xl font-medium text-text">
          <Link2 className="h-4 w-4 text-accent" aria-hidden="true" />
          Import Letterboxd activity
        </h3>
        <p className="text-sm leading-relaxed text-muted">
          Paste your public profile link or RSS feed, or drop your official
          Letterboxd export to load your history offline.
        </p>
      </div>

      <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <label htmlFor="letterboxd-url" className="sr-only">
            Letterboxd profile URL
          </label>
          <input
            id="letterboxd-url"
            type="url"
            placeholder="letterboxd.com/username/"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            className="w-full rounded-sm border border-line bg-surface px-3 py-2.5 text-sm text-text placeholder:text-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:w-64"
          />
          <button
            type="submit"
            aria-label="Import from profile URL"
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-sm border border-line px-3.5 text-sm font-medium text-text transition-colors hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-accent"
          >
            <span>Import</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>

        <button
          type="button"
          onClick={onUploadCsv}
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-sm border border-line px-3.5 text-sm font-medium text-muted transition-colors hover:border-muted hover:text-text focus-visible:outline-2 focus-visible:outline-accent"
        >
          <UploadCloud className="h-4 w-4" aria-hidden="true" />
          <span>Upload CSV</span>
        </button>
      </div>
    </section>
  );
}
