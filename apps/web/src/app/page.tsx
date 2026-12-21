import { tmdbPosterImageUrl } from '@reelstory/movie-providers';
import { CompactHeroVisual, HeroVisual } from '@/components/HeroVisual';
import { HomeClient } from '@/components/HomeClient';
import { getTrendingMovies } from '@/lib/server/tmdb-gateway';
import { warmHeroPoster } from '@/lib/server/warm-hero-poster';

export const revalidate = 21600;

async function loadTrendingPosters() {
  try {
    const trending = await getTrendingMovies({ page: 1, window: 'week' });
    const posters = trending.results
      .slice(0, 5)
      .map((movie) => ({
        url: tmdbPosterImageUrl(movie.posterPath, 'thumbnail') ?? '',
        title: movie.title,
      }))
      .filter((poster) => poster.url);
    const center = posters[Math.floor(posters.length / 2)];
    if (center) await warmHeroPoster(center.url);
    return posters;
  } catch {
    return [];
  }
}

export default async function Page() {
  const posters = await loadTrendingPosters();
  const heroMode = posters.length > 0 ? 'full' : 'compact';

  return (
    <HomeClient
      heroMode={heroMode}
      heroVisual={
        heroMode === 'full' ? (
          <HeroVisual posters={posters} />
        ) : (
          <CompactHeroVisual />
        )
      }
    />
  );
}
