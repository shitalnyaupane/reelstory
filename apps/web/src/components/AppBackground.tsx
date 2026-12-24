export function AppBackground() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-bg">
      <div
        className="rs-violet-texture absolute inset-x-0 top-0 h-[640px]"
        style={{
          opacity: 'var(--rs-hero-glow-opacity)',
          maskImage:
            'linear-gradient(to bottom, black 0%, rgba(0, 0, 0, 0.65) 45%, transparent 100%)',
          WebkitMaskImage:
            'linear-gradient(to bottom, black 0%, rgba(0, 0, 0, 0.65) 45%, transparent 100%)',
        }}
      />
    </div>
  );
}
