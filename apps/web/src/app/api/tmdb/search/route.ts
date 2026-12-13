import { NextRequest, NextResponse } from "next/server";
import { TmdbSearchRequestSchema } from "@reelstory/validation";
import { searchTmdbMovies } from "@/lib/server/tmdb-gateway";
import { tmdbFailureResponse } from "@/lib/server/tmdb-failure-response";

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const parsed = TmdbSearchRequestSchema.safeParse({
    query: searchParams.get("query") ?? undefined,
    page: searchParams.get("page") ?? undefined,
    year: searchParams.get("year") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: "invalid_search",
          message: "Enter a title, valid page, and optional release year.",
        },
      },
      { status: 400 },
    );
  }

  try {
    return NextResponse.json(await searchTmdbMovies(parsed.data));
  } catch (error) {
    return tmdbFailureResponse(error);
  }
}
