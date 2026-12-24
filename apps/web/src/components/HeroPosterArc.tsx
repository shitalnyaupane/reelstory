import Image from 'next/image';

export interface ArcPoster {
  url: string;
  title: string;
}

interface HeroPosterArcProps {
  posters: ArcPoster[];
}

const slots = [
  { rotate: -14, y: 14, width: 'w-[120px] sm:w-[152px]', z: 'z-10', hideOnMobile: true },
  { rotate: -7, y: 5, width: 'w-[128px] sm:w-[170px]', z: 'z-20', hideOnMobile: false },
  { rotate: 0, y: -8, width: 'w-[150px] sm:w-[196px]', z: 'z-30', hideOnMobile: false },
  { rotate: 7, y: 5, width: 'w-[128px] sm:w-[170px]', z: 'z-20', hideOnMobile: false },
  { rotate: 14, y: 14, width: 'w-[120px] sm:w-[152px]', z: 'z-10', hideOnMobile: true },
];

export function HeroPosterArc({ posters }: HeroPosterArcProps) {
  const filled = posters.slice(0, slots.length);
  const center = Math.floor(slots.length / 2);
  const count = filled.length === 0 ? slots.length : filled.length;
  const offset = Math.max(0, center - Math.floor(count / 2));

  return (
    <div
      aria-hidden="true"
      className="flex h-[210px] items-center justify-center py-2 [perspective:1200px] sm:h-[330px]"
    >
      {Array.from({ length: count }).map((_, index) => {
        const slot = slots[offset + index] ?? slots[center]!;
        const poster = filled[index];
        const isCenter = offset + index === center;
        return (
          <div
            key={`${poster?.url ?? 'placeholder'}-${index}`}
            className={`${slot.width} ${slot.z} ${slot.hideOnMobile ? 'hidden sm:block' : ''} relative -mx-3 shrink-0`}
            style={{
              transform: `rotate(${slot.rotate}deg) translateY(${slot.y}px)`,
            }}
          >
            <div className="aspect-[2/3] overflow-hidden rounded-sm border border-line bg-surface shadow-level1">
              {poster &&
                (isCenter ? (
                  <Image
                    src={poster.url}
                    alt=""
                    width={342}
                    height={513}
                    sizes="(min-width: 640px) 196px, 150px"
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
                    sizes="(min-width: 640px) 196px, 168px"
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
