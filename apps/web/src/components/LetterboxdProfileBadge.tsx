'use client';

import { useState } from 'react';
import { Link2 } from 'lucide-react';
import {
  verifiedLetterboxdAvatarUrl,
  type ImportedProfile,
} from '@reelstory/validation';

interface LetterboxdProfileBadgeProps {
  profile: ImportedProfile | null;
  onConnect?: () => void;
}

export function LetterboxdProfileBadge({
  profile,
  onConnect,
}: LetterboxdProfileBadgeProps) {
  const [imageFailed, setImageFailed] = useState(false);

  if (!profile) {
    return (
      <button
        type="button"
        onClick={onConnect}
        className="inline-flex min-h-11 items-center gap-2 rounded-pill border border-control-line bg-elev/40 px-3.5 text-xs font-medium text-text-soft transition-colors hover:border-accent-text hover:text-text focus-visible:outline-2 focus-visible:outline-accent-text"
      >
        <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Connect Letterboxd</span>
      </button>
    );
  }

  const avatarUrl = verifiedLetterboxdAvatarUrl(profile.avatarUrl);
  const initial = profile.username.charAt(0).toUpperCase();

  return (
    <a
      href={profile.letterboxdUrl}
      target="_blank"
      rel="noreferrer"
      className="inline-flex min-h-11 items-center gap-2 rounded-pill border border-control-line bg-elev/40 py-1 pl-1 pr-3 transition-colors hover:border-accent-text hover:text-text focus-visible:outline-2 focus-visible:outline-accent-text"
      title={`Letterboxd profile: @${profile.username}`}
    >
      <span className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full border border-line bg-surface text-[11px] font-semibold text-muted">
        {!avatarUrl || imageFailed ? (
          initial
        ) : (
          <img
            src={avatarUrl}
            alt=""
            width={32}
            height={32}
            className="h-full w-full object-cover"
            onError={() => setImageFailed(true)}
          />
        )}
      </span>
      <span className="font-mono text-[11px]">@{profile.username}</span>
    </a>
  );
}
