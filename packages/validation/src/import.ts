import { z } from "zod";

export const IMPORT_SCHEMA_VERSION = 2;

export const LetterboxdDiaryEntrySchema = z.object({
  id: z.string().min(1),
  watchedDate: z.string().nullable(),
  loggedDate: z.string().min(1),
  rating: z.number().min(0.5).max(5).nullable(),
  rewatch: z.boolean(),
  tags: z.array(z.string()),
  reviewText: z.string().nullable(),
  source: z.enum(["export", "rss"]),
  entryId: z.string().nullable(),
});

export type LetterboxdDiaryEntry = z.infer<typeof LetterboxdDiaryEntrySchema>;

export const LetterboxdMatchStatusSchema = z.enum([
  "pending",
  "matched",
  "not_found",
]);

export type LetterboxdMatchStatus = z.infer<typeof LetterboxdMatchStatusSchema>;

export const LetterboxdFilmRecordSchema = z.object({
  key: z.string().min(1),
  uri: z.string().nullable(),
  title: z.string().min(1),
  year: z.number().int().min(1870).max(2100).nullable(),
  watched: z.boolean(),
  liked: z.boolean(),
  rating: z.number().min(0.5).max(5).nullable(),
  rewatches: z.number().int().nonnegative(),
  tmdbId: z.number().int().positive().nullable(),
  matchStatus: LetterboxdMatchStatusSchema,
  matchedAt: z.string().nullable(),
  posterPath: z.string().nullable(),
  backdropPath: z.string().nullable(),
  posterUrl: z.string().nullable().optional(),
  entries: z.array(LetterboxdDiaryEntrySchema),
  updatedAt: z.string().min(1),
});

export type LetterboxdFilmRecord = z.infer<typeof LetterboxdFilmRecordSchema>;

export const LetterboxdImportCountsSchema = z.object({
  films: z.number().int().nonnegative(),
  watched: z.number().int().nonnegative(),
  diaryEntries: z.number().int().nonnegative(),
  reviews: z.number().int().nonnegative(),
  likes: z.number().int().nonnegative(),
});

export type LetterboxdImportCounts = z.infer<
  typeof LetterboxdImportCountsSchema
>;

export const ImportMetaSchema = z.object({
  id: z.literal("letterboxd-import"),
  schemaVersion: z.number().int().positive(),
  importedAt: z.string().nullable(),
  source: z.string().nullable(),
  counts: LetterboxdImportCountsSchema,
  unmatchedCount: z.number().int().nonnegative(),
  warnings: z.array(z.string()),
  legacyMigratedAt: z.string().nullable().optional(),
});

export type ImportMeta = z.infer<typeof ImportMetaSchema>;

export const LetterboxdSyncResultSchema = z.object({
  added: z.number().int().nonnegative(),
  updated: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
  error: z.string().nullable(),
});

export type LetterboxdSyncResult = z.infer<typeof LetterboxdSyncResultSchema>;

export const LetterboxdSyncStateSchema = z.object({
  id: z.literal("letterboxd-sync"),
  username: z.string().min(1),
  lastSyncedAt: z.string().nullable(),
  lastAttemptAt: z.string().nullable(),
  lastResult: LetterboxdSyncResultSchema.nullable(),
});

export type LetterboxdSyncState = z.infer<typeof LetterboxdSyncStateSchema>;

export const LetterboxdExportProfileSchema = z.object({
  username: z.string().min(1),
  displayName: z.string().nullable(),
});

export type LetterboxdExportProfile = z.infer<
  typeof LetterboxdExportProfileSchema
>;
