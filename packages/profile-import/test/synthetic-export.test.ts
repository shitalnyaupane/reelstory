import { describe, expect, it } from "bun:test";
import { extractExportFiles, parseCsv, parseLetterboxdExport } from "../src";

const fixtureUrl = new URL(
  "./fixtures/letterboxd-synthetic-export.zip",
  import.meta.url,
);
const data = new Uint8Array(await Bun.file(fixtureUrl).arrayBuffer());
const now = "2026-01-01T00:00:00.000Z";

function parse() {
  return parseLetterboxdExport("letterboxd-synthetic-export.zip", data, {
    now,
  });
}

describe("synthetic Letterboxd export fixture", () => {
  it("reports counts equal to the CSV row counts", () => {
    const files = extractExportFiles(data);
    const result = parse();
    const kinds: Record<string, number> = {};

    for (const [name, content] of files) {
      const kind =
        name === "likes/films.csv" ? "likes" : name.replace(".csv", "");
      kinds[kind] = parseCsv(content).rows.length;
      expect(result.rowCounts[kind]).toBe(kinds[kind]);
    }

    expect(kinds).toEqual({
      profile: 1,
      watched: 40,
      diary: 15,
      ratings: 20,
      reviews: 10,
      likes: 7,
    });
    expect(result.counts.films).toBe(41);
    expect(result.counts.watched).toBe(40);
    expect(result.counts.diaryEntries).toBe(15);
    expect(result.counts.reviews).toBe(10);
    expect(result.counts.likes).toBe(7);
    expect(result.filesProcessed.sort()).toEqual([...files.keys()].sort());
  });

  it("reads the profile and ignores favorite films", () => {
    const result = parse();
    expect(result.profile).toEqual({
      username: "synthetic_user",
      displayName: "Synthetic Cinephile",
    });
  });

  it("keeps the same title with different years apart", () => {
    const solaris = parse()
      .films.filter((film) => film.title === "Solaris")
      .map((film) => film.year)
      .sort((a, b) => (a ?? 0) - (b ?? 0));
    expect(solaris).toEqual([1972, 2002]);
  });

  it("keeps liked-only films without marking them watched", () => {
    const film = parse().films.find((item) => item.title === "Midnight Signal");
    expect(film?.liked).toBe(true);
    expect(film?.watched).toBe(false);
  });

  it("preserves unicode, multi-line and blockquote reviews", () => {
    const reviews = parse().films.flatMap((film) =>
      film.entries.flatMap((entry) =>
        entry.reviewText ? [entry.reviewText] : [],
      ),
    );
    expect(
      reviews.some(
        (text) =>
          text.includes("日本語") && text.includes("🎬") && text.includes("é"),
      ),
    ).toBe(true);

    const multiLine = reviews.find((text) => text.includes("\n"));
    expect(multiLine).toContain('"double quotes"');
    expect(multiLine?.split("\n").length).toBeGreaterThan(1);

    expect(reviews.some((text) => text.startsWith(">"))).toBe(true);
  });

  it("keeps a review without a rating", () => {
    const entry = parse()
      .films.flatMap((film) => film.entries)
      .find((item) => item.reviewText?.includes("deliberately has no rating"));
    expect(entry).toBeDefined();
    expect(entry?.rating).toBeNull();
  });

  it("counts rewatches from the diary and reviews", () => {
    const result = parse();
    expect(
      result.films.reduce((total, film) => total + film.rewatches, 0),
    ).toBe(3);
  });
});
