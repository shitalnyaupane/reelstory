import { describe, expect, it } from "bun:test";
import {
  classifyLetterboxdUrl,
  type LetterboxdUrlClassification,
} from "../src";

const ALL_KINDS = new Set<LetterboxdUrlClassification["kind"]>([
  "profile",
  "review",
  "diary",
  "film",
  "short-link",
  "invalid",
  "hostile",
]);

function expectRejected(input: string, kind: "invalid" | "hostile"): void {
  const result = classifyLetterboxdUrl(input);
  expect(result.kind).toBe(kind);
  if (result.kind === "invalid" || result.kind === "hostile") {
    expect(result.reason.length).toBeGreaterThan(0);
  }
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

describe("classifyLetterboxdUrl profiles", () => {
  it("classifies profile URLs, www hosts, queries, and @handles", () => {
    const cases: Array<[string, string]> = [
      ["https://letterboxd.com/cineast/", "cineast"],
      ["http://letterboxd.com/cineast", "cineast"],
      ["https://www.letterboxd.com/Cineast/", "cineast"],
      ["https://LETTERBOXD.COM/CINEAST/?utm_source=feed#top", "cineast"],
      ["letterboxd.com/cineast", "cineast"],
      ["https://letterboxd.com/dave_1-x/", "dave_1-x"],
      ["@Cineast", "cineast"],
    ];
    for (const [input, username] of cases) {
      expect(classifyLetterboxdUrl(input)).toEqual({
        kind: "profile",
        username,
      });
    }
  });
});

describe("classifyLetterboxdUrl reviews and diary entries", () => {
  it("classifies review URLs", () => {
    const cases: Array<[string, string, string]> = [
      [
        "https://letterboxd.com/cineast/film/past-lives/",
        "cineast",
        "past-lives",
      ],
      [
        "http://letterboxd.com/cineast/film/past-lives",
        "cineast",
        "past-lives",
      ],
      [
        "https://www.letterboxd.com/Cineast/Film/Past-Lives/?x=1",
        "cineast",
        "Past-Lives",
      ],
      ["letterboxd.com/cineast/film/past-lives/", "cineast", "past-lives"],
    ];
    for (const [input, username, filmSlug] of cases) {
      expect(classifyLetterboxdUrl(input)).toEqual({
        kind: "review",
        username,
        filmSlug,
      });
    }
  });

  it("classifies diary entry numbers", () => {
    const cases: Array<[string, number]> = [
      ["https://letterboxd.com/cineast/film/past-lives/2/", 2],
      ["https://letterboxd.com/cineast/film/past-lives/10", 10],
      ["http://www.letterboxd.com/CINEAST/film/past-lives/02/", 2],
      ["https://letterboxd.com/cineast/film/past-lives/2/?rating=4", 2],
    ];
    for (const [input, entryNumber] of cases) {
      expect(classifyLetterboxdUrl(input)).toEqual({
        kind: "diary",
        username: "cineast",
        filmSlug: "past-lives",
        entryNumber,
      });
    }
  });
});

describe("classifyLetterboxdUrl film pages", () => {
  it("classifies film URLs", () => {
    const cases: Array<[string, string]> = [
      ["https://letterboxd.com/film/past-lives/", "past-lives"],
      ["http://www.letterboxd.com/film/past-lives-2023", "past-lives-2023"],
      ["letterboxd.com/film/amelie-2001/", "amelie-2001"],
    ];
    for (const [input, filmSlug] of cases) {
      expect(classifyLetterboxdUrl(input)).toEqual({ kind: "film", filmSlug });
    }
  });
});

describe("classifyLetterboxdUrl short links", () => {
  it("returns boxd.it links without resolving them", () => {
    const cases: Array<[string, string]> = [
      ["https://boxd.it/abc", "https://boxd.it/abc"],
      ["http://boxd.it/53rbr", "http://boxd.it/53rbr"],
      ["boxd.it/abc", "boxd.it/abc"],
      [
        "https://boxd.it/abc/?utm_source=x",
        "https://boxd.it/abc/?utm_source=x",
      ],
      ["https://BOXD.IT/AbC", "https://BOXD.IT/AbC"],
    ];
    for (const [input, url] of cases) {
      expect(classifyLetterboxdUrl(input)).toEqual({ kind: "short-link", url });
    }
  });
});

describe("classifyLetterboxdUrl invalid inputs", () => {
  it("rejects empty, ambiguous, unsupported, and malformed inputs", () => {
    const inputs = [
      "",
      "   ",
      "\t\n",
      "dave",
      "not a url",
      "https://letterboxd.com/",
      "https://letterboxd.com",
      "https://letterboxd.com/lists/123/",
      "https://letterboxd.com/tags/horror/",
      "https://letterboxd.com/activity/",
      "https://letterboxd.com/cineast/activity/",
      "https://letterboxd.com/cineast/watchlist/",
      "https://letterboxd.com/cineast/rss/",
      "https://letterboxd.com/film/",
      "https://letterboxd.com/cineast/film/",
      "https://letterboxd.com/cineast/film/past-lives/2/comments/",
      "https://letterboxd.com/cineast/film/past-lives/zero/",
      "https://letterboxd.com/cineast/film/past-lives/0/",
      "https://letterboxd.com/cineast!/",
      "https://letterboxd.com/cin east/",
      "https://letterboxd.com/café/",
      "https://letterboxd.com/日本語/",
      "https://letterboxd.com/film/千と千尋/",
      "https://letterboxd.com/film/past%20lives/",
      "https://letterboxd.com/%zz/",
      "https://boxd.it/",
      "ftp://letterboxd.com/cineast/",
      "mailto:dave@letterboxd.com",
      "file:///etc/passwd",
      "@",
      "@dave!",
      "@日本語",
      "日本語",
      "🎬",
    ];
    for (const input of inputs) {
      expectRejected(input, "invalid");
    }
  });
});

describe("classifyLetterboxdUrl hostile inputs", () => {
  it("flags untrusted hosts, lookalikes, credentials, schemes, and oversized input", () => {
    const inputs = [
      "https://example.com/cineast/",
      "https://letterboxd.com.evil.com/cineast/",
      "https://evil-letterboxd.com/cineast/",
      "https://letterboxd.co/cineast/",
      "letterboxd.co/cineast",
      "https://user:pass@letterboxd.com/cineast/",
      "https://user@letterboxd.com/cineast/",
      "https://letterboxd.com@evil.com/cineast/",
      "javascript:alert(1)",
      "JavaScript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "vbscript:msgbox(1)",
      "https://letterboxd.com:8443/cineast/",
      "https://boxd.it.evil.com/abc",
      "https://www.letterboxd.com.evil.com/cineast/",
      "https://letterboxd.com./cineast/",
      "https://127.0.0.1/cineast/",
      "https://[::1]/cineast/",
      `https://letterboxd.com/${"a".repeat(10_000)}`,
      "a".repeat(10_000),
      "https://letterboxd.com/cineast/\u0000/",
      "https://letterboxd.com/cineast/\n/",
      "https://letterboxd.com/cineast/\u007f/",
    ];
    for (const input of inputs) {
      expectRejected(input, "hostile");
    }
  });

  it("enforces the 2048 character limit at the boundary", () => {
    expect(classifyLetterboxdUrl("a".repeat(2048)).kind).toBe("invalid");
    expect(classifyLetterboxdUrl("a".repeat(2049)).kind).toBe("hostile");
  });
});

describe("classifyLetterboxdUrl robustness", () => {
  it("never throws on unicode, malformed, or adversarial strings", () => {
    const inputs = [
      "\uD800",
      "\uDFFF",
      "\uD800\uDFFF",
      "%",
      "%%%",
      "%E0%A4%A",
      "https://letterboxd.com/%E0%A4%A/",
      "https://",
      "://",
      "http://[",
      "http://[]/",
      "javascript:",
      "data:",
      "\u0000".repeat(10),
      "🎬".repeat(100),
      `https://letterboxd.com/${"🎬".repeat(100)}`,
      `${" ".repeat(3000)}x`,
    ];
    for (const input of inputs) {
      expect(() => classifyLetterboxdUrl(input)).not.toThrow();
      expect(ALL_KINDS.has(classifyLetterboxdUrl(input).kind)).toBe(true);
    }
  });

  it("returns only well-formed classifications for fuzzed input", () => {
    const alphabet = [
      "a",
      "b",
      "c",
      "A",
      "Z",
      "0",
      "9",
      ":",
      "/",
      "?",
      "#",
      "[",
      "]",
      "@",
      "!",
      "$",
      "&",
      "'",
      "(",
      ")",
      "*",
      "+",
      ",",
      ";",
      "=",
      ".",
      "-",
      "_",
      "%",
      "\\",
      " ",
      "\t",
      "\n",
      "\u0000",
      "\u007f",
      "é",
      "日",
      "🎬",
      "❤",
      "\u2028",
      "\uD800",
    ];
    const random = mulberry32(0x5eed);
    for (let iteration = 0; iteration < 1000; iteration += 1) {
      const length = Math.floor(random() * 300);
      let value = "";
      for (let index = 0; index < length; index += 1) {
        value += alphabet[Math.floor(random() * alphabet.length)] ?? "";
      }
      const result = classifyLetterboxdUrl(value);
      expect(ALL_KINDS.has(result.kind)).toBe(true);
      switch (result.kind) {
        case "profile":
          expect(result.username).toMatch(/^[a-z0-9_-]+$/);
          break;
        case "review":
          expect(result.username.length).toBeGreaterThan(0);
          expect(result.filmSlug.length).toBeGreaterThan(0);
          break;
        case "diary":
          expect(result.entryNumber).toBeGreaterThanOrEqual(1);
          break;
        case "film":
          expect(result.filmSlug.length).toBeGreaterThan(0);
          break;
        case "short-link":
          expect(result.url.length).toBeGreaterThan(0);
          break;
        case "invalid":
        case "hostile":
          expect(result.reason.length).toBeGreaterThan(0);
          break;
      }
    }
  });

  it("is pure and deterministic", () => {
    const inputs = [
      "https://letterboxd.com/cineast/",
      "javascript:alert(1)",
      "boxd.it/abc",
      "",
    ];
    for (const input of inputs) {
      expect(classifyLetterboxdUrl(input)).toEqual(
        classifyLetterboxdUrl(input),
      );
    }
  });
});
