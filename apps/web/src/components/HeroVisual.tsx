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
        className="max-w-3xl text-center font-display text-[32px] font-medium leading-[1.05] tracking-[-0.01em] text-text sm:text-[56px] sm:leading-[0.98]"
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
      className="max-w-3xl font-display text-[32px] font-medium leading-tight text-text sm:text-[40px]"
    >
      Turn your film diary into cinema stories
    </h1>
  );
}
