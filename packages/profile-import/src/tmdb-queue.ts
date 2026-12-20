export interface TmdbCandidate {
  tmdbId: number;
  title: string;
  releaseYear: number | null;
  posterPath: string | null;
  backdropPath: string | null;
}

export interface TmdbQueueFilm {
  key: string;
  title: string;
  year: number | null;
}

export interface TmdbMatchResult {
  tmdbId: number;
  posterPath: string | null;
  backdropPath: string | null;
}

export interface TmdbQueueDeps {
  search(film: TmdbQueueFilm): Promise<TmdbCandidate[]>;
  saveMatch(key: string, match: TmdbMatchResult): Promise<void>;
  saveMiss?(key: string): Promise<void>;
  onProgress?(done: number, total: number): void;
  signal?: AbortSignal;
  concurrency?: number;
}

export interface TmdbQueueResult {
  matched: number;
  notFound: number;
  failed: number;
  cancelled: boolean;
}

export function normalizeTitle(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function pickBestTmdbMatch(
  film: Pick<TmdbQueueFilm, "title" | "year">,
  candidates: TmdbCandidate[],
): TmdbCandidate | null {
  const title = normalizeTitle(film.title);
  if (!title) return null;

  let best: { candidate: TmdbCandidate; score: number } | null = null;

  for (const candidate of candidates) {
    const candidateTitle = normalizeTitle(candidate.title);
    if (!candidateTitle) continue;

    let titleScore = 0;
    if (candidateTitle === title) {
      titleScore = 4;
    } else if (
      candidateTitle.startsWith(title) ||
      title.startsWith(candidateTitle)
    ) {
      titleScore = 3;
    } else if (
      candidateTitle.includes(title) ||
      title.includes(candidateTitle)
    ) {
      titleScore = 2;
    } else {
      continue;
    }

    let yearScore = 1;
    if (film.year !== null && candidate.releaseYear !== null) {
      if (candidate.releaseYear !== film.year) continue;
      yearScore = 3;
    }

    const score = titleScore + yearScore;
    const acceptable =
      titleScore === 4 || (titleScore === 3 && yearScore === 3);
    if (!acceptable) continue;

    if (!best || score > best.score) best = { candidate, score };
  }

  if (!best) return null;
  return best.candidate;
}

export async function resolvePendingTmdbMatches(
  films: TmdbQueueFilm[],
  deps: TmdbQueueDeps,
): Promise<TmdbQueueResult> {
  const concurrency = Math.max(1, deps.concurrency ?? 4);
  const queue = [...films];
  const total = queue.length;
  const result: TmdbQueueResult = {
    matched: 0,
    notFound: 0,
    failed: 0,
    cancelled: false,
  };
  let done = 0;

  const worker = async () => {
    while (queue.length > 0) {
      if (deps.signal?.aborted) {
        result.cancelled = true;
        return;
      }
      const film = queue.shift();
      if (!film) return;

      try {
        const candidates = await deps.search(film);
        const match = pickBestTmdbMatch(film, candidates);
        if (match) {
          await deps.saveMatch(film.key, {
            tmdbId: match.tmdbId,
            posterPath: match.posterPath,
            backdropPath: match.backdropPath,
          });
          result.matched++;
        } else {
          await deps.saveMiss?.(film.key);
          result.notFound++;
        }
      } catch {
        result.failed++;
      } finally {
        done++;
        deps.onProgress?.(done, total);
      }
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(concurrency, queue.length) }, () => worker()),
  );

  return result;
}
