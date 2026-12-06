import { describe, expect, it } from "bun:test";
import { buildSingleFilmDocument } from "@reelstory/templates";
import type { FilmActivity, Movie, StoryDocument } from "@reelstory/validation";
import {
  historyReducer,
  type HistoryState,
} from "../src/lib/story-editor-history";
import {
  applyPalette,
  switchLayout,
  updateElement,
} from "../src/lib/story-editor-document";
import { hasPosterImage, hasPrimaryArtwork } from "../src/lib/export-story";

const movie: Movie = {
  id: "movie-editor",
  title: "Past Lives",
  releaseYear: 2023,
  director: "Celine Song",
  runtimeMinutes: 106,
  posterUrl: "https://example.com/poster.jpg",
  genres: ["Romance", "Drama"],
};

const activity: FilmActivity = {
  id: "activity-editor",
  movieId: movie.id,
  type: "watch",
  watchedDate: "2026-11-28",
  loggedDate: "2026-11-28T22:30:00Z",
  rating: 5,
  reviewText: "A quiet, aching masterpiece about the lives we leave behind.",
  isRewatch: false,
  like: true,
  tags: [],
  source: "letterboxd_csv",
};

function initialDocument(): StoryDocument {
  return buildSingleFilmDocument(movie, activity, {
    layout: "poster",
    templateId: "noir",
  });
}

function history(document: StoryDocument): HistoryState {
  return { past: [], present: document, future: [], lastGroup: null };
}

describe("story editor history", () => {
  it("coalesces edits in the same group and undoes them as one step", () => {
    const document = initialDocument();
    let state = history(document);

    const first = updateElement(document, "el-title", {
      content: "First edit",
    });
    const second = updateElement(first, "el-title", {
      content: "Second edit",
    });

    state = historyReducer(state, {
      type: "update",
      document: first,
      group: "text-el-title",
    });
    state = historyReducer(state, {
      type: "update",
      document: second,
      group: "text-el-title",
    });

    expect(state.past.length).toBe(1);
    expect(
      state.present.elements.find((element) => element.id === "el-title")
        ?.content,
    ).toBe("Second edit");

    state = historyReducer(state, { type: "undo" });
    expect(state.present).toBe(document);
    expect(state.future.length).toBe(1);

    state = historyReducer(state, { type: "redo" });
    expect(state.present).toBe(second);
  });

  it("opens a saved document as a replace with no history", () => {
    const document = initialDocument();
    const saved = { ...document, title: "Saved Story" };
    let state = history(document);
    state = historyReducer(state, {
      type: "update",
      document: saved,
      group: "text-el-title",
    });

    const reopened = { ...saved, title: "Reopened Story" };
    state = historyReducer(state, { type: "replace", document: reopened });

    expect(state.present).toBe(reopened);
    expect(state.past.length).toBe(0);
    expect(state.future.length).toBe(0);
  });
});

describe("layout switching", () => {
  it("preserves edited title and review text when changing composition", () => {
    let document = buildSingleFilmDocument(movie, activity, {
      layout: "review-card",
      templateId: "noir",
    });
    document = updateElement(document, "el-title", {
      content: "Past Lives, Again",
    });
    document = updateElement(document, "el-review", {
      content: "My own words about this film.",
    });

    const next = switchLayout(document, movie, activity, "side-review");

    expect(next.layoutId).toBe("side-review");
    expect(next.templateId).toBe("noir");
    expect(
      next.elements.find((element) => element.id === "el-title")?.content,
    ).toBe("Past Lives, Again");
    expect(
      next.elements.find((element) => element.id === "el-review")?.content,
    ).toBe("My own words about this film.");
  });

  it("keeps a custom accent color across a layout change", () => {
    let document = initialDocument();
    document = {
      ...document,
      elements: document.elements.map((element) =>
        element.type === "rating_stars"
          ? { ...element, style: { ...element.style, fill: "#FF3366" } }
          : element,
      ),
    };

    const next = switchLayout(document, movie, activity, "review-card");
    expect(
      next.elements.find((element) => element.type === "rating_stars")?.style
        .fill,
    ).toBe("#FF3366");
  });

  it("keeps the palette when changing layout", () => {
    const document = buildSingleFilmDocument(movie, activity, {
      layout: "poster",
      templateId: "midnight",
    });
    const next = switchLayout(document, movie, activity, "half-and-half");

    expect(next.templateId).toBe("midnight");
    expect(next.canvas.backgroundColor).toBe("#E9EFF8");
  });

  it("carries a deliberate background override into a new layout", () => {
    const document = buildSingleFilmDocument(movie, activity, {
      layout: "poster",
      templateId: "noir",
    });
    const custom: StoryDocument = {
      ...document,
      canvas: { ...document.canvas, backgroundColor: "#123456" },
    };

    const next = switchLayout(custom, movie, activity, "half-and-half");
    expect(next.canvas.backgroundColor).toBe("#123456");
  });

  it("restores each layout's own eyebrow and meta when they were not edited", () => {
    const poster = buildSingleFilmDocument(movie, activity, {
      layout: "poster",
      templateId: "noir",
    });

    const reviewCard = switchLayout(poster, movie, activity, "review-card");
    expect(
      reviewCard.elements.find((element) => element.id === "el-date-header")
        ?.content,
    ).toBe("REVIEWED BY YOU • 2026.11.28");

    const backToPoster = switchLayout(reviewCard, movie, activity, "poster");
    expect(
      backToPoster.elements.find((element) => element.id === "el-date-header")
        ?.content,
    ).toBe("DIARY • 2026.11.28");
    expect(
      backToPoster.elements.find((element) => element.id === "el-meta")
        ?.content,
    ).toBe("2023 • CELINE SONG • 106 MIN");
  });

  it("keeps the side review's short meta instead of carrying the poster meta", () => {
    const poster = buildSingleFilmDocument(movie, activity, {
      layout: "poster",
      templateId: "noir",
    });
    const sideReview = switchLayout(poster, movie, activity, "side-review");

    expect(
      sideReview.elements.find((element) => element.id === "el-meta")?.content,
    ).toBe("Celine Song, 2023");
    expect(
      sideReview.elements.find((element) => element.id === "el-date-header")
        ?.content,
    ).toBe("REVIEW • 2026.11.28");
  });

  it("still carries deliberately edited text into the next layout", () => {
    let document = buildSingleFilmDocument(movie, activity, {
      layout: "poster",
      templateId: "noir",
    });
    document = updateElement(document, "el-date-header", {
      content: "WATCHED WITH FRIENDS",
    });

    const sideReview = switchLayout(document, movie, activity, "side-review");
    expect(
      sideReview.elements.find((element) => element.id === "el-date-header")
        ?.content,
    ).toBe("WATCHED WITH FRIENDS");
  });

  it("gives the editorial layouts their own paper canvas", () => {
    const poster = buildSingleFilmDocument(movie, activity, {
      layout: "poster",
      templateId: "film-stock",
    });
    const halfAndHalf = switchLayout(poster, movie, activity, "half-and-half");
    const sideReview = switchLayout(poster, movie, activity, "side-review");

    expect(halfAndHalf.canvas.backgroundColor).toBe("#F3EBDD");
    expect(sideReview.canvas.backgroundColor).toBe("#F3EBDD");
  });
});

describe("palette switching", () => {
  it("rebuilds a cinematic document without losing edited text", () => {
    let document = buildSingleFilmDocument(movie, activity, {
      layout: "review-card",
      templateId: "noir",
    });
    document = updateElement(document, "el-review", {
      content: "Edited review survives palette changes.",
    });

    const next = applyPalette(document, movie, activity, "film-stock");

    expect(next.templateId).toBe("film-stock");
    expect(
      next.elements.find((element) => element.id === "el-review")?.content,
    ).toBe("Edited review survives palette changes.");
    expect(
      next.elements.find((element) => element.id === "el-card")?.style.fill,
    ).toBe("#F3EBDD");
    expect(
      next.elements.find((element) => element.type === "rating_stars")?.style
        .fill,
    ).toBe("#A63D25");
  });

  it("keeps the legacy color mapping for legacy documents", () => {
    const document = buildSingleFilmDocument(movie, activity, {
      layout: "spotlight",
      templateId: "noir",
    });
    const next = applyPalette(document, movie, activity, "midnight");

    expect(next.layoutId).toBeUndefined();
    expect(next.canvas.backgroundColor).toBe("#0D1524");
    expect(
      next.elements.find((element) => element.type === "text")?.style.fill,
    ).toBe("#E8EEF8");
  });
});

describe("export availability", () => {
  it("detects when a document has no poster image", () => {
    const document = initialDocument();
    expect(hasPosterImage(document)).toBe(true);

    const withoutPoster: StoryDocument = {
      ...document,
      elements: document.elements.map((element) =>
        element.type === "poster" ? { ...element, content: "" } : element,
      ),
    };
    expect(hasPosterImage(withoutPoster)).toBe(false);
  });

  it("checks the artwork source declared by each layout", () => {
    const editorial = buildSingleFilmDocument(movie, activity, {
      layout: "half-and-half",
      templateId: "film-stock",
    });
    expect(hasPrimaryArtwork(editorial)).toBe(true);

    const withoutPoster: StoryDocument = {
      ...editorial,
      elements: editorial.elements.map((element) =>
        element.type === "poster" ? { ...element, content: "" } : element,
      ),
    };
    expect(hasPrimaryArtwork(withoutPoster)).toBe(false);

    const cinematic = buildSingleFilmDocument(movie, activity, {
      layout: "review-card",
      templateId: "noir",
    });
    expect(cinematic.metadata.primaryArtwork).toBe("backdrop");
    expect(hasPrimaryArtwork(cinematic)).toBe(false);
  });
});
