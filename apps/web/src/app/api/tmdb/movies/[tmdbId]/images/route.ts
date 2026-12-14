import { NextResponse } from "next/server";
import {
  getTmdbMovieImages,
  TmdbGatewayFailure,
} from "@/lib/server/tmdb-gateway";
import { tmdbFailureResponse } from "@/lib/server/tmdb-failure-response";

interface RouteContext {
  params: Promise<{ tmdbId: string }>;
}

export async function GET(request: Request, { params }: RouteContext) {
  try {
    const { tmdbId } = await params;
    if (!/^[1-9]\d{0,11}$/.test(tmdbId)) {
      throw new TmdbGatewayFailure(
        400,
        "invalid_tmdb_id",
        "Movie ID must be a positive integer.",
      );
    }

    const allLanguages = new URL(request.url).searchParams.get("allLanguages");
    if (
      allLanguages !== null &&
      allLanguages !== "true" &&
      allLanguages !== "false"
    ) {
      throw new TmdbGatewayFailure(
        400,
        "invalid_images_query",
        "allLanguages must be true or false.",
      );
    }

    return NextResponse.json(
      await getTmdbMovieImages(Number(tmdbId), allLanguages === "true"),
    );
  } catch (error) {
    return tmdbFailureResponse(error);
  }
}
