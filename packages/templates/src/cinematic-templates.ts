import {
  verifiedLetterboxdAvatarUrl,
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
  return activity.letterboxdUsername || null;
}

function relativeLuminance(color: string): number {
  const match = color.match(/^#([0-9a-f]{6})$/i);
  if (!match?.[1]) return 0;
  const value = parseInt(match[1], 16);
  const channels = [(value >> 16) & 255, (value >> 8) & 255, value & 255].map(
    (channel) => {
      const srgb = channel / 255;
      return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
    },
  );
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
}

function readableInk(color: string): string {
  return relativeLuminance(color) > 0.179 ? "#0A0A0C" : "#F2EFE8";
}

function withAlpha(color: string, alpha: number): string {
  const match = color.match(/^#([0-9a-f]{6})$/i);
  if (!match?.[1]) return color;
  const value = parseInt(match[1], 16);
  const red = (value >> 16) & 255;
  const green = (value >> 8) & 255;
  const blue = value & 255;
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

function letterSpacingPx(value: string | undefined, fontSize: number): number {
  const match = value?.match(/^(-?\d*\.?\d+)(em|px)?$/);
  if (!match?.[1]) return 0;
  const amount = Number(match[1]);
  return match[2] === "px" ? amount : amount * fontSize;
}

function estimateTextWidth(
  text: string,
  fontSize: number,
  letterSpacing: string,
): number {
  return (
    text.length * (fontSize * 0.62 + letterSpacingPx(letterSpacing, fontSize))
  );
}

function avatarElement(
  username: string,
  avatarUrl: string | null,
  rect: StoryElement["rect"],
  palette: CinematicPalette,
  textColor: string,
): StoryElement {
  return {
    id: "el-avatar",
    type: "avatar",
    rect: { ...rect, rotation: 0, zIndex: 5 },
    style: {
      fill: palette.accent,
      stroke: withAlpha(textColor, 0.3),
    },
    content: avatarUrl ?? "",
    metadata: {
      initial: username.charAt(0).toUpperCase(),
      initialColor: readableInk(palette.accent),
      borderWidth: 2,
    },
  };
}

interface IdentityOptions {
  fontSize?: number;
  letterSpacing?: string;
  opacity?: number;
  align?: "left" | "center" | "right";
  suffix?: string;
  textColor?: string;
}

function identityElements(
  activity: FilmActivity,
  rect: StoryElement["rect"],
  palette: CinematicPalette,
  options: IdentityOptions = {},
): StoryElement[] {
  const username = reviewerName(activity);
  if (!username) return [];

  const fontSize = options.fontSize ?? 17;
  const letterSpacing = options.letterSpacing ?? "0.08em";
  const align = options.align ?? "left";
  const textColor = options.textColor ?? palette.text;
  const content = `Review by ${username}${options.suffix ?? ""}`;
  const size = 56;
  const gap = 12;
  const textWidth = estimateTextWidth(content, fontSize, letterSpacing);
  const groupWidth = size + gap + textWidth;

  let avatarX = rect.x;
  let textRect: StoryElement["rect"] = {
    ...rect,
    x: rect.x + size + gap,
    width: Math.max(80, rect.width - size - gap),
  };

  if (align === "center") {
    avatarX = rect.x + (rect.width - groupWidth) / 2;
    textRect = {
      ...rect,
      x: avatarX + size + gap,
      width: Math.max(80, textWidth + 8),
    };
  } else if (align === "right") {
    avatarX = rect.x + rect.width - textWidth - size - gap;
    textRect = { ...rect };
  }

  return [
    avatarElement(
      username,
      verifiedLetterboxdAvatarUrl(activity.letterboxdAvatarUrl),
      {
        x: avatarX,
        y: rect.y + (rect.height - size) / 2,
        width: size,
        height: size,
        rotation: 0,
        zIndex: 5,
      },
      palette,
      textColor,
    ),
    textElement(
      "el-reviewer",
      textRect,
      {
        fill: textColor,
        opacity: options.opacity ?? 0.78,
        fontFamily: monoFont,
        fontSize,
        letterSpacing,
        textAlign: align === "center" ? "left" : align,
      },
      content,
    ),
  ];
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
    ...(reviewerName(activity)
      ? identityElements(
          activity,
          { x: 90, y: 1512, width: 900, height: 26, rotation: 0, zIndex: 3 },
          palette,
          { align: "center", letterSpacing: "0.24em", opacity: 0.6 },
        )
      : [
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
            `REVIEW • ${formatDate(activity)}`,
          ),
        ]),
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
        fontSize: 34,
        lineHeight: 1.42,
        textAlign: reviewTextAlign(activity, "left"),
      },
      reviewText,
      { lineHeightRatio: 1.42, autoFit: true },
    ),
    ...identityElements(
      activity,
      { x: 120, y: 1538, width: 840, height: 26, rotation: 0, zIndex: 3 },
      palette,
      { align: "left", textColor: palette.metaAccent },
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
        fontSize: 36,
        lineHeight: 1.42,
        textAlign: reviewTextAlign(activity, "left"),
      },
      reviewText,
      { lineHeightRatio: 1.42, autoFit: true },
    ),
    ...identityElements(
      activity,
      { x: 100, y: 1538, width: 880, height: 26, rotation: 0, zIndex: 3 },
      palette,
      { align: "left", textColor: palette.metaAccent },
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
    ...(reviewer
      ? identityElements(
          activity,
          { x: 126, y: 1240, width: 864, height: 26, rotation: 0, zIndex: 4 },
          palette,
          {
            align: "left",
            suffix: ` • ${formatDate(activity)}`,
          },
        )
      : [
          textElement(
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
        ]),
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
