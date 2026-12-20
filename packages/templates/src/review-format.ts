import type { FilmActivity } from "@reelstory/validation";
import { reviewFontById } from "@reelstory/ui-tokens";

const reviewFonts = {
  display: '"Cormorant Garamond", Georgia, serif',
  body: '"Inter", system-ui, sans-serif',
  mono: '"JetBrains Mono", "Space Mono", monospace',
} as const;

const genericFamilies = {
  modern: "sans-serif",
  "gen-z": "sans-serif",
  editorial: "serif",
} as const;

export function reviewFontFamily(
  activity: FilmActivity,
  fallback: string,
): string {
  const font = activity.reviewStyle?.font;
  if (!font) return fallback;
  if (font in reviewFonts) return reviewFonts[font as keyof typeof reviewFonts];
  const definition = reviewFontById(font);
  if (!definition) return fallback;
  return `"${definition.family}", ${genericFamilies[definition.group]}, ${fallback}`;
}

export function reviewTextAlign(
  activity: FilmActivity,
  fallback: "left" | "center" | "right" | "justify",
): "left" | "center" | "right" | "justify" {
  return activity.reviewStyle?.align ?? fallback;
}
