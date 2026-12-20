'use client';

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Ban,
  Bold,
  Highlighter,
  Italic,
  List,
  Palette,
  Quote,
  Underline,
} from 'lucide-react';
import { FontPicker } from '@/components/FontPicker';
import {
  adjustSpansForEdit,
  applySpanStyle,
  autoContrastTextColor,
  clearSpanStyle,
  effectiveReviewStyle,
  isQuoteBlockActive,
  spanStyleAt,
  spanStyleForRange,
  toggleQuoteBlocks,
  type ReviewSpan,
  type ReviewStyle,
} from '@reelstory/validation';
import { extractDominantColors } from '@/lib/poster-colors';

interface ReviewComposerProps {
  id: string;
  value: string;
  style: ReviewStyle;
  onChange: (value: string) => void;
  onStyleChange: (style: ReviewStyle) => void;
  posterUrl?: string | null;
  paletteText?: string;
  paletteAccent?: string;
}

const alignOptions = [
  { id: 'left', label: 'Align left', Icon: AlignLeft },
  { id: 'center', label: 'Align center', Icon: AlignCenter },
  { id: 'right', label: 'Align right', Icon: AlignRight },
  { id: 'justify', label: 'Justify', Icon: AlignJustify },
] as const;

const FIXED_COLORS = [
  '#FFFFFF',
  '#000000',
  '#F5D547',
  '#F08A3C',
  '#E5484D',
  '#F06FA8',
  '#9B6DFF',
  '#4C8DFF',
  '#2AB7A9',
  '#3BA55D',
];

const NAMED_COLORS: { name: string; hex: string }[] = [
  { name: 'White', hex: '#FFFFFF' },
  { name: 'Black', hex: '#000000' },
  { name: 'Yellow', hex: '#F5D547' },
  { name: 'Orange', hex: '#F08A3C' },
  { name: 'Red', hex: '#E5484D' },
  { name: 'Pink', hex: '#F06FA8' },
  { name: 'Purple', hex: '#9B6DFF' },
  { name: 'Blue', hex: '#4C8DFF' },
  { name: 'Teal', hex: '#2AB7A9' },
  { name: 'Green', hex: '#3BA55D' },
  { name: 'Grey', hex: '#8A8F98' },
  { name: 'Slate', hex: '#465765' },
];

function parseHex(hex: string): [number, number, number] | null {
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return null;
  const raw = match[1]!;
  const full =
    raw.length === 3
      ? raw
          .split('')
          .map((char) => char + char)
          .join('')
      : raw;
  return [
    Number.parseInt(full.slice(0, 2), 16),
    Number.parseInt(full.slice(2, 4), 16),
    Number.parseInt(full.slice(4, 6), 16),
  ];
}

function colorName(hex: string): string {
  const rgb = parseHex(hex);
  if (!rgb) return hex;
  let best = NAMED_COLORS[0]!;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const candidate of NAMED_COLORS) {
    const other = parseHex(candidate.hex)!;
    const distance =
      (rgb[0] - other[0]) ** 2 +
      (rgb[1] - other[1]) ** 2 +
      (rgb[2] - other[2]) ** 2;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = candidate;
    }
  }
  return best.name;
}

function normalizedHex(hex: string): string {
  const rgb = parseHex(hex);
  if (!rgb) return hex.toUpperCase();
  return `#${rgb
    .map((channel) => channel.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()}`;
}

const posterColorCache = new Map<string, string[]>();

interface Swatch {
  key: string;
  value: string | null;
  name: string;
  kind: 'default' | 'color' | 'custom';
}

export function ReviewComposer({
  id,
  value,
  style,
  onChange,
  onStyleChange,
  posterUrl,
  paletteText,
  paletteAccent,
}: ReviewComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const colorInputRef = useRef<HTMLInputElement>(null);
  const selectionRef = useRef({ start: 0, end: 0 });
  const swatchRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const [selection, setSelection] = useState({ start: 0, end: 0 });
  const [stripOpen, setStripOpen] = useState(false);
  const [mode, setMode] = useState<'text' | 'highlight'>('text');
  const [posterColors, setPosterColors] = useState<string[]>([]);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [focusIndex, setFocusIndex] = useState(0);
  const [metrics, setMetrics] = useState({ width: 0, height: 0 });

  const spans = style.spans ?? [];
  const range = selection;
  const hasSelection = range.end > range.start;

  const rememberSelection = (start: number, end: number) => {
    selectionRef.current = { start, end };
    setSelection({ start, end });
  };

  useEffect(() => {
    if (!stripOpen || !posterUrl) return;
    const cached = posterColorCache.get(posterUrl);
    if (cached) {
      setPosterColors(cached);
      return;
    }

    let cancelled = false;
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      try {
        const size = 64;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        if (!context) throw new Error('No canvas context');
        context.drawImage(image, 0, 0, size, size);
        const data = context.getImageData(0, 0, size, size).data;
        const colors = extractDominantColors(data, 6);
        posterColorCache.set(posterUrl, colors);
        if (!cancelled) setPosterColors(colors);
      } catch {
        posterColorCache.set(posterUrl, []);
        if (!cancelled) setPosterColors([]);
      }
    };
    image.onerror = () => {
      if (!cancelled) setPosterColors([]);
    };
    image.src = posterUrl;

    return () => {
      cancelled = true;
    };
  }, [stripOpen, posterUrl]);

  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const update = () => {
      setMetrics({ width: textarea.clientWidth, height: textarea.clientHeight });
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(textarea);
    window.addEventListener('resize', update);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
    };
  }, []);

  useEffect(() => {
    const overlay = overlayRef.current;
    const textarea = textareaRef.current;
    if (overlay && textarea) overlay.scrollTop = textarea.scrollTop;
  }, [value, metrics.height]);

  const focusSelection = (start: number, end: number) => {
    requestAnimationFrame(() => {
      const textarea = textareaRef.current;
      if (!textarea) return;
      textarea.focus();
      textarea.setSelectionRange(start, end);
    });
  };

  const restoreSelection = () => {
    focusSelection(selectionRef.current.start, selectionRef.current.end);
  };

  const wrapSelection = (marker: string, placeholder: string) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = value.slice(start, end) || placeholder;
    const next = `${value.slice(0, start)}${marker}${selected}${marker}${value.slice(end)}`;

    onChange(next);
    focusSelection(start + marker.length, start + marker.length + selected.length);
  };

  const toggleQuote = () => {
    const result = toggleQuoteBlocks(value, selectionRef.current);
    onChange(result.markdown);
    rememberSelection(result.selection.start, result.selection.end);
    focusSelection(result.selection.start, result.selection.end);
  };

  const prefixLines = (prefix: string) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    const block = value.slice(lineStart, end);
    const nextBlock = block
      .split('\n')
      .map((line) =>
        line.startsWith(prefix) ? line.slice(prefix.length) : `${prefix}${line}`
      )
      .join('\n');
    const next = `${value.slice(0, lineStart)}${nextBlock}${value.slice(end)}`;

    onChange(next);
    focusSelection(lineStart, lineStart + nextBlock.length);
  };

  const handleTextChange = (next: string) => {
    const adjusted = adjustSpansForEdit(spans, value, next);
    const changed =
      adjusted.length !== spans.length ||
      adjusted.some(
        (span, index) =>
          span.start !== spans[index]!.start ||
          span.end !== spans[index]!.end ||
          span.color !== spans[index]!.color ||
          span.highlight !== spans[index]!.highlight ||
          span.underline !== spans[index]!.underline
      );
    onChange(next);
    if (changed) onStyleChange({ ...style, spans: adjusted });
  };

  const updateBase = (patch: Partial<ReviewStyle>) => {
    onStyleChange({ ...style, ...patch });
  };

  const removeBase = (property: keyof ReviewStyle) => {
    const next = { ...style };
    delete next[property];
    onStyleChange(next);
  };

  const spanQuery = hasSelection
    ? spanStyleForRange(spans, range)
    : spanStyleAt(spans, range.start);

  const queryValue = (property: 'color' | 'highlight') => {
    const valueInSpan = spanQuery[property];
    if (valueInSpan === 'mixed') return 'mixed' as const;
    return valueInSpan ?? style[property];
  };

  const modeProperty = mode === 'text' ? 'color' : 'highlight';
  const currentColor = queryValue(modeProperty);
  const underlineMixed = spanQuery.underline === 'mixed';
  const underlineActive = underlineMixed
    ? false
    : spanQuery.underline ?? style.underline ?? false;

  const swatches = useMemo(() => {
    const list: Swatch[] = [
      { key: 'default', value: null, name: 'Default (clear)', kind: 'default' },
    ];
    const seen = new Set<string>();

    const add = (hex: string, name?: string) => {
      const normalized = normalizedHex(hex);
      if (seen.has(normalized)) return;
      seen.add(normalized);
      list.push({
        key: normalized,
        value: normalized,
        name: name ?? colorName(hex),
        kind: 'color',
      });
    };

    posterColors.forEach((hex, index) =>
      add(hex, `${colorName(hex)} (poster ${index + 1})`)
    );
    if (paletteText) add(paletteText, `${colorName(paletteText)} (palette text)`);
    if (paletteAccent)
      add(paletteAccent, `${colorName(paletteAccent)} (palette accent)`);
    for (const hex of FIXED_COLORS) add(hex);

    list.push({
      key: 'custom',
      value: null,
      name: 'Custom color',
      kind: 'custom',
    });

    return list;
  }, [posterColors, paletteText, paletteAccent]);

  const isSelected = (swatch: Swatch) =>
    swatch.value !== null &&
    currentColor !== 'mixed' &&
    currentColor !== undefined &&
    normalizedHex(swatch.value) === normalizedHex(currentColor);

  const applyColor = (hex: string | null) => {
    const property = modeProperty;
    const current = queryValue(property);

    if (hex === null) {
      if (hasSelection) {
        let nextSpans = clearSpanStyle(spans, range, property);
        if (property === 'highlight' && current && current !== 'mixed') {
          const auto = autoContrastTextColor(current);
          if (queryValue('color') === auto) {
            nextSpans = clearSpanStyle(nextSpans, range, 'color');
          }
        }
        onStyleChange({ ...style, spans: nextSpans });
      } else {
        removeBase(property);
        if (property === 'highlight' && style.highlight) {
          const auto = autoContrastTextColor(style.highlight);
          if (style.color === auto) removeBase('color');
        }
      }
      restoreSelection();
      return;
    }

    const normalized = normalizedHex(hex);

    if (hasSelection) {
      const patch: Record<string, string> = { [property]: normalized };
      if (property === 'highlight' && queryValue('color') === undefined) {
        patch.color = autoContrastTextColor(normalized);
      }
      onStyleChange({
        ...style,
        spans: applySpanStyle(
          spans,
          range,
          patch as { color?: string; highlight?: string }
        ),
      });
    } else {
      const patch: Partial<ReviewStyle> = { [property]: normalized };
      if (property === 'highlight' && !style.color) {
        patch.color = autoContrastTextColor(normalized);
      }
      updateBase(patch);
    }

    restoreSelection();
  };

  const toggleUnderline = () => {
    const next = !(
      spanQuery.underline === true ||
      (spanQuery.underline === undefined && style.underline)
    );
    if (hasSelection) {
      onStyleChange({
        ...style,
        spans: applySpanStyle(spans, range, { underline: next }),
      });
    } else if (next) {
      updateBase({ underline: true });
    } else {
      removeBase('underline');
    }
    restoreSelection();
  };

  const clearFormatting = () => {
    if (hasSelection) {
      onStyleChange({ ...style, spans: clearSpanStyle(spans, range) });
      restoreSelection();
      return;
    }
    if (!confirmClearAll) {
      setConfirmClearAll(true);
      return;
    }
    const next = { ...style };
    delete next.color;
    delete next.highlight;
    delete next.underline;
    delete next.spans;
    onStyleChange(next);
    setConfirmClearAll(false);
  };

  const handleSwatchKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    const last = swatches.length - 1;
    let next = index;
    if (event.key === 'ArrowRight') next = index === last ? 0 : index + 1;
    else if (event.key === 'ArrowLeft') next = index === 0 ? last : index - 1;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = last;
    else return;
    event.preventDefault();
    setFocusIndex(next);
    swatchRefs.current[next]?.focus();
  };

  const segments = useMemo(() => {
    const boundaries = new Set<number>([
      0,
      value.length,
    ]);
    for (const span of spans) {
      boundaries.add(Math.max(0, Math.min(value.length, span.start)));
      boundaries.add(Math.max(0, Math.min(value.length, span.end)));
    }
    const points = [...boundaries].sort((a, b) => a - b);
    const result: {
      text: string;
      color?: string;
      highlight?: string;
      underline?: boolean;
    }[] = [];

    for (let index = 0; index < points.length - 1; index += 1) {
      const start = points[index]!;
      const end = points[index + 1]!;
      if (end <= start) continue;
      const effective = effectiveReviewStyle(
        style,
        spanStyleAt(spans, (start + end) / 2)
      );
      result.push({
        text: value.slice(start, end),
        color: effective.color,
        highlight: effective.highlight,
        underline: effective.underline,
      });
    }

    return result;
  }, [value, style, spans]);

  const words = value.trim() ? value.trim().split(/\s+/).length : 0;
  const characters = value.length;

  return (
    <div className="flex flex-col gap-2">
      <div
        className="flex flex-wrap items-center gap-1 rounded-sm border border-line bg-elev/40 p-1"
        onMouseDown={(event) => event.preventDefault()}
        onPointerDown={(event) => {
          if (event.pointerType === 'mouse') event.preventDefault();
        }}
      >
        <button
          type="button"
          aria-label="Bold"
          title="Bold (**text**)"
          onClick={() => wrapSelection('**', 'bold text')}
          className="flex h-9 w-9 items-center justify-center rounded-sm text-muted transition-colors hover:bg-elev hover:text-text focus-visible:outline-2 focus-visible:outline-accent"
        >
          <Bold className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Italic"
          title="Italic (*text*)"
          onClick={() => wrapSelection('*', 'italic text')}
          className="flex h-9 w-9 items-center justify-center rounded-sm text-muted transition-colors hover:bg-elev hover:text-text focus-visible:outline-2 focus-visible:outline-accent"
        >
          <Italic className="h-4 w-4" aria-hidden="true" />
        </button>
        <span className="mx-1 h-5 w-px bg-line" aria-hidden="true" />
        <button
          type="button"
          aria-label="Quote"
          aria-pressed={isQuoteBlockActive(value, selection.start)}
          title="Quote the paragraph under the cursor (> text)"
          onClick={toggleQuote}
          className={`flex h-9 w-9 items-center justify-center rounded-sm transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
            isQuoteBlockActive(value, selection.start)
              ? 'bg-accent-soft text-accent'
              : 'text-muted hover:bg-elev hover:text-text'
          }`}
        >
          <Quote className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Bullet list"
          title="Bullet list (- item)"
          onClick={() => prefixLines('- ')}
          className="flex h-9 w-9 items-center justify-center rounded-sm text-muted transition-colors hover:bg-elev hover:text-text focus-visible:outline-2 focus-visible:outline-accent"
        >
          <List className="h-4 w-4" aria-hidden="true" />
        </button>
        <span className="mx-1 h-5 w-px bg-line" aria-hidden="true" />
        {alignOptions.map(({ id: align, label, Icon }) => (
          <button
            key={align}
            type="button"
            aria-label={label}
            aria-pressed={style.align === align}
            title={label}
            onClick={() => onStyleChange({ ...style, align })}
            className={`flex h-9 w-9 items-center justify-center rounded-sm transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
              style.align === align
                ? 'bg-accent-soft text-accent'
                : 'text-muted hover:bg-elev hover:text-text'
            }`}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
          </button>
        ))}
        <span className="mx-1 h-5 w-px bg-line" aria-hidden="true" />
        <FontPicker
          value={style.font}
          onChange={(font) =>
            onStyleChange({ ...style, font: font as ReviewStyle['font'] })
          }
        />
        <span className="mx-1 h-5 w-px bg-line" aria-hidden="true" />
        <button
          type="button"
          aria-label="Colors"
          aria-expanded={stripOpen}
          title="Text and highlight colors"
          onClick={() => setStripOpen((open) => !open)}
          className={`flex h-9 items-center gap-1.5 rounded-sm px-2 transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
            stripOpen
              ? 'bg-accent-soft text-accent'
              : 'text-muted hover:bg-elev hover:text-text'
          }`}
        >
          <Palette className="h-4 w-4" aria-hidden="true" />
          <span
            aria-hidden="true"
            className="h-2.5 w-2.5 rounded-full border border-black/40"
            style={{ backgroundColor: style.color ?? 'transparent' }}
          />
        </button>
      </div>

      <div
        className={`overflow-hidden transition-[max-height,opacity] duration-[180ms] ease-out motion-reduce:transition-none ${
          stripOpen ? 'max-h-60 opacity-100' : 'max-h-0 opacity-0'
        }`}
      >
        <div
          className="flex flex-col gap-2 rounded-sm border border-line bg-elev/40 p-2"
          onMouseDown={(event) => event.preventDefault()}
          onPointerDown={(event) => {
            if (event.pointerType === 'mouse') event.preventDefault();
          }}
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-line px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted">
              {hasSelection ? 'Selection' : 'All text'}
            </span>

            <div
              role="group"
              aria-label="Color target"
              className="flex rounded-sm border border-line p-0.5"
            >
              {(['text', 'highlight'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={mode === option}
                  onClick={() => setMode(option)}
                  className={`min-h-8 rounded-sm px-2.5 text-xs font-medium capitalize transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                    mode === option
                      ? 'bg-accent-soft text-accent'
                      : 'text-muted hover:text-text'
                  }`}
                >
                  {option === 'text' ? 'Text' : 'Highlight'}
                </button>
              ))}
            </div>

            <button
              type="button"
              aria-label="Underline"
              aria-pressed={underlineActive}
              title="Underline"
              onClick={toggleUnderline}
              className={`flex h-8 w-8 items-center justify-center rounded-sm transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                underlineActive
                  ? 'bg-accent-soft text-accent'
                  : 'text-muted hover:bg-elev hover:text-text'
              }`}
            >
              <Underline className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={clearFormatting}
              className="ml-auto min-h-8 rounded-sm border border-line px-2 text-[11px] font-medium text-muted transition-colors hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-accent"
            >
              Clear formatting
            </button>
          </div>

          {confirmClearAll && !hasSelection && (
            <div className="flex flex-wrap items-center gap-2 rounded-sm border border-line px-2 py-1 text-[11px] text-muted">
              <span>Clear all review formatting?</span>
              <button
                type="button"
                onClick={clearFormatting}
                className="min-h-7 rounded-sm bg-accent px-2 font-semibold text-on-accent"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearAll(false)}
                className="min-h-7 rounded-sm px-2 hover:text-text"
              >
                Cancel
              </button>
            </div>
          )}

          <div
            role="radiogroup"
            aria-label={mode === 'text' ? 'Text color' : 'Highlight color'}
            className="flex items-center gap-0 overflow-x-auto pb-1"
          >
            {swatches.map((swatch, index) => {
              const selected = isSelected(swatch);

              if (swatch.kind === 'custom') {
                return (
                  <button
                    key={swatch.key}
                    ref={(node) => {
                      swatchRefs.current[index] = node;
                    }}
                    type="button"
                    role="radio"
                    aria-checked={false}
                    aria-label="Custom color"
                    title="Custom color"
                    tabIndex={focusIndex === index ? 0 : -1}
                    onFocus={() => setFocusIndex(index)}
                    onKeyDown={(event) => handleSwatchKeyDown(event, index)}
                    onClick={() => colorInputRef.current?.click()}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    <span
                      aria-hidden="true"
                      className="flex h-8 w-8 items-center justify-center rounded-full p-[3px]"
                      style={{
                        background:
                          'conic-gradient(#FF0000, #FFFF00, #00FF00, #00FFFF, #0000FF, #FF00FF, #FF0000)',
                      }}
                    >
                      <span className="h-full w-full rounded-full bg-elev" />
                    </span>
                  </button>
                );
              }

              return (
                <button
                  key={swatch.key}
                  ref={(node) => {
                    swatchRefs.current[index] = node;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={swatch.name}
                  title={swatch.name}
                  tabIndex={focusIndex === index ? 0 : -1}
                  onFocus={() => setFocusIndex(index)}
                  onKeyDown={(event) => handleSwatchKeyDown(event, index)}
                  onClick={() => applyColor(swatch.value)}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <span
                    aria-hidden="true"
                    className={`flex h-8 w-8 items-center justify-center rounded-full border border-black/50 ${
                      selected ? 'ring-2 ring-white ring-offset-2 ring-offset-[#0A0A0C]' : ''
                    }`}
                    style={
                      swatch.kind === 'default'
                        ? { backgroundColor: '#2A2D31' }
                        : { backgroundColor: swatch.value ?? 'transparent' }
                    }
                  >
                    {swatch.kind === 'default' && (
                      <Ban className="h-4 w-4 text-muted" aria-hidden="true" />
                    )}
                  </span>
                </button>
              );
            })}

            <input
              ref={colorInputRef}
              type="color"
              aria-label="Custom color"
              value={
                currentColor && currentColor !== 'mixed'
                  ? currentColor
                  : mode === 'highlight'
                    ? '#F5D547'
                    : '#F2EFE8'
              }
              onChange={(event) => applyColor(event.target.value)}
              className="sr-only"
            />
          </div>
        </div>
      </div>

      <div className="relative">
        <div
          ref={overlayRef}
          aria-hidden="true"
          style={{
            width: metrics.width,
            height: metrics.height,
            textAlign: style.align ?? 'left',
          }}
          className="pointer-events-none absolute left-px top-px overflow-hidden whitespace-pre-wrap break-words px-4 py-3 text-sm leading-relaxed text-text"
        >
          {segments.map((segment, index) => (
            <span
              key={index}
              style={{
                color: segment.color,
                backgroundColor: segment.highlight,
                textDecoration: segment.underline ? 'underline' : undefined,
              }}
            >
              {segment.text}
            </span>
          ))}
          {value.endsWith('\n') ? '\u200b' : null}
        </div>

        <textarea
          ref={textareaRef}
          id={id}
          name={id}
          value={value}
          rows={8}
          onChange={(event) => {
            handleTextChange(event.target.value);
            rememberSelection(
              event.target.selectionStart,
              event.target.selectionEnd
            );
          }}
          onSelect={(event) =>
            rememberSelection(
              event.currentTarget.selectionStart,
              event.currentTarget.selectionEnd
            )
          }
          onClick={(event) =>
            rememberSelection(
              event.currentTarget.selectionStart,
              event.currentTarget.selectionEnd
            )
          }
          onKeyUp={(event) =>
            rememberSelection(
              event.currentTarget.selectionStart,
              event.currentTarget.selectionEnd
            )
          }
          onScroll={(event) => {
            if (overlayRef.current) {
              overlayRef.current.scrollTop = event.currentTarget.scrollTop;
            }
          }}
          placeholder="What stayed with you? Paragraphs, quotes, bullets and **bold** or *italic* are all welcome."
          style={{ textAlign: style.align ?? 'left' }}
          className="relative min-h-40 w-full resize-y rounded-sm border border-line bg-transparent px-4 py-3 text-sm leading-relaxed text-transparent caret-text placeholder:text-muted/70 selection:bg-accent/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-muted">
        <span>
          {words} {words === 1 ? 'word' : 'words'} · {characters}{' '}
          {characters === 1 ? 'character' : 'characters'}
        </span>
        <span aria-hidden="true">
          **bold** · *italic* · &gt; quote · - bullet
        </span>
      </div>
    </div>
  );
}
