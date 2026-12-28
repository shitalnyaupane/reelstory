import { describe, expect, it } from "bun:test";
import { buildSingleFilmDocument } from "@reelstory/templates";
import type { FilmActivity, Movie } from "@reelstory/validation";
import nextConfig from "../next.config";
import {
  canDownloadPosterSticker,
  exportModesFor,
  exportPanelReducer,
} from "../src/lib/studio-export";

const movie: Movie = {
  id: "movie-export",
  title: "Past Lives",
  releaseYear: 2023,
  posterUrl: "https://example.com/poster.jpg",
  genres: ["Romance"],
};

const activity: FilmActivity = {
  id: "activity-export",
  movieId: movie.id,
  type: "watch",
  watchedDate: "2026-11-28",
  loggedDate: "2026-11-28T22:30:00Z",
  rating: 5,
  isRewatch: false,
  like: true,
  tags: [],
  source: "manual",
};

describe("prepare for Instagram disclosure", () => {
  it("toggles, opens and closes the panel", () => {
    expect(exportPanelReducer(false, { type: "toggle" })).toBe(true);
    expect(exportPanelReducer(true, { type: "toggle" })).toBe(false);
    expect(exportPanelReducer(false, { type: "open" })).toBe(true);
    expect(exportPanelReducer(true, { type: "close" })).toBe(false);
    expect(exportPanelReducer(true, { type: "open" })).toBe(true);
    expect(exportPanelReducer(false, { type: "close" })).toBe(false);
  });

  it("offers every export mode for a single film", () => {
    expect(exportModesFor("single")).toEqual([
      "complete",
      "background",
      "poster-sticker",
    ]);
  });

  it("offers only the complete story for Top Four", () => {
    expect(exportModesFor("top4")).toEqual(["complete"]);
  });

  it("disables the poster sticker when the film has no poster", () => {
    const withPoster = buildSingleFilmDocument(movie, activity, {
      layout: "poster",
      templateId: "noir",
    });
    const withoutPoster = buildSingleFilmDocument(
      { ...movie, posterUrl: undefined },
      activity,
      { layout: "poster", templateId: "noir" },
    );

    expect(canDownloadPosterSticker(withPoster)).toBe(true);
    expect(canDownloadPosterSticker(withoutPoster)).toBe(false);
  });
});

describe("legacy editor route", () => {
  it("redirects the old editor path to the Story Studio anchor", async () => {
    const redirects = await nextConfig.redirects?.();
    expect(redirects).toContainEqual({
      source: "/create",
      destination: "/#story-studio",
      permanent: false,
    });
  });
});
