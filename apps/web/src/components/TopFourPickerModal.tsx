'use client';

import { useState } from 'react';
import type { Movie } from '@reelstory/validation';
import { X, Check, RefreshCw } from 'lucide-react';
import { moviePosterUrl } from '@reelstory/movie-providers';

interface TopFourPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  movies: Movie[];
  selectedMovies: Movie[];
  onSave: (movies: Movie[], title: string) => void;
}

export function TopFourPickerModal({
  isOpen,
  onClose,
  movies,
  selectedMovies,
  onSave,
}: TopFourPickerModalProps) {
  const [currentSelection, setCurrentSelection] = useState<Movie[]>(() => {
    if (selectedMovies.length >= 4) return selectedMovies.slice(0, 4);
    const padded = [...selectedMovies];
    while (padded.length < 4 && movies[padded.length]) {
      padded.push(movies[padded.length]!);
    }
    return padded.slice(0, 4);
  });
  const [customTitle, setCustomTitle] = useState('TOP FOUR FAVORITES');
  const [activeSlot, setActiveSlot] = useState<number | null>(null);

  if (!isOpen) return null;

  const handleSelectMovieForSlot = (movie: Movie) => {
    if (activeSlot === null) return;
    const next = [...currentSelection];
    next[activeSlot] = movie;
    setCurrentSelection(next);
    setActiveSlot(null);
  };

  const handleSave = () => {
    onSave(currentSelection, customTitle);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[90vh] w-full max-w-2xl flex-col gap-6 overflow-y-auto rounded-md border border-line bg-surface p-6 shadow-level2 sm:p-8"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          onClick={onClose}
          aria-label="Close modal"
          className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-sm text-muted transition-colors hover:bg-elev hover:text-text focus-visible:outline-2 focus-visible:outline-accent"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="max-w-md">
          <h2 className="font-display text-3xl font-medium text-text sm:text-4xl">
            Choose your four favorite films
          </h2>
          <p className="mt-2 text-sm text-muted">
            Pick four movies to compose into a 2 × 2 poster story layout.
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="top4-title" className="text-xs font-medium text-muted">
            Story headline
          </label>
          <input
            id="top4-title"
            type="text"
            value={customTitle}
            onChange={(event) => setCustomTitle(event.target.value)}
            className="w-full rounded-sm border border-line bg-elev px-4 py-2.5 text-sm text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          />
        </div>

        <div>
          <span className="mb-3 block text-xs font-medium text-muted">
            Current four slots, click a slot to swap the film
          </span>
          <div className="grid grid-cols-4 gap-3">
            {[0, 1, 2, 3].map((slotIdx) => {
              const movie = currentSelection[slotIdx];
              const isSlotActive = activeSlot === slotIdx;

              return (
                <div
                  key={slotIdx}
                  onClick={() => setActiveSlot(slotIdx)}
                  className={`relative aspect-[2/3] cursor-pointer overflow-hidden rounded-sm border-2 transition-[border-color,transform] duration-200 ${
                    isSlotActive
                      ? 'border-accent'
                      : 'border-line hover:border-accent'
                  }`}
                >
                  {movie ? (
                    <>
                      {moviePosterUrl(movie, 'thumbnail') ? (
                        <img
                          src={moviePosterUrl(movie, 'thumbnail')}
                          alt={`Poster for ${movie.title}${movie.releaseYear ? ` (${movie.releaseYear})` : ''}`}
                          width={300}
                          height={450}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="flex h-full items-center justify-center bg-elev px-1 text-center text-xs text-muted">
                          No poster
                        </span>
                      )}
                      <div className="absolute left-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/75 font-mono text-[10px] font-bold text-accent">
                        {slotIdx + 1}
                      </div>
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-1.5">
                        <p className="truncate text-[11px] font-medium text-text">
                          {movie.title}
                        </p>
                      </div>
                    </>
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-elev text-xs text-muted">
                      Slot {slotIdx + 1}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {activeSlot !== null && (
          <div className="flex flex-col gap-2 border-t border-line pt-4">
            <span className="text-xs font-medium text-accent">
              Select a film from the library for slot {activeSlot + 1}
            </span>
            <div className="grid max-h-40 grid-cols-6 gap-2 overflow-y-auto rounded-sm bg-elev/40 p-1">
              {movies.map((movie) => (
                <div
                  key={movie.id}
                  onClick={() => handleSelectMovieForSlot(movie)}
                  className="group relative aspect-[2/3] cursor-pointer overflow-hidden rounded-sm transition-transform hover:ring-2 hover:ring-accent"
                  title={`${movie.title}${movie.releaseYear ? ` (${movie.releaseYear})` : ''}`}
                >
                  {moviePosterUrl(movie, 'thumbnail') ? (
                    <img
                      src={moviePosterUrl(movie, 'thumbnail')}
                      alt={`Poster for ${movie.title}${movie.releaseYear ? ` (${movie.releaseYear})` : ''}`}
                      width={300}
                      height={450}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="flex h-full items-center justify-center bg-elev px-1 text-center text-xs text-muted">
                      No poster
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <button
            type="button"
            onClick={() => {
              const sorted = [...movies].slice(0, 4);
              setCurrentSelection(sorted);
            }}
            className="flex min-h-11 items-center gap-1.5 font-mono text-xs text-muted transition-colors hover:text-accent"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Reset to first 4</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="flex min-h-11 items-center gap-1.5 rounded-pill bg-accent px-6 text-sm font-semibold text-on-accent shadow-accent transition-colors hover:bg-accent-hover"
          >
            <Check className="h-4 w-4" />
            <span>Apply Top Four</span>
          </button>
        </div>
      </div>
    </div>
  );
}
