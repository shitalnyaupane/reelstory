import type { ApiErrorCode } from "@reelstory/validation";

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode | "network_error" | "invalid_response";
  readonly retryAfterSeconds?: number;

  constructor(
    status: number,
    code: ApiErrorCode | "network_error" | "invalid_response",
    message: string,
    retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}
