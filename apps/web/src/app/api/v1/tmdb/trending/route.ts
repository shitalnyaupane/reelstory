import { NextRequest } from "next/server";
import { TmdbTrendingRequestSchema } from "@reelstory/validation";
import { getTrendingMovies } from "@/lib/server/tmdb-gateway";
import { tmdbFailureResponse } from "@/lib/server/tmdb-failure-response";
import {
  apiErrorResponse,
  apiJson,
  CACHE_POLICIES,
  guardRateLimit,
} from "@/lib/server/api-response";

export async function GET(request: NextRequest) {
  const limited = guardRateLimit(request);
  if (limited) return limited;

  const searchParams = request.nextUrl.searchParams;
  const parsed = TmdbTrendingRequestSchema.safeParse({
    page: searchParams.get("page") ?? undefined,
    window: searchParams.get("window") ?? undefined,
  });

  if (!parsed.success) {
    return apiErrorResponse(
      "invalid_request",
      "Use a page between 1 and 100 and a window of day or week.",
      400,
    );
  }

  try {
    return apiJson(
      await getTrendingMovies(parsed.data),
      CACHE_POLICIES.trending,
    );
  } catch (error) {
    return tmdbFailureResponse(error);
  }
}
