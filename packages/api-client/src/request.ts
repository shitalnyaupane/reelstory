import { ApiErrorSchema } from "@reelstory/validation";
import { ApiClientError } from "./errors";

export interface ApiClientOptions {
  baseUrl?: string;
  fetcher?: typeof fetch;
}

export interface RequestOptions {
  signal?: AbortSignal;
}

export class ApiRequester {
  private readonly baseUrl: string;
  private readonly fetcher: typeof fetch;

  constructor(options: ApiClientOptions = {}) {
    this.baseUrl = options.baseUrl?.replace(/\/+$/, "") ?? "";
    const fetcher = options.fetcher ?? fetch;
    this.fetcher = (input, init) => fetcher(input, init);
  }

  async json<T>(
    path: string,
    schema: { parse(value: unknown): T },
    options: RequestOptions = {},
  ): Promise<T> {
    const response = await this.send(path, options);
    let body: unknown;
    try {
      body = await response.json();
    } catch {
      body = null;
    }

    if (!response.ok) {
      const parsed = ApiErrorSchema.safeParse(body);
      throw new ApiClientError(
        response.status,
        parsed.success ? parsed.data.error.code : "invalid_response",
        parsed.success ? parsed.data.error.message : "The request failed.",
        parsed.success ? parsed.data.error.retryAfterSeconds : undefined,
      );
    }

    try {
      return schema.parse(body);
    } catch {
      throw new ApiClientError(
        502,
        "invalid_response",
        "ReelStory received invalid data.",
      );
    }
  }

  async text(
    path: string,
    options: RequestOptions = {},
  ): Promise<{ body: string; headers: Headers }> {
    const response = await this.send(path, options);
    const body = await response.text();

    if (!response.ok) {
      let parsed = null;
      try {
        parsed = ApiErrorSchema.parse(JSON.parse(body));
      } catch {
        parsed = null;
      }
      throw new ApiClientError(
        response.status,
        parsed ? parsed.error.code : "invalid_response",
        parsed ? parsed.error.message : "The request failed.",
        parsed ? parsed.error.retryAfterSeconds : undefined,
      );
    }

    return { body, headers: response.headers };
  }

  private async send(path: string, options: RequestOptions): Promise<Response> {
    try {
      return await this.fetcher(`${this.baseUrl}${path}`, {
        headers: { Accept: "application/json" },
        signal: options.signal,
      });
    } catch (error) {
      if (options.signal?.aborted) throw error;
      throw new ApiClientError(
        0,
        "network_error",
        "Could not reach ReelStory.",
      );
    }
  }
}
