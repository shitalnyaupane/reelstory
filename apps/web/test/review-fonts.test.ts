import { describe, expect, it } from "bun:test";
import { existsSync } from "node:fs";
import path from "node:path";
import { buildSingleFilmDocument } from "@reelstory/templates";
import {
  ReviewFontSchema,
  type FilmActivity,
  type Movie,
} from "@reelstory/validation";
import {
  reviewFontById,
  reviewFontForFamily,
  reviewFontGroups,
  reviewFonts,
} from "@reelstory/ui-tokens";
import {
  applyReview,
  openStudioReview,
  saveReviewForMovie,
  studioFilmForMovie,
} from "../src/lib/story-studio";

const movie: Movie = {
  id: "movie-font",
  title: "Past Lives",
  releaseYear: 2023,
  posterUrl: "https://example.com/poster.jpg",
  genres: ["Romance"],
};

const activity: FilmActivity = {
  id: "activity-font",
  movieId: movie.id,
  type: "watch",
  watchedDate: "2026-11-28",
  loggedDate: "2026-11-28T22:30:00Z",
  rating: 5,
  reviewText: "A quiet, aching masterpiece.",
  isRewatch: false,
  like: true,
  tags: [],
  source: "manual",
};

const publicFonts = path.resolve(import.meta.dir, "../public/fonts/google");

describe("review font registry", () => {
  it("has unique ids and valid groups", () => {
    const ids = reviewFonts.map((font) => font.id);
    expect(new Set(ids).size).toBe(ids.length);
    const groups = new Set(reviewFontGroups.map((group) => group.id));
    for (const font of reviewFonts) {
      expect(groups.has(font.group)).toBe(true);
      expect(font.label.length).toBeGreaterThan(0);
      expect(font.weights.length).toBeGreaterThan(0);
    }
  });

  it("ships committed files and an OFL notice for every Google font", () => {
    for (const font of reviewFonts.filter((item) => item.source === "google")) {
      expect(font.license).toBe("OFL-1.1");
      expect(font.files.length).toBeGreaterThan(0);
      expect(existsSync(path.join(publicFonts, font.id, "OFL.txt"))).toBe(true);
      for (const file of font.files) {
        expect(existsSync(path.join(publicFonts, font.id, file.file))).toBe(
          true,
        );
      }
    }
  });

  it("keeps Fontshare fonts uncommitted under the ITF license", () => {
    for (const font of reviewFonts.filter(
      (item) => item.source === "fontshare",
    )) {
      expect(font.license).toBe("ITF-FFL");
      expect(font.files).toHaveLength(0);
    }
  });

  it("matches the document schema font ids", () => {
    for (const font of reviewFonts) {
      expect(ReviewFontSchema.safeParse(font.id).success).toBe(true);
    }
    for (const legacy of ["display", "body", "mono"]) {
      expect(ReviewFontSchema.safeParse(legacy).success).toBe(true);
    }
  });

  it("resolves families without colliding with the template fonts", () => {
    const families = reviewFonts.map((font) => font.family.toLowerCase());
    expect(new Set(families).size).toBe(families.length);
    for (const template of [
      "Cormorant Garamond",
      "Inter",
      "JetBrains Mono",
      "Space Mono",
    ]) {
      expect(families).not.toContain(template.toLowerCase());
    }
    expect(reviewFontForFamily('"Gloock", serif')?.id).toBe("gloock");
    expect(reviewFontById("satoshi")?.family).toBe("Satoshi");
  });
});

describe("review font selection", () => {
  it("persists through the activity and reloads for the film", () => {
    const film = applyReview({ movie, activity }, "New words.", {
      align: "center",
      font: "clash-display",
    });
    expect(film.activity.reviewStyle).toEqual({
      align: "center",
      font: "clash-display",
    });

    const saved = saveReviewForMovie([activity], film);
    const reloaded = studioFilmForMovie(movie, saved);
    expect(reloaded.activity.reviewStyle?.font).toBe("clash-display");

    const state = openStudioReview(reloaded);
    expect(state.draftStyle.font).toBe("clash-display");
    expect(state.previewStyle.align).toBe("center");
  });

  it("uses the template font when no font is selected", () => {
    const film = applyReview({ movie, activity }, "Words.", {});
    expect(film.activity.reviewStyle).toBeUndefined();
    expect(openStudioReview(film).draftStyle).toEqual({});
  });

  it("keeps the selected font when switching layout and palette", () => {
    const film = applyReview({ movie, activity }, "Words.", {
      font: "sentient",
    });
    for (const layout of [
      "poster",
      "side-review",
      "review-card",
      "spotlight",
    ]) {
      for (const templateId of ["noir", "film-stock"] as const) {
        const document = buildSingleFilmDocument(film.movie, film.activity, {
          layout: layout as never,
          templateId,
        });
        const review = document.elements.find(
          (element) => element.id === "el-review",
        );
        if (!review) continue;
        expect(review.style.fontFamily).toContain("Sentient");
      }
    }
  });

  it("falls back to the layout font for an unknown id", () => {
    const unknown: FilmActivity = {
      ...activity,
      reviewStyle: { font: "not-a-font" as never },
    };
    const document = buildSingleFilmDocument(movie, unknown, {
      layout: "side-review",
      templateId: "noir",
    });
    const review = document.elements.find(
      (element) => element.id === "el-review",
    );
    expect(review?.style.fontFamily).toBe(
      '"Cormorant Garamond", Georgia, serif',
    );
  });
});
