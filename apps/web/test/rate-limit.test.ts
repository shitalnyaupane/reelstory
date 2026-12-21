import { describe, expect, it } from "bun:test";
import { createRateLimiter } from "../src/lib/rate-limit";

function clock(start = 0) {
  let value = start;
  return {
    now: () => value,
    advance(ms: number) {
      value += ms;
    },
  };
}

describe("createRateLimiter", () => {
  it("allows requests up to the limit and blocks the rest", () => {
    const limiter = createRateLimiter({ limit: 2, windowMs: 60_000 });
    expect(limiter.check("a").allowed).toBe(true);
    expect(limiter.check("a").allowed).toBe(true);
    const blocked = limiter.check("a");
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBe(60);
  });

  it("keys buckets independently", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 60_000 });
    expect(limiter.check("a").allowed).toBe(true);
    expect(limiter.check("b").allowed).toBe(true);
    expect(limiter.check("a").allowed).toBe(false);
  });

  it("resets after the window expires", () => {
    const c = clock();
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000, now: c.now });
    expect(limiter.check("a").allowed).toBe(true);
    expect(limiter.check("a").allowed).toBe(false);
    c.advance(1001);
    expect(limiter.check("a").allowed).toBe(true);
  });

  it("evicts the least recently used key at the size cap", () => {
    const limiter = createRateLimiter({
      limit: 1,
      windowMs: 60_000,
      maxEntries: 2,
    });
    limiter.check("a");
    limiter.check("b");
    limiter.check("a");
    limiter.check("c");
    expect(limiter.size()).toBe(2);
    expect(limiter.check("b").allowed).toBe(true);
  });

  it("rejects invalid configuration", () => {
    expect(() => createRateLimiter({ limit: 0, windowMs: 1000 })).toThrow();
    expect(() => createRateLimiter({ limit: 1, windowMs: -1 })).toThrow();
  });
});
