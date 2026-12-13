import {
  TmdbMovieSchema,
  TmdbSearchRequestSchema,
  TmdbSearchResponseSchema,
  type Movie,
  type TmdbMovie,
  type TmdbSearchRequest,
  type TmdbSearchResponse,
} from "@reelstory/validation";
import { tmdbBackdropImageUrl, tmdbPosterImageUrl } from "./tmdb-image-url";

interface TmdbGatewayErrorBody {
  error?: {
    code?: string;
    message?: string;
    retryAfterSeconds?: number;
  };
}

class TmdbGatewayError extends Error {
  readonly status: number;
  readonly code: string;
  readonly retryAfterSeconds?: number;

  constructor(
    status: number,
    code: string,
    message: string,
    retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = "TmdbGatewayError";
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export interface TmdbGatewayClientOptions {
  baseUrl?: string;
  fetcher?: typeof fetch;
}

export class TmdbClient {
  private readonly baseUrl: string;
  private readonly fetcher: typeof fetch;

  constructor(options: TmdbGatewayClientOptions = {}) {
    this.baseUrl = options.baseUrl?.replace(/\/+$/, "") ?? "";
    const fetcher = options.fetcher ?? fetch;
    this.fetcher = (input, init) => fetcher(input, init);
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

    return this.request(
      `/api/tmdb/search?${query.toString()}`,
      TmdbSearchResponseSchema,
      signal,
    );
  }

  async getMovieDetails(
    tmdbId: number,
    signal?: AbortSignal,
  ): Promise<TmdbMovie> {
    if (!Number.isSafeInteger(tmdbId) || tmdbId <= 0) {
      throw new TmdbGatewayError(400, "invalid_tmdb_id", "Invalid movie ID.");
    }

    return this.request(`/api/tmdb/movies/${tmdbId}`, TmdbMovieSchema, signal);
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

  private async request<T>(
    path: string,
    schema: { parse(value: unknown): T },
    signal?: AbortSignal,
  ): Promise<T> {
    let response: Response;
    try {
      response = await this.fetcher(`${this.baseUrl}${path}`, {
        headers: { Accept: "application/json" },
        signal,
      });
    } catch (error) {
      if (signal?.aborted) throw error;
      throw new TmdbGatewayError(
        0,
        "network_error",
        "Could not reach ReelStory movie search.",
      );
    }

    let body: unknown;
    try {
      body = await response.json();
    } catch {
      body = null;
    }

    if (!response.ok) {
      const errorBody = body as TmdbGatewayErrorBody | null;
      throw new TmdbGatewayError(
        response.status,
        errorBody?.error?.code ?? "request_failed",
        errorBody?.error?.message ?? "Movie request failed.",
        errorBody?.error?.retryAfterSeconds,
      );
    }

    try {
      return schema.parse(body);
    } catch {
      throw new TmdbGatewayError(
        502,
        "invalid_response",
        "ReelStory received invalid movie data.",
      );
    }
  }
}
