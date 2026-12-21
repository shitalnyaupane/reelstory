import {
  getTmdbMovieDetails,
  TmdbGatewayFailure,
} from "@/lib/server/tmdb-gateway";
import { tmdbFailureResponse } from "@/lib/server/tmdb-failure-response";
import {
  apiJson,
  CACHE_POLICIES,
  guardRateLimit,
} from "@/lib/server/api-response";

interface RouteContext {
  params: Promise<{ tmdbId: string }>;
}

export async function GET(request: Request, { params }: RouteContext) {
  const limited = guardRateLimit(request);
  if (limited) return limited;

  try {
    const { tmdbId } = await params;
    if (!/^[1-9]\d{0,11}$/.test(tmdbId)) {
      throw new TmdbGatewayFailure(
        400,
        "invalid_tmdb_id",
        "Movie ID must be a positive integer.",
      );
    }
    return apiJson(
      await getTmdbMovieDetails(Number(tmdbId)),
      CACHE_POLICIES.movieDetails,
    );
  } catch (error) {
    return tmdbFailureResponse(error);
  }
}
