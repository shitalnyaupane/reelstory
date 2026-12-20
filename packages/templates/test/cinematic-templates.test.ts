import { describe, expect, it } from "bun:test";
import {
  StoryDocumentSchema,
  type FilmActivity,
  type Movie,
} from "@reelstory/validation";
import {
  STORY_SAFE_ZONES,
  cinematicLayoutIds,
  type CinematicLayoutId,
} from "@reelstory/ui-tokens";
import { buildSingleFilmDocument } from "../src";

const movie: Movie = {
  id: "movie-cinematic",
  title: "Anatomy of a Fall",
  releaseYear: 2023,
  director: "Justine Triet",
  runtimeMinutes: 151,
  posterPath: "/poster.jpg",
  backdropPath: "/backdrop.jpg",
  posterUrl: "https://image.tmdb.org/t/p/w780/poster.jpg",
  genres: ["Crime", "Drama"],
};

const activity: FilmActivity = {
  id: "activity-cinematic",
  movieId: movie.id,
  type: "watch",
  watchedDate: "2026-11-23",
  loggedDate: "2026-11-23T23:00:00Z",
  rating: 4.5,
  reviewText:
    "Tremendous courtroom interrogation where truth is impossible to disentangle from narrative construction.",
  isRewatch: false,
  like: true,
  tags: [],
  source: "letterboxd_csv",
};

const primaryArtworkByLayout: Record<CinematicLayoutId, "poster" | "backdrop"> =
  {
    poster: "backdrop",
    "side-review": "poster",
    "half-and-half": "poster",
    "review-card": "backdrop",
  };

function missingArtworkMovie(): Movie {
  return {
    ...movie,
    posterPath: null,
    backdropPath: null,
    posterUrl: "",
  };
}

describe("cinematic templates", () => {
  for (const layout of cinematicLayoutIds) {
    const primaryArtwork = primaryArtworkByLayout[layout];

    it(`builds a valid ${layout} document with the ${primaryArtwork} as primary artwork`, () => {
      const document = StoryDocumentSchema.parse(
        buildSingleFilmDocument(movie, activity, {
          layout,
          templateId: "noir",
        }),
      );

      expect(document.layoutId).toBe(layout);
      expect(document.metadata.primaryArtwork).toBe(primaryArtwork);
      expect(document.canvas.width).toBe(1080);
      expect(document.canvas.height).toBe(1920);
      expect(document.canvas.safeZones).toEqual(STORY_SAFE_ZONES);

      const backdrop = document.elements.find(
        (element) => element.type === "backdrop",
      );
      const poster = document.elements.find(
        (element) => element.type === "poster",
      );

      expect(poster?.content).toContain("/w780/poster.jpg");
      expect(poster?.metadata?.posterPath).toBe("/poster.jpg");

      if (primaryArtwork === "backdrop") {
        expect(backdrop?.content).toContain("/w1280/backdrop.jpg");
        expect(backdrop?.metadata?.backdropPath).toBe("/backdrop.jpg");
        expect(backdrop?.rect).toMatchObject({
          x: 0,
          y: 0,
          width: 1080,
          height: 1920,
        });
      } else {
        expect(backdrop).toBeUndefined();
      }

      if (layout === "half-and-half") {
        expect(poster?.rect).toMatchObject({
          x: 0,
          y: 0,
          width: 1080,
          height: 960,
        });
        expect(poster?.style.fit).toBe("cover");
      } else {
        expect(poster?.style.fit).toBe("contain");
      }
    });

    it(`keeps ${layout} text inside the approved safe zones`, () => {
      const document = buildSingleFilmDocument(movie, activity, {
        layout,
        templateId: "film-stock",
      });
      const textElements = document.elements.filter((element) =>
        ["text", "date_badge", "footer_mark"].includes(element.type),
      );

      expect(textElements.length).toBeGreaterThan(0);
      for (const element of textElements) {
        expect(element.rect.y).toBeGreaterThanOrEqual(STORY_SAFE_ZONES.top);
        expect(element.rect.y + element.rect.height).toBeLessThanOrEqual(
          document.canvas.height - STORY_SAFE_ZONES.bottom,
        );
        expect(element.rect.x).toBeGreaterThanOrEqual(STORY_SAFE_ZONES.left);
        expect(element.rect.x + element.rect.width).toBeLessThanOrEqual(
          document.canvas.width - STORY_SAFE_ZONES.right,
        );
      }
    });

    it(`builds a valid ${layout} fallback without artwork`, () => {
      const document = StoryDocumentSchema.parse(
        buildSingleFilmDocument(missingArtworkMovie(), activity, {
          layout,
          templateId: "midnight",
        }),
      );
      const backdrop = document.elements.find(
        (element) => element.type === "backdrop",
      );
      const poster = document.elements.find(
        (element) => element.type === "poster",
      );

      if (primaryArtwork === "backdrop") {
        expect(backdrop?.content).toBe("");
        expect(backdrop?.metadata?.scrim).toBe("none");
      } else {
        expect(backdrop).toBeUndefined();
      }

      expect(poster?.content).toBe("");
      expect(poster?.metadata?.movieTitle).toBe(movie.title);
    });
  }

  it("uses paper backgrounds for the editorial poster layouts", () => {
    for (const layout of ["side-review", "half-and-half"] as const) {
      const document = buildSingleFilmDocument(movie, activity, {
        layout,
        templateId: "film-stock",
      });

      expect(document.canvas.backgroundColor).toBe("#F3EBDD");
      expect(document.canvas.backgroundGradient).toBeUndefined();
    }

    const poster = buildSingleFilmDocument(movie, activity, {
      layout: "poster",
      templateId: "film-stock",
    });
    expect(poster.canvas.backgroundColor).toBe("#1C1A17");
  });

  it("centers the side review poster with visible side margins", () => {
    const document = buildSingleFilmDocument(movie, activity, {
      layout: "side-review",
      templateId: "film-stock",
    });
    const poster = document.elements.find(
      (element) => element.type === "poster",
    );
    const divider = document.elements.find(
      (element) => element.id === "el-divider",
    );

    expect(poster?.rect.x).toBeGreaterThan(0);
    expect(poster?.rect.x).toBe(
      document.canvas.width - (poster?.rect.x ?? 0) - (poster?.rect.width ?? 0),
    );
    expect((poster?.rect.y ?? 0) + (poster?.rect.height ?? 0)).toBeLessThan(
      divider?.rect.y ?? 0,
    );
  });

  it("uses the editorial director, year line format", () => {
    const document = buildSingleFilmDocument(movie, activity, {
      layout: "half-and-half",
      templateId: "film-stock",
    });

    expect(
      document.elements.find((element) => element.id === "el-meta")?.content,
    ).toBe("Justine Triet, 2023");
  });

  it("attributes editorial layouts to the Letterboxd handle when present", () => {
    const handleActivity: FilmActivity = {
      ...activity,
      letterboxdUsername: "elextr",
    };

    for (const layout of ["side-review", "half-and-half"] as const) {
      const document = buildSingleFilmDocument(movie, handleActivity, {
        layout,
        templateId: "film-stock",
      });
      expect(
        document.elements.find((element) => element.id === "el-reviewer")
          ?.content,
      ).toBe("Review by elextr");
      expect(
        document.elements.find((element) => element.id === "el-avatar")?.type,
      ).toBe("avatar");
    }
  });

  it("omits the reviewer attribution when no Letterboxd handle is available", () => {
    const document = buildSingleFilmDocument(movie, activity, {
      layout: "half-and-half",
      templateId: "film-stock",
    });

    expect(
      document.elements.find((element) => element.id === "el-reviewer"),
    ).toBeUndefined();
    expect(
      document.elements.find((element) => element.id === "el-avatar"),
    ).toBeUndefined();
  });

  it("keeps the poster date line when there is no Letterboxd identity", () => {
    const document = buildSingleFilmDocument(movie, activity, {
      layout: "poster",
      templateId: "noir",
    });
    const reviewer = document.elements.find(
      (element) => element.id === "el-reviewer",
    );

    expect(reviewer?.content).toMatch(/^REVIEW • /);
    expect(
      document.elements.find((element) => element.id === "el-avatar"),
    ).toBeUndefined();
  });

  it("keeps every identity line inside the safe zones", () => {
    const handleActivity: FilmActivity = {
      ...activity,
      letterboxdUsername: "elextr",
    };

    for (const layout of [
      "poster",
      "side-review",
      "half-and-half",
      "review-card",
    ] as const) {
      const document = buildSingleFilmDocument(movie, handleActivity, {
        layout,
        templateId: "noir",
      });
      const avatar = document.elements.find(
        (element) => element.id === "el-avatar",
      );
      const reviewer = document.elements.find(
        (element) => element.id === "el-reviewer",
      );

      expect(avatar?.rect.width).toBe(56);
      expect(avatar?.rect.height).toBe(56);
      expect(avatar!.rect.x).toBeGreaterThanOrEqual(65);
      expect(avatar!.rect.x + avatar!.rect.width).toBeLessThanOrEqual(1015);
      expect(avatar!.rect.y).toBeGreaterThanOrEqual(269);
      expect(avatar!.rect.y + avatar!.rect.height).toBeLessThanOrEqual(1580);
      expect(reviewer?.content).toContain("Review by elextr");
      expect(avatar!.rect.x + avatar!.rect.width).toBeLessThanOrEqual(
        reviewer!.rect.x,
      );
    }
  });

  it("adds the Letterboxd avatar and username to the review card", () => {
    const handleActivity: FilmActivity = {
      ...activity,
      letterboxdUsername: "elextr",
      letterboxdAvatarUrl:
        "https://a.ltrbxd.com/resized/avatar/upload/1/2/7/8/8/7/2/shard/avtr-0-80-0-80-crop.jpg",
    };
    const document = buildSingleFilmDocument(movie, handleActivity, {
      layout: "review-card",
      templateId: "noir",
    });

    const avatar = document.elements.find(
      (element) => element.id === "el-avatar",
    );
    expect(avatar?.type).toBe("avatar");
    expect(avatar?.content).toBe(handleActivity.letterboxdAvatarUrl);

    const reviewer = document.elements.find(
      (element) => element.id === "el-reviewer",
    );
    expect(reviewer?.content).toContain("Review by elextr");
  });

  it("ignores avatar URLs outside the verified Letterboxd image hosts", () => {
    const handleActivity: FilmActivity = {
      ...activity,
      letterboxdUsername: "elextr",
      letterboxdAvatarUrl: "https://letterboxd.com/elextr/avatar/70/",
    };
    const document = buildSingleFilmDocument(movie, handleActivity, {
      layout: "review-card",
      templateId: "noir",
    });
    const avatar = document.elements.find(
      (element) => element.id === "el-avatar",
    );

    expect(avatar?.content).toBe("");
    expect(avatar?.metadata?.initial).toBe("E");
  });

  it("does not infer identity from the activity source string", () => {
    const sourceOnly: FilmActivity = {
      ...activity,
      source: "@elextr (Letterboxd RSS)",
    };
    const document = buildSingleFilmDocument(movie, sourceOnly, {
      layout: "side-review",
      templateId: "noir",
    });

    expect(
      document.elements.find((element) => element.id === "el-reviewer"),
    ).toBeUndefined();
    expect(
      document.elements.find((element) => element.id === "el-avatar"),
    ).toBeUndefined();
  });

  it("draws a 56px accent avatar with an initial fallback", () => {
    const handleActivity: FilmActivity = {
      ...activity,
      letterboxdUsername: "elextr",
    };
    const document = buildSingleFilmDocument(movie, handleActivity, {
      layout: "review-card",
      templateId: "noir",
    });
    const avatar = document.elements.find(
      (element) => element.id === "el-avatar",
    );

    expect(avatar?.rect.width).toBe(56);
    expect(avatar?.rect.height).toBe(56);
    expect(avatar?.style.fill).toBe("#E6A94B");
    expect(avatar?.style.stroke).toBe("rgba(242, 239, 232, 0.3)");
    expect(avatar?.metadata?.initial).toBe("E");
    expect(avatar?.metadata?.initialColor).toBe("#0A0A0C");
    expect(avatar?.metadata?.borderWidth).toBe(2);
  });

  it("asks the renderer to fit long reviews and uppercase the half-and-half title", () => {
    const document = buildSingleFilmDocument(movie, activity, {
      layout: "half-and-half",
      templateId: "film-stock",
    });
    const title = document.elements.find(
      (element) => element.id === "el-title",
    );
    const review = document.elements.find(
      (element) => element.id === "el-review",
    );

    expect(title?.metadata?.uppercase).toBe(true);
    expect(title?.metadata?.autoFit).toBe(true);
    expect(review?.metadata?.autoFit).toBe(true);
    expect(review?.metadata?.lineHeightRatio).toBeGreaterThan(1);
  });

  it("uses the requested palette for canvas and accents", () => {
    const document = buildSingleFilmDocument(movie, activity, {
      layout: "review-card",
      templateId: "film-stock",
    });
    const card = document.elements.find((element) => element.id === "el-card");
    const stars = document.elements.find(
      (element) => element.type === "rating_stars",
    );

    expect(document.templateId).toBe("film-stock");
    expect(card?.style.fill).toBe("#F3EBDD");
    expect(stars?.style.fill).toBe("#A63D25");
  });

  it("keeps the legacy spotlight layout unchanged", () => {
    const document = buildSingleFilmDocument(movie, activity, {
      layout: "spotlight",
      templateId: "noir",
    });

    expect(document.layoutId).toBeUndefined();
    expect(document.metadata.primaryArtwork).toBeUndefined();
    expect(document.canvas.safeZones).toEqual({
      top: 250,
      bottom: 250,
      left: 65,
      right: 65,
    });
    expect(
      document.elements.find((element) => element.id === "el-date-header")?.rect
        .y,
    ).toBe(180);
  });

  it("supports custom title and review text", () => {
    const document = buildSingleFilmDocument(movie, activity, {
      layout: "half-and-half" satisfies CinematicLayoutId,
      templateId: "noir",
      customTitle: "A Custom Headline",
      customReview: "A custom review body.",
    });

    expect(
      document.elements.find((element) => element.id === "el-title")?.content,
    ).toBe("A Custom Headline");
    expect(
      document.elements.find((element) => element.id === "el-review")?.content,
    ).toBe("A custom review body.");
  });

  for (const layout of ["spotlight", "cinematic", "minimal"] as const) {
    it(`emits el-backdrop first for ${layout} when the film has a backdrop`, () => {
      const withPath = buildSingleFilmDocument(movie, activity, {
        layout,
        templateId: "noir",
      });
      expect(withPath.elements[0]?.id).toBe("el-backdrop");
      expect(withPath.elements[0]?.type).toBe("backdrop");
      expect(withPath.elements[0]?.rect.zIndex).toBe(0);
      expect(withPath.elements[0]?.content).toContain("/w1280/backdrop.jpg");
      expect(withPath.elements[0]?.metadata?.scrim).toBe("both");

      const withUrlOnly = buildSingleFilmDocument(
        {
          ...movie,
          backdropPath: null,
          backdropUrl: "https://example.com/custom-backdrop.jpg",
        },
        activity,
        { layout, templateId: "noir" },
      );
      expect(withUrlOnly.elements[0]?.id).toBe("el-backdrop");
      expect(withUrlOnly.elements[0]?.content).toBe(
        "https://example.com/custom-backdrop.jpg",
      );
      expect(withUrlOnly.elements[0]?.metadata?.scrim).toBe("both");
    });

    it(`emits no backdrop for ${layout} when the film has no backdrop`, () => {
      const withoutBackdrop = buildSingleFilmDocument(
        missingArtworkMovie(),
        activity,
        { layout, templateId: "noir" },
      );
      expect(
        withoutBackdrop.elements.find((element) => element.type === "backdrop"),
      ).toBeUndefined();
    });
  }
});
