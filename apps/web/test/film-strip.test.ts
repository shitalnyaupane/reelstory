import { describe, expect, it } from "bun:test";
import type { FilmActivity, Movie } from "@reelstory/validation";
import { orderStripFilms } from "../src/lib/film-strip";

function movie(id: string, title: string): Movie {
  return {
    id,
    title,
    posterUrl: "",
    genres: [],
  };
}

function activity(
  id: string,
  movieId: string,
  loggedDate: string,
  watchedDate?: string,
): FilmActivity {
  return {
    id,
    movieId,
    type: "watch",
    loggedDate,
    watchedDate,
    isRewatch: false,
    like: false,
    tags: [],
    source: "manual",
  };
}

describe("orderStripFilms", () => {
  it("orders by most recent watch, falling back to the logged date", () => {
    const movies = [movie("a", "A"), movie("b", "B"), movie("c", "C")];
    const activities = [
      activity("a1", "a", "2024-01-01T00:00:00.000Z", "2024-01-05"),
      activity("b1", "b", "2024-02-01T00:00:00.000Z"),
      activity("c1", "c", "2024-01-20T00:00:00.000Z", "2024-01-10"),
    ];

    expect(
      orderStripFilms(movies, activities).map((item) => item.movie.id),
    ).toEqual(["b", "c", "a"]);
  });

  it("uses the latest activity per film", () => {
    const movies = [movie("a", "A")];
    const activities = [
      activity("old", "a", "2024-01-01T00:00:00.000Z"),
      activity("new", "a", "2024-03-01T00:00:00.000Z"),
    ];

    const [item] = orderStripFilms(movies, activities);
    expect(item?.activity.id).toBe("new");
  });

  it("respects the limit and handles an empty library", () => {
    const movies = Array.from({ length: 20 }, (_, index) =>
      movie(`m${index}`, `Film ${index}`),
    );
    const activities = movies.map((entry, index) =>
      activity(
        `act-${index}`,
        entry.id,
        `2024-01-${String(index + 1).padStart(2, "0")}T00:00:00.000Z`,
      ),
    );

    expect(orderStripFilms(movies, activities)).toHaveLength(12);
    expect(orderStripFilms([], [])).toEqual([]);
  });
});
