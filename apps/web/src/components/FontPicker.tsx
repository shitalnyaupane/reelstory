'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { reviewFontGroups, reviewFonts } from '@reelstory/ui-tokens';
import { loadFontFaces } from '@/lib/font-loader';

interface FontPickerProps {
  value: string | undefined;
  onChange: (font: string | undefined) => void;
}

interface FontOption {
  value: string;
  label: string;
  group: string;
  family?: string;
}

const templateFamilies: Record<string, string> = {
  display: '"Cormorant Garamond", Georgia, serif',
  body: '"Inter", system-ui, sans-serif',
  mono: '"JetBrains Mono", "Space Mono", monospace',
};

const templateOptions: FontOption[] = [
  { value: '', label: 'Template font', group: 'Template font' },
  { value: 'display', label: 'Template display serif', group: 'Template font' },
  { value: 'body', label: 'Template body sans', group: 'Template font' },
  { value: 'mono', label: 'Template mono', group: 'Template font' },
];

export function FontPicker({ value, onChange }: FontPickerProps) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loaded, setLoaded] = useState<Set<string>>(() => new Set());
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const options = useMemo<FontOption[]>(
    () => [
      ...templateOptions,
      ...reviewFontGroups.flatMap((group) =>
        reviewFonts
          .filter((font) => font.group === group.id)
          .map((font) => ({
            value: font.id,
            label: font.label,
            group: group.label,
            family: font.family,
          })),
      ),
    ],
    [],
  );

  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === (value ?? '')),
  );
  const selected = options[selectedIndex];

  const markLoaded = (id: string) => {
    setLoaded((current) => {
      if (current.has(id)) return current;
      const next = new Set(current);
      next.add(id);
      return next;
    });
  };

  useEffect(() => {
    if (!value) return;
    let active = true;
    void loadFontFaces(value).then(() => {
      if (active) markLoaded(value);
    });
    return () => {
      active = false;
    };
  }, [value]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    for (const font of reviewFonts) {
      void loadFontFaces(font.id, 400).then(() => {
        if (active) markLoaded(font.id);
      });
    }
    return () => {
      active = false;
    };
  }, [open]);

  useEffect(() => {
    if (open) listRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const element = document.getElementById(`font-option-${activeIndex}`);
    element?.scrollIntoView({ block: 'nearest' });
  }, [open, activeIndex]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [open]);

  const familyFor = (option: FontOption): string | undefined => {
    if (option.family) {
      return loaded.has(option.value) ? `"${option.family}", sans-serif` : undefined;
    }
    return templateFamilies[option.value];
  };

  const choose = (option: FontOption) => {
    onChange(option.value === '' ? undefined : option.value);
    setOpen(false);
    buttonRef.current?.focus();
  };

  const handleListKeyDown = (event: React.KeyboardEvent<HTMLUListElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((index) => Math.min(options.length - 1, index + 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) => Math.max(0, index - 1));
    } else if (event.key === 'Home') {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      setActiveIndex(options.length - 1);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      const option = options[activeIndex];
      if (option) choose(option);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
      buttonRef.current?.focus();
    } else if (event.key === 'Tab') {
      setOpen(false);
    }
  };

  let lastGroup = '';

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Review font: ${selected?.label ?? 'Template font'}`}
        onClick={() => {
          setActiveIndex(selectedIndex);
          setOpen((current) => !current);
        }}
        onKeyDown={(event) => {
          if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
            event.preventDefault();
            setActiveIndex(selectedIndex);
            setOpen(true);
          }
        }}
        className="flex min-h-11 items-center gap-2 rounded-sm px-2 text-xs text-text transition-colors hover:bg-elev focus-visible:outline-2 focus-visible:outline-accent"
      >
        <span style={{ fontFamily: selected ? familyFor(selected) : undefined }}>
          {selected?.label ?? 'Template font'}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`h-3.5 w-3.5 motion-safe:transition-transform motion-safe:duration-200 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <ul
          ref={listRef}
          role="listbox"
          aria-label="Review font"
          tabIndex={-1}
          aria-activedescendant={`font-option-${activeIndex}`}
          onKeyDown={handleListKeyDown}
          className="absolute left-0 top-full z-30 mt-1 max-h-80 w-64 overflow-y-auto rounded-sm border border-line bg-elev p-1 shadow-level1 focus-visible:outline-2 focus-visible:outline-accent"
        >
          {options.map((option, index) => {
            const heading = option.group !== lastGroup ? option.group : null;
            lastGroup = option.group;
            const isSelected = index === selectedIndex;
            const isActive = index === activeIndex;

            return (
              <li key={option.value || 'template'} role="presentation">
                {heading && (
                  <p className="px-3 pb-1 pt-3 text-[11px] font-medium text-muted first:pt-1">
                    {heading}
                  </p>
                )}
                <div
                  id={`font-option-${index}`}
                  role="option"
                  aria-selected={isSelected}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => choose(option)}
                  className={`flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-sm px-3 text-sm ${
                    isActive ? 'bg-surface text-text' : 'text-muted'
                  }`}
                >
                  <span
                    className="truncate"
                    style={{ fontFamily: familyFor(option) }}
                  >
                    {option.label}
                  </span>
                  {isSelected && (
                    <Check className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
