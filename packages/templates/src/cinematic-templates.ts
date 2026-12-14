import {
  letterboxdAvatarUrl,
  type FilmActivity,
  type Movie,
  type StoryDocument,
  type StoryElement,
} from "@reelstory/validation";
import { movieBackdropUrl, moviePosterUrl } from "@reelstory/movie-providers";
import {
  STORY_CANVAS,
  STORY_SAFE_ZONES,
  type CinematicLayoutId,
} from "@reelstory/ui-tokens";
import { computePosterGlowPalette } from "./poster-glow";
import { reviewFontFamily, reviewTextAlign } from "./review-format";

export type StoryPaletteId = "noir" | "film-stock" | "midnight" | "poster-glow";

interface CinematicPalette {
  background: string;
  gradient?: string;
  text: string;
  accent: string;
  paper: string;
  ink: string;
  muted: string;
  metaAccent: string;
}

export interface CinematicTemplateOptions {
  layout: CinematicLayoutId;
  templateId?: StoryPaletteId;
  customTitle?: string;
  customReview?: string;
}

const displayFont = '"Cormorant Garamond", Georgia, serif';
const bodyFont = '"Inter", system-ui, sans-serif';
const monoFont = '"JetBrains Mono", "Space Mono", monospace';

function resolvePalette(
  movie: Movie,
  templateId: StoryPaletteId,
): CinematicPalette {
  if (templateId === "film-stock") {
    return {
      background: "#1C1A17",
      text: "#1C1A17",
      accent: "#A63D25",
      paper: "#F3EBDD",
      ink: "#1C1A17",
      muted: "#6F675C",
      metaAccent: "#A63D25",
    };
  }

  if (templateId === "midnight") {
    return {
      background: "#0D1524",
      text: "#E8EEF8",
      accent: "#7FA6E0",
      paper: "#E9EFF8",
      ink: "#101B2E",
      muted: "#66748A",
      metaAccent: "#4E77B8",
    };
  }

  if (templateId === "poster-glow") {
    const glow = computePosterGlowPalette(movie.title, movie.posterUrl ?? "");
    return {
      background: glow.topColor,
      gradient: `linear-gradient(180deg, ${glow.topColor} 0%, ${glow.bottomColor} 100%)`,
      text: glow.textColor,
      accent: glow.accentColor,
      paper: "#F4F1EA",
      ink: "#17191D",
      muted: "#6B6F78",
      metaAccent: glow.accentColor,
    };
  }

  return {
    background: "#0A0A0C",
    text: "#F2EFE8",
    accent: "#E6A94B",
    paper: "#F2EFE8",
    ink: "#17191D",
    muted: "#6B6F78",
    metaAccent: "#B84A32",
  };
}

function formatDate(activity: FilmActivity): string {
  const value = activity.watchedDate || activity.loggedDate;
  if (!value) return "DIARY WATCH";
  return value.slice(0, 10).replace(/-/g, ".");
}

function textElement(
  id: string,
  rect: StoryElement["rect"],
  style: StoryElement["style"],
  content: string,
  metadata?: StoryElement["metadata"],
): StoryElement {
  return {
    id,
    type: "text",
    rect,
    style,
    content,
    ...(metadata ? { metadata } : {}),
  };
}

function primaryArtworkFor(layout: CinematicLayoutId): "poster" | "backdrop" {
  return layout === "poster" || layout === "review-card"
    ? "backdrop"
    : "poster";
}

export function backdropElement(
  movie: Movie,
  paletteOrBg: Pick<CinematicPalette, "background"> | string,
  scrim: "bottom" | "both" | "none" = "bottom",
  height: number = STORY_CANVAS.height,
): StoryElement {
  const backdropUrl = movieBackdropUrl(movie, "preview");
  const posterFallbackUrl = backdropUrl
    ? null
    : moviePosterUrl(movie, "preview");
  const imageUrl = backdropUrl ?? posterFallbackUrl ?? "";
  const background =
    typeof paletteOrBg === "string" ? paletteOrBg : paletteOrBg.background;
  return {
    id: "el-backdrop",
    type: "backdrop",
    rect: {
      x: 0,
      y: 0,
      width: STORY_CANVAS.width,
      height,
      rotation: 0,
      zIndex: 0,
    },
    style: { fill: imageUrl ? "#000000" : background },
    content: imageUrl,
    metadata: {
      ...(backdropUrl ? { backdropPath: movie.backdropPath ?? null } : {}),
      scrim: imageUrl ? scrim : "none",
      ...(posterFallbackUrl ? { dim: 0.45 } : {}),
    },
  };
}

interface PosterOptions {
  fit?: "cover" | "contain";
  borderRadius?: number;
  borderless?: boolean;
  subtle?: boolean;
}

function posterElement(
  movie: Movie,
  rect: StoryElement["rect"],
  options: PosterOptions = {},
): StoryElement {
  const fit = options.fit ?? "contain";
  const borderless = options.borderless === true;
  const subtle = options.subtle === true;

  return {
    id: "el-poster",
    type: "poster",
    rect: { ...rect, rotation: 0, zIndex: 2 },
    style: borderless
      ? {
          borderRadius: 0,
          fit,
        }
      : {
          borderRadius: options.borderRadius ?? 0,
          fit,
          stroke: subtle ? "rgba(23,25,29,0.18)" : "rgba(255,255,255,0.14)",
          strokeWidth: 2,
          shadowColor: subtle ? "rgba(0,0,0,0.28)" : "rgba(0,0,0,0.65)",
          shadowBlur: subtle ? 28 : 55,
          shadowOffsetY: subtle ? 10 : 22,
        },
    content: moviePosterUrl(movie, "preview") ?? "",
    metadata: {
      movieTitle: movie.title,
      releaseYear: movie.releaseYear ?? undefined,
      director: movie.director ?? "",
      posterPath: movie.posterPath ?? null,
      fit,
      ...(borderless ? { borderless: true } : {}),
    },
  };
}

function cardElement(
  id: string,
  rect: StoryElement["rect"],
  palette: CinematicPalette,
  radius: number,
): StoryElement {
  return {
    id,
    type: "shape",
    rect: { ...rect, rotation: 0, zIndex: 1 },
    style: {
      fill: palette.paper,
      borderRadius: radius,
      stroke: "rgba(0,0,0,0.08)",
      strokeWidth: 2,
    },
    metadata: { surface: "paper" },
  };
}

function dividerElement(
  id: string,
  rect: StoryElement["rect"],
  palette: CinematicPalette,
): StoryElement {
  return {
    id,
    type: "shape",
    rect: { ...rect, rotation: 0, zIndex: 2 },
    style: { fill: palette.ink, opacity: 0.16 },
    metadata: { surface: "divider" },
  };
}

function starsElement(
  activity: FilmActivity,
  rect: StoryElement["rect"],
  accent: string,
  size: number,
  gap: number,
): StoryElement | null {
  if (!activity.rating) return null;
  return {
    id: "el-stars",
    type: "rating_stars",
    rect: { ...rect, rotation: 0, zIndex: 3 },
    style: { fill: accent },
    ratingValue: activity.rating,
    metadata: { starSize: size, starGap: gap, starStyle: "half" },
  };
}

function metaLine(movie: Movie): string {
  return [
    movie.releaseYear,
    movie.director?.toUpperCase(),
    movie.runtimeMinutes ? `${movie.runtimeMinutes} MIN` : null,
  ]
    .filter(Boolean)
    .join(" • ");
}

function editorialMeta(movie: Movie): string {
  return [movie.director, movie.releaseYear].filter(Boolean).join(", ");
}

function reviewerName(activity: FilmActivity): string | null {
  if (activity.letterboxdUsername) return activity.letterboxdUsername;
  const match = activity.source?.match(/@([A-Za-z0-9_.-]+)/);
  return match?.[1] ?? null;
}

function avatarElement(
  username: string,
  rect: StoryElement["rect"],
  palette: CinematicPalette,
): StoryElement {
  return {
    id: "el-avatar",
    type: "avatar",
    rect: { ...rect, rotation: 0, zIndex: 5 },
    style: { fill: palette.ink },
    content: letterboxdAvatarUrl(username),
    metadata: {
      initial: username.charAt(0).toUpperCase(),
      initialColor: palette.paper,
    },
  };
}

function reviewerAttribution(activity: FilmActivity): string {
  const name = reviewerName(activity);
  return name ? `by ${name}` : "";
}

function buildPosterLayout(
  movie: Movie,
  activity: FilmActivity,
  palette: CinematicPalette,
  titleText: string,
): StoryElement[] {
  const elements: StoryElement[] = [
    backdropElement(movie, palette, "both"),
    textElement(
      "el-date-header",
      { x: 65, y: 300, width: 950, height: 34, rotation: 0, zIndex: 1 },
      {
        fill: palette.text,
        opacity: 0.72,
        fontFamily: monoFont,
        fontSize: 22,
        letterSpacing: "0.28em",
        textAlign: "center",
      },
      `DIARY • ${formatDate(activity)}`,
    ),
    posterElement(
      movie,
      { x: 260, y: 370, width: 560, height: 840, rotation: 0, zIndex: 2 },
      { borderRadius: 18 },
    ),
    textElement(
      "el-title",
      { x: 90, y: 1240, width: 900, height: 150, rotation: 0, zIndex: 3 },
      {
        fill: palette.text,
        fontFamily: displayFont,
        fontSize: 68,
        fontWeight: "600",
        textAlign: "center",
        lineHeight: 1.05,
      },
      titleText,
      { lineHeightRatio: 1.05, autoFit: true, maxLines: 2 },
    ),
    textElement(
      "el-meta",
      { x: 90, y: 1395, width: 900, height: 32, rotation: 0, zIndex: 3 },
      {
        fill: palette.text,
        opacity: 0.72,
        fontFamily: monoFont,
        fontSize: 22,
        letterSpacing: "0.2em",
        textAlign: "center",
      },
      metaLine(movie),
    ),
  ];

  const stars = starsElement(
    activity,
    { x: 410, y: 1450, width: 260, height: 36, rotation: 0, zIndex: 3 },
    palette.accent,
    32,
    12,
  );
  if (stars) elements.push(stars);

  elements.push(
    textElement(
      "el-reviewer",
      { x: 90, y: 1512, width: 900, height: 26, rotation: 0, zIndex: 3 },
      {
        fill: palette.text,
        opacity: 0.6,
        fontFamily: monoFont,
        fontSize: 17,
        letterSpacing: "0.24em",
        textAlign: "center",
      },
      reviewerName(activity)
        ? `REVIEWED BY ${reviewerName(activity)!.toUpperCase()}`
        : `REVIEW • ${formatDate(activity)}`,
    ),
    textElement(
      "el-footer",
      { x: 90, y: 1550, width: 900, height: 24, rotation: 0, zIndex: 3 },
      {
        fill: palette.text,
        opacity: 0.42,
        fontFamily: monoFont,
        fontSize: 15,
        letterSpacing: "0.32em",
        textAlign: "center",
      },
      "REELSTORY",
    ),
  );

  return elements;
}

function buildSideReviewLayout(
  movie: Movie,
  activity: FilmActivity,
  palette: CinematicPalette,
  titleText: string,
  reviewText: string,
): StoryElement[] {
  const elements: StoryElement[] = [
    posterElement(
      movie,
      { x: 315, y: 300, width: 450, height: 675, rotation: 0, zIndex: 2 },
      { borderRadius: 4, subtle: true },
    ),
    dividerElement(
      "el-divider",
      { x: 120, y: 1000, width: 840, height: 1, rotation: 0, zIndex: 2 },
      palette,
    ),
    textElement(
      "el-title",
      { x: 120, y: 1080, width: 840, height: 120, rotation: 0, zIndex: 3 },
      {
        fill: palette.ink,
        fontFamily: displayFont,
        fontSize: 52,
        fontWeight: "600",
        lineHeight: 1.05,
      },
      titleText,
      { lineHeightRatio: 1.05, autoFit: true, maxLines: 2 },
    ),
    textElement(
      "el-meta",
      { x: 120, y: 1210, width: 840, height: 30, rotation: 0, zIndex: 3 },
      {
        fill: palette.muted,
        fontFamily: monoFont,
        fontSize: 19,
        letterSpacing: "0.06em",
      },
      editorialMeta(movie),
    ),
    textElement(
      "el-review",
      { x: 120, y: 1255, width: 840, height: 280, rotation: 0, zIndex: 3 },
      {
        fill: palette.ink,
        fontFamily: reviewFontFamily(activity, displayFont),
        fontStyle: "italic",
        fontSize: 34,
        lineHeight: 1.42,
        textAlign: reviewTextAlign(activity, "left"),
      },
      reviewText,
      { lineHeightRatio: 1.42, autoFit: true },
    ),
    textElement(
      "el-reviewer",
      { x: 120, y: 1545, width: 840, height: 26, rotation: 0, zIndex: 3 },
      {
        fill: palette.metaAccent,
        fontFamily: monoFont,
        fontSize: 17,
        letterSpacing: "0.08em",
      },
      reviewerAttribution(activity),
    ),
  ];

  const stars = starsElement(
    activity,
    { x: 120, y: 1030, width: 300, height: 32, rotation: 0, zIndex: 3 },
    palette.accent,
    28,
    10,
  );
  if (stars) elements.push(stars);

  elements.push(
    textElement(
      "el-date-header",
      { x: 580, y: 1030, width: 380, height: 32, rotation: 0, zIndex: 3 },
      {
        fill: palette.metaAccent,
        fontFamily: monoFont,
        fontSize: 18,
        letterSpacing: "0.22em",
        textAlign: "right",
      },
      `REVIEW • ${formatDate(activity)}`,
    ),
  );

  return elements;
}

function buildHalfAndHalfLayout(
  movie: Movie,
  activity: FilmActivity,
  palette: CinematicPalette,
  titleText: string,
  reviewText: string,
): StoryElement[] {
  const elements: StoryElement[] = [
    posterElement(
      movie,
      { x: 0, y: 0, width: 1080, height: 960, rotation: 0, zIndex: 1 },
      { fit: "cover", borderless: true },
    ),
  ];

  const stars = starsElement(
    activity,
    { x: 100, y: 1000, width: 300, height: 34, rotation: 0, zIndex: 3 },
    palette.accent,
    30,
    12,
  );
  if (stars) elements.push(stars);

  elements.push(
    textElement(
      "el-date-header",
      { x: 600, y: 1000, width: 380, height: 34, rotation: 0, zIndex: 3 },
      {
        fill: palette.metaAccent,
        fontFamily: monoFont,
        fontSize: 19,
        letterSpacing: "0.22em",
        textAlign: "right",
      },
      `REVIEW • ${formatDate(activity)}`,
    ),
    textElement(
      "el-title",
      { x: 100, y: 1050, width: 880, height: 140, rotation: 0, zIndex: 3 },
      {
        fill: palette.ink,
        fontFamily: displayFont,
        fontSize: 64,
        fontWeight: "700",
        lineHeight: 1.02,
      },
      titleText,
      {
        uppercase: true,
        lineHeightRatio: 1.02,
        autoFit: true,
        maxLines: 2,
      },
    ),
    textElement(
      "el-meta",
      { x: 100, y: 1200, width: 880, height: 30, rotation: 0, zIndex: 3 },
      {
        fill: palette.muted,
        fontFamily: monoFont,
        fontSize: 19,
        letterSpacing: "0.06em",
      },
      editorialMeta(movie),
    ),
    textElement(
      "el-review",
      { x: 100, y: 1250, width: 880, height: 285, rotation: 0, zIndex: 3 },
      {
        fill: palette.ink,
        fontFamily: reviewFontFamily(activity, displayFont),
        fontStyle: "italic",
        fontSize: 36,
        lineHeight: 1.42,
        textAlign: reviewTextAlign(activity, "left"),
      },
      reviewText,
      { lineHeightRatio: 1.42, autoFit: true },
    ),
    textElement(
      "el-reviewer",
      { x: 100, y: 1545, width: 880, height: 26, rotation: 0, zIndex: 3 },
      {
        fill: palette.metaAccent,
        fontFamily: monoFont,
        fontSize: 17,
        letterSpacing: "0.08em",
      },
      reviewerAttribution(activity),
    ),
  );

  return elements;
}

function buildReviewCardLayout(
  movie: Movie,
  activity: FilmActivity,
  palette: CinematicPalette,
  titleText: string,
  reviewText: string,
): StoryElement[] {
  const elements: StoryElement[] = [
    backdropElement(movie, palette, "bottom"),
    posterElement(
      movie,
      { x: 430, y: 300, width: 220, height: 330, rotation: 0, zIndex: 2 },
      { borderRadius: 10 },
    ),
    cardElement(
      "el-card",
      { x: 90, y: 520, width: 900, height: 680, rotation: 0, zIndex: 3 },
      palette,
      34,
    ),
    textElement(
      "el-title",
      { x: 130, y: 560, width: 820, height: 110, rotation: 0, zIndex: 4 },
      {
        fill: palette.ink,
        fontFamily: displayFont,
        fontSize: 58,
        fontWeight: "600",
        textAlign: "center",
        lineHeight: 1.05,
      },
      titleText,
      { lineHeightRatio: 1.05, autoFit: true, maxLines: 2 },
    ),
  ];

  const stars = starsElement(
    activity,
    { x: 420, y: 672, width: 240, height: 28, rotation: 0, zIndex: 4 },
    palette.accent,
    24,
    10,
  );
  if (stars) elements.push(stars);

  const reviewer = reviewerName(activity);
  if (reviewer) {
    elements.push(
      avatarElement(
        reviewer,
        { x: 90, y: 1234, width: 28, height: 28, rotation: 0, zIndex: 5 },
        palette,
      ),
    );
  }

  elements.push(
    dividerElement(
      "el-divider",
      { x: 150, y: 744, width: 780, height: 1, rotation: 0, zIndex: 4 },
      palette,
    ),
    textElement(
      "el-review",
      { x: 150, y: 780, width: 780, height: 390, rotation: 0, zIndex: 4 },
      {
        fill: palette.ink,
        fontFamily: reviewFontFamily(activity, bodyFont),
        fontSize: 31,
        lineHeight: 1.55,
        textAlign: reviewTextAlign(activity, "center"),
      },
      reviewText,
      { lineHeightRatio: 1.55, autoFit: true },
    ),
    reviewer
      ? textElement(
          "el-reviewer",
          { x: 126, y: 1240, width: 600, height: 26, rotation: 0, zIndex: 4 },
          {
            fill: palette.text,
            opacity: 0.78,
            fontFamily: monoFont,
            fontSize: 17,
            letterSpacing: "0.08em",
          },
          `@${reviewer} • ${formatDate(activity)}`,
        )
      : textElement(
          "el-date-header",
          { x: 90, y: 1240, width: 900, height: 26, rotation: 0, zIndex: 4 },
          {
            fill: palette.text,
            opacity: 0.78,
            fontFamily: monoFont,
            fontSize: 17,
            letterSpacing: "0.22em",
            textAlign: "center",
          },
          `REVIEW • ${formatDate(activity)}`,
        ),
    textElement(
      "el-footer",
      { x: 90, y: 1290, width: 900, height: 24, rotation: 0, zIndex: 4 },
      {
        fill: palette.text,
        opacity: 0.5,
        fontFamily: monoFont,
        fontSize: 15,
        letterSpacing: "0.32em",
        textAlign: "center",
      },
      "REELSTORY",
    ),
  );

  return elements;
}

export function buildCinematicDocument(
  movie: Movie,
  activity: FilmActivity,
  options: CinematicTemplateOptions,
): StoryDocument {
  const palette = resolvePalette(movie, options.templateId ?? "noir");
  const titleText = options.customTitle || movie.title;
  const reviewText = options.customReview || activity.reviewText || "";
  const paperCanvas =
    options.layout === "side-review" || options.layout === "half-and-half";

  const builders: Record<CinematicLayoutId, () => StoryElement[]> = {
    poster: () => buildPosterLayout(movie, activity, palette, titleText),
    "side-review": () =>
      buildSideReviewLayout(movie, activity, palette, titleText, reviewText),
    "half-and-half": () =>
      buildHalfAndHalfLayout(movie, activity, palette, titleText, reviewText),
    "review-card": () =>
      buildReviewCardLayout(movie, activity, palette, titleText, reviewText),
  };

  return {
    version: "1.0.0",
    id: `doc-${movie.id}-${options.layout}-${Date.now()}`,
    templateId: options.templateId ?? "noir",
    layoutId: options.layout,
    title: `${movie.title} Story`,
    canvas: {
      width: STORY_CANVAS.width,
      height: STORY_CANVAS.height,
      aspectRatio: "9:16",
      backgroundColor: paperCanvas ? palette.paper : palette.background,
      backgroundGradient: paperCanvas ? undefined : palette.gradient,
      safeZones: { ...STORY_SAFE_ZONES },
    },
    elements: builders[options.layout](),
    metadata: {
      movieId: movie.id,
      activityId: activity.id,
      primaryArtwork: primaryArtworkFor(options.layout),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  };
}
