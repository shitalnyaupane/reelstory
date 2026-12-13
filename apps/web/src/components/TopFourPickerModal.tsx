'use client';

import React, { useState } from 'react';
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl bg-surface border border-line rounded-lg p-6 sm:p-8 shadow-level2 flex flex-col gap-6 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          aria-label="Close modal"
          className="absolute top-5 right-5 p-2 rounded-sm text-muted hover:text-text hover:bg-elev transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div>
          <span className="font-body text-xs tracking-eyebrow uppercase text-accent font-medium mb-1 block">
            Top Four Generator
          </span>
          <h2 className="font-display text-3xl font-semibold text-text">
            Choose Your 4 Favorite Films
          </h2>
          <p className="text-muted text-sm mt-1">
            Pick 4 movies to compose into a 2 × 2 poster story layout.
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="top4-title" className="text-xs font-mono uppercase text-muted tracking-wider">
            Story Headline
          </label>
          <input
            id="top4-title"
            type="text"
            value={customTitle}
            onChange={(e) => setCustomTitle(e.target.value)}
            className="w-full px-4 py-2.5 rounded-pill bg-elev border border-line text-text text-sm focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </div>

        <div>
          <span className="text-xs font-mono uppercase text-muted tracking-wider block mb-3">
            Current 4 Slots (Click slot to swap movie)
          </span>
          <div className="grid grid-cols-4 gap-3">
            {[0, 1, 2, 3].map((slotIdx) => {
              const movie = currentSelection[slotIdx];
              const isSlotActive = activeSlot === slotIdx;

              return (
                <div
                  key={slotIdx}
                  onClick={() => setActiveSlot(slotIdx)}
                  className={`relative aspect-[2/3] rounded-md overflow-hidden border-2 cursor-pointer transition-all ${
                    isSlotActive
                      ? 'border-accent shadow-accent scale-105'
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
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="flex h-full items-center justify-center bg-elev px-1 text-center text-xs text-muted">
                          No poster
                        </span>
                      )}
                      <div className="absolute top-1.5 left-1.5 w-5 h-5 rounded-full bg-black/75 text-accent text-[10px] font-mono flex items-center justify-center font-bold">
                        {slotIdx + 1}
                      </div>
                      <div className="absolute inset-x-0 bottom-0 p-1.5 bg-gradient-to-t from-black/90 to-transparent">
                        <p className="text-[11px] font-medium text-text truncate">
                          {movie.title}
                        </p>
                      </div>
                    </>
                  ) : (
                    <div className="w-full h-full bg-elev flex items-center justify-center text-muted text-xs">
                      Slot {slotIdx + 1}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {activeSlot !== null && (
          <div className="border-t border-line pt-4 flex flex-col gap-2">
            <span className="text-xs font-mono text-accent uppercase tracking-wider">
              Select film from library for Slot {activeSlot + 1}:
            </span>
            <div className="grid grid-cols-6 gap-2 max-h-40 overflow-y-auto p-1 bg-elev/40 rounded-md">
              {movies.map((m) => (
                <div
                  key={m.id}
                  onClick={() => handleSelectMovieForSlot(m)}
                  className="aspect-[2/3] rounded overflow-hidden cursor-pointer hover:ring-2 hover:ring-accent transition-all relative group"
                  title={`${m.title}${m.releaseYear ? ` (${m.releaseYear})` : ''}`}
                >
                  {moviePosterUrl(m, 'thumbnail') ? (
                    <img
                      src={moviePosterUrl(m, 'thumbnail')}
                      alt={`Poster for ${m.title}${m.releaseYear ? ` (${m.releaseYear})` : ''}`}
                      width={300}
                      height={450}
                      className="w-full h-full object-cover"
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

        <div className="border-t border-line pt-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              const sorted = [...movies].slice(0, 4);
              setCurrentSelection(sorted);
            }}
            className="text-xs font-mono text-muted hover:text-accent flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Reset to first 4</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="px-6 py-2.5 rounded-pill bg-accent hover:bg-accent-hover text-on-accent font-semibold text-sm transition-all shadow-accent flex items-center gap-1.5"
          >
            <Check className="w-4 h-4" />
            <span>Apply Top Four</span>
          </button>
        </div>
      </div>
    </div>
  );
}
