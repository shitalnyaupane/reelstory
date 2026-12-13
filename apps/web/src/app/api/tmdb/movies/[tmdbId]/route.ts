import { NextResponse } from "next/server";
import {
  getTmdbMovieDetails,
  TmdbGatewayFailure,
} from "@/lib/server/tmdb-gateway";
import { tmdbFailureResponse } from "@/lib/server/tmdb-failure-response";

interface RouteContext {
  params: Promise<{ tmdbId: string }>;
}

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const { tmdbId } = await params;
    if (!/^[1-9]\d{0,11}$/.test(tmdbId)) {
      throw new TmdbGatewayFailure(
        400,
        "invalid_tmdb_id",
        "Movie ID must be a positive integer.",
      );
    }
    return NextResponse.json(await getTmdbMovieDetails(Number(tmdbId)));
  } catch (error) {
    return tmdbFailureResponse(error);
  }
}
