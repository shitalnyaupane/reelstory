export const AUTO_SYNC_INTERVAL_MS = 6 * 60 * 60 * 1000;
export const AUTO_SYNC_RETRY_MS = 15 * 60 * 1000;

export interface AutoSyncInput {
  lastSyncedAt: string | null | undefined;
  lastAttemptAt?: string | null;
  now: number;
  hasProfile: boolean;
}

export function shouldAutoSync(input: AutoSyncInput): boolean {
  if (!input.hasProfile) return false;

  const lastSync = input.lastSyncedAt
    ? Date.parse(input.lastSyncedAt)
    : Number.NaN;
  const lastAttempt = input.lastAttemptAt
    ? Date.parse(input.lastAttemptAt)
    : Number.NaN;

  if (
    Number.isFinite(lastAttempt) &&
    input.now - lastAttempt < AUTO_SYNC_RETRY_MS
  ) {
    return false;
  }

  if (!Number.isFinite(lastSync)) return true;
  return input.now - lastSync >= AUTO_SYNC_INTERVAL_MS;
}

export function formatLastSynced(
  lastSyncedAt: string | null | undefined,
  now: number,
): string {
  if (!lastSyncedAt) return "Never synced";
  const timestamp = Date.parse(lastSyncedAt);
  if (!Number.isFinite(timestamp)) return "Never synced";

  const minutes = Math.floor((now - timestamp) / 60000);
  if (minutes < 1) return "Synced just now";
  if (minutes < 60) return `Synced ${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Synced ${hours} h ago`;
  const days = Math.floor(hours / 24);
  return `Synced ${days} d ago`;
}
