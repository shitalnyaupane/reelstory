'use client';

import { useRef, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Highlighter,
  Italic,
  List,
  Quote,
  Underline,
} from 'lucide-react';
import { FontPicker } from '@/components/FontPicker';
import {
  isQuoteBlockActive,
  toggleQuoteBlocks,
  type ReviewStyle,
} from '@reelstory/validation';

interface ReviewComposerProps {
  id: string;
  value: string;
  style: ReviewStyle;
  onChange: (value: string) => void;
  onStyleChange: (style: ReviewStyle) => void;
}

const alignOptions = [
  { id: 'left', label: 'Align left', Icon: AlignLeft },
  { id: 'center', label: 'Align center', Icon: AlignCenter },
  { id: 'right', label: 'Align right', Icon: AlignRight },
  { id: 'justify', label: 'Justify', Icon: AlignJustify },
] as const;

export function ReviewComposer({
  id,
  value,
  style,
  onChange,
  onStyleChange,
}: ReviewComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [selection, setSelection] = useState({ start: 0, end: 0 });

  const focusSelection = (start: number, end: number) => {
    requestAnimationFrame(() => {
      const textarea = textareaRef.current;
      if (!textarea) return;
      textarea.focus();
      textarea.setSelectionRange(start, end);
    });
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
    const result = toggleQuoteBlocks(value, selection);
    onChange(result.markdown);
    setSelection(result.selection);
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

  const words = value.trim() ? value.trim().split(/\s+/).length : 0;
  const characters = value.length;

  const clearHighlight = () => {
    const next = { ...style };
    delete next.highlight;
    onStyleChange(next);
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-1 rounded-sm border border-line bg-elev/40 p-1">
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
        <button
          type="button"
          aria-label="Underline"
          aria-pressed={style.underline === true}
          title="Underline"
          onClick={() =>
            onStyleChange({ ...style, underline: !style.underline })
          }
          className={`flex h-9 w-9 items-center justify-center rounded-sm transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
            style.underline
              ? 'bg-accent-soft text-accent'
              : 'text-muted hover:bg-elev hover:text-text'
          }`}
        >
          <Underline className="h-4 w-4" aria-hidden="true" />
        </button>
        <label
          title="Text color"
          className="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-sm text-muted transition-colors hover:bg-elev hover:text-text"
        >
          <span
            aria-hidden="true"
            className="font-display text-base leading-none"
            style={{ color: style.color }}
          >
            A
          </span>
          <span
            aria-hidden="true"
            className="absolute bottom-1.5 h-0.5 w-4 rounded-full"
            style={{ backgroundColor: style.color ?? 'currentColor' }}
          />
          <input
            type="color"
            aria-label="Text color"
            value={style.color ?? '#F2EFE8'}
            onChange={(event) =>
              onStyleChange({ ...style, color: event.target.value })
            }
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </label>
        <label
          title="Highlight color"
          className="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-sm text-muted transition-colors hover:bg-elev hover:text-text"
        >
          <Highlighter className="h-4 w-4" aria-hidden="true" />
          {style.highlight && (
            <span
              aria-hidden="true"
              className="absolute bottom-1.5 h-1 w-4 rounded-full"
              style={{ backgroundColor: style.highlight }}
            />
          )}
          <input
            type="color"
            aria-label="Highlight color"
            value={style.highlight ?? '#F5D547'}
            onChange={(event) =>
              onStyleChange({ ...style, highlight: event.target.value })
            }
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </label>
        {style.highlight && (
          <button
            type="button"
            aria-label="Remove highlight"
            title="Remove highlight"
            onClick={clearHighlight}
            className="flex h-9 w-6 items-center justify-center rounded-sm text-muted transition-colors hover:bg-elev hover:text-text focus-visible:outline-2 focus-visible:outline-accent"
          >
            ×
          </button>
        )}
        <span className="mx-1 h-5 w-px bg-line" aria-hidden="true" />
        <FontPicker
          value={style.font}
          onChange={(font) =>
            onStyleChange({ ...style, font: font as ReviewStyle['font'] })
          }
        />
      </div>

      <textarea
        ref={textareaRef}
        id={id}
        name={id}
        value={value}
        rows={8}
        onChange={(event) => {
          onChange(event.target.value);
          setSelection({
            start: event.target.selectionStart,
            end: event.target.selectionEnd,
          });
        }}
        onSelect={(event) =>
          setSelection({
            start: event.currentTarget.selectionStart,
            end: event.currentTarget.selectionEnd,
          })
        }
        onClick={(event) =>
          setSelection({
            start: event.currentTarget.selectionStart,
            end: event.currentTarget.selectionEnd,
          })
        }
        placeholder="What stayed with you? Paragraphs, quotes, bullets and **bold** or *italic* are all welcome."
        style={{
          textAlign: style.align ?? 'left',
          color: style.color,
          backgroundColor: style.highlight,
          textDecorationLine: style.underline ? 'underline' : undefined,
        }}
        className="min-h-40 resize-y rounded-sm border border-line bg-surface px-4 py-3 text-sm leading-relaxed text-text placeholder:text-muted/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      />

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
