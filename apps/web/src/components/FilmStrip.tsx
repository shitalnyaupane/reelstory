'use client';

import { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { PosterCard } from './PosterCard';
import type { FilmWithActivity } from '../data/mockFilms';

interface FilmStripProps {
  items: FilmWithActivity[];
  loading?: boolean;
  onSelect: (item: FilmWithActivity) => void;
  onViewAll?: () => void;
}

export function FilmStrip({
  items,
  loading = false,
  onSelect,
  onViewAll,
}: FilmStripProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  const scrollBy = (direction: 1 | -1) => {
    const node = scrollerRef.current;
    if (!node) return;
    node.scrollBy({ left: direction * Math.max(280, node.clientWidth * 0.7), behavior: 'smooth' });
  };

  return (
    <section aria-labelledby="film-strip-heading" className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-3">
        <div>
          <h2
            id="film-strip-heading"
            className="font-display text-3xl font-medium leading-tight tracking-[-0.025em] text-text sm:text-4xl"
          >
            Create stories from
          </h2>
          <p className="mt-1 text-[13px] text-muted">Recently added films</p>
        </div>
        <div className="flex items-center gap-3">
          {onViewAll && items.length > 0 && (
            <button
              type="button"
              onClick={onViewAll}
              className="min-h-11 text-[13px] text-muted transition-colors hover:text-text"
            >
              View all
            </button>
          )}
          <div className="hidden items-center gap-1 sm:flex">
            <button
              type="button"
              onClick={() => scrollBy(-1)}
              aria-label="Scroll films left"
              className="flex h-11 w-11 items-center justify-center rounded-sm border border-control-line text-muted transition-colors hover:border-accent-text hover:text-text"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => scrollBy(1)}
              aria-label="Scroll films right"
              className="flex h-11 w-11 items-center justify-center rounded-sm border border-control-line text-muted transition-colors hover:border-accent-text hover:text-text"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex gap-4 overflow-hidden" aria-hidden="true">
          {Array.from({ length: 7 }).map((_, index) => (
            <div key={index} className="w-[140px] shrink-0 sm:w-[145px]">
              <div className="aspect-[2/3] animate-pulse rounded-sm bg-surface" />
              <div className="mt-3 h-4 w-3/4 animate-pulse rounded-sm bg-surface" />
              <div className="mt-2 h-3 w-1/2 animate-pulse rounded-sm bg-surface" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className="border-y border-line py-10 text-center text-sm text-muted">
          No films yet. Paste a Letterboxd link above to get started.
        </p>
      ) : (
        <div
          ref={scrollerRef}
          role="region"
          aria-label="Recently added films"
          tabIndex={0}
          className="-mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-3 sm:-mx-8 sm:px-8 md:-mx-10 md:px-10 [scrollbar-width:thin]"
        >
          {items.map((item) => (
            <div
              key={`${item.movie.id}-${item.activity.id}`}
              className="w-[140px] shrink-0 snap-start sm:w-[145px]"
            >
              <PosterCard item={item} onSelect={onSelect} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
