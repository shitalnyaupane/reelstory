import type { Movie, FilmActivity } from '@reelstory/validation';

export interface MergeResult {
  mergedMovies: Movie[];
  mergedActivities: FilmActivity[];
  newActivitiesCount: number;
  duplicateActivitiesSkipped: number;
}

export function mergeImportedLibrary(
  existingMovies: Movie[],
  existingActivities: FilmActivity[],
  incomingMovies: Movie[],
  incomingActivities: FilmActivity[]
): MergeResult {
  const movieMap = new Map<string, Movie>();
  existingMovies.forEach((m) => movieMap.set(m.id, { ...m }));

  for (const incMovie of incomingMovies) {
    if (!movieMap.has(incMovie.id)) {
      movieMap.set(incMovie.id, incMovie);
    } else {
      const existing = movieMap.get(incMovie.id)!;
      if (
        existing.posterUrl.includes('unsplash') &&
        incMovie.posterUrl &&
        !incMovie.posterUrl.includes('unsplash')
      ) {
        existing.posterUrl = incMovie.posterUrl;
      }
      if (!existing.letterboxdUri && incMovie.letterboxdUri) {
        existing.letterboxdUri = incMovie.letterboxdUri;
      }
      if (incMovie.director && !existing.director) {
        existing.director = incMovie.director;
      }
    }
  }

  const activityFingerprints = new Set<string>();
  const mergedActivities: FilmActivity[] = [];
  const incomingById = new Map(incomingActivities.map((act) => [act.id, act]));

  for (const act of existingActivities) {
    const key = `${act.movieId}|${act.watchedDate || ''}|${act.rating ?? ''}`;
    activityFingerprints.add(key);
    activityFingerprints.add(act.id);
    mergedActivities.push(act);
  }

  let newActivitiesCount = 0;
  let duplicateActivitiesSkipped = 0;

  for (const incAct of incomingActivities) {
    const key = `${incAct.movieId}|${incAct.watchedDate || ''}|${incAct.rating ?? ''}`;
    if (activityFingerprints.has(incAct.id) || activityFingerprints.has(key)) {
      duplicateActivitiesSkipped++;
    } else {
      activityFingerprints.add(incAct.id);
      activityFingerprints.add(key);
      mergedActivities.push(incAct);
      newActivitiesCount++;
    }
  }

  for (let i = 0; i < mergedActivities.length; i++) {
    const act = mergedActivities[i]!;
    if (!act.letterboxdUsername) {
      const incoming = incomingById.get(act.id);
      if (incoming?.letterboxdUsername) {
        mergedActivities[i] = {
          ...act,
          letterboxdUsername: incoming.letterboxdUsername,
        };
      }
    }
  }

  mergedActivities.sort((a, b) => {
    const dateA = a.watchedDate || a.loggedDate;
    const dateB = b.watchedDate || b.loggedDate;
    return dateB.localeCompare(dateA);
  });

  return {
    mergedMovies: Array.from(movieMap.values()),
    mergedActivities,
    newActivitiesCount,
    duplicateActivitiesSkipped,
  };
}

