'use client';

import { useEffect, useRef, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

interface ThemeToggleSwitchProps {
  theme: 'dark' | 'light';
}

export function ThemeToggleSwitch({ theme }: ThemeToggleSwitchProps) {
  const isDark = theme === 'dark';
  const previousThemeRef = useRef(theme);
  const [animation, setAnimation] = useState<'to-dark' | 'to-light' | null>(null);

  useEffect(() => {
    if (previousThemeRef.current !== theme) {
      setAnimation(theme === 'dark' ? 'to-dark' : 'to-light');
      previousThemeRef.current = theme;
    }
  }, [theme]);

  const thumbClass =
    animation === 'to-dark'
      ? 'rs-toggle-thumb-to-dark'
      : animation === 'to-light'
        ? 'rs-toggle-thumb-to-light'
        : isDark
          ? 'translate-x-[20px]'
          : 'translate-x-0';

  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-pill border p-[3px] transition-colors duration-200 ${
        isDark
          ? 'border-control-line bg-note'
          : 'border-line bg-elev group-hover:border-control-line'
      }`}
    >
      <span
        className={`relative z-10 flex h-5 w-5 items-center justify-center rounded-pill bg-bg shadow-sm transition-colors duration-200 ${thumbClass}`}
      >
        <span className="flex h-full w-full items-center justify-center transition-transform duration-150 group-active:scale-x-125 group-active:scale-y-90">
          {isDark ? (
            <Moon className="h-3 w-3 text-accent-text" />
          ) : (
            <Sun className="h-3 w-3 text-text-soft" />
          )}
        </span>
      </span>
    </span>
  );
}

interface ThemeToggleProps {
  theme: 'dark' | 'light';
  onToggle: () => void;
}

export function ThemeToggle({ theme, onToggle }: ThemeToggleProps) {
  const label = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <button
      type="button"
      onClick={onToggle}
      role="switch"
      aria-checked={theme === 'dark'}
      aria-label={label}
      title={label}
      className="group hidden min-h-11 shrink-0 items-center justify-center rounded-pill px-1.5 text-muted transition-colors focus-visible:outline-2 focus-visible:outline-accent-text sm:flex"
    >
      <ThemeToggleSwitch theme={theme} />
    </button>
  );
}
