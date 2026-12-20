import { describe, expect, it } from "bun:test";
import type { StoryDocument } from "@reelstory/validation";
import { renderStoryDocumentToSvg } from "../src";
import { buildFontFaceCss, buildReviewFontFaceCss } from "../src/fonts";

function fontDocument(fontFamily: string, content = "Sphinx of black quartz, judge my vow"): StoryDocument {
  return {
    version: "1.0.0",
    id: "doc-font-metrics",
    templateId: "noir",
    title: "Font metrics",
    canvas: {
      width: 600,
      height: 300,
      aspectRatio: "9:16",
      backgroundColor: "#0A0A0C",
      safeZones: { top: 0, bottom: 0, left: 0, right: 0 },
    },
    elements: [
      {
        id: "el-review",
        type: "text",
        rect: { x: 20, y: 20, width: 560, height: 240, rotation: 0, zIndex: 1 },
        style: {
          fill: "#F2EFE8",
          fontFamily,
          fontSize: 44,
          textAlign: "left",
        },
        content,
      },
    ],
    metadata: {
      createdAt: "2026-12-15T00:00:00.000Z",
      updatedAt: "2026-12-15T00:00:00.000Z",
    },
  };
}

describe("review font embedding", () => {
  it("keeps the template font CSS as the default", async () => {
    const css = await buildReviewFontFaceCss(undefined);
    expect(css).toBe(buildFontFaceCss());
    expect(css).toContain("Cormorant Garamond");
    expect(css).toContain("JetBrains Mono");
  });

  it("embeds only the selected font", async () => {
    const css = await buildReviewFontFaceCss("gloock");
    expect(css).toContain("font-family:'Gloock'");
    expect(css).not.toContain("Cormorant Garamond");
    expect(css).not.toContain("font-family:'Inter'");
    expect(css).not.toContain("JetBrains Mono");
  });

  it("accepts external faces for fonts that are fetched locally", async () => {
    const css = await buildReviewFontFaceCss("general-sans", [
      {
        family: "General Sans",
        weight: "400",
        style: "normal",
        data: "AAAA",
      },
    ]);
    expect(css).toContain("font-family:'General Sans'");
    expect(css).toContain("base64,AAAA");
  });

  it("returns null when a Fontshare font has no local files", async () => {
    expect(await buildReviewFontFaceCss("general-sans")).toBeNull();
  });

  it("returns null for an unknown font", async () => {
    expect(await buildReviewFontFaceCss("not-a-font")).toBeNull();
  });

  it("wraps with the selected font's metrics", () => {
    const countLines = (svg: string) => (svg.match(/<tspan/g) ?? []).length;
    const content =
      "Sphinx of black quartz, judge my vow. Pack my box with five dozen liquor jugs. How vexingly quick daft zebras jump.";
    const wide = renderStoryDocumentToSvg(fontDocument('"Unbounded", sans-serif', content));
    const narrow = renderStoryDocumentToSvg(fontDocument('"Instrument Serif", serif', content));
    const fallback = renderStoryDocumentToSvg(fontDocument('"Helvetica", sans-serif', content));
    expect(countLines(wide)).toBeGreaterThan(countLines(narrow));
    expect(countLines(fallback)).toBeLessThanOrEqual(countLines(wide));
  });


});
