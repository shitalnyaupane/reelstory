'use client';

import { useEffect, useRef, useState } from 'react';
import { Menu, Moon, Sun, X } from 'lucide-react';

interface MobileNavSheetProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

const destinations = [
  { id: 'home', label: 'Studio' },
  { id: 'movies', label: 'Library' },
  { id: 'templates', label: 'Templates' },
];

export function MobileNavSheet({
  activeTab,
  onTabChange,
  theme,
  onToggleTheme,
}: MobileNavSheetProps) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    panelRef.current?.querySelector<HTMLButtonElement>('button')?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus({ preventScroll: true });
      }
    };
    document.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  const close = () => {
    setOpen(false);
    buttonRef.current?.focus({ preventScroll: true });
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open navigation"
        aria-expanded={open}
        aria-controls="mobile-nav-sheet"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm text-muted transition-colors hover:bg-surface hover:text-text sm:hidden"
      >
        <Menu className="h-5 w-5" aria-hidden="true" />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-black/70 motion-safe:animate-[screen-in_180ms_ease-out] sm:hidden"
          onClick={close}
        >
          <div
            ref={panelRef}
            id="mobile-nav-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            className="w-full rounded-t-md border-t border-line-header bg-elev p-5 pb-[calc(20px+env(safe-area-inset-bottom))]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="font-display text-2xl font-semibold text-text">ReelStory</span>
              <button
                type="button"
                onClick={close}
                aria-label="Close navigation"
                className="flex h-11 w-11 items-center justify-center rounded-sm text-muted hover:text-text"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <nav aria-label="Primary" className="flex flex-col">
              {destinations.map((destination) => (
                <button
                  key={destination.id}
                  type="button"
                  onClick={() => {
                    onTabChange(destination.id);
                    close();
                  }}
                  aria-current={activeTab === destination.id ? 'page' : undefined}
                  className={`flex min-h-12 items-center justify-between border-b border-line text-left text-base ${
                    activeTab === destination.id ? 'text-accent-text' : 'text-text'
                  }`}
                >
                  {destination.label}
                </button>
              ))}
              <button
                type="button"
                onClick={onToggleTheme}
                className="flex min-h-12 items-center justify-between text-left text-base text-text"
              >
                <span>{theme === 'dark' ? 'Light theme' : 'Dark theme'}</span>
                {theme === 'dark' ? (
                  <Sun className="h-5 w-5 text-muted" aria-hidden="true" />
                ) : (
                  <Moon className="h-5 w-5 text-muted" aria-hidden="true" />
                )}
              </button>
            </nav>
          </div>
        </div>
      )}
    </>
  );
}
