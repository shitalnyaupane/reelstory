import { stableHash } from "./export-parser";

export function movieIdForFilmKey(key: string): string {
  return `movie-lb-${stableHash(key)}`;
}

export function activityIdForEntryId(entryId: string): string {
  return `act-lb-${stableHash(entryId)}`;
}

export function isImportedMovieId(id: string): boolean {
  return id.startsWith("movie-lb-");
}

export function isImportedActivityId(id: string): boolean {
  return id.startsWith("act-lb-");
}
