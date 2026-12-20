import { describe, it, expect } from "bun:test";
import { StoryDocumentSchema, type Movie } from "@reelstory/validation";
import {
  buildStoryDocument,
  computePosterGlowPalette,
  buildTopFourStoryDocument,
  buildSingleFilmDocument,
} from "../../templates/src";
import { renderStoryDocumentToSvg } from "../src";

describe("Story Engine AST & Builder", () => {
  const sampleMovie = {
    id: "movie-past-lives-2023",
    title: "Past Lives",
    releaseYear: 2023,
    director: "Celine Song",
    runtimeMinutes: 106,
    posterUrl: "https://images.unsplash.com/photo-1536440136628-849c177e76a1",
    genres: ["Romance", "Drama"],
  };

  const sampleActivity = {
    id: "act-101",
    movieId: "movie-past-lives-2023",
    type: "watch" as const,
    watchedDate: "2026-11-28",
    loggedDate: "2026-11-28T22:00:00Z",
    rating: 5.0,
    reviewText: "A quiet, aching masterpiece about the lives we leave behind.",
    isRewatch: false,
    like: true,
    tags: [],
    source: "letterboxd_rss" as const,
  };

  it("builds a valid StoryDocument AST conforming to Zod schema", () => {
    const doc = buildStoryDocument(sampleMovie, sampleActivity, "noir");
    const parseResult = StoryDocumentSchema.safeParse(doc);
    expect(parseResult.success).toBe(true);
    expect(doc.version).toBe("1.0.0");
    expect(doc.canvas.width).toBe(1080);
    expect(doc.canvas.height).toBe(1920);
    expect(doc.canvas.safeZones.top).toBe(250);
    expect(doc.canvas.safeZones.bottom).toBe(250);
  });

  it("enforces 62% poster width layout rule", () => {
    const doc = buildStoryDocument(sampleMovie, sampleActivity, "noir");
    const posterEl = doc.elements.find((el) => el.type === "poster");
    expect(posterEl).toBeDefined();
    expect(posterEl!.rect.width).toBe(Math.round(1080 * 0.62));
    expect(posterEl!.rect.x).toBe(Math.round((1080 - 670) / 2));
  });

  it("computes Poster Glow palette with lightness ~12% and capped saturation", () => {
    const palette = computePosterGlowPalette(
      sampleMovie.title,
      sampleMovie.posterUrl,
    );
    expect(palette.bottomColor).toBe("#0A0A0C");
    expect(palette.textColor).toBe("#F4F1EA");
    expect(palette.topColor).toContain("hsl(");
    expect(palette.topColor).toContain("12%");
  });

  it("renders valid SVG string with filters and viewBox 1080 1920", () => {
    const doc = buildStoryDocument(sampleMovie, sampleActivity, "noir");
    const svg = renderStoryDocumentToSvg(doc, { showSafeZones: true });

    expect(svg).toContain("<svg");
    expect(svg).toContain('viewBox="0 0 1080 1920"');
    expect(svg).toContain('filter="url(#story-shadow)"');
    expect(svg).toContain("Past Lives");
    expect(svg).toContain("2023 • 106 MIN");
    expect(svg).not.toContain("REELSTORY");
    expect(svg).toContain("INSTAGRAM SAFE ZONE");
    expect(svg).toContain("</svg>");
  });

  it("renders all four template presets cleanly", () => {
    const presets = ["noir", "film-stock", "midnight", "poster-glow"] as const;
    for (const preset of presets) {
      const doc = buildStoryDocument(sampleMovie, sampleActivity, preset);
      const svg = renderStoryDocumentToSvg(doc);
      expect(svg).toContain("<svg");
      expect(svg).toContain("</svg>");
    }
  });

  it("builds and renders Top Four 2x2 grid story document", () => {
    const fourMovies = [
      sampleMovie,
      { ...sampleMovie, id: "m-2", title: "Aftersun", releaseYear: 2022 },
      {
        ...sampleMovie,
        id: "m-3",
        title: "Anatomy of a Fall",
        releaseYear: 2023,
      },
      { ...sampleMovie, id: "m-4", title: "Perfect Days", releaseYear: 2023 },
    ];

    const top4Doc = buildTopFourStoryDocument(fourMovies, "midnight", {
      title: "MY ALL-TIME FAVORITES",
      subtitle: "LETTERBOXD TOP 4",
    });

    const parsed = StoryDocumentSchema.safeParse(top4Doc);
    expect(parsed.success).toBe(true);

    const posters = top4Doc.elements.filter((el) => el.type === "poster");
    expect(posters.length).toBe(4);

    const svg = renderStoryDocumentToSvg(top4Doc);
    expect(svg).toContain("MY ALL-TIME FAVORITES");
    expect(svg).toContain("poster-clip-el-poster-0");
    expect(svg).toContain("poster-clip-el-poster-3");
  });

  it("builds all single film layout variants: cinematic, review, minimal", () => {
    const layouts = ["spotlight", "cinematic", "review", "minimal"] as const;
    for (const layout of layouts) {
      const doc = buildSingleFilmDocument(sampleMovie, sampleActivity, {
        layout,
      });
      const parsed = StoryDocumentSchema.safeParse(doc);
      expect(parsed.success).toBe(true);

      const svg = renderStoryDocumentToSvg(doc);
      expect(svg).toContain("Past Lives");
      expect(svg).not.toContain("REELSTORY");
    }
  });

  it("never renders the ReelStory watermark in any layout or export mode", () => {
    const layouts = [
      "spotlight",
      "cinematic",
      "review",
      "minimal",
      "poster",
      "side-review",
      "half-and-half",
      "review-card",
    ] as const;
    const modes = ["complete", "background", "poster-only"] as const;

    for (const layout of layouts) {
      const doc = buildSingleFilmDocument(sampleMovie, sampleActivity, {
        layout,
      });
      expect(
        doc.elements.some((element) => element.type === "footer_mark"),
      ).toBe(false);
      for (const renderMode of modes) {
        const svg = renderStoryDocumentToSvg(doc, { renderMode });
        expect(svg).not.toContain("REELSTORY");
        expect(svg).not.toContain("ReelStory");
      }
    }

    const top4 = buildTopFourStoryDocument(
      [
        sampleMovie,
        { ...sampleMovie, id: "m-2", title: "Aftersun" },
        { ...sampleMovie, id: "m-3", title: "Anatomy of a Fall" },
        { ...sampleMovie, id: "m-4", title: "Perfect Days" },
      ],
      "midnight",
      { title: "TOP FOUR" },
    );
    expect(
      top4.elements.some((element) => element.type === "footer_mark"),
    ).toBe(false);
    expect(renderStoryDocumentToSvg(top4)).not.toContain("REELSTORY");
  });

  it("ignores legacy footer_mark elements from saved documents", () => {
    const doc = buildSingleFilmDocument(sampleMovie, sampleActivity, {
      layout: "spotlight",
    });
    const legacy = {
      ...doc,
      elements: [
        ...doc.elements,
        {
          id: "el-footer",
          type: "footer_mark" as const,
          rect: { x: 100, y: 1780, width: 880, height: 40, rotation: 0, zIndex: 3 },
          style: { fontSize: 20 },
          content: "REELSTORY",
        },
      ],
    };

    const svg = renderStoryDocumentToSvg(legacy);
    expect(svg).not.toContain("REELSTORY");
    expect(svg).not.toContain('id="el-footer"');
  });

  it("renders the backdrop image in SVG for all layouts except half-and-half and side-review", () => {
    const movieWithBackdrop: Movie = {
      ...sampleMovie,
      backdropPath: "/backdrop-test.jpg",
    };
    const withBackdropLayouts = [
      "poster",
      "review-card",
      "spotlight",
      "cinematic",
      "minimal",
    ] as const;
    const withoutBackdropLayouts = ["half-and-half", "side-review"] as const;

    for (const layout of withBackdropLayouts) {
      const doc = buildSingleFilmDocument(movieWithBackdrop, sampleActivity, {
        layout,
      });
      const svg = renderStoryDocumentToSvg(doc);
      expect(svg).toContain('id="el-backdrop"');
      expect(svg).toContain(
        "https://image.tmdb.org/t/p/w1280/backdrop-test.jpg",
      );
    }

    for (const layout of withoutBackdropLayouts) {
      const doc = buildSingleFilmDocument(movieWithBackdrop, sampleActivity, {
        layout,
      });
      const svg = renderStoryDocumentToSvg(doc);
      expect(svg).not.toContain('id="el-backdrop"');
      expect(svg).not.toContain("backdrop-test.jpg");
    }
  });
});
