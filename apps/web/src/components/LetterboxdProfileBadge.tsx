'use client';

import { useState } from 'react';
import type { ImportedProfile } from '@reelstory/validation';

interface LetterboxdProfileBadgeProps {
  profile: ImportedProfile;
}

export function LetterboxdProfileBadge({
  profile,
}: LetterboxdProfileBadgeProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const avatarUrl =
    profile.avatarUrl ??
    `https://letterboxd.com/${profile.username}/avatar/70/`;
  const initial = profile.username.charAt(0).toUpperCase();

  return (
    <a
      href={profile.letterboxdUrl}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-2 rounded-pill border border-line bg-elev/40 py-1 pl-1 pr-3 transition-colors hover:border-accent/60 hover:text-text focus-visible:outline-2 focus-visible:outline-accent"
      title={`Letterboxd profile: @${profile.username}`}
    >
      <span className="flex h-6 w-6 items-center justify-center overflow-hidden rounded-full border border-line bg-surface text-[10px] font-semibold text-muted">
        {imageFailed ? (
          initial
        ) : (
          <img
            src={avatarUrl}
            alt=""
            width={24}
            height={24}
            className="h-full w-full object-cover"
            onError={() => setImageFailed(true)}
          />
        )}
      </span>
      <span className="font-mono text-[11px]">@{profile.username}</span>
    </a>
  );
}
