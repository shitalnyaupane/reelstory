import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import sharp from "sharp";
import { buildSingleFilmDocument } from "../../templates/src";
import { renderStoryDocumentToSvg } from "../src";
import { buildFontFaceCss } from "../src/fonts";
import { goldenPath, legacyFixtures } from "./fixtures/legacy-fixtures";

async function renderLegacyPng(fixture: (typeof legacyFixtures)[number]) {
  const document = buildSingleFilmDocument(fixture.movie, fixture.activity, {
    layout: "spotlight",
    templateId: "noir",
  });
  const svg = renderStoryDocumentToSvg(document, {
    fontFaceCss: buildFontFaceCss(),
  });
  return sharp(Buffer.from(svg))
    .png({ compressionLevel: 9, effort: 10, palette: false })
    .toBuffer();
}

async function rawPng(input: Buffer) {
  return sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
}

const CHANNEL_NOISE_THRESHOLD = 4;
const MAX_SIGNIFICANT_PIXEL_RATIO = 0.02;
const MAX_MEAN_CHANNEL_DELTA = 2.0;

describe("legacy template golden PNGs", () => {
  for (const fixture of legacyFixtures) {
    it(`matches the complete-story baseline for ${fixture.name}`, async () => {
      const output = await renderLegacyPng(fixture);
      const baseline = readFileSync(goldenPath(fixture.name));

      const actual = await rawPng(output);
      const expected = await rawPng(baseline);

      expect(actual.info.width).toBe(1080);
      expect(actual.info.height).toBe(1920);
      expect(expected.info.width).toBe(1080);
      expect(expected.info.height).toBe(1920);
      expect(actual.data.length).toBe(expected.data.length);

      if (!actual.data.equals(expected.data)) {
        let differingPixels = 0;
        let significantPixels = 0;
        let maxChannelDelta = 0;
        let totalChannelDelta = 0;
        const pixels = actual.info.width * actual.info.height;
        for (let i = 0; i < pixels; i++) {
          let pixelDiffers = false;
          let pixelSignificant = false;
          for (let channel = 0; channel < 4; channel++) {
            const index = i * 4 + channel;
            const delta = Math.abs(
              (actual.data[index] ?? 0) - (expected.data[index] ?? 0),
            );
            if (delta > 0) pixelDiffers = true;
            if (delta > CHANNEL_NOISE_THRESHOLD) pixelSignificant = true;
            if (delta > maxChannelDelta) maxChannelDelta = delta;
            totalChannelDelta += delta;
          }
          if (pixelDiffers) differingPixels++;
          if (pixelSignificant) significantPixels++;
        }
        const significantPixelRatio = significantPixels / pixels;
        const meanChannelDelta = totalChannelDelta / (pixels * 4);
        console.log("golden diff", {
          fixture: fixture.name,
          differingPixels,
          significantPixels,
          significantPixelRatio,
          maxChannelDelta,
          meanChannelDelta,
        });
        expect(significantPixelRatio).toBeLessThanOrEqual(
          MAX_SIGNIFICANT_PIXEL_RATIO,
        );
        expect(meanChannelDelta).toBeLessThanOrEqual(MAX_MEAN_CHANNEL_DELTA);
      }
    });
  }
});
