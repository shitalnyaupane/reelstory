import {
  buildSingleFilmDocument,
  type SingleFilmLayout,
} from "@reelstory/templates";
import {
  tmdbBackdropImageUrl,
  tmdbPosterImageUrl,
} from "@reelstory/movie-providers";
import type {
  ArtworkOverride,
  FilmActivity,
  Movie,
  TmdbImage,
} from "@reelstory/validation";

export type ArtworkKind = "poster" | "backdrop";
export type ArtworkState = "default" | "custom" | "none";
export type ArtworkFilter = "default" | "all";
export type StudioMode = "single" | "top4";
export type StudioTemplateId =
  "noir" | "film-stock" | "midnight" | "poster-glow";

const probeMovie: Movie = {
  id: "artwork-probe",
  title: "Artwork probe",
  posterUrl: "https://image.tmdb.org/t/p/w342/probe.jpg",
  posterPath: "/probe.jpg",
  backdropPath: "/probe-backdrop.jpg",
  genres: [],
};

const probeActivity: FilmActivity = {
  id: "artwork-probe-activity",
  movieId: probeMovie.id,
  type: "watch",
  loggedDate: "2026-01-01T00:00:00Z",
  isRewatch: false,
  like: false,
  tags: [],
  source: "manual",
};

export function effectivePosterPath(movie: Movie): string | null {
  return movie.artworkOverride?.posterPath ?? movie.posterPath ?? null;
}

export function effectiveBackdropPath(movie: Movie): string | null {
  if (movie.artworkOverride?.backdropNone) return null;
  return movie.artworkOverride?.backdropPath ?? movie.backdropPath ?? null;
}

export function withEffectiveArtwork(movie: Movie): Movie {
  const override = movie.artworkOverride;
  const posterPath = effectivePosterPath(movie);
  const backdropPath = effectiveBackdropPath(movie);
  const backdropNone = override?.backdropNone === true;
  const posterChanged = override?.posterPath !== undefined;
  const backdropChanged = backdropNone || override?.backdropPath !== undefined;

  return {
    ...movie,
    posterPath: posterChanged ? posterPath : movie.posterPath,
    backdropPath: backdropChanged ? backdropPath : movie.backdropPath,
    posterUrl: posterChanged
      ? (tmdbPosterImageUrl(posterPath, "preview") ?? movie.posterUrl)
      : movie.posterUrl,
    backdropUrl: backdropNone
      ? undefined
      : backdropChanged
        ? (tmdbBackdropImageUrl(backdropPath, "preview") ?? movie.backdropUrl)
        : movie.backdropUrl,
  };
}

export function artworkState(movie: Movie, kind: ArtworkKind): ArtworkState {
  const override = movie.artworkOverride;
  if (kind === "poster") {
    return override?.posterPath ? "custom" : "default";
  }
  if (override?.backdropNone) return "none";
  return override?.backdropPath ? "custom" : "default";
}

export function artworkStateLabel(state: ArtworkState): string {
  if (state === "custom") return "Custom";
  if (state === "none") return "None";
  return "TMDB default";
}

function pruneOverride(override: ArtworkOverride): ArtworkOverride | undefined {
  if (
    override.posterPath === undefined &&
    override.backdropPath === undefined &&
    override.backdropNone !== true
  ) {
    return undefined;
  }
  return override;
}

export function selectArtworkPath(
  override: ArtworkOverride | undefined,
  kind: ArtworkKind,
  filePath: string | null,
): ArtworkOverride | undefined {
  const next: ArtworkOverride = { ...override };

  if (kind === "poster") {
    if (filePath) next.posterPath = filePath;
    else delete next.posterPath;
  } else if (filePath) {
    next.backdropPath = filePath;
    delete next.backdropNone;
  } else {
    delete next.backdropPath;
    next.backdropNone = true;
  }

  return pruneOverride(next);
}

export function resetArtworkOverride(
  override: ArtworkOverride | undefined,
  kind: ArtworkKind,
): ArtworkOverride | undefined {
  const next: ArtworkOverride = { ...override };
  if (kind === "poster") {
    delete next.posterPath;
  } else {
    delete next.backdropPath;
    delete next.backdropNone;
  }
  return pruneOverride(next);
}

export function layoutEmitsBackdrop(
  layout: SingleFilmLayout,
  templateId: StudioTemplateId,
): boolean {
  const document = buildSingleFilmDocument(probeMovie, probeActivity, {
    layout,
    templateId,
  });
  return document.elements.some((element) => element.type === "backdrop");
}

export interface ArtworkRowState {
  disabled: boolean;
  hint?: string;
}

export function artworkRowState(
  movie: Movie,
  kind: ArtworkKind,
  layoutHasBackdrop: boolean,
): ArtworkRowState {
  if (!movie.tmdbId) {
    return { disabled: true, hint: "Artwork choices need a TMDB film" };
  }
  if (kind === "backdrop" && !layoutHasBackdrop) {
    return { disabled: true, hint: "This layout has no backdrop" };
  }
  return { disabled: false };
}

export function showsArtworkRows(mode: StudioMode): boolean {
  return mode === "single";
}

export function artworkFilterOptions(
  kind: ArtworkKind,
): { id: ArtworkFilter; label: string }[] {
  if (kind === "backdrop") {
    return [
      { id: "default", label: "No text" },
      { id: "all", label: "All languages" },
    ];
  }
  return [
    { id: "default", label: "Default language" },
    { id: "all", label: "All languages" },
  ];
}

export function filterArtworkImages(
  images: TmdbImage[],
  kind: ArtworkKind,
  filter: ArtworkFilter,
): TmdbImage[] {
  if (kind === "backdrop" && filter === "default") {
    return images.filter((image) => image.language === null);
  }
  return images;
}

export function imageLanguageLabel(image: TmdbImage): string {
  return image.language ? image.language.toUpperCase() : "No text";
}

export function imageResolutionLabel(image: TmdbImage): string {
  return `${image.width} × ${image.height}`;
}

export function isLowResolutionBackdrop(image: TmdbImage): boolean {
  return image.width < 1920;
}
