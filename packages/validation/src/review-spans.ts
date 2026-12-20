import type { ReviewSpan, ReviewStyle } from "./schemas";

export type ReviewSpanProperty = "color" | "highlight" | "underline";

export interface ReviewSpanStyle {
  color?: string;
  highlight?: string;
  underline?: boolean;
}

export interface ReviewRange {
  start: number;
  end: number;
}

export type MixedValue<T> = T | "mixed";

export interface MixedSpanStyle {
  color?: MixedValue<string>;
  highlight?: MixedValue<string>;
  underline?: MixedValue<boolean>;
}

const PROPERTIES: ReviewSpanProperty[] = ["color", "highlight", "underline"];

function hasStyle(style: ReviewSpanStyle): boolean {
  return (
    style.color !== undefined ||
    style.highlight !== undefined ||
    style.underline !== undefined
  );
}

function sameStyle(a: ReviewSpanStyle, b: ReviewSpanStyle): boolean {
  return PROPERTIES.every((property) => a[property] === b[property]);
}

function ordered(start: number, end: number): ReviewRange {
  const from = Math.max(0, Math.min(start, end));
  const to = Math.max(0, Math.max(start, end));
  return { start: from, end: to };
}

export function normalizeSpans(spans: ReviewSpan[]): ReviewSpan[] {
  const valid = spans
    .map((span) => ({
      ...span,
      start: Math.max(0, Math.min(span.start, span.end)),
      end: Math.max(0, span.end),
    }))
    .filter((span) => span.end > span.start);

  const boundaries = [
    ...new Set(valid.flatMap((span) => [span.start, span.end])),
  ].sort((a, b) => a - b);

  const result: ReviewSpan[] = [];

  for (let index = 0; index < boundaries.length - 1; index += 1) {
    const start = boundaries[index]!;
    const end = boundaries[index + 1]!;
    const style: ReviewSpanStyle = {};

    for (const span of valid) {
      if (span.start > start || span.end < end) continue;
      if (span.color !== undefined) style.color = span.color;
      if (span.highlight !== undefined) style.highlight = span.highlight;
      if (span.underline !== undefined) style.underline = span.underline;
    }

    if (!hasStyle(style)) continue;
    const previous = result[result.length - 1];
    if (previous && previous.end === start && sameStyle(previous, style)) {
      previous.end = end;
    } else {
      result.push({ start, end, ...style });
    }
  }

  return result;
}

export function applySpanStyle(
  spans: ReviewSpan[],
  range: ReviewRange,
  patch: ReviewSpanStyle,
): ReviewSpan[] {
  const { start, end } = ordered(range.start, range.end);
  if (end <= start) return normalizeSpans(spans);
  return normalizeSpans([...spans, { start, end, ...patch }]);
}

export function clearSpanStyle(
  spans: ReviewSpan[],
  range: ReviewRange,
  property?: ReviewSpanProperty,
): ReviewSpan[] {
  const { start, end } = ordered(range.start, range.end);
  if (end <= start) return normalizeSpans(spans);

  const result: ReviewSpan[] = [];

  for (const span of normalizeSpans(spans)) {
    if (span.end <= start || span.start >= end) {
      result.push(span);
      continue;
    }

    if (span.start < start) result.push({ ...span, end: start });

    const middleStart = Math.max(span.start, start);
    const middleEnd = Math.min(span.end, end);

    if (property) {
      const middle: ReviewSpan = {
        ...span,
        start: middleStart,
        end: middleEnd,
      };
      delete middle[property];
      if (hasStyle(middle)) result.push(middle);
    }

    if (span.end > end) result.push({ ...span, start: end });
  }

  return normalizeSpans(result);
}

export function spanStyleAt(
  spans: ReviewSpan[],
  offset: number,
): ReviewSpanStyle {
  const style: ReviewSpanStyle = {};
  const position = Math.max(0, offset);

  const layer = (span: ReviewSpan) => {
    if (span.color !== undefined) style.color = span.color;
    if (span.highlight !== undefined) style.highlight = span.highlight;
    if (span.underline !== undefined) style.underline = span.underline;
  };

  const containing = spans.filter(
    (span) => span.start <= position && position < span.end,
  );

  if (containing.length > 0) {
    for (const span of containing) layer(span);
    return style;
  }

  for (const span of spans) {
    if (span.end === position) layer(span);
  }

  return style;
}

export function spanStyleForRange(
  spans: ReviewSpan[],
  range: ReviewRange,
): MixedSpanStyle {
  const { start, end } = ordered(range.start, range.end);
  if (start === end) return spanStyleAt(spans, start);

  const values: Record<ReviewSpanProperty, Set<string>> = {
    color: new Set(),
    highlight: new Set(),
    underline: new Set(),
  };

  const segments = normalizeSpans(spans).filter(
    (span) => span.start < end && span.end > start,
  );

  const add = (
    property: ReviewSpanProperty,
    value: string | boolean | undefined,
  ) => {
    values[property].add(value === undefined ? "none" : String(value));
  };

  let cursor = start;
  for (const span of segments) {
    const from = Math.max(span.start, cursor);
    if (span.start > cursor) {
      for (const property of PROPERTIES) add(property, undefined);
    }
    for (const property of PROPERTIES) add(property, span[property]);
    cursor = Math.max(cursor, span.end);
  }
  if (cursor < end) {
    for (const property of PROPERTIES) add(property, undefined);
  }

  const result: MixedSpanStyle = {};
  const toMixed = <T>(set: Set<string>, parse: (value: string) => T) => {
    if (set.size === 0) return undefined;
    if (set.size > 1) return "mixed" as const;
    const [value] = [...set];
    return value === "none" ? undefined : parse(value!);
  };

  result.color = toMixed(values.color, (value) => value);
  result.highlight = toMixed(values.highlight, (value) => value);
  result.underline = toMixed(values.underline, (value) => value === "true");

  return result;
}

export function adjustSpansForEdit(
  spans: ReviewSpan[],
  oldText: string,
  newText: string,
): ReviewSpan[] {
  if (oldText === newText) return normalizeSpans(spans);

  let prefix = 0;
  while (
    prefix < oldText.length &&
    prefix < newText.length &&
    oldText[prefix] === newText[prefix]
  ) {
    prefix += 1;
  }

  let suffix = 0;
  while (
    suffix < oldText.length - prefix &&
    suffix < newText.length - prefix &&
    oldText[oldText.length - 1 - suffix] ===
      newText[newText.length - 1 - suffix]
  ) {
    suffix += 1;
  }

  const deleteStart = prefix;
  const deleteEnd = oldText.length - suffix;
  const inserted = newText.length - suffix - prefix;
  const isInsertion = deleteStart === deleteEnd;
  const delta = inserted - (deleteEnd - deleteStart);

  const mapStart = (position: number): number => {
    if (isInsertion) {
      return position >= deleteStart ? position + inserted : position;
    }
    if (position >= deleteEnd) return position + delta;
    if (position >= deleteStart) return deleteStart;
    return position;
  };

  const mapEnd = (position: number): number => {
    if (isInsertion) {
      return position <= deleteStart ? position : position + inserted;
    }
    if (position <= deleteStart) return position;
    if (position <= deleteEnd) return deleteStart;
    return position + delta;
  };

  const adjusted: ReviewSpan[] = [];

  for (const span of spans) {
    const start = mapStart(span.start);
    const end = mapEnd(span.end);
    if (end <= start) continue;
    adjusted.push({ ...span, start, end });
  }

  return normalizeSpans(adjusted);
}

export function effectiveReviewStyle(
  base: ReviewStyle | undefined,
  span: ReviewSpanStyle | undefined,
): ReviewSpanStyle & {
  align?: ReviewStyle["align"];
  font?: ReviewStyle["font"];
} {
  return {
    ...(base?.align ? { align: base.align } : {}),
    ...(base?.font ? { font: base.font } : {}),
    color: span?.color ?? base?.color,
    highlight: span?.highlight ?? base?.highlight,
    underline: span?.underline ?? base?.underline,
  };
}

export function autoContrastTextColor(
  background: string,
): "#000000" | "#FFFFFF" {
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(background.trim());
  if (!match) return "#FFFFFF";

  const raw = match[1]!;
  const hex =
    raw.length === 3
      ? raw
          .split("")
          .map((char) => char + char)
          .join("")
      : raw;

  const channel = (value: number) => {
    const normalized = value / 255;
    return normalized <= 0.04045
      ? normalized / 12.92
      : ((normalized + 0.055) / 1.055) ** 2.4;
  };

  const r = channel(Number.parseInt(hex.slice(0, 2), 16));
  const g = channel(Number.parseInt(hex.slice(2, 4), 16));
  const b = channel(Number.parseInt(hex.slice(4, 6), 16));
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;

  return luminance > 0.179 ? "#000000" : "#FFFFFF";
}
