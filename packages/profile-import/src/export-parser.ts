import {
  LetterboxdImportCountsSchema,
  type LetterboxdDiaryEntry,
  type LetterboxdExportProfile,
  type LetterboxdFilmRecord,
  type LetterboxdImportCounts,
} from "@reelstory/validation";
import { unzip, unzipSync } from "fflate";
import { normalizeReviewText } from "./html";

export interface LetterboxdExportResult {
  profile: LetterboxdExportProfile | null;
  films: LetterboxdFilmRecord[];
  warnings: string[];
  counts: LetterboxdImportCounts;
  rowCounts: Record<string, number>;
  filesProcessed: string[];
  filesIgnored: string[];
}

export interface ParsedCsv {
  headers: string[];
  rows: Record<string, string>[];
}

export function parseCsv(csvText: string): ParsedCsv {
  const text = csvText.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let field = "";
  let row: string[] = [];
  let insideQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i]!;
    const next = text[i + 1];

    if (insideQuotes) {
      if (char === '"') {
        if (next === '"') {
          field += '"';
          i++;
        } else {
          insideQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      insideQuotes = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\r" || char === "\n") {
      if (char === "\r" && next === "\n") i++;
      row.push(field);
      field = "";
      if (row.some((value) => value.trim().length > 0)) rows.push(row);
      row = [];
    } else {
      field += char;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some((value) => value.trim().length > 0)) rows.push(row);
  }

  const headerRow = rows.shift() ?? [];
  const headers = headerRow.map((header) =>
    header.trim().replace(/^\uFEFF/, ""),
  );
  const records: Record<string, string>[] = [];

  for (const values of rows) {
    const record: Record<string, string> = {};
    headers.forEach((header, index) => {
      if (header) record[header] = values[index] ?? "";
    });
    records.push(record);
  }

  return { headers, rows: records };
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function normalizeDate(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  if (DATE_PATTERN.test(trimmed)) return trimmed;
  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[1]}-${match[2]}-${match[3]}` : null;
}

function loggedIso(date: string | null): string {
  return date ? `${date}T00:00:00.000Z` : new Date(0).toISOString();
}

export function parseRating(value: string | null | undefined): number | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  const rating = Number.parseFloat(trimmed);
  if (!Number.isFinite(rating) || rating < 0.5 || rating > 5) return null;
  return Math.round(rating * 2) / 2;
}

function parseYear(value: string | null | undefined): number | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  const year = Number.parseInt(trimmed, 10);
  return Number.isFinite(year) && year >= 1870 && year <= 2100 ? year : null;
}

function parseTags(value: string | null | undefined): string[] {
  if (!value) return [];
  return [
    ...new Set(
      value
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
    ),
  ];
}

export function slugifyTitle(title: string): string {
  return title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function normalizeLetterboxdFilmUri(
  value: string | null | undefined,
): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    url.hash = "";
    url.search = "";
    return url.toString().replace(/\/$/, "");
  } catch {
    return trimmed.replace(/\/$/, "");
  }
}

export function letterboxdFilmKey(
  uri: string | null | undefined,
  title: string,
  year: number | null,
): string {
  const slug = slugifyTitle(title);
  if (slug) return `${slug}|${year ?? "unknown"}`;
  const normalized = normalizeLetterboxdFilmUri(uri);
  return normalized ?? `unknown|${year ?? "unknown"}`;
}

export function stableHash(value: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

interface EntryDraft {
  watchedDate: string | null;
  loggedDate: string;
  rating: number | null;
  rewatch: boolean;
  tags: string[];
  reviewText: string | null;
  entryId: string | null;
  source: "export" | "rss";
}

interface FilmDraft {
  key: string;
  uri: string | null;
  title: string;
  year: number | null;
  watched: boolean;
  liked: boolean;
  rating: number | null;
  ratingDate: string | null;
  likedOn: string | null;
  watchedOn: string | null;
  entries: EntryDraft[];
}

type FileKind =
  "profile" | "watched" | "diary" | "ratings" | "reviews" | "likes";

function classifyFile(path: string): FileKind | null {
  const normalized = path.replace(/\\/g, "/").toLowerCase();
  const parts = normalized.split("/").filter(Boolean);
  const base = parts[parts.length - 1] ?? normalized;

  if (parts.length === 1) {
    if (base === "profile.csv") return "profile";
    if (base === "watched.csv") return "watched";
    if (base === "diary.csv") return "diary";
    if (base === "ratings.csv") return "ratings";
    if (base === "reviews.csv") return "reviews";
    return null;
  }

  if (parts.length === 2 && parts[0] === "likes" && base === "films.csv") {
    return "likes";
  }
  return null;
}

export interface ExportAccumulator {
  addFile(path: string, content: string): Generator<number, void, void>;
  finish(): LetterboxdExportResult;
}

export function createExportAccumulator(
  options: { now?: string } = {},
): ExportAccumulator {
  const now = options.now ?? new Date().toISOString();
  const warnings: string[] = [];
  const filesProcessed: string[] = [];
  const filesIgnored: string[] = [];
  const rowCounts: Record<string, number> = {};
  const films = new Map<string, FilmDraft>();
  const titleIndex = new Map<string, FilmDraft[]>();
  let profile: LetterboxdExportProfile | null = null;

  const filmFor = (
    uri: string | null,
    title: string,
    year: number | null,
  ): FilmDraft => {
    const key = letterboxdFilmKey(uri, title, year);
    let film = films.get(key);

    if (!film) {
      const slug = slugifyTitle(title);
      const sameTitle = titleIndex.get(slug) ?? [];
      const candidate =
        sameTitle.length === 1 && (sameTitle[0]!.year === null || year === null)
          ? sameTitle[0]
          : undefined;
      if (candidate) {
        film = candidate;
        if (film.year === null && year !== null) film.year = year;
      }
    }

    if (!film) {
      film = {
        key,
        uri: normalizeLetterboxdFilmUri(uri),
        title,
        year,
        watched: false,
        liked: false,
        rating: null,
        ratingDate: null,
        likedOn: null,
        watchedOn: null,
        entries: [],
      };
      films.set(key, film);
      const slug = slugifyTitle(title);
      titleIndex.set(slug, [...(titleIndex.get(slug) ?? []), film]);
    } else {
      if (!film.uri && uri) film.uri = normalizeLetterboxdFilmUri(uri);
      if (film.year === null && year !== null) film.year = year;
    }
    return film;
  };

  function* addFile(
    path: string,
    content: string,
  ): Generator<number, void, void> {
    const kind = classifyFile(path);
    if (!kind) {
      filesIgnored.push(path);
      return;
    }

    filesProcessed.push(path);
    const { rows } = parseCsv(content);
    rowCounts[kind] = rows.length;

    if (kind === "profile") {
      const row = rows[0];
      const username = row?.Username?.trim();
      if (row && username) {
        const displayName = [
          row["First Name"] ?? row["Given Name"],
          row["Last Name"] ?? row["Family Name"],
        ]
          .map((part) => part?.trim())
          .filter(Boolean)
          .join(" ");
        profile = {
          username: username.toLowerCase(),
          displayName: displayName || null,
        };
      }
      yield 0;
      return;
    }

    for (let index = 0; index < rows.length; index++) {
      const row = rows[index]!;
      if (index > 0 && index % 400 === 0) yield index;

      const title = (row.Name || row.Title || "").trim();
      if (!title) {
        warnings.push(`${path} row ${index + 2} was skipped: no film title.`);
        continue;
      }

      const year = parseYear(row.Year);
      if (year === null && row.Year) {
        warnings.push(
          `Could not read the year for "${title}" in ${path} row ${index + 2}.`,
        );
      }

      const film = filmFor(
        normalizeLetterboxdFilmUri(row["Letterboxd URI"]),
        title,
        year,
      );
      const rowDate = normalizeDate(row.Date);
      const watchedDate = normalizeDate(row["Watched Date"]) ?? rowDate;
      const rating = parseRating(row.Rating);

      if (kind === "watched") {
        film.watched = true;
        film.watchedOn ??= rowDate;
        continue;
      }

      if (kind === "likes") {
        film.liked = true;
        film.likedOn ??= rowDate;
        continue;
      }

      if (kind === "ratings") {
        if (
          rating !== null &&
          (!film.ratingDate || (rowDate ?? "") >= film.ratingDate)
        ) {
          film.rating = rating;
          film.ratingDate = rowDate;
        }
        continue;
      }

      if (kind === "diary") {
        if (!watchedDate) {
          warnings.push(
            `"${title}" in ${path} row ${index + 2} had no watch date and was skipped.`,
          );
          continue;
        }
        film.watched = true;
        film.entries.push({
          watchedDate,
          loggedDate: loggedIso(rowDate ?? watchedDate),
          rating,
          rewatch: /^yes$/i.test(row.Rewatch ?? ""),
          tags: parseTags(row.Tags),
          reviewText: null,
          entryId: null,
          source: "export",
        });
        continue;
      }

      if (kind === "reviews") {
        const reviewText = normalizeReviewText(row.Review ?? "");
        if (!reviewText) {
          warnings.push(
            `"${title}" in ${path} row ${index + 2} had an empty review and was skipped.`,
          );
          continue;
        }
        const date = watchedDate ?? rowDate;
        if (!date) {
          warnings.push(
            `"${title}" in ${path} row ${index + 2} had no date; it was stored without one.`,
          );
        }
        const rewatch = /^yes$/i.test(row.Rewatch ?? "");
        const tags = parseTags(row.Tags);
        film.watched = true;
        const mergeable = film.entries.find(
          (entry) =>
            entry.reviewText === null &&
            entry.watchedDate === date &&
            (rating === null || entry.rating === rating),
        );
        if (mergeable) {
          mergeable.reviewText = reviewText;
          if (rating !== null) mergeable.rating = rating;
          if (rewatch) mergeable.rewatch = true;
          mergeable.tags = [...new Set([...mergeable.tags, ...tags])];
          continue;
        }
        film.entries.push({
          watchedDate: date,
          loggedDate: loggedIso(rowDate ?? date),
          rating,
          rewatch,
          tags,
          reviewText,
          entryId: null,
          source: "export",
        });
      }
    }
  }

  function finish(): LetterboxdExportResult {
    if (!profile) {
      warnings.push("profile.csv was not found, so no username was stored.");
    }

    const records = [...films.values()]
      .map((film) => finalizeFilm(film, now))
      .sort((a, b) => a.title.localeCompare(b.title));

    const counts = LetterboxdImportCountsSchema.parse({
      films: records.length,
      watched:
        rowCounts.watched ?? records.filter((film) => film.watched).length,
      diaryEntries:
        rowCounts.diary ??
        records.reduce(
          (total, film) =>
            total +
            film.entries.filter((entry) => entry.source === "export").length,
          0,
        ),
      reviews:
        rowCounts.reviews ??
        records.reduce(
          (total, film) =>
            total +
            film.entries.filter((entry) => entry.reviewText !== null).length,
          0,
        ),
      likes: rowCounts.likes ?? records.filter((film) => film.liked).length,
    });

    return {
      profile,
      films: records,
      warnings,
      counts,
      rowCounts,
      filesProcessed,
      filesIgnored,
    };
  }

  return { addFile, finish };
}

function finalizedEntries(film: FilmDraft): LetterboxdDiaryEntry[] {
  const sorted = [...film.entries].sort((a, b) => {
    const dateA = a.watchedDate ?? a.loggedDate;
    const dateB = b.watchedDate ?? b.loggedDate;
    return (
      dateA.localeCompare(dateB) ||
      a.loggedDate.localeCompare(b.loggedDate) ||
      (a.reviewText ?? "").localeCompare(b.reviewText ?? "")
    );
  });

  const seen = new Map<string, number>();
  return sorted.map((entry) => {
    const dateKey = entry.watchedDate ?? entry.loggedDate;
    const fingerprint = `${dateKey}|${entry.loggedDate}|${
      entry.rating ?? ""
    }|${stableHash(entry.reviewText ?? "")}`;
    const occurrence = seen.get(fingerprint) ?? 0;
    seen.set(fingerprint, occurrence + 1);
    return { ...entry, id: `${film.key}#${fingerprint}#${occurrence}` };
  });
}

function finalizeFilm(film: FilmDraft, now: string): LetterboxdFilmRecord {
  const entries = finalizedEntries(film);

  if (
    entries.length === 0 &&
    (film.watched || film.rating !== null || film.liked)
  ) {
    const date = film.watchedOn ?? film.ratingDate ?? film.likedOn;
    entries.push({
      id: `${film.key}#fallback#0`,
      watchedDate: date,
      loggedDate: loggedIso(date),
      rating: film.rating,
      rewatch: false,
      tags: [],
      reviewText: null,
      source: "export",
      entryId: null,
    });
  }

  const latestRating =
    [...entries]
      .filter((entry) => entry.rating !== null)
      .sort((a, b) =>
        (b.watchedDate ?? "").localeCompare(a.watchedDate ?? ""),
      )[0]?.rating ?? null;

  return {
    key: film.key,
    uri: film.uri,
    title: film.title,
    year: film.year,
    watched: film.watched,
    liked: film.liked,
    rating: film.rating ?? latestRating,
    rewatches: entries.filter((entry) => entry.rewatch).length,
    tmdbId: null,
    matchStatus: "pending",
    matchedAt: null,
    posterPath: null,
    backdropPath: null,
    posterUrl: null,
    entries,
    updatedAt: now,
  };
}

export function parseLetterboxdExportFiles(
  files: Map<string, string>,
  options: { now?: string } = {},
): LetterboxdExportResult {
  const accumulator = createExportAccumulator(options);
  const sortedFiles = [...files.entries()].sort(([a], [b]) =>
    a.localeCompare(b),
  );
  for (const [path, content] of sortedFiles) {
    for (const _ of accumulator.addFile(path, content)) {
      void _;
    }
  }
  return accumulator.finish();
}

export async function parseLetterboxdExportAsync(
  files: Map<string, string>,
  options: {
    now?: string;
    signal?: AbortSignal;
    onProgress?: (processed: number, total: number) => void;
    yieldToMain?: () => Promise<void>;
  } = {},
): Promise<LetterboxdExportResult> {
  const yieldToMain =
    options.yieldToMain ??
    (() => new Promise<void>((resolve) => setTimeout(resolve, 0)));
  const accumulator = createExportAccumulator(options);
  const sortedFiles = [...files.entries()].sort(([a], [b]) =>
    a.localeCompare(b),
  );

  for (const [index, [path, content]] of sortedFiles.entries()) {
    if (options.signal?.aborted)
      throw new DOMException("Import cancelled", "AbortError");
    for (const _ of accumulator.addFile(path, content)) {
      void _;
      if (options.signal?.aborted)
        throw new DOMException("Import cancelled", "AbortError");
      await yieldToMain();
    }
    options.onProgress?.(index + 1, sortedFiles.length);
    await yieldToMain();
  }

  return accumulator.finish();
}

function decodeCsvEntries(
  entries: Record<string, Uint8Array>,
): Map<string, string> {
  const files = new Map<string, string>();
  const decoder = new TextDecoder("utf-8");
  for (const [path, bytes] of Object.entries(entries)) {
    if (!/\.csv$/i.test(path)) continue;
    files.set(path, decoder.decode(bytes));
  }
  return files;
}

const zipFilter = (file: { name: string }) =>
  !file.name.startsWith("__MACOSX/") && !file.name.endsWith("/");

export function extractExportFiles(data: Uint8Array): Map<string, string> {
  return decodeCsvEntries(unzipSync(data, { filter: zipFilter }));
}

export function extractExportFilesAsync(
  data: Uint8Array,
): Promise<Map<string, string>> {
  return new Promise((resolve, reject) => {
    unzip(data, { filter: zipFilter }, (error, entries) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(decodeCsvEntries(entries));
    });
  });
}

export function parseLetterboxdExport(
  fileName: string,
  data: string | Uint8Array,
  options: { now?: string } = {},
): LetterboxdExportResult {
  if (data instanceof Uint8Array) {
    return parseLetterboxdExportFiles(extractExportFiles(data), options);
  }
  return parseLetterboxdExportFiles(new Map([[fileName, data]]), options);
}
