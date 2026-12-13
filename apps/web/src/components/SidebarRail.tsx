'use client';

import React, { useState, useEffect } from 'react';
import {
  Film,
  LayoutGrid,
  Sun,
  Moon,
  House,
} from 'lucide-react';

interface SidebarRailProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
}

export function SidebarRail({ activeTab, onTabChange }: SidebarRailProps) {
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
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const navItems = [
    { id: 'home', label: 'Studio Home', icon: House },
    { id: 'movies', label: 'Film Library', icon: Film },
    { id: 'templates', label: 'Template Gallery', icon: LayoutGrid },
  ];

  return (
    <aside
      className="fixed bottom-0 left-0 right-0 z-40 flex h-16 select-none items-center justify-between border-t border-line bg-bg px-2 py-2 md:bottom-0 md:left-0 md:right-auto md:top-0 md:h-screen md:w-[76px] md:flex-col md:justify-start md:border-r md:border-t-0 md:px-0 md:py-6"
      aria-label="Application navigation"
    >
      <div className="hidden items-center justify-center md:mb-8 md:flex">
        <div
          className="w-10 h-10 rounded-sm bg-surface border border-line flex items-center justify-center shadow-level0"
          title="ReelStory"
        >
          <span className="font-display font-bold text-xl text-accent tracking-tighter">
            R
          </span>
        </div>
      </div>

      <nav className="flex h-full flex-1 items-center justify-around gap-1 md:w-full md:flex-col md:items-center md:justify-start md:gap-3" aria-label="Primary">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;

          return (
            <button
              key={item.id}
              onClick={() => onTabChange(item.id)}
              className={`group relative flex h-11 w-11 items-center justify-center rounded-sm transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-accent md:h-12 md:w-12 ${
                isActive
                  ? 'bg-surface text-accent'
                  : 'text-muted hover:text-text hover:bg-surface/50'
              }`}
              title={item.label}
              aria-label={item.label}
              aria-current={isActive ? 'page' : undefined}
            >
              {isActive && (
                <span
                  className="absolute bottom-[-8px] left-2 right-2 h-[3px] rounded-t bg-accent md:bottom-2 md:left-[-14px] md:right-auto md:top-2 md:h-auto md:w-[3px] md:rounded-r md:rounded-t-none"
                  aria-hidden="true"
                />
              )}
              <Icon className="h-5 w-5 transition-transform duration-200 group-hover:scale-110" aria-hidden="true" />

              <span className="sr-only">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="flex h-full items-center border-l border-line/60 pl-2 md:h-auto md:w-full md:flex-col md:border-l-0 md:border-t md:items-center md:pt-4 md:pl-0">
        <button
          onClick={toggleTheme}
          className="w-11 h-11 rounded-sm text-muted hover:text-text hover:bg-surface flex items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-accent"
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {theme === 'dark' ? (
            <Sun className="w-5 h-5 transition-transform duration-200 hover:rotate-45" />
          ) : (
            <Moon className="w-5 h-5 transition-transform duration-200 hover:-rotate-12" />
          )}
        </button>
      </div>
    </aside>
  );
}
