import "server-only";
import type { ApiErrorCode } from "@reelstory/validation";
import { apiErrorResponse } from "./api-response";
import { TmdbGatewayFailure } from "./tmdb-gateway";

export function tmdbFailureResponse(error: unknown) {
  if (error instanceof TmdbGatewayFailure) {
    return apiErrorResponse(
      error.code as ApiErrorCode,
      error.message,
      error.status,
      error.retryAfterSeconds,
    );
  }
  return apiErrorResponse(
    "server_error",
    "TMDB gateway could not complete the request.",
    500,
  );
}
