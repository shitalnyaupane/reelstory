import type {
  Movie,
  FilmActivity,
  StoryDocument,
  StoryElement,
} from "@reelstory/validation";
import { movieBackdropUrl } from "@reelstory/movie-providers";
import {
  isCinematicLayoutId,
  type CinematicLayoutId,
} from "@reelstory/ui-tokens";
import { backdropElement, buildCinematicDocument } from "./cinematic-templates";
import { computePosterGlowPalette } from "./poster-glow";
import { reviewFontFamily, reviewTextAlign } from "./review-format";

export type SingleFilmLayout =
  "spotlight" | "cinematic" | "review" | "minimal" | CinematicLayoutId;

export interface SingleFilmOptions {
  layout?: SingleFilmLayout;
  templateId?: "noir" | "film-stock" | "midnight" | "poster-glow";
  customTitle?: string;
  customReview?: string;
  aspectRatio?: "9:16" | "1:1";
}

export function buildSingleFilmDocument(
  movie: Movie,
  activity: FilmActivity,
  options: SingleFilmOptions = {},
): StoryDocument {
  const layout = options.layout || "spotlight";

  if (isCinematicLayoutId(layout)) {
    return buildCinematicDocument(movie, activity, {
      layout,
      templateId: options.templateId,
      customTitle: options.customTitle,
      customReview: options.customReview,
    });
  }

  const templateId = options.templateId || "noir";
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

  const titleText = options.customTitle || movie.title;
  const reviewText = options.customReview || activity.reviewText;
  const elements: StoryElement[] = [];

  if (
    (layout === "spotlight" ||
      layout === "cinematic" ||
      layout === "minimal" ||
      layout === "review") &&
    (movieBackdropUrl(movie, "preview") || movie.posterUrl)
  ) {
    elements.push(backdropElement(movie, bg, "both", canvasHeight));
  }

  if (layout === "cinematic") {
    const posterWidth = Math.round(canvasWidth * 0.72);
    const posterHeight = Math.round(posterWidth * 1.38);
    const posterX = Math.round((canvasWidth - posterWidth) / 2);
    const posterY = 280;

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
        borderRadius: 20,
        shadowColor: "rgba(0,0,0,0.75)",
        shadowBlur: 70,
        shadowOffsetY: 28,
        stroke: "rgba(255,255,255,0.15)",
        strokeWidth: 2,
      },
      content: movie.posterUrl ?? "",
      metadata: {
        movieTitle: movie.title,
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
        fontSize: 64,
        fontWeight: "600",
        textAlign: "center",
        lineHeight: 1.1,
      },
      content: titleText,
    });

    elements.push({
      id: "el-meta",
      type: "text",
      rect: {
        x: 80,
        y: titleY + 75,
        width: 920,
        height: 35,
        rotation: 0,
        zIndex: 3,
      },
      style: {
        fill: text,
        opacity: 0.75,
        fontFamily: '"Space Mono", "JetBrains Mono", monospace',
        fontSize: 24,
        letterSpacing: "0.22em",
        textAlign: "center",
      },
      content: `${movie.releaseYear ?? "—"} • ${movie.director || "CINEMA"}`,
    });
  } else if (layout === "review") {
    const posterWidth = 320;
    const posterHeight = Math.round(posterWidth * 1.4);
    const posterX = Math.round((canvasWidth - posterWidth) / 2);
    const posterY = 280;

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
        borderRadius: 14,
        shadowColor: "rgba(0,0,0,0.65)",
        shadowBlur: 45,
        shadowOffsetY: 18,
        stroke: "rgba(255,255,255,0.12)",
        strokeWidth: 2,
      },
      content: movie.posterUrl ?? "",
      metadata: {
        movieTitle: movie.title,
        posterPath: movie.posterPath ?? null,
      },
    });

    const titleY = posterY + posterHeight + 45;
    elements.push({
      id: "el-title",
      type: "text",
      rect: {
        x: 80,
        y: titleY,
        width: 920,
        height: 60,
        rotation: 0,
        zIndex: 3,
      },
      style: {
        fill: text,
        fontFamily: '"Cormorant Garamond", Georgia, serif',
        fontSize: 48,
        fontWeight: "600",
        textAlign: "center",
      },
      content: titleText,
    });

    if (activity.rating) {
      elements.push({
        id: "el-stars",
        type: "rating_stars",
        rect: {
          x: (canvasWidth - 260) / 2,
          y: titleY + 65,
          width: 260,
          height: 40,
          rotation: 0,
          zIndex: 3,
        },
        style: { fill: accent },
        ratingValue: activity.rating,
      });
    }

    if (reviewText) {
      elements.push({
        id: "el-review",
        type: "text",
        rect: {
          x: 100,
          y: titleY + (activity.rating ? 130 : 75),
          width: 880,
          height: 320,
          rotation: 0,
          zIndex: 3,
        },
        style: {
          fill: text,
          fontFamily: reviewFontFamily(
            activity,
            '"Cormorant Garamond", Georgia, serif',
          ),
          fontStyle: "italic",
          fontSize: 38,
          lineHeight: 1.45,
          textAlign: reviewTextAlign(activity, "center"),
        },
        content: `“${reviewText}”`,
      });
    }
  } else if (layout === "minimal") {
    const posterWidth = 420;
    const posterHeight = Math.round(posterWidth * 1.4);
    const posterX = Math.round((canvasWidth - posterWidth) / 2);
    const posterY = 460;

    elements.push({
      id: "el-date-header",
      type: "date_badge",
      rect: {
        x: 100,
        y: 350,
        width: 880,
        height: 40,
        rotation: 0,
        zIndex: 1,
      },
      style: {
        fill: accent,
        fontFamily: '"Space Mono", "JetBrains Mono", monospace',
        fontSize: 24,
        letterSpacing: "0.25em",
        textAlign: "center",
      },
      content: activity.watchedDate
        ? activity.watchedDate.replace(/-/g, ".")
        : "WATCHED",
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
        shadowColor: "rgba(0,0,0,0.65)",
        shadowBlur: 50,
        shadowOffsetY: 20,
        stroke: "rgba(255,255,255,0.12)",
        strokeWidth: 2,
      },
      content: movie.posterUrl ?? "",
      metadata: {
        movieTitle: movie.title,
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
        height: 70,
        rotation: 0,
        zIndex: 3,
      },
      style: {
        fill: text,
        fontFamily: '"Cormorant Garamond", Georgia, serif',
        fontSize: 54,
        fontWeight: "600",
        textAlign: "center",
      },
      content: titleText,
    });

    if (activity.rating) {
      elements.push({
        id: "el-stars",
        type: "rating_stars",
        rect: {
          x: (canvasWidth - 260) / 2,
          y: titleY + 70,
          width: 260,
          height: 40,
          rotation: 0,
          zIndex: 3,
        },
        style: { fill: accent },
        ratingValue: activity.rating,
      });
    }
  } else {
    const posterWidth = Math.round(canvasWidth * 0.62);
    const posterHeight = Math.round(posterWidth * 1.35);
    const posterX = Math.round((canvasWidth - posterWidth) / 2);
    const posterY = 320;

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
      elements.push({
        id: "el-stars",
        type: "rating_stars",
        rect: {
          x: (canvasWidth - 260) / 2,
          y: metaY + 50,
          width: 260,
          height: 44,
          rotation: 0,
          zIndex: 3,
        },
        style: { fill: accent },
        ratingValue: activity.rating,
      });
    }

    if (reviewText) {
      elements.push({
        id: "el-review",
        type: "text",
        rect: {
          x: 120,
          y: metaY + (activity.rating ? 115 : 60),
          width: 840,
          height: 120,
          rotation: 0,
          zIndex: 3,
        },
        style: {
          fill: text,
          opacity: 0.85,
          fontFamily: reviewFontFamily(
            activity,
            '"Inter", system-ui, sans-serif',
          ),
          fontStyle: "italic",
          fontSize: 28,
          lineHeight: 1.5,
          textAlign: reviewTextAlign(activity, "center"),
        },
        content: `“${reviewText}”`,
      });
    }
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
    id: `doc-${movie.id}-${layout}-${Date.now()}`,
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
