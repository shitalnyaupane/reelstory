'use client';

import React, { useState, useRef } from 'react';
import {
  X,
  Link2,
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowRight,
  Info,
} from 'lucide-react';
import {
  parseLetterboxdRss,
  parseLetterboxdExport,
  mergeImportedLibrary,
} from '@reelstory/profile-import';
import {
  letterboxdFilmSlugToTitle,
  type LetterboxdResolveResponse,
  type Movie,
  type FilmActivity,
  type TmdbMovie,
} from '@reelstory/validation';
import { TmdbClient } from '@reelstory/movie-providers';

interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingMovies: Movie[];
  existingActivities: FilmActivity[];
  onImportComplete: (
    mergedMovies: Movie[],
    mergedActivities: FilmActivity[],
    summary: {
      newCount: number;
      skippedCount: number;
      source: string;
      profile?: { username: string; letterboxdUrl: string; avatarUrl?: string };
    }
  ) => void;
  onPullFilm: (movie: TmdbMovie) => Promise<void>;
}

export function ImportModal({
  isOpen,
  onClose,
  existingMovies,
  existingActivities,
  onImportComplete,
  onPullFilm,
}: ImportModalProps) {
  const [activeTab, setActiveTab] = useState<'rss' | 'csv'>('rss');
  const [profileInput, setProfileInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const pullLetterboxdFilm = async (resolved: LetterboxdResolveResponse) => {
    const client = new TmdbClient();
    const film = resolved.film ?? {};
    let details: TmdbMovie | null = null;

    if (film.tmdbId) {
      details = await client.getMovieDetails(film.tmdbId);
    } else {
      const query =
        film.title ||
        (resolved.filmSlug ? letterboxdFilmSlugToTitle(resolved.filmSlug) : '');
      if (!query) {
        throw new Error('Could not read a film title from that Letterboxd link.');
      }
      const search = await client.searchMovies({
        query,
        page: 1,
        ...(film.year ? { year: film.year } : {}),
      });
      details = search.results[0] ?? null;
    }

    if (!details) {
      throw new Error('No matching film found on TMDB.');
    }

    await onPullFilm(details);
    setSuccessInfo(
      `Pulled "${details.title}"${details.releaseYear ? ` (${details.releaseYear})` : ''} into your library.`
    );
    setTimeout(() => {
      onClose();
      setSuccessInfo(null);
    }, 2200);
  };

  const handleRssSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileInput.trim()) return;

    setIsLoading(true);
    setError(null);
    setSuccessInfo(null);

    try {
      const input = profileInput.trim();

      const resolveRes = await fetch(
        `/api/letterboxd-resolve?url=${encodeURIComponent(input)}`
      );
      const resolvedJson = await resolveRes.json().catch(() => ({}));

      if (!resolveRes.ok) {
        throw new Error(
          resolvedJson.error || `Could not resolve "${input}".`
        );
      }

      const resolved = resolvedJson as LetterboxdResolveResponse;

      if (resolved.kind === 'film') {
        await pullLetterboxdFilm(resolved);
        return;
      }

      const username = resolved.username ?? input.replace(/^@/, '').trim();

      const res = await fetch(
        `/api/letterboxd-rss?username=${encodeURIComponent(username)}`
      );

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(
          errJson.error || `Unable to fetch Letterboxd feed for "${username}".`
        );
      }

      const usernameHeader = res.headers.get('X-Letterboxd-Username');
      const feedUsername = usernameHeader
        ? decodeURIComponent(usernameHeader)
        : username;

      const xmlText = await res.text();
      const parsed = parseLetterboxdRss(xmlText, feedUsername);

      if (parsed.activities.length === 0) {
        throw new Error(
          `No recent movie activity found in @${feedUsername}'s public feed.`
        );
      }

      const merged = mergeImportedLibrary(
        existingMovies,
        existingActivities,
        parsed.movies,
        parsed.activities
      );

      setSuccessInfo(
        `Imported ${parsed.totalParsed} recent items from @${feedUsername} (${merged.newActivitiesCount} new added, ${merged.duplicateActivitiesSkipped} already in library).`
      );

      onImportComplete(merged.mergedMovies, merged.mergedActivities, {
        newCount: merged.newActivitiesCount,
        skippedCount: merged.duplicateActivitiesSkipped,
        source: `@${feedUsername} (Letterboxd RSS)`,
        profile: {
          username: feedUsername,
          letterboxdUrl: `https://letterboxd.com/${feedUsername}/`,
          avatarUrl: `https://letterboxd.com/${feedUsername}/avatar/70/`,
        },
      });

      setTimeout(() => {
        onClose();
        setSuccessInfo(null);
      }, 2200);
    } catch (err: any) {
      setError(err.message || 'Failed to import Letterboxd profile.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsLoading(true);
    setError(null);
    setSuccessInfo(null);

    try {
      let parsed;
      if (file.name.endsWith('.zip')) {
        const arrayBuffer = await file.arrayBuffer();
        parsed = parseLetterboxdExport(file.name, new Uint8Array(arrayBuffer));
      } else {
        const text = await file.text();
        parsed = parseLetterboxdExport(file.name, text);
      }

      if (parsed.activities.length === 0) {
        throw new Error('No valid movie activities found in the uploaded file.');
      }

      const merged = mergeImportedLibrary(
        existingMovies,
        existingActivities,
        parsed.movies,
        parsed.activities
      );

      setSuccessInfo(
        `Processed ${file.name}: ${parsed.totalParsed} activities parsed (${merged.newActivitiesCount} new added, ${merged.duplicateActivitiesSkipped} duplicates skipped).`
      );

      onImportComplete(merged.mergedMovies, merged.mergedActivities, {
        newCount: merged.newActivitiesCount,
        skippedCount: merged.duplicateActivitiesSkipped,
        source: file.name,
      });

      setTimeout(() => {
        onClose();
        setSuccessInfo(null);
      }, 2200);
    } catch (err: any) {
      setError(err.message || 'Failed to parse Letterboxd export file.');
    } finally {
      setIsLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="relative flex w-full max-w-xl flex-col gap-6 rounded-md border border-line bg-surface p-6 shadow-level2 sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          aria-label="Close dialog"
          className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-sm text-muted transition-colors hover:bg-elev hover:text-text focus-visible:outline-2 focus-visible:outline-accent"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="max-w-md">
          <h2 id="import-dialog-title" className="font-display text-3xl font-medium text-text sm:text-4xl">
            Add Letterboxd activity
          </h2>
          <p className="mt-2 text-sm text-muted">
            Choose an import method. Both feed your private local library.
          </p>
        </div>

        <div className="flex gap-6 border-b border-line">
          <button
            type="button"
            onClick={() => {
              setActiveTab('rss');
              setError(null);
            }}
            className={`pb-3 font-body font-medium text-sm transition-colors border-b-2 -mb-px flex items-center gap-2 ${
              activeTab === 'rss'
                ? 'border-accent text-accent'
                : 'border-transparent text-muted hover:text-text'
            }`}
          >
            <Link2 className="w-4 h-4" />
            <span>Profile URL / Username (Quick)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('csv');
              setError(null);
            }}
            className={`pb-3 font-body font-medium text-sm transition-colors border-b-2 -mb-px flex items-center gap-2 ${
              activeTab === 'csv'
                ? 'border-accent text-accent'
                : 'border-transparent text-muted hover:text-text'
            }`}
          >
            <UploadCloud className="w-4 h-4" />
            <span>CSV / ZIP Export (Full History)</span>
          </button>
        </div>

        {activeTab === 'rss' && (
          <div className="flex flex-col gap-4">
            <div className="flex items-start gap-3 border-l-2 border-accent/40 pl-4 text-xs leading-relaxed text-muted">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
              <span>
                <strong>Quick sync:</strong> Imports your most recent ~50 watches, ratings, and reviews from your public Letterboxd RSS feed without needing a file export.
              </span>
            </div>

            <form onSubmit={handleRssSubmit} className="flex flex-col gap-3">
              <label htmlFor="modal-profile-input" className="text-xs font-medium text-muted">
                Letterboxd profile, review, or film URL
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="modal-profile-input"
                  type="text"
                  placeholder="Profile, review, or film URL (letterboxd.com or boxd.it)"
                  value={profileInput}
                  onChange={(e) => setProfileInput(e.target.value)}
                  disabled={isLoading}
                  className="min-h-11 flex-1 rounded-sm border border-line bg-elev px-4 py-3 text-sm text-text placeholder:text-muted/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                />
                <button
                  type="submit"
                  disabled={isLoading || !profileInput.trim()}
                  className="px-6 py-3 rounded-pill bg-accent hover:bg-accent-hover text-on-accent font-semibold text-sm transition-all shadow-accent disabled:opacity-50 inline-flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-accent"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Fetching...</span>
                    </>
                  ) : (
                    <>
                      <span>Import</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        )}

        {activeTab === 'csv' && (
          <div className="flex flex-col gap-4">
            <div className="flex items-start gap-3 border-l-2 border-accent/40 pl-4 text-xs leading-relaxed text-muted">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
              <span>
                <strong>Full history:</strong> Download your export data from{' '}
                <a
                  href="https://letterboxd.com/settings/data/"
                  target="_blank"
                  rel="noreferrer"
                  className="text-accent hover:underline font-medium"
                >
                  letterboxd.com/settings/data/
                </a>
                . Upload the complete ZIP or individual <code>diary.csv</code> / <code>ratings.csv</code> for your full lifetime diary.
              </span>
            </div>

            <div
              onClick={() => fileInputRef.current?.click()}
              className="group flex cursor-pointer flex-col items-center justify-center gap-3 rounded-sm border border-dashed border-line p-8 text-center transition-colors hover:border-accent hover:bg-elev/30"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.zip"
                onChange={handleFileUpload}
                className="hidden"
                disabled={isLoading}
              />
              <div className="flex h-10 w-10 items-center justify-center text-accent transition-transform group-hover:scale-110">
                {isLoading ? (
                  <Loader2 className="w-6 h-6 animate-spin" />
                ) : (
                  <UploadCloud className="w-6 h-6" />
                )}
              </div>
              <div>
                <p className="text-sm font-medium text-text">
                  Click or drag and drop your Letterboxd export
                </p>
                <p className="font-mono text-xs text-muted mt-1">
                  Supports .zip, diary.csv, watched.csv, ratings.csv, reviews.csv
                </p>
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2.5 rounded-sm border border-error/30 bg-error/10 p-3.5 text-xs text-error animate-fade-in">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {successInfo && (
          <div className="flex items-start gap-2.5 rounded-sm border border-success/30 bg-success/10 p-3.5 text-xs text-success animate-fade-in">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{successInfo}</span>
          </div>
        )}
      </div>
    </div>
  );
}

