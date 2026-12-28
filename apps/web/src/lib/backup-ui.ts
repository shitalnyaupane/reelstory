import { downloadImageBlob } from "@reelstory/export";
import type { BackupBundle } from "@reelstory/validation";
import { BackupError } from "@reelstory/storage";

export function backupFileName(date = new Date()): string {
  return `reelstory-backup-${date.toISOString().slice(0, 10)}.json`;
}

export function safetyBackupFileName(date = new Date()): string {
  return `reelstory-backup-pre-restore-${date.toISOString().slice(0, 10)}.json`;
}

export function describeBackupError(error: unknown): string {
  if (error instanceof BackupError) {
    switch (error.code) {
      case "invalid_json":
        return "That file is not valid JSON.";
      case "invalid_format":
        return "That is not a ReelStory backup.";
      case "unsupported_version":
        return "That backup was made by a newer version of ReelStory.";
    }
  }
  return "Could not read that backup file.";
}

export interface BackupSummary {
  films: number;
  activities: number;
  reviews: number;
  artworkChoices: number;
  hasProfile: boolean;
  exportedAt: string;
}

export function summarizeBackup(bundle: BackupBundle): BackupSummary {
  const activities = bundle.data.activities;
  return {
    films: bundle.data.movies.length,
    activities: activities.length,
    reviews: activities.filter(
      (activity) => (activity.reviewText ?? "").trim().length > 0,
    ).length,
    artworkChoices: bundle.data.movies.filter((movie) =>
      Boolean(movie.artworkOverride),
    ).length,
    hasProfile: bundle.data.profile !== null,
    exportedAt: bundle.exportedAt,
  };
}

export { BLOB_REVOKE_DELAY_MS } from "@reelstory/export";

export function downloadJson(fileName: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json",
  });
  downloadImageBlob(blob, fileName);
}
