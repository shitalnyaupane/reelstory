import type { Movie, FilmActivity } from '@reelstory/validation';
import { unzipSync } from 'fflate';

export interface CsvImportResult {
  movies: Movie[];
  activities: FilmActivity[];
  totalParsed: number;
  filesProcessed: string[];
}

function parseCsvRows(csvText: string): Record<string, string>[] {
  const lines: string[][] = [];
  let currentField = '';
  let currentRow: string[] = [];
  let insideQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const char = csvText[i];
    const nextChar = csvText[i + 1];

    if (char === '"') {
      if (insideQuotes && nextChar === '"') {
        currentField += '"';
        i++;
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if (char === ',' && !insideQuotes) {
      currentRow.push(currentField);
      currentField = '';
    } else if ((char === '\r' || char === '\n') && !insideQuotes) {
      if (char === '\r' && nextChar === '\n') {
        i++;
      }
      currentRow.push(currentField);
      currentField = '';
      if (currentRow.some((f) => f.trim().length > 0)) {
        lines.push(currentRow);
      }
      currentRow = [];
    } else {
      currentField += char;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    if (currentRow.some((f) => f.trim().length > 0)) {
      lines.push(currentRow);
    }
  }

  if (lines.length < 2) return [];

  const rawHeaders = lines[0] || [];
  const headers = rawHeaders.map((h) => h.trim().replace(/^\uFEFF/, ''));
  const rows: Record<string, string>[] = [];

  for (let r = 1; r < lines.length; r++) {
    const line = lines[r];
    if (!line) continue;
    const rowObj: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      const headerKey = headers[c];
      if (headerKey) {
        rowObj[headerKey] = (line[c] || '').trim();
      }
    }
    rows.push(rowObj);
  }

  return rows;
}

export function parseLetterboxdCsvText(
  fileName: string,
  csvContent: string
): { movies: Movie[]; activities: FilmActivity[] } {
  const rows = parseCsvRows(csvContent);
  const moviesMap = new Map<string, Movie>();
  const activities: FilmActivity[] = [];
  const normalizedFileName = fileName.toLowerCase();

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]!;
    const name = row['Name'] || row['Film'] || row['Title'];
    if (!name) continue;

    const year = parseInt(row['Year'] || '0', 10) || 2024;
    const uri = row['Letterboxd URI'] || '';
    const dateLogged = row['Date'] || new Date().toISOString().slice(0, 10);
    const watchedDate = row['Watched Date'] || dateLogged;
    const rawRating = row['Rating'];
    const rating = rawRating ? parseFloat(rawRating) : undefined;
    const isRewatch = (row['Rewatch'] || '').toLowerCase() === 'yes';
    const review = row['Review'] || row['Review Text'];
    const tags = (row['Tags'] || '')
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const movieId = `movie-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${year}`;

    if (!moviesMap.has(movieId)) {
      moviesMap.set(movieId, {
        id: movieId,
        title: name,
        releaseYear: year,
        letterboxdUri: uri || undefined,
        posterUrl: 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&w=800&q=80',
        genres: [],
      });
    }

    let type: FilmActivity['type'] = 'watch';
    if (review) {
      type = 'review';
    } else if (normalizedFileName.includes('rating') || rating !== undefined) {
      type = 'rating';
    }

    const activityId = `act-csv-${movieId}-${watchedDate}-${i}`;

    activities.push({
      id: activityId,
      movieId,
      type,
      watchedDate,
      loggedDate: new Date(dateLogged).toISOString(),
      rating,
      reviewText: review,
      isRewatch,
      like: false,
      tags,
      source: 'letterboxd_csv',
    });
  }

  return {
    movies: Array.from(moviesMap.values()),
    activities,
  };
}

export function parseLetterboxdExport(
  fileName: string,
  data: string | Uint8Array
): CsvImportResult {
  const isZip = fileName.endsWith('.zip') || data instanceof Uint8Array;
  const allMovies = new Map<string, Movie>();
  const allActivities: FilmActivity[] = [];
  const filesProcessed: string[] = [];

  if (isZip && data instanceof Uint8Array) {
    const unzipped = unzipSync(data);
    for (const [innerPath, fileBytes] of Object.entries(unzipped)) {
      const lower = innerPath.toLowerCase();
      if (lower.endsWith('.csv')) {
        const text = new TextDecoder().decode(fileBytes);
        const { movies, activities } = parseLetterboxdCsvText(innerPath, text);
        filesProcessed.push(innerPath);

        movies.forEach((m) => allMovies.set(m.id, m));
        allActivities.push(...activities);
      }
    }
  } else if (typeof data === 'string') {
    const { movies, activities } = parseLetterboxdCsvText(fileName, data);
    filesProcessed.push(fileName);
    movies.forEach((m) => allMovies.set(m.id, m));
    allActivities.push(...activities);
  }

  return {
    movies: Array.from(allMovies.values()),
    activities: allActivities,
    totalParsed: allActivities.length,
    filesProcessed,
  };
}

