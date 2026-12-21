import { NextRequest } from "next/server";
import { TmdbSearchRequestSchema } from "@reelstory/validation";
import { searchTmdbMovies } from "@/lib/server/tmdb-gateway";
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
  const parsed = TmdbSearchRequestSchema.safeParse({
    query: searchParams.get("query") ?? undefined,
    page: searchParams.get("page") ?? undefined,
    year: searchParams.get("year") ?? undefined,
  });

  if (!parsed.success) {
    return apiErrorResponse(
      "invalid_search",
      "Enter a title, valid page, and optional release year.",
      400,
    );
  }

  try {
    return apiJson(await searchTmdbMovies(parsed.data), CACHE_POLICIES.search);
  } catch (error) {
    return tmdbFailureResponse(error);
  }
}
