import type { Movie, FilmActivity } from '@reelstory/validation';

export interface RssImportResult {
  username: string;
  movies: Movie[];
  activities: FilmActivity[];
  totalParsed: number;
}

function extractTag(xml: string, tag: string): string | null {
  const pattern = new RegExp(`<(?:[a-zA-Z0-9_-]+:)?${tag}[^>]*>([\\s\\S]*?)<\\/(?:[a-zA-Z0-9_-]+:)?${tag}>`, 'i');
  const match = xml.match(pattern);
  return match && match[1] ? match[1].trim() : null;
}

function extractPosterUrl(description: string | null): string {
  if (!description) {
    return 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&w=800&q=80';
  }
  const match = description.match(/<img[^>]+src=["']([^"']+)["']/i);
  return match && match[1]
    ? match[1]
    : 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&w=800&q=80';
}

function cleanReviewText(description: string | null): string | undefined {
  if (!description) return undefined;

  const html = description
    .replace(/<!\[CDATA\[/gi, '')
    .replace(/\]\]>/gi, '')
    .replace(/<p>\s*<img[^>]+>\s*<\/p>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<blockquote[^>]*>/gi, '\n\n[[QUOTE_START]]\n\n')
    .replace(/<\/blockquote>/gi, '\n\n[[QUOTE_END]]\n\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, ' ');

  const lines = html
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim());

  const output: string[] = [];
  let quoteDepth = 0;

  for (const line of lines) {
    if (line === '[[QUOTE_START]]') {
      quoteDepth++;
      continue;
    }
    if (line === '[[QUOTE_END]]') {
      quoteDepth = Math.max(0, quoteDepth - 1);
      continue;
    }
    if (!line) {
      output.push('');
      continue;
    }
    output.push(quoteDepth > 0 ? `> ${line}` : line);
  }

  const cleaned = output
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return cleaned.length > 0 ? cleaned : undefined;
}

export function parseLetterboxdRss(xmlText: string, username: string): RssImportResult {
  const items: string[] = [];
  const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
  let match: RegExpExecArray | null;

  while ((match = itemRegex.exec(xmlText)) !== null) {
    if (match[1]) {
      items.push(match[1]);
    }
  }

  const moviesMap = new Map<string, Movie>();
  const activities: FilmActivity[] = [];

  for (const itemXml of items) {
    const rawTitle = extractTag(itemXml, 'filmTitle') || extractTag(itemXml, 'title') || 'Unknown Film';
    const rawYear = extractTag(itemXml, 'filmYear');
    const rawRating = extractTag(itemXml, 'memberRating');
    const rawWatchedDate = extractTag(itemXml, 'watchedDate');
    const rawRewatch = extractTag(itemXml, 'rewatch');
    const rawLink = extractTag(itemXml, 'link') || '';
    const rawGuid = extractTag(itemXml, 'guid') || rawLink;
    const rawPubDate = extractTag(itemXml, 'pubDate') || new Date().toISOString();
    const rawDescription = extractTag(itemXml, 'description');

    let year = rawYear ? parseInt(rawYear, 10) : 0;
    let cleanTitle = rawTitle;
    if (!year) {
      const yearMatch = rawTitle.match(/, (\d{4})/);
      if (yearMatch && yearMatch[1]) {
        year = parseInt(yearMatch[1], 10);
        cleanTitle = rawTitle.replace(/, \d{4}.*$/, '').trim();
      }
    }

    const movieId = `movie-${cleanTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${year || 'unknown'}`;
    const posterUrl = extractPosterUrl(rawDescription);

    if (!moviesMap.has(movieId)) {
      moviesMap.set(movieId, {
        id: movieId,
        title: cleanTitle,
        releaseYear: year || 2024,
        letterboxdUri: rawLink,
        posterUrl,
        genres: [],
      });
    }

    const rating = rawRating ? parseFloat(rawRating) : undefined;
    const isRewatch = rawRewatch?.toLowerCase() === 'yes';
    const reviewText = cleanReviewText(rawDescription);

    const watchedDate = rawWatchedDate
      ? rawWatchedDate.slice(0, 10)
      : new Date(rawPubDate).toISOString().slice(0, 10);

    const activityId = `act-rss-${encodeURIComponent(rawGuid)}`;

    activities.push({
      id: activityId,
      movieId,
      type: reviewText ? 'review' : 'watch',
      watchedDate,
      loggedDate: new Date(rawPubDate).toISOString(),
      rating,
      reviewText,
      isRewatch,
      like: false,
      tags: [],
      source: 'letterboxd_rss',
      letterboxdUsername: username,
    });
  }

  return {
    username,
    movies: Array.from(moviesMap.values()),
    activities,
    totalParsed: activities.length,
  };
}

