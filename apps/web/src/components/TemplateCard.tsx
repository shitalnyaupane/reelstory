import type { TemplatePreset } from '@reelstory/ui-tokens';
import { Check } from 'lucide-react';

interface TemplateCardProps {
  template: TemplatePreset;
  isSelected?: boolean;
  onSelect: (template: TemplatePreset) => void;
}

export function TemplateCard({
  template,
  isSelected,
  onSelect,
}: TemplateCardProps) {
  return (
    <button
      type="button"
      onClick={() => onSelect(template)}
      aria-label={`Select ${template.name} palette for ${template.bestFor}`}
      aria-pressed={isSelected}
      className={`group flex w-full flex-col overflow-hidden rounded-sm border text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text ${
        isSelected
          ? 'border-accent-text bg-accent-soft'
          : 'border-control-line bg-surface hover:border-muted'
      }`}
    >
      <span
        className="flex aspect-[16/7] w-full flex-col justify-between p-4"
        style={{ backgroundColor: template.bg, color: template.text }}
      >
        <span className="font-display text-2xl font-semibold leading-none tracking-normal">
          {template.name}
        </span>
        <span className="flex items-center justify-between gap-2">
          <span aria-hidden="true" className="font-display text-xl leading-none">
            Aa
          </span>
          <span
            aria-hidden="true"
            className="h-3 w-3 rounded-full border border-current"
            style={{ backgroundColor: template.accent }}
          />
        </span>
      </span>
      <span className="flex min-h-11 items-center justify-between gap-2 px-4 py-3 text-xs text-text-soft">
        <span>{template.bestFor}</span>
        {isSelected && (
          <Check className="h-4 w-4 shrink-0 text-accent-text" aria-hidden="true" />
        )}
      </span>
    </button>
  );
}
