interface LeaderRulerProps {
  className?: string;
}

const marks = ['3', '2', '1', '0', '1', '2', '3'];

export function LeaderRuler({ className = '' }: LeaderRulerProps) {
  return (
    <div aria-hidden="true" className={`select-none ${className}`}>
      <div className="relative h-3 border-t border-line">
        <div
          className="absolute inset-x-0 top-0 h-2"
          style={{
            backgroundImage:
              'repeating-linear-gradient(to right, var(--line) 0 1px, transparent 1px calc(100% / 96))',
          }}
        />
      </div>
      <div className="mt-1 flex justify-between font-mono text-[10px] leading-none text-muted">
        {marks.map((mark, index) => (
          <span
            key={`${mark}-${index}`}
            className={mark === '0' ? 'text-accent-text' : undefined}
          >
            {mark}
          </span>
        ))}
      </div>
    </div>
  );
}
