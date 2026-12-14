import type { TemplatePreset } from '@reelstory/ui-tokens';

interface TemplateCardProps {
  template: TemplatePreset;
  isSelected?: boolean;
  onSelect: (template: TemplatePreset) => void;
}

export function TemplateCard({ template, isSelected, onSelect }: TemplateCardProps) {
  return (
    <button
      type="button"
      onClick={() => onSelect(template)}
      aria-label={`Select ${template.name} template for ${template.bestFor}`}
      aria-pressed={isSelected}
      className={`group relative flex min-h-[132px] w-full flex-col justify-between overflow-hidden rounded-sm border p-4 text-left transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-accent ${
        isSelected
          ? 'border-accent shadow-[0_0_0_1px_var(--accent)]'
          : 'border-line hover:border-muted'
      }`}
      style={{ backgroundColor: template.bg }}
    >
      <span className="flex items-start justify-between gap-3">
        <span
          className="font-display text-2xl font-semibold leading-none"
          style={{ color: template.text }}
        >
          {template.name}
        </span>
        <span
          aria-hidden="true"
          className="mt-0.5 h-3 w-3 rounded-full"
          style={{ backgroundColor: template.accent }}
        />
      </span>

      <span
        aria-hidden="true"
        className="my-3 block h-px w-full opacity-25"
        style={{ backgroundColor: template.text }}
      />

      <span className="flex items-end justify-between gap-3">
        <span
          className="max-w-[16rem] text-xs leading-snug opacity-75"
          style={{ color: template.text }}
        >
          {template.bestFor}
        </span>
        <span
          className="font-mono text-[10px] opacity-60"
          style={{ color: template.text }}
        >
          9:16
        </span>
      </span>
    </button>
  );
}
