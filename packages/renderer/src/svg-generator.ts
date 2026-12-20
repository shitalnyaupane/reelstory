import { reviewFontForFamily } from "@reelstory/ui-tokens";
import {
  effectiveReviewStyle,
  parseReviewBlocksWithStarts,
  spanStyleAt,
  type ReviewSpan,
  type ReviewStyle,
  type StoryDocument,
  type StoryElement,
} from "@reelstory/validation";

export type StoryRenderMode = "complete" | "background" | "poster-only";

export interface StoryCrop {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TextMeasureInput {
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: string;
  fontStyle: string;
  letterSpacing: string;
}

export interface SvgRenderOptions {
  showSafeZones?: boolean;
  fontFaceCss?: string;
  renderMode?: StoryRenderMode;
  crop?: StoryCrop;
  transparentBackground?: boolean;
  measureText?: (input: TextMeasureInput) => number;
}

function escapeXml(unsafe: string): string {
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function numberMetadata(
  element: StoryElement,
  key: string,
): number | undefined {
  const value = element.metadata?.[key];
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
}

function renderStars(element: StoryElement): string {
  const rating = element.ratingValue ?? 5;
  const { x, y, width } = element.rect;
  const starFill = element.style.fill || "#E6A94B";
  const starSize = numberMetadata(element, "starSize") ?? 36;
  const gap = numberMetadata(element, "starGap") ?? 14;
  const totalWidth = 5 * starSize + 4 * gap;
  const startX = x + (width - totalWidth) / 2;
  const halfStarStyle = element.metadata?.starStyle === "half";

  let starsSvg = `<g id="${element.id}">`;
  const starPath =
    "M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z";

  for (let i = 0; i < 5; i++) {
    const starX = startX + i * (starSize + gap);
    const isFull = i < Math.floor(rating);
    const isPartial = i < rating && !isFull;
    const opacity = isFull ? 1 : isPartial ? (halfStarStyle ? 1 : 0.6) : 0.25;

    if (isPartial && halfStarStyle) {
      const fraction = rating - Math.floor(rating);
      const clipId = `${element.id}-partial-${i}`;
      starsSvg += `
      <defs>
        <clipPath id="${clipId}">
          <rect x="0" y="0" width="${24 * fraction}" height="24" />
        </clipPath>
      </defs>
      <g transform="translate(${starX}, ${y}) scale(${starSize / 24})">
        <path d="${starPath}" fill="${starFill}" opacity="0.25" />
        <g clip-path="url(#${clipId})">
          <path d="${starPath}" fill="${starFill}" opacity="1" />
        </g>
      </g>
    `;
      continue;
    }

    starsSvg += `
      <g transform="translate(${starX}, ${y}) scale(${starSize / 24})">
        <path d="${starPath}" fill="${starFill}" opacity="${opacity}" />
      </g>
    `;
  }
  starsSvg += "</g>";
  return starsSvg;
}

interface InlineRun {
  text: string;
  bold: boolean;
  italic: boolean;
  sourceStart: number;
}

interface StyledSegment {
  text: string;
  bold: boolean;
  italic: boolean;
  color?: string;
  highlight?: string;
  underline?: boolean;
}

interface LaidOutLine {
  runs: StyledSegment[];
  prefix?: string;
  quote?: boolean;
  blank?: boolean;
  lastOfParagraph?: boolean;
}

interface QuoteRange {
  start: number;
  end: number;
}

interface LaidOutText {
  lines: LaidOutLine[];
  quoteRanges: QuoteRange[];
}

interface StyledWord {
  text: string;
  bold: boolean;
  italic: boolean;
  sourceStart: number;
}

function parseInlineRuns(text: string, sourceStart = 0): InlineRun[] {
  const runs: InlineRun[] = [];
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|(?<!\w)_[^_]+_(?!\w))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  const push = (
    chunk: string,
    bold: boolean,
    italic: boolean,
    start: number,
  ) => {
    if (chunk) runs.push({ text: chunk, bold, italic, sourceStart: start });
  };

  while ((match = pattern.exec(text)) !== null) {
    push(
      text.slice(lastIndex, match.index),
      false,
      false,
      sourceStart + lastIndex,
    );
    const token = match[0]!;
    if (token.startsWith("**")) {
      push(token.slice(2, -2), true, false, sourceStart + match.index + 2);
    } else if (token.startsWith("_")) {
      push(token.slice(1, -1), false, true, sourceStart + match.index + 1);
    } else {
      push(token.slice(1, -1), false, true, sourceStart + match.index + 1);
    }
    lastIndex = match.index + token.length;
  }

  push(text.slice(lastIndex), false, false, sourceStart + lastIndex);
  return runs;
}

function wrapRuns(runs: InlineRun[], maxChars: number): InlineRun[][] {
  const words: StyledWord[] = [];

  for (const run of runs) {
    let offset = 0;
    for (const token of run.text.split(/(\s+)/)) {
      if (!token) continue;
      if (/^\s+$/.test(token)) {
        const last = words[words.length - 1];
        if (last) last.text += " ";
      } else {
        words.push({
          text: token,
          bold: run.bold,
          italic: run.italic,
          sourceStart: run.sourceStart + offset,
        });
      }
      offset += token.length;
    }
  }

  const lines: StyledWord[][] = [];
  let current: StyledWord[] = [];
  let length = 0;

  for (const word of words) {
    const wordLength = word.text.trimEnd().length;
    if (current.length > 0 && length + 1 + wordLength > maxChars) {
      lines.push(current);
      current = [];
      length = 0;
    }
    current.push(word);
    length += (current.length > 1 ? 1 : 0) + wordLength;
  }
  if (current.length > 0) lines.push(current);

  return lines.map((line) => {
    const merged: InlineRun[] = [];
    for (const word of line) {
      const previous = merged[merged.length - 1];
      if (
        previous &&
        previous.bold === word.bold &&
        previous.italic === word.italic
      ) {
        previous.text += word.text;
      } else {
        merged.push({ ...word });
      }
    }
    const last = merged[merged.length - 1];
    if (last) last.text = last.text.trimEnd();
    return merged;
  });
}

function styleWords(
  words: StyledWord[],
  spans: ReviewSpan[],
  base: ReviewStyle | undefined,
): StyledSegment[] {
  const segments: StyledSegment[] = [];

  const push = (segment: StyledSegment) => {
    if (!segment.text) return;
    const previous = segments[segments.length - 1];
    if (
      previous &&
      previous.bold === segment.bold &&
      previous.italic === segment.italic &&
      previous.color === segment.color &&
      previous.highlight === segment.highlight &&
      previous.underline === segment.underline
    ) {
      previous.text += segment.text;
    } else {
      segments.push(segment);
    }
  };

  for (const word of words) {
    const start = word.sourceStart;
    const end = start + word.text.length;
    const boundaries = new Set<number>([start, end]);

    for (const span of spans) {
      if (span.end <= start || span.start >= end) continue;
      boundaries.add(Math.max(start, span.start));
      boundaries.add(Math.min(end, span.end));
    }

    const points = [...boundaries].sort((a, b) => a - b);

    for (let index = 0; index < points.length - 1; index += 1) {
      const from = points[index]!;
      const to = points[index + 1]!;
      if (to <= from) continue;
      const effective = effectiveReviewStyle(
        base,
        spanStyleAt(spans, (from + to) / 2),
      );
      push({
        text: word.text.slice(from - start, to - start),
        bold: word.bold,
        italic: word.italic,
        color: effective.color,
        highlight: effective.highlight,
        underline: effective.underline,
      });
    }
  }

  return segments;
}

function layoutParagraph(
  paragraph: string,
  maxChars: number,
  quote: boolean,
  sourceStart: number,
  spans: ReviewSpan[],
  base: ReviewStyle | undefined,
): LaidOutLine[] {
  const trimmed = paragraph.trimEnd();
  if (!trimmed.trim()) {
    return [{ runs: [], blank: true }];
  }

  const leading = paragraph.length - paragraph.trimStart().length;
  let body = trimmed.trimStart();
  let bodyStart = sourceStart + leading;
  let bullet = false;

  if (/^[-•]\s+/.test(body)) {
    bullet = true;
    const consumed = body.match(/^[-•]\s+/)![0].length;
    body = body.slice(consumed);
    bodyStart += consumed;
  }

  const prefix = bullet ? "•  " : "";
  const wrapped = wrapRuns(
    parseInlineRuns(body, bodyStart),
    Math.max(8, maxChars - prefix.length),
  );

  if (wrapped.length === 0) {
    return [{ runs: [], blank: true }];
  }

  return wrapped.map((words, index) => ({
    runs: styleWords(words, spans, base),
    prefix: index === 0 ? prefix : bullet ? "   " : "",
    quote,
    lastOfParagraph: index === wrapped.length - 1,
  }));
}

function layoutText(
  content: string,
  maxChars: number,
  maxLines: number | undefined,
  spans: ReviewSpan[],
  base: ReviewStyle | undefined,
): LaidOutText {
  const blocks = parseReviewBlocksWithStarts(content);
  const lines: LaidOutLine[] = [];
  const quoteRanges: QuoteRange[] = [];

  blocks.forEach((block, index) => {
    if (index > 0) lines.push({ runs: [], blank: true });

    const quote = block.type === "quote";
    const blockStart = lines.length;
    const blockChars = quote ? Math.max(8, maxChars - 3) : maxChars;

    block.lines.forEach((line, lineIndex) => {
      lines.push(
        ...layoutParagraph(
          line,
          blockChars,
          quote,
          block.lineStarts?.[lineIndex] ?? 0,
          spans,
          base,
        ),
      );
    });

    if (quote && lines.length > blockStart) {
      quoteRanges.push({ start: blockStart, end: lines.length - 1 });
    }
  });

  if (maxLines && lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    const last = kept[maxLines - 1];
    const finalRun = last?.runs[last.runs.length - 1];
    if (last && finalRun) {
      finalRun.text = `${finalRun.text.replace(/[.,;:!?]?$/, "")}…`;
    } else if (last) {
      last.runs = [{ text: "…", bold: false, italic: false }];
    }

    return {
      lines: kept,
      quoteRanges: quoteRanges
        .filter((range) => range.start < kept.length)
        .map((range) => ({
          start: range.start,
          end: Math.min(range.end, kept.length - 1),
        })),
    };
  }

  return { lines, quoteRanges };
}

function renderPosterPlaceholder(element: StoryElement): string {
  const { width, height } = element.rect;
  const frame = `
    <rect width="${width}" height="${height}" fill="#14161A" />
    <rect x="1" y="1" width="${width - 2}" height="${height - 2}" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="2" />
  `;
  if (element.content) return frame;
  const title =
    typeof element.metadata?.movieTitle === "string"
      ? element.metadata.movieTitle
      : "Poster unavailable";
  const year =
    typeof element.metadata?.releaseYear === "number"
      ? String(element.metadata.releaseYear)
      : "";
  const director =
    typeof element.metadata?.director === "string"
      ? element.metadata.director
      : "";
  const titleSize = Math.max(24, Math.min(42, Math.floor(width / 14)));
  const metaSize = Math.max(13, Math.min(20, Math.floor(width / 30)));

  return `
    ${frame}
    <text x="${width / 2}" y="${height / 2 - titleSize}" text-anchor="middle" fill="#F2EFE8" opacity="0.9" font-family="&quot;Cormorant Garamond&quot;, Georgia, serif" font-size="${titleSize}" font-weight="600">${escapeXml(title)}</text>
    <text x="${width / 2}" y="${height / 2 + metaSize}" text-anchor="middle" fill="#8F939C" font-family="&quot;JetBrains Mono&quot;, monospace" font-size="${metaSize}" letter-spacing="0.16em">${escapeXml(
      [year, director].filter(Boolean).join(" • "),
    )}</text>
    <text x="${width / 2}" y="${height - metaSize * 2}" text-anchor="middle" fill="#8F939C" opacity="0.7" font-family="&quot;JetBrains Mono&quot;, monospace" font-size="${metaSize}" letter-spacing="0.18em">POSTER UNAVAILABLE</text>
  `;
}

function renderBackdrop(element: StoryElement): string {
  const { x, y, width, height } = element.rect;
  const fallbackFill = element.style.fill || "none";
  const overlay = element.metadata?.scrim ?? "bottom";
  const bottomScrim =
    overlay === "bottom" || overlay === "both"
      ? `<rect width="${width}" height="${height}" fill="url(#backdrop-scrim-${element.id})" />`
      : "";
  const topScrim =
    overlay === "top" || overlay === "both"
      ? `<rect width="${width}" height="${height}" fill="url(#backdrop-scrim-top-${element.id})" />`
      : "";
  const image = element.content
    ? `<image href="${escapeXml(element.content)}" width="${width}" height="${height}" preserveAspectRatio="xMidYMid slice" />`
    : "";
  const dim = numberMetadata(element, "dim");
  const dimRect =
    dim && dim > 0
      ? `<rect width="${width}" height="${height}" fill="#000000" opacity="${dim}" />`
      : "";

  return `
    <g id="${element.id}" transform="translate(${x}, ${y})">
      <rect width="${width}" height="${height}" fill="${fallbackFill}" />
      ${image}
      ${dimRect}
      ${topScrim}
      ${bottomScrim}
    </g>
  `;
}

function renderAvatar(element: StoryElement): string {
  const { x, y, width, height } = element.rect;
  const radius = Math.min(width, height) / 2;
  const fill = element.style.fill || "#17191D";
  const initial =
    typeof element.metadata?.initial === "string"
      ? element.metadata.initial
      : "";
  const initialColor =
    typeof element.metadata?.initialColor === "string"
      ? element.metadata.initialColor
      : "#F2EFE8";
  const fontSize = Math.max(9, Math.round(height * 0.44));
  const borderColor = element.style.stroke || "rgba(255,255,255,0.28)";
  const borderWidth = numberMetadata(element, "borderWidth") ?? 1.5;
  const clipId = `avatar-clip-${element.id}`;

  return `
    <g id="${element.id}" transform="translate(${x}, ${y})">
      <defs>
        <clipPath id="${clipId}">
          <circle cx="${width / 2}" cy="${height / 2}" r="${radius}" />
        </clipPath>
      </defs>
      <circle cx="${width / 2}" cy="${height / 2}" r="${radius}" fill="${fill}" />
      <text x="${width / 2}" y="${height / 2}" text-anchor="middle" dominant-baseline="central" fill="${initialColor}" font-family="&quot;JetBrains Mono&quot;, monospace" font-size="${fontSize}" font-weight="600">${escapeXml(initial)}</text>
      ${
        element.content
          ? `<image href="${escapeXml(element.content)}" width="${width}" height="${height}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})" />`
          : ""
      }
      <circle cx="${width / 2}" cy="${height / 2}" r="${Math.max(1, radius - borderWidth / 2)}" fill="none" stroke="${borderColor}" stroke-width="${borderWidth}" />
    </g>
  `;
}

function renderText(
  element: StoryElement,
  options: SvgRenderOptions = {},
): string {
  const { x, y, width, height } = element.rect;
  const style = element.style;
  const fill = style.fill || "#F2EFE8";
  const spans = style.spans ?? [];
  const base: ReviewStyle = {
    ...(style.fill ? { color: style.fill } : {}),
    ...(style.highlightColor ? { highlight: style.highlightColor } : {}),
    ...(style.textDecoration === "underline" ? { underline: true } : {}),
  };
  const authoredFontSize = style.fontSize || 32;
  const fontWeight = style.fontWeight || "normal";
  const fontStyle = style.fontStyle || "normal";
  const letterSpacing = style.letterSpacing || "normal";
  const opacity = style.opacity ?? 1;
  const fontFamily = style.fontFamily || '"Inter", sans-serif';
  const configuredMaxChars = numberMetadata(element, "maxCharsPerLine");
  const maxLines = numberMetadata(element, "maxLines");
  const lineHeightRatio = numberMetadata(element, "lineHeightRatio");
  const absoluteLineHeight = numberMetadata(element, "lineHeight");
  const autoFit = element.metadata?.autoFit === true;
  const rawContent = element.content || "";
  const content =
    element.metadata?.uppercase === true
      ? rawContent.toUpperCase()
      : rawContent;

  const lineHeightFor = (size: number) =>
    lineHeightRatio !== undefined
      ? size * lineHeightRatio
      : (absoluteLineHeight ?? size * 1.25);
  const charWidthFactor =
    reviewFontForFamily(fontFamily)?.charWidthFactor ?? 0.52;
  const charsFor = (size: number) =>
    configuredMaxChars ??
    Math.max(16, Math.floor(width / (size * charWidthFactor)));

  let fontSize = authoredFontSize;
  let lineHeight = lineHeightFor(fontSize);
  let layout = layoutText(content, charsFor(fontSize), maxLines, spans, base);

  if (autoFit) {
    const fits = () =>
      layout.lines.length === 0 ||
      (layout.lines.length - 1) * lineHeight + fontSize <= height;
    const floor = Math.max(14, Math.round(authoredFontSize * 0.55));

    while (!fits() && fontSize > floor) {
      fontSize = Math.max(floor, fontSize - 2);
      lineHeight = lineHeightFor(fontSize);
      layout = layoutText(content, charsFor(fontSize), maxLines, spans, base);
    }

    if (!fits()) {
      const availableLines = Math.max(
        1,
        Math.floor((height - fontSize) / lineHeight) + 1,
      );
      layout = layoutText(
        content,
        charsFor(fontSize),
        availableLines,
        spans,
        base,
      );
    }
  }

  const align = style.textAlign ?? "left";
  const isJustify = align === "justify";
  const anchor =
    align === "center" ? "middle" : align === "right" ? "end" : "start";
  const quoteIndent = Math.round(fontSize * 0.9);
  const lineX = (quote: boolean) => {
    const indent = quote ? quoteIndent : 0;
    if (align === "center") return x + indent + (width - indent) / 2;
    if (align === "right") return x + width;
    return x + indent;
  };
  const lineStretch = (line: LaidOutLine) => {
    if (!isJustify || line.blank || line.lastOfParagraph) return "";
    const available = width - (line.quote === true ? quoteIndent : 0);
    if (available <= 0) return "";
    return ` textLength="${available}" lengthAdjust="spacing"`;
  };

  const ruleWidth = Math.max(1, Math.round(fontSize * 0.06));
  let rules = "";
  layout.quoteRanges.forEach((range, index) => {
    const top = y + range.start * lineHeight + fontSize * 0.12;
    const ruleHeight = (range.end - range.start) * lineHeight + fontSize;
    rules += `<rect id="${element.id}-quote-rule-${index}" x="${x + 2}" y="${top}" width="${ruleWidth}" height="${ruleHeight}" fill="${fill}" opacity="0.35" />`;
  });

  const measureRun = (
    text: string,
    run?: { bold?: boolean; italic?: boolean },
  ) => {
    if (options.measureText) {
      return options.measureText({
        text,
        fontFamily,
        fontSize,
        fontWeight: run?.bold ? "700" : fontWeight,
        fontStyle: run?.italic ? "italic" : fontStyle,
        letterSpacing,
      });
    }
    return text.length * fontSize * charWidthFactor;
  };

  const runsForLine = (line: LaidOutLine): StyledSegment[] => {
    const runs: StyledSegment[] = [];
    if (line.prefix) {
      runs.push({
        text: line.prefix,
        bold: false,
        italic: line.quote === true,
        color: base.color,
        highlight: base.highlight,
        underline: base.underline,
      });
    }
    for (const run of line.runs) {
      runs.push({ ...run, italic: run.italic || line.quote === true });
    }
    return runs;
  };

  let highlights = "";
  layout.lines.forEach((line, index) => {
    if (line.blank) return;
    const indent = line.quote === true ? quoteIndent : 0;
    const available = width - indent;
    const startX = lineX(line.quote === true);
    const runs = runsForLine(line);
    const widths = runs.map((run) => measureRun(run.text, run));
    const natural = widths.reduce((sum, value) => sum + value, 0);
    const justified = isJustify && !line.lastOfParagraph;
    const ratio = justified && natural > 0 ? available / natural : 1;
    const bandHeight = Math.round(fontSize * 1.15);
    const baseline = y + fontSize + index * lineHeight;
    const totalWidth = natural * ratio;
    const lineLeft =
      align === "center"
        ? startX - totalWidth / 2
        : align === "right"
          ? startX - totalWidth
          : startX;

    let cursor = 0;
    runs.forEach((run, runIndex) => {
      const runWidth = widths[runIndex]! * ratio;
      if (run.highlight && runWidth > 0) {
        highlights += `<rect x="${Math.round(lineLeft + cursor)}" y="${Math.round(
          baseline - fontSize * 0.92,
        )}" width="${Math.round(runWidth)}" height="${bandHeight}" rx="4" fill="${escapeXml(
          run.highlight,
        )}" />`;
      }
      cursor += runWidth;
    });
  });

  let svg = `${rules}${highlights}
    <text
      id="${element.id}"
      x="${lineX(layout.lines[0]?.quote === true)}"
      y="${y + fontSize}"
      text-anchor="${anchor}"
      fill="${fill}"
      opacity="${opacity}"
      font-family="${escapeXml(fontFamily)}"
      font-size="${fontSize}"
      font-weight="${fontWeight}"
      font-style="${fontStyle}"
      letter-spacing="${letterSpacing}"
    >
  `;

  layout.lines.forEach((line, idx) => {
    if (line.blank) {
      svg += `<tspan x="${lineX(false)}" dy="${
        idx === 0 ? 0 : lineHeight
      }" xml:space="preserve"> </tspan>`;
      return;
    }

    const runs = runsForLine(line);
    const plainRun = runs.length === 1 ? runs[0]! : null;
    const plain =
      plainRun &&
      !plainRun.bold &&
      !plainRun.italic &&
      !plainRun.color &&
      !plainRun.underline
        ? plainRun.text
        : null;
    const tspans = runs
      .map((run) => {
        const attrs = `${run.bold ? ' font-weight="700"' : ""}${
          run.italic ? ' font-style="italic"' : ""
        }${run.color ? ` fill="${escapeXml(run.color)}"` : ""}${
          run.underline ? ' text-decoration="underline"' : ""
        }`;
        const preserve = /^\s|\s$/.test(run.text)
          ? ' xml:space="preserve"'
          : "";
        return `<tspan${attrs}${preserve}>${escapeXml(run.text)}</tspan>`;
      })
      .join("");

    svg += `<tspan x="${lineX(line.quote === true)}" dy="${
      idx === 0 ? 0 : lineHeight
    }"${lineStretch(line)}>${plain !== null ? escapeXml(plain) : tspans}</tspan>`;
  });

  svg += `</text>`;
  return svg;
}

function renderShape(element: StoryElement): string {
  const { x, y, width, height } = element.rect;
  const radius = element.style.borderRadius ?? 0;
  const fill = element.style.fill || "none";
  const stroke = element.style.stroke;
  const strokeWidth = element.style.strokeWidth;
  const opacity = element.style.opacity ?? 1;

  return `<rect id="${element.id}" x="${x}" y="${y}" width="${width}" height="${height}" rx="${radius}" ry="${radius}" fill="${fill}"${stroke ? ` stroke="${stroke}"` : ""}${strokeWidth ? ` stroke-width="${strokeWidth}"` : ""} opacity="${opacity}" />`;
}

export function renderStoryDocumentToSvg(
  doc: StoryDocument,
  options: SvgRenderOptions = {},
): string {
  const { width, height, backgroundColor, backgroundGradient } = doc.canvas;
  const renderMode = options.renderMode ?? "complete";
  const transparent =
    options.transparentBackground === true || renderMode === "poster-only";
  const crop = options.crop;
  const outputWidth = Math.round(crop?.width ?? width);
  const outputHeight = Math.round(crop?.height ?? height);
  const viewBox = crop
    ? `${Math.round(crop.x)} ${Math.round(crop.y)} ${outputWidth} ${outputHeight}`
    : `0 0 ${width} ${height}`;

  const elements = doc.elements.filter((element) => {
    if (renderMode === "background") return element.type !== "poster";
    if (renderMode === "poster-only") return element.type === "poster";
    return true;
  });

  let defs = `
    <defs>
      <filter id="story-shadow" x="-20%" y="-20%" width="150%" height="150%">
        <feDropShadow dx="0" dy="24" stdDeviation="30" flood-color="#000000" flood-opacity="0.65" />
      </filter>

      <filter id="film-grain">
        <feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="3" result="noise" />
        <feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0.05 0" />
        <feComposite operator="in" in2="SourceGraphic" />
      </filter>
  `;

  if (options.fontFaceCss) {
    defs += `<style type="text/css">${options.fontFaceCss}</style>`;
  }

  for (const el of elements) {
    if (el.type === "poster") {
      const radius = el.style.borderRadius ?? 16;
      defs += `
        <clipPath id="poster-clip-${el.id}">
          <rect x="0" y="0" width="${el.rect.width}" height="${el.rect.height}" rx="${radius}" ry="${radius}" />
        </clipPath>
      `;
    }

    if (el.type === "backdrop") {
      const scrim = el.metadata?.scrim ?? "bottom";

      if (scrim === "bottom" || scrim === "both") {
        defs += `
        <linearGradient id="backdrop-scrim-${el.id}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#000000" stop-opacity="0.08" />
          <stop offset="58%" stop-color="#000000" stop-opacity="0.28" />
          <stop offset="100%" stop-color="#000000" stop-opacity="0.86" />
        </linearGradient>
      `;
      }

      if (scrim === "top" || scrim === "both") {
        defs += `
        <linearGradient id="backdrop-scrim-top-${el.id}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#000000" stop-opacity="0.72" />
          <stop offset="42%" stop-color="#000000" stop-opacity="0.18" />
          <stop offset="100%" stop-color="#000000" stop-opacity="0" />
        </linearGradient>
      `;
      }
    }
  }

  let bgFill = backgroundColor;
  if (backgroundGradient && backgroundGradient.includes("linear-gradient")) {
    defs += `
      <linearGradient id="canvas-gradient" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${backgroundColor}" />
        <stop offset="100%" stop-color="#0A0A0C" />
      </linearGradient>
    `;
    bgFill = "url(#canvas-gradient)";
  }

  defs += `</defs>`;

  let elementsSvg = "";

  for (const el of elements) {
    const { x, y, width: elW, height: elH } = el.rect;

    switch (el.type) {
      case "poster": {
        const radius = el.style.borderRadius ?? 16;
        const borderless = el.metadata?.borderless === true;
        const filter =
          renderMode === "poster-only" || borderless
            ? ""
            : `filter="url(#story-shadow)"`;
        const preserveAspectRatio =
          el.style.fit === "contain" ? "xMidYMid meet" : "xMidYMid slice";
        elementsSvg += `
          <g id="${el.id}" transform="translate(${x}, ${y})" ${filter}>
            <g clip-path="url(#poster-clip-${el.id})">
              ${renderPosterPlaceholder(el)}
              ${el.content ? `<image href="${escapeXml(el.content)}" width="${elW}" height="${elH}" preserveAspectRatio="${preserveAspectRatio}" />` : ""}
            </g>
            ${
              borderless
                ? ""
                : `<rect width="${elW}" height="${elH}" rx="${radius}" ry="${radius}" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="2" />`
            }
          </g>
        `;
        break;
      }

      case "backdrop": {
        elementsSvg += renderBackdrop(el);
        break;
      }

      case "shape": {
        elementsSvg += renderShape(el);
        break;
      }

      case "avatar": {
        elementsSvg += renderAvatar(el);
        break;
      }

      case "rating_stars": {
        elementsSvg += renderStars(el);
        break;
      }

      case "text":
      case "date_badge": {
        elementsSvg += renderText(el, options);
        break;
      }
    }
  }

  let safeZonesSvg = "";
  if (options.showSafeZones && renderMode !== "poster-only") {
    const zones = doc.canvas.safeZones;
    safeZonesSvg = `
      <rect x="0" y="0" width="${width}" height="${zones.top}" fill="rgba(255, 60, 60, 0.12)" />
      <line x1="0" y1="${zones.top}" x2="${width}" y2="${zones.top}" stroke="rgba(255, 60, 60, 0.4)" stroke-dasharray="8 8" />
      <text x="20" y="${zones.top - 10}" fill="rgba(255, 120, 120, 0.8)" font-family="monospace" font-size="20">INSTAGRAM SAFE ZONE (TOP ${zones.top}PX)</text>

      <rect x="0" y="${height - zones.bottom}" width="${width}" height="${zones.bottom}" fill="rgba(255, 60, 60, 0.12)" />
      <line x1="0" y1="${height - zones.bottom}" x2="${width}" y2="${height - zones.bottom}" stroke="rgba(255, 60, 60, 0.4)" stroke-dasharray="8 8" />
      <text x="20" y="${height - zones.bottom - 10}" fill="rgba(255, 120, 120, 0.8)" font-family="monospace" font-size="20">INSTAGRAM SAFE ZONE (BOTTOM ${zones.bottom}PX)</text>
    `;
  }

  const backgroundSvg = transparent
    ? ""
    : `<rect width="${width}" height="${height}" fill="${bgFill}" />`;
  const grainSvg =
    renderMode === "poster-only" || transparent
      ? ""
      : `<rect width="${width}" height="${height}" fill="#FFFFFF" filter="url(#film-grain)" pointer-events="none" />`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg
  xmlns="http://www.w3.org/2000/svg"
  viewBox="${viewBox}"
  width="${outputWidth}"
  height="${outputHeight}"
>
  ${defs}
  ${backgroundSvg}
  ${elementsSvg}
  ${grainSvg}
  ${safeZonesSvg}
</svg>`;
}
