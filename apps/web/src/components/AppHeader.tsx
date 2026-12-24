'use client';

import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import type { ImportedProfile } from '@reelstory/validation';
import { LetterboxdProfileBadge } from './LetterboxdProfileBadge';
import { MobileNavSheet } from './MobileNavSheet';

interface AppHeaderProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  profile?: ImportedProfile | null;
  onConnectProfile?: () => void;
}

const destinations = [
  { id: 'home', label: 'Studio' },
  { id: 'movies', label: 'Library' },
  { id: 'templates', label: 'Templates' },
];

export function AppHeader({
  activeTab,
  onTabChange,
  profile = null,
  onConnectProfile,
}: AppHeaderProps) {
  const [theme, setTheme] = useState<'dark' | 'light'>('light');

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'));
  };

  return (
    <header
      aria-label="Application navigation"
      className="sticky top-0 z-40 border-b border-line-header bg-bg"
    >
      <div className="mx-auto flex min-h-16 w-full max-w-[1240px] items-center justify-between gap-3 px-5 sm:px-8 md:px-10">
        <div className="flex min-w-0 items-center gap-6 sm:gap-10">
          <button
            type="button"
            onClick={() => onTabChange('home')}
            aria-label="ReelStory home"
            className="flex min-h-11 shrink-0 items-center focus-visible:outline-2 focus-visible:outline-accent-text"
          >
            <span className="font-display text-xl font-semibold leading-none tracking-[-0.01em] text-text sm:text-[26px]">
              ReelStory
            </span>
          </button>

          <nav aria-label="Primary" className="hidden items-center gap-1 sm:flex sm:gap-3">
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
                      ? 'border-accent-text text-text'
                      : 'border-transparent text-muted hover:text-text'
                  }`}
                >
                  {destination.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-1 sm:gap-2">
          <LetterboxdProfileBadge
            profile={profile}
            onConnect={onConnectProfile}
          />
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-sm text-muted transition-colors hover:bg-surface hover:text-text focus-visible:outline-2 focus-visible:outline-accent-text sm:flex"
          >
            {theme === 'dark' ? (
              <Sun className="h-5 w-5" />
            ) : (
              <Moon className="h-5 w-5" />
            )}
          </button>
          <MobileNavSheet
            activeTab={activeTab}
            onTabChange={onTabChange}
            theme={theme}
            onToggleTheme={toggleTheme}
          />
        </div>
      </div>
    </header>
  );
}
