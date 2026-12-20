import type { Movie, StoryDocument, StoryElement } from "@reelstory/validation";

export interface TopFourOptions {
  title?: string;
  subtitle?: string;
  showRatings?: boolean;
  aspectRatio?: "9:16" | "1:1";
}

export function buildTopFourStoryDocument(
  movies: Movie[],
  templateId: "noir" | "film-stock" | "midnight" = "noir",
  options: TopFourOptions = {},
): StoryDocument {
  const canvasWidth = 1080;
  const canvasHeight = options.aspectRatio === "1:1" ? 1080 : 1920;

  let bg = "#0A0A0C";
  let text = "#F2EFE8";
  let accent = "#E6A94B";

  if (templateId === "film-stock") {
    bg = "#EFE8D8";
    text = "#1C1A17";
    accent = "#A63D25";
  } else if (templateId === "midnight") {
    bg = "#0D1524";
    text = "#E8EEF8";
    accent = "#7FA6E0";
  }

  const titleText = options.title || "TOP FOUR FAVORITES";
  const subtitleText = options.subtitle || "LETTERBOXD SELECTION";

  const elements: StoryElement[] = [];

  elements.push({
    id: "el-top4-header",
    type: "date_badge",
    rect: {
      x: 80,
      y: 190,
      width: 920,
      height: 35,
      rotation: 0,
      zIndex: 1,
    },
    style: {
      fill: accent,
      opacity: 0.9,
      fontFamily: '"Space Mono", "JetBrains Mono", monospace',
      fontSize: 20,
      letterSpacing: "0.22em",
      textAlign: "center",
    },
    content: subtitleText.toUpperCase(),
  });

  elements.push({
    id: "el-top4-title",
    type: "text",
    rect: {
      x: 80,
      y: 235,
      width: 920,
      height: 70,
      rotation: 0,
      zIndex: 1,
    },
    style: {
      fill: text,
      fontFamily: '"Cormorant Garamond", Georgia, serif',
      fontSize: 52,
      fontWeight: "600",
      textAlign: "center",
      lineHeight: 1.1,
    },
    content: titleText,
  });

  const colWidth = 430;
  const colHeight = 580;
  const colGap = 40;
  const rowGap = 50;

  const totalGridWidth = 2 * colWidth + colGap;
  const startX = Math.round((canvasWidth - totalGridWidth) / 2);
  const startY = 360;

  for (let i = 0; i < 4; i++) {
    const movie = movies[i] || {
      id: `placeholder-${i}`,
      title: "Select Film",
      releaseYear: 2024,
      posterUrl:
        "https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&w=800&q=80",
      genres: [],
    };

    const col = i % 2;
    const row = Math.floor(i / 2);

    const x = startX + col * (colWidth + colGap);
    const y = startY + row * (colHeight + rowGap);

    elements.push({
      id: `el-poster-${i}`,
      type: "poster",
      rect: {
        x,
        y,
        width: colWidth,
        height: colHeight,
        rotation: 0,
        zIndex: 2,
      },
      style: {
        borderRadius: 14,
        shadowColor: "rgba(0,0,0,0.65)",
        shadowBlur: 40,
        shadowOffsetY: 16,
        stroke: "rgba(255,255,255,0.12)",
        strokeWidth: 2,
      },
      content: movie.posterUrl ?? "",
      metadata: {
        movieTitle: movie.title,
        releaseYear: movie.releaseYear,
        posterPath: movie.posterPath ?? null,
        slotIndex: i,
      },
    });

    elements.push({
      id: `el-label-${i}`,
      type: "text",
      rect: {
        x,
        y: y + colHeight + 14,
        width: colWidth,
        height: 30,
        rotation: 0,
        zIndex: 2,
      },
      style: {
        fill: text,
        opacity: 0.85,
        fontFamily: '"Space Mono", "JetBrains Mono", monospace',
        fontSize: 18,
        letterSpacing: "0.12em",
        textAlign: "center",
      },
      content: `${movie.title.slice(0, 24)}${movie.releaseYear ? ` (${movie.releaseYear})` : ""}`,
    });
  }

  return {
    version: "1.0.0",
    id: `doc-top4-${Date.now()}`,
    templateId,
    title: titleText,
    canvas: {
      width: canvasWidth,
      height: canvasHeight,
      aspectRatio: options.aspectRatio || "9:16",
      backgroundColor: bg,
      safeZones: { top: 250, bottom: 250, left: 65, right: 65 },
    },
    elements,
    metadata: {
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  };
}
