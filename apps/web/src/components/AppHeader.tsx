'use client';

import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

interface AppHeaderProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
}

const destinations = [
  { id: 'home', label: 'Studio' },
  { id: 'movies', label: 'Library' },
  { id: 'templates', label: 'Templates' },
];

export function AppHeader({ activeTab, onTabChange }: AppHeaderProps) {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'light') {
      root.setAttribute('data-theme', 'light');
    } else {
      root.removeAttribute('data-theme');
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'));
  };

  return (
    <header
      aria-label="Application navigation"
      className="sticky top-0 z-40 border-b border-line bg-bg/90 backdrop-blur-md"
    >
      <div className="mx-auto flex min-h-16 w-full max-w-[1240px] items-center justify-between gap-3 px-5 sm:px-8 md:px-10">
        <button
          type="button"
          onClick={() => onTabChange('home')}
          aria-label="ReelStory home"
          className="flex min-h-11 shrink-0 items-baseline gap-2 focus-visible:outline-2 focus-visible:outline-accent"
        >
          <span className="font-display text-xl font-semibold leading-none tracking-tight text-text sm:text-[26px]">
            ReelStory
          </span>
          <span className="hidden font-mono text-[10px] text-muted sm:inline">
            local-first
          </span>
        </button>

        <nav aria-label="Primary" className="flex items-center gap-1 sm:gap-3">
          {destinations.map((destination) => {
            const isActive = activeTab === destination.id;
            return (
              <button
                key={destination.id}
                type="button"
                onClick={() => onTabChange(destination.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`min-h-11 border-b-2 px-2 text-sm transition-colors sm:px-3 ${
                  isActive
                    ? 'border-accent text-text'
                    : 'border-transparent text-muted hover:text-text'
                }`}
              >
                {destination.label}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm text-muted transition-colors hover:bg-surface hover:text-text focus-visible:outline-2 focus-visible:outline-accent"
        >
          {theme === 'dark' ? (
            <Sun className="h-5 w-5" />
          ) : (
            <Moon className="h-5 w-5" />
          )}
        </button>
      </div>
    </header>
  );
}
