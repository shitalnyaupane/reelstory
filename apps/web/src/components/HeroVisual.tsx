import { HeroPosterArc, type ArcPoster } from './HeroPosterArc';

interface HeroVisualProps {
  posters: ArcPoster[];
}

export function HeroVisual({ posters }: HeroVisualProps) {
  return (
    <>
      <HeroPosterArc posters={posters} />
      <h1
        id="home-hero-heading"
        className="max-w-3xl text-center font-display text-[32px] font-medium leading-[1.08] tracking-[-0.025em] text-text sm:text-[60px] sm:leading-[1.02] sm:tracking-[-0.05em]"
      >
        Turn your film diary into cinema stories
      </h1>
    </>
  );
}

export function CompactHeroVisual() {
  return (
    <h1
      id="home-empty-heading"
      className="max-w-3xl font-display text-[32px] font-medium leading-[1.1] tracking-[-0.025em] text-text sm:text-[40px]"
    >
      Turn your film diary into cinema stories
    </h1>
  );
}
