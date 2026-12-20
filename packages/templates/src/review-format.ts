import type {
  ElementStyle,
  FilmActivity,
  ReviewAlign,
} from "@reelstory/validation";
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
  fallback: ReviewAlign,
): ReviewAlign {
  return activity.reviewStyle?.align ?? fallback;
}

export function reviewTextStyle(
  activity: FilmActivity,
  fallback: { align?: ReviewAlign; fill: string },
): Pick<
  ElementStyle,
  "textAlign" | "fill" | "textDecoration" | "highlightColor" | "spans"
> {
  const style = activity.reviewStyle ?? {};
  const align = style.align ?? fallback.align;

  return {
    ...(align ? { textAlign: align } : {}),
    fill: style.color ?? fallback.fill,
    ...(style.underline ? { textDecoration: "underline" as const } : {}),
    ...(style.highlight ? { highlightColor: style.highlight } : {}),
    ...(style.spans && style.spans.length > 0 ? { spans: style.spans } : {}),
  };
}
