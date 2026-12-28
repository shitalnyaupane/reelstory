'use client';

import { useEffect, useState } from 'react';
import type { ImportedProfile } from '@reelstory/validation';
import { LetterboxdProfileBadge } from './LetterboxdProfileBadge';
import { MobileNavSheet } from './MobileNavSheet';
import { ThemeToggle } from './ThemeToggle';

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

          <nav aria-label="Primary" className="hidden items-center gap-1 sm:flex sm:gap-2">
            {destinations.map((destination) => {
              const isActive = activeTab === destination.id;
              return (
                <button
                  key={destination.id}
                  type="button"
                  onClick={() => onTabChange(destination.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative flex h-16 min-h-11 items-center px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent-text ${
                    isActive
                      ? 'text-text after:absolute after:inset-x-1 after:bottom-0 after:h-[2px] after:bg-accent-text'
                      : 'text-text-soft hover:text-text'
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
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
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
