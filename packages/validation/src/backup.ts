import { z } from "zod";
import {
  FilmActivitySchema,
  ImportedProfileSchema,
  MovieSchema,
  StoryDocumentSchema,
} from "./schemas";
import {
  ImportMetaSchema,
  LetterboxdFilmRecordSchema,
  LetterboxdSyncStateSchema,
} from "./import";

export const BackupSettingsSchema = z.object({
  theme: z.enum(["dark", "light"]),
  defaultTemplateId: z.string().min(1),
  lastBackupAt: z.string().optional(),
});

export type BackupSettings = z.infer<typeof BackupSettingsSchema>;

export const BackupProjectSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  document: StoryDocumentSchema,
  updatedAt: z.string().min(1),
});

export type BackupProject = z.infer<typeof BackupProjectSchema>;

export const BackupDataSchema = z.object({
  movies: z.array(MovieSchema),
  activities: z.array(FilmActivitySchema),
  profile: ImportedProfileSchema.nullable(),
  letterboxdFilms: z.array(LetterboxdFilmRecordSchema),
  importMeta: ImportMetaSchema.nullable(),
  syncState: LetterboxdSyncStateSchema.nullable(),
  settings: BackupSettingsSchema.nullable(),
  projects: z.array(BackupProjectSchema),
});

export type BackupData = z.infer<typeof BackupDataSchema>;

export const BackupBundleSchema = z.object({
  format: z.literal("reelstory-backup"),
  version: z.number().int().min(1),
  exportedAt: z.string().datetime(),
  appVersion: z.string().optional(),
  data: BackupDataSchema,
});

export type BackupBundle = z.infer<typeof BackupBundleSchema>;
