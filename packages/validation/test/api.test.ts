import { describe, expect, it } from "bun:test";
import {
  API_ERROR_CODES,
  ApiErrorSchema,
  LetterboxdAvatarQuerySchema,
  LetterboxdResolveQuerySchema,
  LetterboxdRssQuerySchema,
  TmdbTrendingRequestSchema,
} from "../src";

describe("API error contract", () => {
  it("accepts every declared error code", () => {
    for (const code of API_ERROR_CODES) {
      const result = ApiErrorSchema.safeParse({
        error: { code, message: "Something failed." },
      });
      expect(result.success).toBe(true);
    }
  });

  it("rejects unknown codes and empty messages", () => {
    expect(
      ApiErrorSchema.safeParse({ error: { code: "nope", message: "x" } })
        .success,
    ).toBe(false);
    expect(
      ApiErrorSchema.safeParse({ error: { code: "server_error", message: "" } })
        .success,
    ).toBe(false);
  });

  it("keeps retry information optional and positive", () => {
    const withRetry = ApiErrorSchema.parse({
      error: {
        code: "rate_limited",
        message: "Slow down.",
        retryAfterSeconds: 9,
      },
    });
    expect(withRetry.error.retryAfterSeconds).toBe(9);
    expect(
      ApiErrorSchema.safeParse({
        error: {
          code: "rate_limited",
          message: "Slow down.",
          retryAfterSeconds: 0,
        },
      }).success,
    ).toBe(false);
  });
});

describe("API v1 request schemas", () => {
  it("defaults trending to page 1, week window, and caps pages", () => {
    expect(TmdbTrendingRequestSchema.parse({})).toEqual({
      page: 1,
      window: "week",
    });
    expect(TmdbTrendingRequestSchema.safeParse({ page: "101" }).success).toBe(
      false,
    );
    expect(
      TmdbTrendingRequestSchema.safeParse({ window: "month" }).success,
    ).toBe(false);
  });

  it("validates Letterboxd query inputs", () => {
    expect(
      LetterboxdRssQuerySchema.safeParse({ username: "dave" }).success,
    ).toBe(true);
    expect(LetterboxdRssQuerySchema.safeParse({ username: "  " }).success).toBe(
      false,
    );
    expect(
      LetterboxdAvatarQuerySchema.safeParse({
        url: "https://a.ltrbxd.com/x.jpg",
      }).success,
    ).toBe(true);
    expect(LetterboxdAvatarQuerySchema.safeParse({ url: "" }).success).toBe(
      false,
    );
    expect(
      LetterboxdResolveQuerySchema.safeParse({
        url: "https://letterboxd.com/dave/",
      }).success,
    ).toBe(true);
  });
});
