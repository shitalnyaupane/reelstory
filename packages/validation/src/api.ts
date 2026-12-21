import { z } from "zod";
import { TmdbSearchResponseSchema } from "./schemas";

export const API_ERROR_CODES = [
  "invalid_request",
  "invalid_search",
  "invalid_tmdb_id",
  "invalid_images_query",
  "invalid_username",
  "invalid_avatar_url",
  "invalid_letterboxd_url",
  "tmdb_not_configured",
  "tmdb_timeout",
  "tmdb_unavailable",
  "tmdb_rate_limited",
  "tmdb_credentials_rejected",
  "tmdb_upstream_failure",
  "tmdb_invalid_response",
  "movie_not_found",
  "letterboxd_not_found",
  "letterboxd_profile_not_found",
  "letterboxd_rate_limited",
  "letterboxd_blocked",
  "letterboxd_timeout",
  "letterboxd_unavailable",
  "letterboxd_upstream_failure",
  "letterboxd_invalid_response",
  "letterboxd_invalid_feed",
  "letterboxd_feed_too_large",
  "avatar_too_large",
  "rate_limited",
  "server_error",
] as const;

export const ApiErrorCodeSchema = z.enum(API_ERROR_CODES);
export type ApiErrorCode = z.infer<typeof ApiErrorCodeSchema>;

export const ApiErrorSchema = z.object({
  error: z.object({
    code: ApiErrorCodeSchema,
    message: z.string().min(1),
    retryAfterSeconds: z.number().positive().optional(),
  }),
});
export type ApiError = z.infer<typeof ApiErrorSchema>;

export const TmdbTrendingRequestSchema = z.object({
  page: z.coerce.number().int().min(1).max(100).default(1),
  window: z.enum(["day", "week"]).default("week"),
});
export type TmdbTrendingRequest = z.infer<typeof TmdbTrendingRequestSchema>;

export const TmdbTrendingResponseSchema = TmdbSearchResponseSchema;
export type TmdbTrendingResponse = z.infer<typeof TmdbTrendingResponseSchema>;

export const LetterboxdRssQuerySchema = z.object({
  username: z.string().trim().min(1).max(64),
});
export type LetterboxdRssQuery = z.infer<typeof LetterboxdRssQuerySchema>;

export const LetterboxdAvatarQuerySchema = z.object({
  url: z.string().trim().min(1).max(2048),
});
export type LetterboxdAvatarQuery = z.infer<typeof LetterboxdAvatarQuerySchema>;

export const LetterboxdResolveQuerySchema = z.object({
  url: z.string().trim().min(1).max(2048),
});
export type LetterboxdResolveQuery = z.infer<
  typeof LetterboxdResolveQuerySchema
>;
