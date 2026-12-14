import type {
  Movie,
  FilmActivity,
  StoryDocument,
  StoryElement,
} from "@reelstory/validation";
import { computePosterGlowPalette } from "./poster-glow";
import { reviewFontFamily, reviewTextAlign } from "./review-format";

export interface BuildStoryOptions {
  customTitle?: string;
  customReview?: string;
  aspectRatio?: "9:16" | "1:1";
}

export function buildStoryDocument(
  movie: Movie,
  activity: FilmActivity,
  templateId: "noir" | "film-stock" | "midnight" | "poster-glow" = "noir",
  options: BuildStoryOptions = {},
): StoryDocument {
  const canvasWidth = 1080;
  const canvasHeight = options.aspectRatio === "1:1" ? 1080 : 1920;

  let bg = "#0A0A0C";
  let text = "#F2EFE8";
  let accent = "#E6A94B";
  let gradient: string | undefined = undefined;

  if (templateId === "film-stock") {
    bg = "#EFE8D8";
    text = "#1C1A17";
    accent = "#A63D25";
  } else if (templateId === "midnight") {
    bg = "#0D1524";
    text = "#E8EEF8";
    accent = "#7FA6E0";
  } else if (templateId === "poster-glow") {
    const glow = computePosterGlowPalette(movie.title, movie.posterUrl ?? "");
    bg = glow.topColor;
    gradient = `linear-gradient(180deg, ${glow.topColor} 0%, ${glow.bottomColor} 100%)`;
    text = glow.textColor;
    accent = glow.accentColor;
  }

  const posterWidth = Math.round(canvasWidth * 0.62);
  const posterHeight = Math.round(posterWidth * 1.35);
  const posterX = Math.round((canvasWidth - posterWidth) / 2);
  const posterY = 320;

  const titleText = options.customTitle || movie.title;
  const reviewText = options.customReview || activity.reviewText;

  const elements: StoryElement[] = [];

  elements.push({
    id: "el-date-header",
    type: "date_badge",
    rect: {
      x: 100,
      y: 180,
      width: 880,
      height: 40,
      rotation: 0,
      zIndex: 1,
    },
    style: {
      fill: text,
      opacity: 0.6,
      fontFamily: '"Space Mono", "JetBrains Mono", monospace',
      fontSize: 22,
      letterSpacing: "0.2em",
      textAlign: "center",
    },
    content: activity.watchedDate
      ? `DIARY • ${activity.watchedDate.replace(/-/g, ".")}`
      : "DIARY WATCH",
  });

  elements.push({
    id: "el-poster",
    type: "poster",
    rect: {
      x: posterX,
      y: posterY,
      width: posterWidth,
      height: posterHeight,
      rotation: 0,
      zIndex: 2,
    },
    style: {
      borderRadius: 16,
      shadowColor: "rgba(0,0,0,0.7)",
      shadowBlur: 60,
      shadowOffsetY: 24,
      stroke: "rgba(255,255,255,0.1)",
      strokeWidth: 2,
    },
    content: movie.posterUrl ?? "",
    metadata: {
      movieTitle: movie.title,
      releaseYear: movie.releaseYear,
      posterPath: movie.posterPath ?? null,
    },
  });

  const titleY = posterY + posterHeight + 60;
  elements.push({
    id: "el-title",
    type: "text",
    rect: {
      x: 80,
      y: titleY,
      width: 920,
      height: 80,
      rotation: 0,
      zIndex: 3,
    },
    style: {
      fill: text,
      fontFamily: '"Cormorant Garamond", Georgia, serif',
      fontSize: 58,
      fontWeight: "600",
      textAlign: "center",
      lineHeight: 1.1,
    },
    content: titleText,
  });

  const metaY = titleY + 70;
  const runtimeStr = movie.runtimeMinutes
    ? `${movie.runtimeMinutes} MIN`
    : movie.director?.toUpperCase();
  elements.push({
    id: "el-meta",
    type: "text",
    rect: {
      x: 80,
      y: metaY,
      width: 920,
      height: 35,
      rotation: 0,
      zIndex: 3,
    },
    style: {
      fill: text,
      opacity: 0.7,
      fontFamily: '"Space Mono", "JetBrains Mono", monospace',
      fontSize: 24,
      letterSpacing: "0.22em",
      textAlign: "center",
    },
    content: runtimeStr
      ? `${movie.releaseYear ?? "—"} • ${runtimeStr}`
      : `${movie.releaseYear ?? "—"}`,
  });

  if (activity.rating) {
    const starsY = metaY + 50;
    elements.push({
      id: "el-stars",
      type: "rating_stars",
      rect: {
        x: (canvasWidth - 260) / 2,
        y: starsY,
        width: 260,
        height: 44,
        rotation: 0,
        zIndex: 3,
      },
      style: {
        fill: accent,
      },
      ratingValue: activity.rating,
    });
  }

  if (reviewText) {
    const reviewY = metaY + (activity.rating ? 115 : 60);
    elements.push({
      id: "el-review",
      type: "text",
      rect: {
        x: 120,
        y: reviewY,
        width: 840,
        height: 120,
        rotation: 0,
        zIndex: 3,
      },
      style: {
        fill: text,
        opacity: 0.85,
        fontFamily: reviewFontFamily(activity, '"Inter", system-ui, sans-serif'),
        fontStyle: "italic",
        fontSize: 28,
        lineHeight: 1.5,
        textAlign: reviewTextAlign(activity, "center"),
      },
      content: `“${reviewText}”`,
    });
  }

  elements.push({
    id: "el-footer",
    type: "footer_mark",
    rect: {
      x: 100,
      y: canvasHeight - 140,
      width: 880,
      height: 40,
      rotation: 0,
      zIndex: 3,
    },
    style: {
      fill: text,
      opacity: 0.55,
      fontFamily: '"Space Mono", "JetBrains Mono", monospace',
      fontSize: 20,
      letterSpacing: "0.35em",
      textAlign: "center",
    },
    content: "REELSTORY",
  });

  return {
    version: "1.0.0",
    id: `doc-${movie.id}-${templateId}-${Date.now()}`,
    templateId,
    title: `${movie.title} Story`,
    canvas: {
      width: canvasWidth,
      height: canvasHeight,
      aspectRatio: options.aspectRatio || "9:16",
      backgroundColor: bg,
      backgroundGradient: gradient,
      safeZones: { top: 250, bottom: 250, left: 65, right: 65 },
    },
    elements,
    metadata: {
      movieId: movie.id,
      activityId: activity.id,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  };
}
