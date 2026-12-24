import { Clapperboard } from 'lucide-react';
import type { ReactNode } from 'react';
import { LeaderRuler } from './LeaderRuler';
import { SmartField } from './SmartField';

interface HomeHeroProps {
  visual: ReactNode;
  discovery?: ReactNode;
  onSubmitUrl: (value: string) => void;
  onUploadZip: () => void;
  onSearchFilm: () => void;
  busy?: boolean;
}

export function HomeHero({
  visual,
  discovery,
  onSubmitUrl,
  onUploadZip,
  onSearchFilm,
  busy,
}: HomeHeroProps) {
  return (
    <section
      aria-labelledby="home-hero-heading"
      className="flex flex-col items-center gap-7 pb-10 pt-2 sm:gap-8 sm:pb-12"
    >
      {visual}

      <div className="flex w-full max-w-2xl flex-col gap-4">
        {discovery}
        <SmartField
          onSubmitUrl={onSubmitUrl}
          onUploadZip={onUploadZip}
          onSearchFilm={onSearchFilm}
          busy={busy}
        />
      </div>

      <LeaderRuler className="w-full max-w-3xl pt-6 sm:pt-8" />
    </section>
  );
}

interface HomeEmptyProps {
  heading: ReactNode;
  subtitle: string;
  discovery?: ReactNode;
  onSubmitUrl: (value: string) => void;
  onUploadZip: () => void;
  busy?: boolean;
}

export function HomeEmpty({
  heading,
  subtitle,
  discovery,
  onSubmitUrl,
  onUploadZip,
  busy,
}: HomeEmptyProps) {
  return (
    <section aria-labelledby="home-empty-heading" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2 border-b border-line pb-6">
        {heading}
        <p className="text-sm text-muted">{subtitle}</p>
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(320px,400px)] lg:items-start lg:gap-14">
        <div className="flex flex-col gap-4">
          {discovery}
          <SmartField
            compact
            onSubmitUrl={onSubmitUrl}
            onUploadZip={onUploadZip}
            busy={busy}
          />
        </div>

        <div className="flex aspect-[9/16] w-full max-w-[400px] flex-col justify-between rounded-md border border-line bg-surface/50 p-5">
          <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
            <Clapperboard className="h-5 w-5 text-muted" aria-hidden="true" />
            <p className="text-[13px] text-muted">
              Your 9:16 story preview appears here
            </p>
          </div>
          <span className="font-mono text-[11px] text-muted">1080 x 1920</span>
        </div>
      </div>
    </section>
  );
}
