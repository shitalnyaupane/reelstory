import type {
  LetterboxdDiaryEntry,
  LetterboxdFilmRecord,
} from "@reelstory/validation";

export interface MergeStats {
  added: number;
  updated: number;
  total: number;
}

function entryFingerprint(entry: LetterboxdDiaryEntry): string {
  return `${entry.watchedDate ?? ""}|${entry.loggedDate}|${entry.rating ?? ""}|${entry.reviewText ?? ""}`;
}

function entriesEqual(
  a: LetterboxdDiaryEntry,
  b: LetterboxdDiaryEntry,
): boolean {
  return (
    entryFingerprint(a) === entryFingerprint(b) &&
    a.rewatch === b.rewatch &&
    a.tags.join(",") === b.tags.join(",")
  );
}

function mergeEntries(
  existing: LetterboxdDiaryEntry[],
  incoming: LetterboxdDiaryEntry[],
  source: "export" | "rss",
): { entries: LetterboxdDiaryEntry[]; added: number; updated: number } {
  if (source === "export") {
    if (incoming.length === 0) {
      return { entries: existing, added: 0, updated: 0 };
    }
    const byId = new Map(existing.map((entry) => [entry.id, entry]));
    let updated = 0;
    for (const entry of incoming) {
      const current = byId.get(entry.id);
      if (current && !entriesEqual(current, entry)) updated++;
    }
    const added = incoming.filter((entry) => !byId.has(entry.id)).length;
    return {
      entries: [...incoming].sort((a, b) =>
        (a.watchedDate ?? a.loggedDate).localeCompare(
          b.watchedDate ?? b.loggedDate,
        ),
      ),
      added,
      updated,
    };
  }

  const entries = [...existing];
  let added = 0;
  let updated = 0;

  for (const entry of incoming) {
    const index = entries.findIndex(
      (candidate) =>
        (entry.entryId !== null && candidate.entryId === entry.entryId) ||
        entryFingerprint(candidate) === entryFingerprint(entry),
    );

    if (index === -1) {
      entries.push(entry);
      added++;
      continue;
    }

    if (!entriesEqual(entries[index]!, entry)) {
      entries[index] = { ...entries[index]!, ...entry };
      updated++;
    }
  }

  return {
    entries: entries.sort((a, b) =>
      (a.watchedDate ?? a.loggedDate).localeCompare(
        b.watchedDate ?? b.loggedDate,
      ),
    ),
    added,
    updated,
  };
}

export function mergeFilmRecords(
  existing: LetterboxdFilmRecord[],
  incoming: LetterboxdFilmRecord[],
  source: "export" | "rss",
): { films: LetterboxdFilmRecord[]; stats: MergeStats } {
  const byKey = new Map(existing.map((film) => [film.key, film]));
  let added = 0;
  let updated = 0;

  for (const film of incoming) {
    const current = byKey.get(film.key);
    if (!current) {
      byKey.set(film.key, film);
      added += film.entries.length;
      continue;
    }

    const mergedEntries = mergeEntries(current.entries, film.entries, source);
    const merged: LetterboxdFilmRecord = {
      ...current,
      ...film,
      uri: film.uri ?? current.uri,
      year: film.year ?? current.year,
      watched:
        source === "export" ? film.watched : current.watched || film.watched,
      liked: source === "export" ? film.liked : current.liked || film.liked,
      rating:
        source === "export" ? film.rating : (film.rating ?? current.rating),
      tmdbId: current.tmdbId ?? film.tmdbId,
      matchStatus:
        current.matchStatus === "matched"
          ? "matched"
          : current.tmdbId !== null
            ? "matched"
            : film.matchStatus,
      matchedAt: current.matchedAt ?? film.matchedAt,
      posterPath: current.posterPath ?? film.posterPath,
      backdropPath: current.backdropPath ?? film.backdropPath,
      posterUrl: film.posterUrl ?? current.posterUrl ?? null,
      entries: mergedEntries.entries,
      updatedAt: film.updatedAt,
    };

    if (mergedEntries.updated > 0) updated++;
    if (mergedEntries.added > 0) added += mergedEntries.added;
    byKey.set(film.key, merged);
  }

  const films = [...byKey.values()].sort(
    (a, b) =>
      (b.entries[b.entries.length - 1]?.watchedDate ?? "").localeCompare(
        a.entries[a.entries.length - 1]?.watchedDate ?? "",
      ) || a.title.localeCompare(b.title),
  );

  return {
    films,
    stats: {
      added,
      updated,
      total: films.reduce((total, film) => total + film.entries.length, 0),
    },
  };
}

export function countUnmatchedFilms(films: LetterboxdFilmRecord[]): number {
  return films.filter(
    (film) => film.tmdbId === null && film.matchStatus !== "not_found",
  ).length;
}

export function summarizeFilms(films: LetterboxdFilmRecord[]) {
  return {
    films: films.length,
    watched: films.filter((film) => film.watched).length,
    diaryEntries: films.reduce((total, film) => total + film.entries.length, 0),
    reviews: films.reduce(
      (total, film) =>
        total +
        film.entries.filter((entry) => entry.reviewText !== null).length,
      0,
    ),
    likes: films.filter((film) => film.liked).length,
  };
}
