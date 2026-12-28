import { describe, expect, it } from "bun:test";
import {
  buildFontFaceCss,
  buildReviewFontFaceCss,
} from "@reelstory/renderer/fonts";
import { mergeFontFaceCss } from "../src/lib/export-story";

describe("export font embedding", () => {
  it("keeps template fonts when no custom review font CSS is selected", () => {
    const base = buildFontFaceCss();
    expect(mergeFontFaceCss(base, null)).toBe(base);
    expect(mergeFontFaceCss(base, undefined)).toBe(base);
    expect(mergeFontFaceCss(base, base)).toBe(base);
  });

  it("preserves embedded template fonts alongside a custom review font", async () => {
    const base = buildFontFaceCss();
    const selected = await buildReviewFontFaceCss("manrope");
    expect(selected).not.toBeNull();

    const merged = mergeFontFaceCss(base, selected);
    expect(merged).toContain("font-family:'Cormorant Garamond'");
    expect(merged).toContain("font-family:'Inter'");
    expect(merged).toContain("font-family:'JetBrains Mono'");
    expect(merged).toContain("font-family:'Manrope'");
  });
});
