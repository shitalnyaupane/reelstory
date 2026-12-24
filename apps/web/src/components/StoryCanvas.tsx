'use client';

import { useMemo, type ReactNode } from 'react';
import type { StoryDocument } from '@reelstory/validation';
import { renderStoryDocumentToSvg } from '@reelstory/renderer';

interface StoryCanvasProps {
  document: StoryDocument;
  showSafeZones?: boolean;
  className?: string;
  children?: ReactNode;
}

export function StoryCanvas({
  document,
  showSafeZones = false,
  className = '',
  children,
}: StoryCanvasProps) {
  const svg = useMemo(
    () => renderStoryDocumentToSvg(document, { showSafeZones }),
    [document, showSafeZones]
  );

  return (
    <div
      className={`rs-story-preview relative flex aspect-[9/16] w-full flex-col overflow-hidden rounded-sm border border-line-soft bg-bg shadow-level2 ${className}`}
    >
      <div
        className="pointer-events-none flex h-full w-full select-none items-center justify-center"
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      {children}
    </div>
  );
}
