'use client';

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import type {
  ArtworkOverride,
  Movie,
  StoryDocument,
  TmdbImage,
  TmdbImagesResponse,
} from '@reelstory/validation';
import { TmdbClient } from '@reelstory/api-client';
import {
  tmdbBackdropImageUrl,
  tmdbPosterImageUrl,
} from '@reelstory/movie-providers';
import { StoryCanvas } from '@/components/StoryCanvas';
import {
  artworkFilterOptions,
  artworkState,
  filterArtworkImages,
  imageLanguageLabel,
  imageResolutionLabel,
  isLowResolutionBackdrop,
  resetArtworkOverride,
  selectArtworkPath,
  type ArtworkFilter,
  type ArtworkKind,
} from '@/lib/artwork';

interface ArtworkPickerProps {
  kind: ArtworkKind;
  movie: Movie;
  override?: ArtworkOverride;
  previewDocument: StoryDocument;
  onChange: (next: ArtworkOverride | undefined) => void;
  onClose: () => void;
}

interface Option {
  key: string;
  badge: string;
  ariaLabel: string;
  src?: string;
  resolution?: string;
  lowResolution?: boolean;
  selected: boolean;
  placeholder?: string;
  image?: TmdbImage;
  onSelect: () => void;
}

const imagesCache = new Map<string, TmdbImagesResponse>();

function ArtworkTile({
  option,
  aspect,
  tabIndex,
  onFocus,
  buttonRef,
}: {
  option: Option;
  aspect: ArtworkKind;
  tabIndex: number;
  onFocus: () => void;
  buttonRef: (element: HTMLButtonElement | null) => void;
}) {
  const [failed, setFailed] = useState(false);
  const disabled = Boolean(option.src) && failed;

  return (
    <button
      ref={buttonRef}
      type="button"
      role="radio"
      aria-checked={option.selected}
      aria-label={option.ariaLabel}
      disabled={disabled}
      tabIndex={tabIndex}
      onFocus={onFocus}
      onClick={option.onSelect}
      className={`group relative overflow-hidden rounded-sm border bg-elev transition-[box-shadow,border-color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
        aspect === 'poster' ? 'aspect-[2/3]' : 'aspect-video'
      } ${
        option.selected
          ? 'border-accent ring-2 ring-accent'
          : 'border-line hover:border-muted'
      } ${disabled ? 'cursor-not-allowed opacity-60' : ''}`}
    >
      {option.src && !failed ? (
        <img
          src={option.src}
          alt=""
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-elev to-line px-2 text-center text-[10px] text-muted">
          {failed ? 'Image unavailable' : option.placeholder}
        </span>
      )}

      <span className="absolute left-1.5 top-1.5 rounded-[2px] bg-black/75 px-1 py-0.5 font-mono text-[9px] uppercase tracking-wide text-white">
        {option.badge}
      </span>

      {option.lowResolution && (
        <span className="absolute right-1.5 top-1.5 rounded-[2px] bg-black/75 px-1 py-0.5 text-[9px] text-amber-200">
          Low resolution
        </span>
      )}

      {option.resolution && (
        <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/75 px-1.5 py-1 text-center font-mono text-[9px] text-white opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
          {option.resolution}
        </span>
      )}

      {option.selected && (
        <span className="absolute bottom-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-accent text-on-accent">
          <Check className="h-3 w-3" aria-hidden="true" />
        </span>
      )}
    </button>
  );
}

export function ArtworkPicker({
  kind,
  movie,
  override,
  previewDocument,
  onChange,
  onClose,
}: ArtworkPickerProps) {
  const [filter, setFilter] = useState<ArtworkFilter>('default');
  const [data, setData] = useState<TmdbImagesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [focusIndex, setFocusIndex] = useState(0);

  const dialogRef = useRef<HTMLDivElement>(null);
  const tileRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const tmdbId = movie.tmdbId;

  useEffect(() => {
    if (!tmdbId) {
      setLoading(false);
      return;
    }

    const allLanguages = filter === 'all';
    const cacheKey = `${tmdbId}:${allLanguages}`;
    const cached = imagesCache.get(cacheKey);

    if (cached) {
      setData(cached);
      setError(null);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    new TmdbClient()
      .getMovieImages(tmdbId, allLanguages, { signal: controller.signal })
      .then((body) => {
        imagesCache.set(cacheKey, body);
        setData(body);
      })
      .catch((fetchError: unknown) => {
        if (
          fetchError instanceof Error &&
          fetchError.name !== 'AbortError'
        ) {
          setError(fetchError.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [tmdbId, filter, retryKey]);

  useEffect(() => {
    const dialog = dialogRef.current;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusables = () =>
      Array.from(
        dialog?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      ).filter((element) => element.getClientRects().length > 0);

    const first = focusables()[0];
    first?.focus();

    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;

      const items = focusables();
      if (items.length === 0) return;
      const firstItem = items[0]!;
      const lastItem = items[items.length - 1]!;

      if (event.shiftKey && document.activeElement === firstItem) {
        event.preventDefault();
        lastItem.focus();
      } else if (!event.shiftKey && document.activeElement === lastItem) {
        event.preventDefault();
        firstItem.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, []);

  useEffect(() => {
    setFocusIndex(0);
  }, [data, filter]);

  const images = useMemo(() => {
    if (!data) return [];
    return filterArtworkImages(
      kind === 'poster' ? data.posters : data.backdrops,
      kind,
      filter,
    );
  }, [data, kind, filter]);

  const defaultPath =
    kind === 'poster'
      ? (movie.posterPath ?? null)
      : (movie.backdropPath ?? null);
  const currentState = artworkState(movie, kind);

  const options = useMemo<Option[]>(() => {
    const list: Option[] = [
      {
        key: 'default',
        badge: 'Default',
        ariaLabel: `Default ${kind}${currentState === 'default' ? ', selected' : ''}`,
        src:
          kind === 'poster'
            ? tmdbPosterImageUrl(defaultPath, 'thumbnail')
            : tmdbBackdropImageUrl(defaultPath, 'thumbnail'),
        selected: currentState === 'default',
        placeholder: 'Default',
        onSelect: () => onChange(resetArtworkOverride(override, kind)),
      },
    ];

    for (const image of images) {
      const selected =
        kind === 'poster'
          ? override?.posterPath === image.filePath
          : override?.backdropPath === image.filePath &&
            override?.backdropNone !== true;

      list.push({
        key: image.filePath,
        image,
        badge: imageLanguageLabel(image),
        ariaLabel: `${imageLanguageLabel(image)} ${kind}, ${image.width} by ${image.height}${selected ? ', selected' : ''}`,
        src:
          kind === 'poster'
            ? tmdbPosterImageUrl(image.filePath, 'thumbnail')
            : tmdbBackdropImageUrl(image.filePath, 'thumbnail'),
        resolution: imageResolutionLabel(image),
        lowResolution:
          kind === 'backdrop' && isLowResolutionBackdrop(image),
        selected,
        onSelect: () => onChange(selectArtworkPath(override, kind, image.filePath)),
      });
    }

    if (kind === 'backdrop') {
      list.push({
        key: 'none',
        badge: 'None',
        ariaLabel: `No backdrop, gradient only${currentState === 'none' ? ', selected' : ''}`,
        selected: currentState === 'none',
        placeholder: 'Gradient only',
        onSelect: () => onChange(selectArtworkPath(override, 'backdrop', null)),
      });
    }

    return list;
  }, [kind, currentState, defaultPath, images, onChange, override]);

  const handleGridKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const enabled = tileRefs.current
      .map((element) => element)
      .filter((element): element is HTMLButtonElement => Boolean(element && !element.disabled));
    if (enabled.length === 0) return;

    const activeIndex = enabled.findIndex(
      (element) => element === document.activeElement,
    );
    let position = activeIndex >= 0 ? activeIndex : 0;

    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      position = Math.min(enabled.length - 1, position + 1);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      position = Math.max(0, position - 1);
    } else if (event.key === 'Home') {
      position = 0;
    } else if (event.key === 'End') {
      position = enabled.length - 1;
    } else {
      return;
    }

    event.preventDefault();
    enabled[position]?.focus();
  };

  const aspect = kind === 'poster' ? 'poster' : 'backdrop';
  const emptyMessage =
    kind === 'poster'
      ? 'No alternative posters on TMDB'
      : filter === 'default'
        ? 'No textless backdrops on TMDB'
        : 'No alternative backdrops on TMDB';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm md:items-center md:p-4"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="artwork-picker-title"
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-[90vh] w-full flex-col overflow-hidden rounded-t-2xl border border-line bg-surface shadow-level2 motion-safe:animate-[artwork-sheet-in_220ms_ease-out] md:max-h-[85vh] md:max-w-[880px] md:rounded-md md:motion-safe:animate-[artwork-dialog-in_180ms_ease-out]"
      >
        <div
          aria-hidden="true"
          className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-pill bg-line md:hidden"
        />
        <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <h2
              id="artwork-picker-title"
              className="font-display text-2xl font-medium text-text"
            >
              Choose {kind}
              {kind === 'backdrop' && (
                <span className="ml-2 font-body text-sm font-normal text-muted">
                  16:9
                </span>
              )}
            </h2>
            <p className="mt-0.5 truncate text-xs text-muted">
              {movie.title}
              {movie.releaseYear ? ` (${movie.releaseYear})` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close artwork picker"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm text-muted transition-colors hover:bg-elev hover:text-text focus-visible:outline-2 focus-visible:outline-accent"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden md:grid-cols-[minmax(0,1fr)_196px]">
          <div className="flex min-h-0 flex-col overflow-y-auto px-5 py-4">
            <div
              role="group"
              aria-label="Language filter"
              className="mb-4 flex flex-wrap gap-2"
            >
              {artworkFilterOptions(kind).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={filter === option.id}
                  onClick={() => setFilter(option.id)}
                  className={`min-h-11 rounded-pill border px-4 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                    filter === option.id
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-line text-muted hover:border-muted hover:text-text'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>

            {loading ? (
              <div
                aria-label="Loading artwork"
                className={`grid gap-2 ${
                  kind === 'poster'
                    ? 'grid-cols-3 md:grid-cols-5'
                    : 'grid-cols-2 md:grid-cols-3'
                }`}
              >
                {Array.from({ length: kind === 'poster' ? 10 : 6 }).map(
                  (_, index) => (
                    <span
                      key={index}
                      className={`animate-pulse rounded-sm bg-elev ${
                        kind === 'poster' ? 'aspect-[2/3]' : 'aspect-video'
                      }`}
                    />
                  ),
                )}
              </div>
            ) : error ? (
              <div className="flex flex-col items-center justify-center gap-3 rounded-sm border border-error/30 bg-error/10 px-4 py-10 text-center">
                <p className="text-sm text-error">{error}</p>
                <button
                  type="button"
                  onClick={() => setRetryKey((key) => key + 1)}
                  className="min-h-11 rounded-sm border border-error/40 px-4 text-xs font-medium text-error transition-colors hover:bg-error/10 focus-visible:outline-2 focus-visible:outline-accent"
                >
                  Retry
                </button>
              </div>
            ) : (
              <>
                <div
                  role="radiogroup"
                  aria-label={`${kind === 'poster' ? 'Poster' : 'Backdrop'} options`}
                  onKeyDown={handleGridKeyDown}
                  className={`grid gap-2 ${
                    kind === 'poster'
                      ? 'grid-cols-3 md:grid-cols-5'
                      : 'grid-cols-2 md:grid-cols-3'
                  }`}
                >
                  {options.map((option, index) => (
                    <ArtworkTile
                      key={option.key}
                      option={option}
                      aspect={aspect}
                      tabIndex={index === focusIndex ? 0 : -1}
                      onFocus={() => setFocusIndex(index)}
                      buttonRef={(element) => {
                        tileRefs.current[index] = element;
                      }}
                    />
                  ))}
                </div>

                {images.length === 0 && (
                  <p className="mt-6 text-center text-xs text-muted">
                    {emptyMessage}
                  </p>
                )}
              </>
            )}
          </div>

          <aside className="hidden border-l border-line p-4 md:block">
            <StoryCanvas document={previewDocument} />
            <p className="mt-2 text-center text-[10px] text-muted">
              Live preview
            </p>
          </aside>
        </div>

        <footer className="flex items-center justify-between gap-2 border-t border-line px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2 md:gap-3">
            <div className="h-12 w-7 shrink-0 overflow-hidden rounded-sm md:hidden">
              <StoryCanvas document={previewDocument} />
            </div>
            <button
              type="button"
              aria-label="Reset to default"
              onClick={() => onChange(resetArtworkOverride(override, kind))}
              className="flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-sm text-xs text-muted transition-colors hover:text-accent focus-visible:outline-2 focus-visible:outline-accent"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden md:inline">Reset to default</span>
            </button>
          </div>

          <div className="flex min-w-0 items-center gap-2 sm:gap-4">
            <a
              href="https://www.themoviedb.org"
              target="_blank"
              rel="noreferrer"
              className="flex min-h-11 items-center gap-2 text-[10px] text-muted transition-colors hover:text-text focus-visible:outline-2 focus-visible:outline-accent"
            >
              <img
                src="/tmdb-logo.svg"
                alt="TMDB"
                width={60}
                height={8}
                className="hidden sm:block"
              />
              <span>Images from TMDB</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 shrink-0 rounded-pill bg-accent px-4 text-xs font-semibold text-on-accent transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent md:hidden"
            >
              Use {kind}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
