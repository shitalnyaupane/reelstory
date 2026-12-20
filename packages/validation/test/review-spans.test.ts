import { describe, expect, it } from "bun:test";
import {
  adjustSpansForEdit,
  applySpanStyle,
  autoContrastTextColor,
  clearSpanStyle,
  effectiveReviewStyle,
  normalizeSpans,
  spanStyleAt,
  spanStyleForRange,
} from "../src";
import type { ReviewSpan } from "../src";

describe("review spans", () => {
  it("normalizes overlaps with later spans winning", () => {
    expect(
      normalizeSpans([
        { start: 0, end: 5, color: "#FF0000" },
        { start: 3, end: 8, color: "#0000FF" },
      ]),
    ).toEqual([
      { start: 0, end: 3, color: "#FF0000" },
      { start: 3, end: 8, color: "#0000FF" },
    ]);
  });

  it("drops empty and inverted spans", () => {
    expect(
      normalizeSpans([
        { start: 4, end: 4, color: "#FF0000" },
        { start: 6, end: 5, color: "#0000FF" },
        { start: 1, end: 3, color: "#00FF00" },
      ]),
    ).toEqual([{ start: 1, end: 3, color: "#00FF00" }]);
  });

  it("applies a style to a range and splits the span", () => {
    expect(
      applySpanStyle(
        [{ start: 0, end: 10, color: "#FF0000" }],
        { start: 4, end: 6 },
        {
          highlight: "#FFFF00",
        },
      ),
    ).toEqual([
      { start: 0, end: 4, color: "#FF0000" },
      { start: 4, end: 6, color: "#FF0000", highlight: "#FFFF00" },
      { start: 6, end: 10, color: "#FF0000" },
    ]);
  });

  it("clears one property in a range", () => {
    expect(
      clearSpanStyle(
        [{ start: 0, end: 10, color: "#FF0000", highlight: "#FFFF00" }],
        { start: 4, end: 6 },
        "color",
      ),
    ).toEqual([
      { start: 0, end: 4, color: "#FF0000", highlight: "#FFFF00" },
      { start: 4, end: 6, highlight: "#FFFF00" },
      { start: 6, end: 10, color: "#FF0000", highlight: "#FFFF00" },
    ]);
  });

  it("clears all formatting in a range", () => {
    expect(
      clearSpanStyle([{ start: 0, end: 10, color: "#FF0000" }], {
        start: 4,
        end: 6,
      }),
    ).toEqual([
      { start: 0, end: 4, color: "#FF0000" },
      { start: 6, end: 10, color: "#FF0000" },
    ]);
  });

  it("queries the style at a cursor", () => {
    const spans: ReviewSpan[] = [
      { start: 0, end: 4, color: "#FF0000" },
      { start: 4, end: 8, highlight: "#FFFF00" },
    ];
    expect(spanStyleAt(spans, 2)).toEqual({ color: "#FF0000" });
    expect(spanStyleAt(spans, 4)).toEqual({ highlight: "#FFFF00" });
    expect(spanStyleAt(spans, 9)).toEqual({});
    expect(spanStyleAt(spans, 8)).toEqual({ highlight: "#FFFF00" });
  });

  it("reports mixed values across a selection", () => {
    const spans: ReviewSpan[] = [
      { start: 0, end: 4, color: "#FF0000" },
      { start: 4, end: 8, color: "#0000FF" },
    ];
    expect(spanStyleForRange(spans, { start: 2, end: 6 }).color).toBe("mixed");
    expect(spanStyleForRange(spans, { start: 1, end: 3 }).color).toBe(
      "#FF0000",
    );
    expect(
      spanStyleForRange(spans, { start: 1, end: 3 }).highlight,
    ).toBeUndefined();
    expect(spanStyleForRange([], { start: 1, end: 3 }).color).toBeUndefined();
  });

  it("shifts spans after an insertion", () => {
    expect(
      adjustSpansForEdit(
        [{ start: 2, end: 6, color: "#FF0000" }],
        "abcdefgh",
        "abXcdefgh",
      ),
    ).toEqual([{ start: 3, end: 7, color: "#FF0000" }]);
  });

  it("extends a span when inserting strictly inside it", () => {
    expect(
      adjustSpansForEdit(
        [{ start: 2, end: 6, color: "#FF0000" }],
        "abcdefgh",
        "abcdXefgh",
      ),
    ).toEqual([{ start: 2, end: 7, color: "#FF0000" }]);
  });

  it("keeps a span end fixed when inserting exactly at its end", () => {
    expect(
      adjustSpansForEdit(
        [{ start: 2, end: 6, color: "#FF0000" }],
        "abcdefgh",
        "abcdefXgh",
      ),
    ).toEqual([{ start: 2, end: 6, color: "#FF0000" }]);
  });

  it("shrinks spans after a deletion", () => {
    expect(
      adjustSpansForEdit(
        [
          { start: 2, end: 6, color: "#FF0000" },
          { start: 0, end: 1, highlight: "#FFFF00" },
        ],
        "abcdefgh",
        "abefgh",
      ),
    ).toEqual([
      { start: 0, end: 1, highlight: "#FFFF00" },
      { start: 2, end: 4, color: "#FF0000" },
    ]);
  });

  it("trims the deleted part of a span and keeps the rest", () => {
    expect(
      adjustSpansForEdit(
        [{ start: 3, end: 5, color: "#FF0000" }],
        "abcdefgh",
        "abefgh",
      ),
    ).toEqual([{ start: 2, end: 3, color: "#FF0000" }]);
    expect(
      adjustSpansForEdit(
        [{ start: 2, end: 4, color: "#FF0000" }],
        "abcdefgh",
        "abefgh",
      ),
    ).toEqual([]);
  });

  it("handles a replacement and a paste", () => {
    expect(
      adjustSpansForEdit(
        [{ start: 3, end: 5, color: "#FF0000" }],
        "abcdefgh",
        "abXYfgh",
      ),
    ).toEqual([]);
    expect(
      adjustSpansForEdit(
        [{ start: 6, end: 8, color: "#FF0000" }],
        "abcdefgh",
        "abcdefPASTEDgh",
      ),
    ).toEqual([{ start: 12, end: 14, color: "#FF0000" }]);
  });

  it("resolves effective style from base and span", () => {
    expect(
      effectiveReviewStyle(
        { color: "#111111", underline: true, align: "center" },
        { highlight: "#FFFF00" },
      ),
    ).toEqual({
      align: "center",
      color: "#111111",
      highlight: "#FFFF00",
      underline: true,
    });
  });

  it("picks a readable text color for a highlight", () => {
    expect(autoContrastTextColor("#F5D547")).toBe("#000000");
    expect(autoContrastTextColor("#0A0A0C")).toBe("#FFFFFF");
    expect(autoContrastTextColor("#FFFFFF")).toBe("#000000");
  });
});
