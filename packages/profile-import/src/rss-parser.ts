import type {
  FilmActivity,
  LetterboxdDiaryEntry,
  LetterboxdFilmRecord,
  Movie,
} from "@reelstory/validation";
import {
  letterboxdFilmKey,
  normalizeDate,
  normalizeLetterboxdFilmUri,
  parseRating,
} from "./export-parser";
import { normalizeReviewText } from "./html";
import { activityIdForEntryId, movieIdForFilmKey } from "./ids";

export interface LetterboxdRssFilm extends LetterboxdFilmRecord {
  posterUrl: string | null;
}

export interface LetterboxdRssResult {
  username: string;
  displayName: string | null;
  profileUrl: string;
  entries: Array<LetterboxdDiaryEntry & { filmKey: string }>;
  films: LetterboxdRssFilm[];
  movies: Movie[];
  activities: FilmActivity[];
  totalParsed: number;
  warnings: string[];
}

function decodeXml(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_match, code: string) =>
      String.fromCodePoint(Number.parseInt(code, 10)),
    )
    .replace(/&#x([0-9a-f]+);/gi, (_match, code: string) =>
      String.fromCodePoint(Number.parseInt(code, 16)),
    )
    .replace(/&amp;/g, "&");
}

function extractTag(xml: string, tag: string): string | null {
  const pattern = new RegExp(
    `<(?:[a-zA-Z0-9_-]+:)?${tag}[^>]*>([\\s\\S]*?)<\\/(?:[a-zA-Z0-9_-]+:)?${tag}>`,
    "i",
  );
  const match = xml.match(pattern);
  return match?.[1] ? decodeXml(match[1]).trim() : null;
}

export function extractPosterFromDescription(
  description: string | null,
): string | null {
  if (!description) return null;
  const match = description.match(/<img[^>]+src=["']([^"']+)["']/i);
  return match?.[1] ? decodeXml(match[1]) : null;
}

function entryDate(xml: string): string | null {
  return (
    normalizeDate(extractTag(xml, "watchedDate")) ??
    normalizeDate(extractTag(xml, "pubDate")) ??
    null
  );
}

export function parseLetterboxdRss(
  xmlText: string,
  username: string,
): LetterboxdRssResult {
  const items = [...xmlText.matchAll(/<item>([\s\S]*?)<\/item>/gi)]
    .map((match) => match[1])
    .filter((item): item is string => Boolean(item));

  const warnings: string[] = [];
  const films = new Map<string, LetterboxdRssFilm>();
  const entries: Array<LetterboxdDiaryEntry & { filmKey: string }> = [];
  let displayName: string | null = null;

  for (const [index, itemXml] of items.entries()) {
    const title = extractTag(itemXml, "filmTitle")?.trim() ?? "";
    if (!title) {
      warnings.push("An RSS entry had no film title and was skipped.");
      continue;
    }

    const yearValue = Number.parseInt(
      extractTag(itemXml, "filmYear") ?? "",
      10,
    );
    const year = Number.isFinite(yearValue) ? yearValue : null;
    const link = extractTag(itemXml, "link");
    const uri = normalizeLetterboxdFilmUri(link);
    const filmKey = letterboxdFilmKey(uri, title, year);
    const guid = extractTag(itemXml, "guid") ?? link ?? `${filmKey}|${index}`;
    const description = extractTag(itemXml, "description");
    const posterUrl = extractPosterFromDescription(description);
    const reviewText = normalizeReviewText(description, "html");
    const watchedDate = entryDate(itemXml);
    const rating = parseRating(extractTag(itemXml, "memberRating"));
    const rewatch = /^yes$/i.test(extractTag(itemXml, "rewatch") ?? "");
    const liked = /^yes$/i.test(extractTag(itemXml, "memberLike") ?? "");
    const tmdbValue = Number.parseInt(extractTag(itemXml, "movieId") ?? "", 10);
    const tmdbId = Number.isFinite(tmdbValue) ? tmdbValue : null;
    displayName ??= extractTag(itemXml, "creator")?.trim() || null;
    const loggedDate = watchedDate
      ? `${watchedDate}T00:00:00.000Z`
      : new Date(extractTag(itemXml, "pubDate") ?? Date.now()).toISOString();

    const film = films.get(filmKey) ?? {
      key: filmKey,
      uri,
      title,
      year,
      watched: true,
      liked: false,
      rating: null,
      rewatches: 0,
      tmdbId,
      matchStatus: tmdbId ? "matched" : "pending",
      matchedAt: tmdbId ? new Date().toISOString() : null,
      posterPath: null,
      backdropPath: null,
      posterUrl,
      entries: [],
      updatedAt: new Date().toISOString(),
    };
    film.liked = film.liked || liked;
    film.tmdbId ??= tmdbId;
    film.posterUrl ??= posterUrl;
    film.rating = film.rating ?? rating;
    films.set(filmKey, film);

    const entry: LetterboxdDiaryEntry & { filmKey: string } = {
      id: `rss|${guid}`,
      watchedDate,
      loggedDate,
      rating,
      rewatch,
      tags: [],
      reviewText,
      source: "rss",
      entryId: guid,
      filmKey,
    };

    const existing = entries.find(
      (candidate) =>
        candidate.entryId === entry.entryId ||
        (candidate.filmKey === filmKey &&
          candidate.watchedDate === watchedDate &&
          candidate.reviewText === reviewText &&
          candidate.rating === rating),
    );
    if (existing) {
      existing.rating = rating;
      existing.reviewText = reviewText;
      existing.rewatch = rewatch;
    } else {
      entries.push(entry);
    }
  }

  for (const film of films.values()) {
    const filmEntries = entries
      .filter((entry) => entry.filmKey === film.key)
      .sort((a, b) => (a.watchedDate ?? "").localeCompare(b.watchedDate ?? ""));
    film.entries = filmEntries.map(({ filmKey: _filmKey, ...entry }) => entry);
    film.rewatches = filmEntries.filter((entry) => entry.rewatch).length;
    film.watched = filmEntries.length > 0;
    film.rating =
      [...filmEntries]
        .filter((entry) => entry.rating !== null)
        .sort((a, b) =>
          (b.watchedDate ?? "").localeCompare(a.watchedDate ?? ""),
        )[0]?.rating ?? film.rating;
  }

  const movies: Movie[] = [...films.values()].map((film) => ({
    id: movieIdForFilmKey(film.key),
    title: film.title,
    releaseYear: film.year ?? undefined,
    tmdbId: film.tmdbId ?? undefined,
    letterboxdUri: film.uri ?? undefined,
    posterUrl: film.posterUrl ?? "",
    genres: [],
  }));

  const activities: FilmActivity[] = entries.map((entry) => ({
    id: activityIdForEntryId(entry.id),
    movieId: movieIdForFilmKey(entry.filmKey),
    type: entry.reviewText
      ? "review"
      : entry.rating !== null
        ? "rating"
        : "watch",
    watchedDate: entry.watchedDate ?? undefined,
    loggedDate: entry.loggedDate,
    rating: entry.rating ?? undefined,
    reviewText: entry.reviewText ?? undefined,
    isRewatch: entry.rewatch,
    like: films.get(entry.filmKey)?.liked ?? false,
    tags: entry.tags,
    source: "letterboxd_rss",
    letterboxdUsername: username,
  }));

  return {
    username,
    displayName,
    profileUrl: `https://letterboxd.com/${username}/`,
    entries,
    films: [...films.values()],
    movies,
    activities,
    totalParsed: entries.length,
    warnings,
  };
}
