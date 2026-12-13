import "server-only";
import { NextResponse } from "next/server";
import { TmdbGatewayFailure } from "./tmdb-gateway";

export function tmdbFailureResponse(error: unknown) {
  if (error instanceof TmdbGatewayFailure) {
    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message,
          retryAfterSeconds: error.retryAfterSeconds,
        },
      },
      {
        status: error.status,
        headers: error.retryAfterSeconds
          ? { "Retry-After": String(error.retryAfterSeconds) }
          : undefined,
      },
    );
  }
  return NextResponse.json(
    {
      error: {
        code: "server_error",
        message: "TMDB gateway could not complete the request.",
      },
    },
    { status: 500 },
  );
}
