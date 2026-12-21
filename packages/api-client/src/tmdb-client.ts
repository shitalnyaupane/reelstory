import {
  TmdbImagesResponseSchema,
  TmdbMovieSchema,
  TmdbSearchRequestSchema,
  TmdbSearchResponseSchema,
  TmdbTrendingRequestSchema,
  TmdbTrendingResponseSchema,
  type Movie,
  type TmdbImagesResponse,
  type TmdbMovie,
  type TmdbSearchRequest,
  type TmdbSearchResponse,
  type TmdbTrendingRequest,
  type TmdbTrendingResponse,
} from "@reelstory/validation";
import {
  tmdbBackdropImageUrl,
  tmdbPosterImageUrl,
} from "@reelstory/movie-providers";
import {
  ApiRequester,
  type ApiClientOptions,
  type RequestOptions,
} from "./request";

export type TmdbGatewayClientOptions = ApiClientOptions;

export class TmdbClient {
  private readonly requester: ApiRequester;

  constructor(options: TmdbGatewayClientOptions = {}) {
    this.requester = new ApiRequester(options);
  }

  async searchMovies(
    request: TmdbSearchRequest,
    signal?: AbortSignal,
  ): Promise<TmdbSearchResponse> {
    const params = TmdbSearchRequestSchema.parse(request);
    const query = new URLSearchParams({
      query: params.query,
      page: String(params.page),
    });
    if (params.year !== undefined) query.set("year", String(params.year));

    return this.requester.json(
      `/api/v1/tmdb/search?${query.toString()}`,
      TmdbSearchResponseSchema,
      { signal },
    );
  }

  async getMovieDetails(
    tmdbId: number,
    signal?: AbortSignal,
  ): Promise<TmdbMovie> {
    if (!Number.isSafeInteger(tmdbId) || tmdbId <= 0) {
      throw new Error("Invalid movie ID.");
    }
    return this.requester.json(
      `/api/v1/tmdb/movies/${tmdbId}`,
      TmdbMovieSchema,
      { signal },
    );
  }

  async getMovieImages(
    tmdbId: number,
    allLanguages = false,
    options: RequestOptions = {},
  ): Promise<TmdbImagesResponse> {
    if (!Number.isSafeInteger(tmdbId) || tmdbId <= 0) {
      throw new Error("Invalid movie ID.");
    }
    const query = allLanguages ? "?allLanguages=true" : "";
    return this.requester.json(
      `/api/v1/tmdb/movies/${tmdbId}/images${query}`,
      TmdbImagesResponseSchema,
      options,
    );
  }

  async getTrendingMovies(
    request: TmdbTrendingRequest = { page: 1, window: "week" },
    signal?: AbortSignal,
  ): Promise<TmdbTrendingResponse> {
    const params = TmdbTrendingRequestSchema.parse(request);
    const query = new URLSearchParams({
      page: String(params.page),
      window: params.window,
    });
    return this.requester.json(
      `/api/v1/tmdb/trending?${query.toString()}`,
      TmdbTrendingResponseSchema,
      { signal },
    );
  }

  toMovieRecord(movie: TmdbMovie, id: string): Movie {
    return {
      id,
      tmdbId: movie.tmdbId,
      title: movie.title,
      originalTitle: movie.originalTitle,
      releaseDate: movie.releaseDate ?? undefined,
      releaseYear: movie.releaseYear ?? undefined,
      overview: movie.overview,
      posterPath: movie.posterPath,
      backdropPath: movie.backdropPath,
      posterUrl: tmdbPosterImageUrl(movie.posterPath, "preview") ?? "",
      backdropUrl: tmdbBackdropImageUrl(movie.backdropPath, "preview"),
      director: movie.director ?? undefined,
      runtimeMinutes: movie.runtimeMinutes ?? undefined,
      genres: movie.genres,
    };
  }
}
