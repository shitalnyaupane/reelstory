export type ReviewBlockType = "quote" | "normal";

export interface ReviewBlock {
  type: ReviewBlockType;
  lines: string[];
  lineStarts?: number[];
}

export interface ReviewSelection {
  start: number;
  end: number;
}

export interface ToggleQuoteResult {
  markdown: string;
  selection: ReviewSelection;
}

const QUOTE_PREFIX = /^(\s*)>\s?/;

function normalizeNewlines(markdown: string): string {
  return markdown.replace(/\r\n?/g, "\n");
}

export function parseReviewBlocks(markdown: string): ReviewBlock[] {
  return parseReviewBlocksWithStarts(markdown).map((block) => ({
    type: block.type,
    lines: block.lines,
  }));
}

export function parseReviewBlocksWithStarts(markdown: string): ReviewBlock[] {
  const blocks: ReviewBlock[] = [];
  let current: ReviewBlock | null = null;

  const flush = () => {
    if (!current) return;
    const lines = [...current.lines];
    const starts = [...(current.lineStarts ?? [])];
    while (lines.length > 0 && lines[0]!.trim() === "") {
      lines.shift();
      starts.shift();
    }
    while (lines.length > 0 && lines[lines.length - 1]!.trim() === "") {
      lines.pop();
      starts.pop();
    }
    if (lines.length > 0) {
      blocks.push({ type: current.type, lines, lineStarts: starts });
    }
    current = null;
  };

  let offset = 0;
  for (const line of normalizeNewlines(markdown).split("\n")) {
    const lineStart = offset;
    offset += line.length + 1;

    if (line.trim() === "") {
      flush();
      continue;
    }

    const match = line.match(QUOTE_PREFIX);
    const type: ReviewBlockType = match ? "quote" : "normal";
    const body = match ? line.slice(match[0].length) : line;

    if (current && current.type !== type) flush();
    if (!current) current = { type, lines: [], lineStarts: [] };
    current.lines.push(body);
    current.lineStarts!.push(lineStart + (match ? match[0].length : 0));
  }

  flush();
  return blocks;
}

export function serializeReviewBlocks(blocks: ReviewBlock[]): string {
  return blocks
    .filter((block) => block.lines.length > 0)
    .map((block) =>
      block.lines
        .map((line) =>
          block.type === "quote" ? (line ? `> ${line}` : ">") : line,
        )
        .join("\n"),
    )
    .join("\n\n");
}

interface TextLine {
  start: number;
  end: number;
  text: string;
}

interface Paragraph {
  lines: TextLine[];
}

interface TextEdit {
  from: number;
  to: number;
  replacement: string;
}

function splitLines(text: string): TextLine[] {
  const lines: TextLine[] = [];
  let start = 0;

  for (let index = 0; index <= text.length; index++) {
    if (index === text.length || text[index] === "\n") {
      lines.push({ start, end: index, text: text.slice(start, index) });
      start = index + 1;
    }
  }

  return lines;
}

function groupParagraphs(lines: TextLine[]): Paragraph[] {
  const paragraphs: Paragraph[] = [];
  let current: Paragraph | null = null;

  for (const line of lines) {
    if (line.text.trim() === "") {
      current = null;
      continue;
    }
    if (!current) {
      current = { lines: [] };
      paragraphs.push(current);
    }
    current.lines.push(line);
  }

  return paragraphs;
}

function paragraphBounds(paragraph: Paragraph): { start: number; end: number } {
  const first = paragraph.lines[0]!;
  const last = paragraph.lines[paragraph.lines.length - 1]!;
  return { start: first.start, end: last.end };
}

function paragraphQuoted(paragraph: Paragraph): boolean {
  return paragraph.lines.every((line) => QUOTE_PREFIX.test(line.text));
}

function touchedParagraphs(
  paragraphs: Paragraph[],
  selection: ReviewSelection,
): Paragraph[] {
  const { start, end } = selection;

  return paragraphs.filter((paragraph) => {
    const bounds = paragraphBounds(paragraph);
    if (start === end) {
      return start >= bounds.start && start <= bounds.end;
    }
    return bounds.start < end && bounds.end >= start;
  });
}

export function toggleQuoteBlocks(
  markdown: string,
  selection: ReviewSelection,
): ToggleQuoteResult {
  const paragraphs = groupParagraphs(splitLines(markdown));
  const touched = touchedParagraphs(paragraphs, selection);

  if (touched.length === 0) {
    return { markdown, selection };
  }

  const shouldQuote = !touched.every(paragraphQuoted);
  const edits: TextEdit[] = [];

  for (const paragraph of touched) {
    for (const line of paragraph.lines) {
      const match = line.text.match(QUOTE_PREFIX);

      if (shouldQuote && !match) {
        const indent = line.text.match(/^\s*/)?.[0].length ?? 0;
        const at = line.start + indent;
        edits.push({ from: at, to: at, replacement: "> " });
      } else if (!shouldQuote && match) {
        const at = line.start + match[1]!.length;
        edits.push({
          from: at,
          to: at + match[0].length - match[1]!.length,
          replacement: "",
        });
      }
    }
  }

  if (edits.length === 0) {
    return { markdown, selection };
  }

  const sorted = [...edits].sort((a, b) => a.from - b.from);
  let nextMarkdown = markdown;
  for (const edit of [...sorted].reverse()) {
    nextMarkdown = `${nextMarkdown.slice(0, edit.from)}${edit.replacement}${nextMarkdown.slice(edit.to)}`;
  }

  const mapOffset = (position: number): number => {
    let shift = 0;

    for (const edit of sorted) {
      if (edit.from === edit.to) {
        if (position >= edit.from) shift += edit.replacement.length;
        continue;
      }

      if (position >= edit.to) {
        shift -= edit.to - edit.from - edit.replacement.length;
      } else if (position > edit.from) {
        return edit.from + shift + edit.replacement.length;
      } else {
        break;
      }
    }

    return position + shift;
  };

  return {
    markdown: nextMarkdown,
    selection: {
      start: mapOffset(selection.start),
      end: mapOffset(selection.end),
    },
  };
}

export function isQuoteBlockActive(markdown: string, cursor: number): boolean {
  const paragraph = groupParagraphs(splitLines(markdown)).find((item) => {
    const bounds = paragraphBounds(item);
    return cursor >= bounds.start && cursor <= bounds.end;
  });

  return paragraph ? paragraphQuoted(paragraph) : false;
}
