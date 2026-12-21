import { BackupBundleSchema, type BackupBundle } from "@reelstory/validation";
import type { IStorageAdapter } from "./storage-adapter";

export const BACKUP_FORMAT = "reelstory-backup";
export const BACKUP_VERSION = 1;

export type BackupErrorCode =
  "invalid_json" | "invalid_format" | "unsupported_version";

export class BackupError extends Error {
  readonly code: BackupErrorCode;

  constructor(code: BackupErrorCode, message: string) {
    super(message);
    this.name = "BackupError";
    this.code = code;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export async function createBackup(
  adapter: IStorageAdapter,
  options: { appVersion?: string; now?: Date } = {},
): Promise<BackupBundle> {
  const [
    movies,
    activities,
    profile,
    letterboxdFilms,
    importMeta,
    syncState,
    settings,
    projects,
  ] = await Promise.all([
    adapter.getMovies(),
    adapter.getActivities(),
    adapter.getProfile(),
    adapter.getLetterboxdFilms(),
    adapter.getImportMeta(),
    adapter.getSyncState(),
    adapter.getSettings(),
    adapter.getProjects(),
  ]);

  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: (options.now ?? new Date()).toISOString(),
    ...(options.appVersion !== undefined
      ? { appVersion: options.appVersion }
      : {}),
    data: {
      movies,
      activities,
      profile,
      letterboxdFilms,
      importMeta,
      syncState,
      settings,
      projects,
    },
  };
}

export function parseBackup(input: string | unknown): BackupBundle {
  let value = input;

  if (typeof input === "string") {
    try {
      value = JSON.parse(input) as unknown;
    } catch {
      throw new BackupError("invalid_json", "Backup is not valid JSON.");
    }
  }

  if (
    isRecord(value) &&
    value.format === BACKUP_FORMAT &&
    typeof value.version === "number" &&
    Number.isInteger(value.version) &&
    value.version > BACKUP_VERSION
  ) {
    throw new BackupError(
      "unsupported_version",
      `Backup version ${value.version} is newer than supported version ${BACKUP_VERSION}.`,
    );
  }

  const parsed = BackupBundleSchema.safeParse(value);

  if (!parsed.success) {
    throw new BackupError(
      "invalid_format",
      "Backup data is not a valid ReelStory backup.",
    );
  }

  return parsed.data;
}

export async function restoreBackup(
  adapter: IStorageAdapter,
  bundle: BackupBundle,
): Promise<void> {
  await adapter.replaceMovies(bundle.data.movies);
  await adapter.replaceActivities(bundle.data.activities);
  await adapter.clearLetterboxdData();

  if (bundle.data.profile) {
    await adapter.saveProfile(bundle.data.profile);
  }

  await adapter.replaceLetterboxdFilms(bundle.data.letterboxdFilms);

  if (bundle.data.importMeta) {
    await adapter.saveImportMeta(bundle.data.importMeta);
  }

  if (bundle.data.syncState) {
    await adapter.saveSyncState(bundle.data.syncState);
  }

  if (bundle.data.settings) {
    await adapter.saveSettings(bundle.data.settings);
  }

  for (const project of bundle.data.projects) {
    await adapter.saveProject(project);
  }
}
