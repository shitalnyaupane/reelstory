import { describe, expect, it } from "bun:test";
import type { Movie, TmdbImage } from "@reelstory/validation";
import {
  artworkRowState,
  artworkState,
  artworkStateLabel,
  effectiveBackdropPath,
  effectivePosterPath,
  filterArtworkImages,
  imageLanguageLabel,
  isLowResolutionBackdrop,
  layoutEmitsBackdrop,
  resetArtworkOverride,
  selectArtworkPath,
  showsArtworkRows,
  withEffectiveArtwork,
} from "../src/lib/artwork";

const movie: Movie = {
  id: "movie-1",
  tmdbId: 501,
  title: "The Example",
  posterPath: "/default-poster.jpg",
  backdropPath: "/default-backdrop.jpg",
  posterUrl: "https://image.tmdb.org/t/p/w342/default-poster.jpg",
  backdropUrl: "https://image.tmdb.org/t/p/w780/default-backdrop.jpg",
  genres: [],
};

const image = (overrides: Partial<TmdbImage> = {}): TmdbImage => ({
  filePath: "/image.jpg",
  width: 1000,
  height: 1500,
  language: "en",
  voteAverage: 5,
  voteCount: 1,
  ...overrides,
});

describe("effective artwork", () => {
  it("uses the TMDB default when there is no override", () => {
    expect(effectivePosterPath(movie)).toBe("/default-poster.jpg");
    expect(effectiveBackdropPath(movie)).toBe("/default-backdrop.jpg");
    expect(artworkState(movie, "poster")).toBe("default");
    expect(artworkState(movie, "backdrop")).toBe("default");
  });

  it("prefers overrides and keeps each film separate", () => {
    const custom: Movie = {
      ...movie,
      artworkOverride: { posterPath: "/custom-poster.jpg" },
    };
    const other: Movie = { ...movie, id: "movie-2", tmdbId: 502 };

    expect(effectivePosterPath(custom)).toBe("/custom-poster.jpg");
    expect(effectiveBackdropPath(custom)).toBe("/default-backdrop.jpg");
    expect(artworkState(custom, "poster")).toBe("custom");
    expect(effectivePosterPath(other)).toBe("/default-poster.jpg");
    expect(other.artworkOverride).toBeUndefined();
  });

  it("keeps the choice through layout and palette changes", () => {
    const override = selectArtworkPath(undefined, "poster", "/custom.jpg");
    const chosen: Movie = { ...movie, artworkOverride: override };

    for (const template of [
      "noir",
      "film-stock",
      "midnight",
      "poster-glow",
    ] as const) {
      expect(layoutEmitsBackdrop("spotlight", template)).toBe(true);
      expect(withEffectiveArtwork(chosen).posterPath).toBe("/custom.jpg");
    }
  });

  it("clears an override on reset", () => {
    const override = selectArtworkPath(
      { posterPath: "/custom.jpg", backdropPath: "/custom-backdrop.jpg" },
      "poster",
      null,
    );

    expect(override).toEqual({ backdropPath: "/custom-backdrop.jpg" });
    expect(resetArtworkOverride(override, "backdrop")).toBeUndefined();
  });

  it("supports an explicit no-backdrop choice", () => {
    const none = selectArtworkPath(undefined, "backdrop", null);
    const chosen: Movie = { ...movie, artworkOverride: none };
    const effective = withEffectiveArtwork(chosen);

    expect(none).toEqual({ backdropNone: true });
    expect(effectiveBackdropPath(chosen)).toBeNull();
    expect(effective.backdropPath).toBeNull();
    expect(effective.backdropUrl).toBeUndefined();
    expect(artworkState(chosen, "backdrop")).toBe("none");
    expect(artworkStateLabel("none")).toBe("None");
  });

  it("restores the default backdrop after choosing None", () => {
    const none = selectArtworkPath(undefined, "backdrop", null);
    const restored = resetArtworkOverride(none, "backdrop");

    expect(restored).toBeUndefined();
    expect(effectiveBackdropPath({ ...movie, artworkOverride: restored })).toBe(
      "/default-backdrop.jpg",
    );
  });
});

describe("row states", () => {
  it("disables both rows for films without a TMDB ID", () => {
    const noTmdb: Movie = { ...movie, tmdbId: undefined };

    expect(artworkRowState(noTmdb, "poster", true)).toEqual({
      disabled: true,
      hint: "Artwork choices need a TMDB film",
    });
    expect(artworkRowState(noTmdb, "backdrop", true).disabled).toBe(true);
  });

  it("disables the backdrop row when the layout emits no backdrop", () => {
    expect(artworkRowState(movie, "backdrop", false)).toEqual({
      disabled: true,
      hint: "This layout has no backdrop",
    });
    expect(artworkRowState(movie, "poster", false).disabled).toBe(false);
  });

  it("derives backdrop support from the layout element lists", () => {
    expect(layoutEmitsBackdrop("spotlight", "noir")).toBe(true);
    expect(layoutEmitsBackdrop("review", "noir")).toBe(true);
    expect(layoutEmitsBackdrop("cinematic", "noir")).toBe(true);
    expect(layoutEmitsBackdrop("minimal", "noir")).toBe(true);
    expect(layoutEmitsBackdrop("side-review", "noir")).toBe(false);
    expect(layoutEmitsBackdrop("half-and-half", "noir")).toBe(false);
    expect(layoutEmitsBackdrop("poster", "noir")).toBe(true);
    expect(layoutEmitsBackdrop("review-card", "noir")).toBe(true);
  });

  it("hides the rows in Top Four mode", () => {
    expect(showsArtworkRows("single")).toBe(true);
    expect(showsArtworkRows("top4")).toBe(false);
  });
});

describe("image filtering", () => {
  const images = [
    image({ filePath: "/en.jpg", language: "en" }),
    image({ filePath: "/none.jpg", language: null }),
    image({ filePath: "/ko.jpg", language: "ko" }),
  ];

  it("shows only textless backdrops in the default backdrop filter", () => {
    expect(
      filterArtworkImages(images, "backdrop", "default").map((i) => i.filePath),
    ).toEqual(["/none.jpg"]);
    expect(filterArtworkImages(images, "backdrop", "all")).toHaveLength(3);
  });

  it("keeps every poster in both poster filters", () => {
    expect(filterArtworkImages(images, "poster", "default")).toHaveLength(3);
    expect(filterArtworkImages(images, "poster", "all")).toHaveLength(3);
  });

  it("labels languages and flags low resolution backdrops", () => {
    expect(imageLanguageLabel(image({ language: null }))).toBe("No text");
    expect(imageLanguageLabel(image({ language: "en" }))).toBe("EN");
    expect(isLowResolutionBackdrop(image({ width: 1280 }))).toBe(true);
    expect(isLowResolutionBackdrop(image({ width: 1920 }))).toBe(false);
  });
});
