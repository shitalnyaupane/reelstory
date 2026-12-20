import { describe, expect, it } from "bun:test";
import {
  extractDominantColors,
  POSTER_COLOR_FALLBACK,
} from "../src/lib/poster-colors";

function pixels(colors: { hex: string; count: number; alpha?: number }[]) {
  const flat: number[] = [];
  for (const { hex, count, alpha = 255 } of colors) {
    const value = Number.parseInt(hex.slice(1), 16);
    for (let index = 0; index < count; index += 1) {
      flat.push((value >> 16) & 255, (value >> 8) & 255, value & 255, alpha);
    }
  }
  return new Uint8ClampedArray(flat);
}

describe("poster color extraction", () => {
  it("returns dominant colors in weight order", () => {
    const result = extractDominantColors(
      pixels([
        { hex: "#C0392B", count: 60 },
        { hex: "#2C3E50", count: 30 },
        { hex: "#F1C40F", count: 10 },
      ]),
      6,
    );

    expect(result[0]).toBe("#C0392B");
    expect(result[1]).toBe("#2C3E50");
    expect(result).toContain("#F1C40F");
    expect(result.length).toBeLessThanOrEqual(6);
  });

  it("ignores transparent pixels", () => {
    const result = extractDominantColors(
      pixels([
        { hex: "#123456", count: 40, alpha: 0 },
        { hex: "#00FF00", count: 10 },
      ]),
      6,
    );

    expect(result[0]).toBe("#00FF00");
    expect(result).not.toContain("#123456");
  });

  it("falls back when extraction has no opaque pixels", () => {
    expect(
      extractDominantColors(new Uint8ClampedArray([0, 0, 0, 0]), 6),
    ).toEqual(POSTER_COLOR_FALLBACK.slice(0, 6));
  });

  it("pads sparse posters to at least five swatches", () => {
    const result = extractDominantColors(
      pixels([{ hex: "#AA0000", count: 50 }]),
      6,
    );
    expect(result.length).toBeGreaterThanOrEqual(5);
    expect(result[0]).toBe("#AA0000");
  });
});
