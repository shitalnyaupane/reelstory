'use client';

import type { Ref } from 'react';
import { ChevronRight } from 'lucide-react';
import type { Movie } from '@reelstory/validation';
import {
  tmdbBackdropImageUrl,
  tmdbPosterImageUrl,
} from '@reelstory/movie-providers';
import {
  artworkState,
  artworkStateLabel,
  effectiveBackdropPath,
  effectivePosterPath,
  type ArtworkKind,
} from '@/lib/artwork';

interface ArtworkRowProps {
  kind: ArtworkKind;
  movie: Movie;
  disabled?: boolean;
  hint?: string;
  onOpen: () => void;
  buttonRef?: Ref<HTMLButtonElement>;
}

export function ArtworkRow({
  kind,
  movie,
  disabled = false,
  hint,
  onOpen,
  buttonRef,
}: ArtworkRowProps) {
  const thumbUrl =
    kind === 'poster'
      ? (tmdbPosterImageUrl(effectivePosterPath(movie), 'thumbnail') ??
        movie.posterUrl)
      : (tmdbBackdropImageUrl(effectiveBackdropPath(movie), 'thumbnail') ??
        movie.backdropUrl);
  const label = kind === 'poster' ? 'Poster' : 'Backdrop';
  const state = artworkStateLabel(artworkState(movie, kind));

  return (
    <button
      ref={buttonRef}
      type="button"
      disabled={disabled}
      onClick={onOpen}
      className="group flex min-h-14 w-full items-center gap-3 rounded-sm border border-control-line bg-surface px-3 py-2 text-left transition-[border-color,transform] duration-200 hover:border-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-control-line"
    >
      <span className="flex h-8 w-14 shrink-0 items-center justify-center overflow-hidden rounded-[3px] bg-elev">
        {thumbUrl ? (
          <img
            src={thumbUrl}
            alt=""
            loading="lazy"
            decoding="async"
            className={
              kind === 'poster'
                ? 'h-8 w-auto object-cover'
                : 'h-8 w-full object-cover'
            }
          />
        ) : (
          <span className="h-8 w-full bg-gradient-to-br from-elev to-line" />
        )}
      </span>

      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm font-medium text-text">{label}</span>
        <span className="truncate text-xs text-muted">{hint ?? state}</span>
      </span>

      <span className="flex shrink-0 items-center gap-1 text-xs text-muted transition-colors group-hover:text-text">
        <span>Change</span>
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </span>
    </button>
  );
}
