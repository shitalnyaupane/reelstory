import { describe, expect, it } from "bun:test";
import { buildSingleFilmDocument } from "@reelstory/templates";
import type { FilmActivity, Movie } from "@reelstory/validation";
import type { FilmWithActivity } from "../src/data/mockFilms";
import {
  addMovieToLibrary,
  applyReview,
  commitStudioReview,
  editStudioReview,
  editStudioReviewStyle,
  openStudioReview,
  reviewForFilm,
  saveReviewForMovie,
  selectStudioFilmAfterTmdbAdd,
  studioFilmForMovie,
} from "../src/lib/story-studio";

const movie: Movie = {
  id: "movie-studio",
  title: "Past Lives",
  releaseYear: 2023,
  posterUrl: "https://example.com/poster.jpg",
  backdropPath: "/backdrop.jpg",
  genres: ["Romance"],
};

const activity: FilmActivity = {
  id: "activity-studio",
  movieId: movie.id,
  type: "watch",
  watchedDate: "2026-11-28",
  loggedDate: "2026-11-28T22:30:00Z",
  rating: 5,
  reviewText: "Saved review",
  isRewatch: false,
  like: true,
  tags: [],
  source: "manual",
};

const film: FilmWithActivity = { movie, activity };

describe("story studio selection", () => {
  it("selects an added TMDB film and switches to Single Film mode", () => {
    const added: Movie = { ...movie, id: "movie-added", tmdbId: 969681 };
    const selection = selectStudioFilmAfterTmdbAdd([], added, []);

    expect(selection.mode).toBe("single");
    expect(selection.film.movie.id).toBe("movie-added");
    expect(selection.film.activity.movieId).toBe("movie-added");
  });

  it("selects the existing library film instead of adding a duplicate", () => {
    const existing: Movie = { ...movie, tmdbId: 42 };
    const library = addMovieToLibrary([existing], existing);

    expect(library.added).toBe(false);
    expect(library.movies).toHaveLength(1);
    expect(library.movies[0]?.id).toBe(existing.id);

    const selection = selectStudioFilmAfterTmdbAdd(library.movies, existing, [
      activity,
    ]);
    expect(selection.mode).toBe("single");
    expect(selection.film.movie.id).toBe(existing.id);
    expect(selection.film.activity.id).toBe(activity.id);
  });

  it("prepends a genuinely new film to the library", () => {
    const existing: Movie = { ...movie, tmdbId: 42 };
    const fresh: Movie = { ...movie, id: "movie-fresh", tmdbId: 43 };
    const library = addMovieToLibrary([existing], fresh);

    expect(library.added).toBe(true);
    expect(library.movies.map((item) => item.id)).toEqual([
      "movie-fresh",
      existing.id,
    ]);
  });
});

describe("story studio review", () => {
  it("persists the review and reloads it for the same film", () => {
    const unsaved: FilmWithActivity = {
      movie,
      activity: { ...activity, reviewText: undefined },
    };
    const edited = applyReview(unsaved, "A quiet, aching masterpiece.");
    const savedActivities = saveReviewForMovie([activity], edited);

    const reloaded = studioFilmForMovie(movie, savedActivities);
    expect(reviewForFilm(reloaded)).toBe("A quiet, aching masterpiece.");
  });

  it("keeps each film's review separate when switching films", () => {
    const otherMovie: Movie = {
      ...movie,
      id: "movie-other",
      title: "Aftersun",
    };
    const otherActivity: FilmActivity = {
      ...activity,
      id: "activity-other",
      movieId: otherMovie.id,
      reviewText: "Memory on miniDV.",
    };

    let state = openStudioReview(film);
    state = editStudioReview(state, "Draft for Past Lives");
    expect(state.draft).toBe("Draft for Past Lives");

    const switched = openStudioReview({
      movie: otherMovie,
      activity: otherActivity,
    });
    expect(switched.draft).toBe("Memory on miniDV.");
    expect(switched.preview).toBe("Memory on miniDV.");
    expect(switched.filmKey).not.toBe(state.filmKey);
  });

  it("does not carry a review into a film that has none", () => {
    const other: FilmWithActivity = {
      movie: { ...movie, id: "movie-empty" },
      activity: {
        ...activity,
        id: "activity-empty",
        movieId: "movie-empty",
        reviewText: undefined,
      },
    };
    const carried = openStudioReview(other);

    expect(carried.draft).toBe("");
    expect(carried.preview).toBe("");
  });

  it("preserves the review across every layout and palette", () => {
    const reviewed = applyReview(film, "My own words about this film.");
    const layouts = [
      "poster",
      "side-review",
      "half-and-half",
      "review-card",
      "spotlight",
      "cinematic",
      "review",
      "minimal",
    ] as const;
    const palettes = ["noir", "film-stock", "midnight", "poster-glow"] as const;

    for (const layout of layouts) {
      for (const templateId of palettes) {
        const document = buildSingleFilmDocument(
          reviewed.movie,
          reviewed.activity,
          {
            layout,
            templateId,
          },
        );
        const review = document.elements.find(
          (element) => element.id === "el-review",
        );
        if (!review) continue;
        expect(review.content).toContain("My own words about this film.");
      }
    }
  });

  it("renders no review content when the review is empty", () => {
    const empty = applyReview(
      { movie, activity: { ...activity, reviewText: undefined } },
      "",
    );

    const reviewCard = buildSingleFilmDocument(empty.movie, empty.activity, {
      layout: "review-card",
      templateId: "noir",
    });
    expect(
      reviewCard.elements.find((element) => element.id === "el-review")
        ?.content,
    ).toBe("");

    const spotlight = buildSingleFilmDocument(empty.movie, empty.activity, {
      layout: "spotlight",
      templateId: "noir",
    });
    expect(
      spotlight.elements.find((element) => element.id === "el-review"),
    ).toBeUndefined();
  });

  it("keeps reviews of any length", () => {
    const longReview = "x".repeat(5000);

    expect(editStudioReview(openStudioReview(film), longReview).draft).toBe(
      longReview,
    );
  });

  it("carries alignment and font into the preview and saved activity", () => {
    let state = openStudioReview(film);
    state = editStudioReview(state, "Centered words");
    state = editStudioReviewStyle(state, { align: "center", font: "mono" });
    state = commitStudioReview(state);

    const nextFilm = applyReview(film, state.preview, state.previewStyle);
    expect(nextFilm.activity.reviewStyle).toEqual({
      align: "center",
      font: "mono",
    });
    expect(nextFilm.activity.reviewText).toBe("Centered words");
  });

  it("updates the preview only when the draft is committed", () => {
    let state = openStudioReview(film);
    state = editStudioReview(state, "Half-typed thought");
    expect(state.preview).toBe("Saved review");

    state = commitStudioReview(state);
    expect(state.preview).toBe("Half-typed thought");
  });
});
