import {
  LetterboxdResolveResponseSchema,
  type LetterboxdResolveResponse,
} from "@reelstory/validation";
import {
  ApiRequester,
  type ApiClientOptions,
  type RequestOptions,
} from "./request";

export interface LetterboxdFeedResult {
  username: string;
  xml: string;
}

export class LetterboxdClient {
  private readonly requester: ApiRequester;

  constructor(options: ApiClientOptions = {}) {
    this.requester = new ApiRequester(options);
  }

  async getRss(
    username: string,
    options: RequestOptions = {},
  ): Promise<LetterboxdFeedResult> {
    const { body, headers } = await this.requester.text(
      `/api/v1/letterboxd/rss?username=${encodeURIComponent(username)}`,
      options,
    );
    const header = headers.get("x-letterboxd-username");
    return {
      username: header ? decodeURIComponent(header) : username.toLowerCase(),
      xml: body,
    };
  }

  async resolve(
    url: string,
    options: RequestOptions = {},
  ): Promise<LetterboxdResolveResponse> {
    return this.requester.json(
      `/api/v1/letterboxd/resolve?url=${encodeURIComponent(url)}`,
      LetterboxdResolveResponseSchema,
      options,
    );
  }

  avatarUrl(url: string): string {
    return `/api/v1/letterboxd/avatar?url=${encodeURIComponent(url)}`;
  }
}
