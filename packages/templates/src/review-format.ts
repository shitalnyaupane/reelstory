import type { FilmActivity } from "@reelstory/validation";

const reviewFonts = {
  display: '"Cormorant Garamond", Georgia, serif',
  body: '"Inter", system-ui, sans-serif',
  mono: '"JetBrains Mono", "Space Mono", monospace',
} as const;

export function reviewFontFamily(
  activity: FilmActivity,
  fallback: string,
): string {
  const font = activity.reviewStyle?.font;
  return font ? reviewFonts[font] : fallback;
}

export function reviewTextAlign(
  activity: FilmActivity,
  fallback: "left" | "center" | "right",
): "left" | "center" | "right" {
  return activity.reviewStyle?.align ?? fallback;
}
