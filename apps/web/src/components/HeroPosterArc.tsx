import Image from 'next/image';

export interface ArcPoster {
  url: string;
  title: string;
}

interface HeroPosterArcProps {
  posters: ArcPoster[];
}

const slots = [
  { rotate: -12, y: 18, width: 'w-[114px] md:w-[136px] lg:w-[154px]', z: 'z-10', shadow: 'shadow-[0_18px_36px_-14px_rgba(0,0,0,0.48)]', hideOnMobile: true },
  { rotate: -6, y: 6, width: 'w-[120px] md:w-[148px] lg:w-[172px]', z: 'z-20', shadow: 'shadow-[0_22px_44px_-14px_rgba(0,0,0,0.58)]', hideOnMobile: false },
  { rotate: 0, y: -6, width: 'w-[140px] md:w-[170px] lg:w-[198px]', z: 'z-30', shadow: 'shadow-[0_28px_56px_-14px_rgba(0,0,0,0.68)]', hideOnMobile: false },
  { rotate: 6, y: 6, width: 'w-[120px] md:w-[148px] lg:w-[172px]', z: 'z-20', shadow: 'shadow-[0_22px_44px_-14px_rgba(0,0,0,0.58)]', hideOnMobile: false },
  { rotate: 12, y: 18, width: 'w-[114px] md:w-[136px] lg:w-[154px]', z: 'z-10', shadow: 'shadow-[0_18px_36px_-14px_rgba(0,0,0,0.48)]', hideOnMobile: true },
];

export function HeroPosterArc({ posters }: HeroPosterArcProps) {
  const filled = posters.slice(0, slots.length);
  const center = Math.floor(slots.length / 2);
  const count = filled.length === 0 ? slots.length : filled.length;
  const offset = Math.max(0, center - Math.floor(count / 2));

  return (
    <div
      aria-hidden="true"
      className="flex h-[226px] items-center justify-center py-3 [perspective:1200px] sm:h-[320px] sm:py-4"
    >
      {Array.from({ length: count }).map((_, index) => {
        const slot = slots[offset + index] ?? slots[center]!;
        const poster = filled[index];
        const isCenter = offset + index === center;
        return (
          <div
            key={`${poster?.url ?? 'placeholder'}-${index}`}
            className={`${slot.width} ${slot.z} ${slot.hideOnMobile ? 'hidden sm:block' : ''} relative -mx-1.5 shrink-0 transition-transform duration-300 ease-out hover:z-40 hover:-translate-y-2 sm:-mx-2`}
          >
            <div
              className={`aspect-[2/3] overflow-hidden rounded-sm border border-line/80 bg-surface ${slot.shadow}`}
              style={{
                transform: `rotate(${slot.rotate}deg) translateY(${slot.y}px)`,
              }}
            >
              {poster &&
                (isCenter ? (
                  <Image
                    src={poster.url}
                    alt=""
                    width={342}
                    height={513}
                    sizes="(min-width: 640px) 198px, 140px"
                    className="h-full w-full object-cover"
                    priority
                    fetchPriority="high"
                  />
                ) : (
                  <img
                    src={poster.url}
                    alt=""
                    width={342}
                    height={513}
                    sizes="(min-width: 640px) 172px, 120px"
                    className="h-full w-full object-cover"
                    loading="lazy"
                    fetchPriority="low"
                    decoding="async"
                  />
                ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
