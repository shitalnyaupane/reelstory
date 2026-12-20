export const POSTER_COLOR_FALLBACK = [
  "#E6A94B",
  "#7FA6E0",
  "#B84A32",
  "#F2EFE8",
  "#465765",
  "#181C20",
];

function toHex(r: number, g: number, b: number): string {
  return `#${[r, g, b]
    .map((channel) =>
      Math.max(0, Math.min(255, Math.round(channel)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")
    .toUpperCase()}`;
}

export function extractDominantColors(
  pixels: Uint8ClampedArray,
  count = 6,
): string[] {
  const buckets = new Map<
    number,
    { weight: number; r: number; g: number; b: number }
  >();

  for (let index = 0; index + 3 < pixels.length; index += 4) {
    if (pixels[index + 3]! < 128) continue;
    const r = pixels[index]!;
    const g = pixels[index + 1]!;
    const b = pixels[index + 2]!;
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const bucket = buckets.get(key) ?? { weight: 0, r: 0, g: 0, b: 0 };
    bucket.weight += 1;
    bucket.r += r;
    bucket.g += g;
    bucket.b += b;
    buckets.set(key, bucket);
  }

  const candidates = [...buckets.values()]
    .map((bucket) => ({
      r: bucket.r / bucket.weight,
      g: bucket.g / bucket.weight,
      b: bucket.b / bucket.weight,
      weight: bucket.weight,
    }))
    .sort((a, b) => b.weight - a.weight);

  const picked: { r: number; g: number; b: number }[] = [];
  const distance = (
    a: { r: number; g: number; b: number },
    b: { r: number; g: number; b: number },
  ) => (a.r - b.r) ** 2 + (a.g - b.g) ** 2 + (a.b - b.b) ** 2;

  for (const candidate of candidates) {
    if (picked.length >= count) break;
    if (picked.some((color) => distance(color, candidate) < 1600)) continue;
    picked.push(candidate);
  }

  if (picked.length === 0) {
    return POSTER_COLOR_FALLBACK.slice(0, count);
  }

  for (const fallback of POSTER_COLOR_FALLBACK) {
    if (picked.length >= Math.min(5, count)) break;
    const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(fallback);
    if (!match) continue;
    const color = {
      r: Number.parseInt(match[1]!, 16),
      g: Number.parseInt(match[2]!, 16),
      b: Number.parseInt(match[3]!, 16),
    };
    if (picked.some((existing) => distance(existing, color) < 1600)) continue;
    picked.push(color);
  }

  return picked.map((color) => toHex(color.r, color.g, color.b));
}
