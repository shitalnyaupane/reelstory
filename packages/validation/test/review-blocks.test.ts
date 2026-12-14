import { describe, expect, it } from "bun:test";
import {
  isQuoteBlockActive,
  parseReviewBlocks,
  serializeReviewBlocks,
  toggleQuoteBlocks,
} from "../src";

describe("review blocks", () => {
  it("parses a quote-only review", () => {
    expect(parseReviewBlocks("> one\n> two")).toEqual([
      { type: "quote", lines: ["one", "two"] },
    ]);
  });

  it("parses a normal-only review", () => {
    expect(parseReviewBlocks("one\n\ntwo")).toEqual([
      { type: "normal", lines: ["one"] },
      { type: "normal", lines: ["two"] },
    ]);
  });

  it("parses a quote followed by normal text", () => {
    expect(parseReviewBlocks("> the quote\n\nand the note")).toEqual([
      { type: "quote", lines: ["the quote"] },
      { type: "normal", lines: ["and the note"] },
    ]);
  });

  it("parses multiple quotes", () => {
    expect(parseReviewBlocks("> one\n\nmiddle\n\n> two")).toEqual([
      { type: "quote", lines: ["one"] },
      { type: "normal", lines: ["middle"] },
      { type: "quote", lines: ["two"] },
    ]);
  });

  it("keeps inline formatting inside quotes", () => {
    expect(parseReviewBlocks("> **bold** and *italic*")).toEqual([
      { type: "quote", lines: ["**bold** and *italic*"] },
    ]);
  });

  it("ignores empty lines when parsing", () => {
    expect(parseReviewBlocks("\n\n> one\n\n\n\nfoo\n\n")).toEqual([
      { type: "quote", lines: ["one"] },
      { type: "normal", lines: ["foo"] },
    ]);
  });

  it("round trips through the serializer", () => {
    const blocks = [
      { type: "quote" as const, lines: ["first", "second"] },
      { type: "normal" as const, lines: ["note"] },
      { type: "quote" as const, lines: ["closing"] },
    ];
    const markdown = serializeReviewBlocks(blocks);

    expect(markdown).toBe("> first\n> second\n\nnote\n\n> closing");
    expect(parseReviewBlocks(markdown)).toEqual(blocks);
    expect(serializeReviewBlocks(parseReviewBlocks(markdown))).toBe(markdown);
  });

  it("serializes an empty review to an empty string", () => {
    expect(serializeReviewBlocks(parseReviewBlocks(""))).toBe("");
  });
});

describe("quote toolbar", () => {
  const review = "first paragraph\n\nsecond paragraph";

  it("quotes the paragraph under the cursor", () => {
    const result = toggleQuoteBlocks(review, { start: 3, end: 3 });

    expect(result.markdown).toBe("> first paragraph\n\nsecond paragraph");
    expect(isQuoteBlockActive(result.markdown, result.selection.start)).toBe(
      true,
    );
  });

  it("removes the quote when the cursor is already inside one", () => {
    const result = toggleQuoteBlocks("> first paragraph\n\nsecond paragraph", {
      start: 5,
      end: 5,
    });

    expect(result.markdown).toBe("first paragraph\n\nsecond paragraph");
  });

  it("quotes every touched paragraph in a mixed selection", () => {
    const result = toggleQuoteBlocks(review, { start: 0, end: review.length });

    expect(result.markdown).toBe("> first paragraph\n\n> second paragraph");
  });

  it("removes quotes from every touched paragraph on the next click", () => {
    const quoted = "> first paragraph\n\n> second paragraph";
    const result = toggleQuoteBlocks(quoted, {
      start: 0,
      end: quoted.length,
    });

    expect(result.markdown).toBe(review);
  });

  it("keeps a multi-line paragraph together", () => {
    const result = toggleQuoteBlocks("line one\nline two\n\nother", {
      start: 2,
      end: 2,
    });

    expect(result.markdown).toBe("> line one\n> line two\n\nother");
  });

  it("reports whether the cursor is inside a quote block", () => {
    const markdown = "> quote\n\nnormal";

    expect(isQuoteBlockActive(markdown, 3)).toBe(true);
    expect(isQuoteBlockActive(markdown, 12)).toBe(false);
  });
});
