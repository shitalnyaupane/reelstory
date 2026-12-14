import { describe, it, expect } from 'bun:test';
import {
  isLetterboxdShortLink,
  normalizeLetterboxdInput,
  parseLetterboxdRss,
  parseLetterboxdCsvText,
  mergeImportedLibrary,
  resolveLetterboxdShortLink,
} from '../src';

describe('Letterboxd URL Normalizer', () => {
  it('normalizes bare usernames', () => {
    const res = normalizeLetterboxdInput('shital');
    expect(res.username).toBe('shital');
    expect(res.profileUrl).toBe('https://letterboxd.com/shital/');
    expect(res.rssUrl).toBe('https://letterboxd.com/shital/rss/');
  });

  it('normalizes @username', () => {
    const res = normalizeLetterboxdInput('@cinemaphile');
    expect(res.username).toBe('cinemaphile');
    expect(res.rssUrl).toBe('https://letterboxd.com/cinemaphile/rss/');
  });

  it('normalizes review URLs to the member profile', () => {
    const res = normalizeLetterboxdInput(
      'https://letterboxd.com/cineast/film/past-lives/'
    );
    expect(res.username).toBe('cineast');
    expect(res.rssUrl).toBe('https://letterboxd.com/cineast/rss/');
  });

  it('rejects film URLs instead of treating "film" as a username', () => {
    expect(() =>
      normalizeLetterboxdInput('https://letterboxd.com/film/past-lives/')
    ).toThrow();
  });

  it('normalizes full profile URL with trailing slash', () => {
    const res = normalizeLetterboxdInput('https://letterboxd.com/davidehrlich/');
    expect(res.username).toBe('davidehrlich');
    expect(res.profileUrl).toBe('https://letterboxd.com/davidehrlich/');
    expect(res.rssUrl).toBe('https://letterboxd.com/davidehrlich/rss/');
  });
});

describe('Letterboxd Short Links', () => {
  it('detects boxd.it links', () => {
    expect(isLetterboxdShortLink('https://boxd.it/53rbr')).toBe(true);
    expect(isLetterboxdShortLink('boxd.it/53rbr')).toBe(true);
    expect(isLetterboxdShortLink('https://letterboxd.com/cineast/')).toBe(false);
  });

  it('resolves a short link to the canonical Letterboxd URL', async () => {
    const fakeFetch = (async () => ({
      ok: true,
      status: 200,
      url: 'https://letterboxd.com/cineast/film/past-lives/',
    })) as unknown as typeof fetch;

    const resolved = await resolveLetterboxdShortLink('https://boxd.it/53rbr', fakeFetch);

    expect(resolved).toBe('https://letterboxd.com/cineast/film/past-lives/');
    expect(normalizeLetterboxdInput(resolved).username).toBe('cineast');
  });

  it('throws when the short link cannot be resolved', async () => {
    const fakeFetch = (async () => ({
      ok: false,
      status: 404,
      url: '',
    })) as unknown as typeof fetch;

    await expect(resolveLetterboxdShortLink('https://boxd.it/unknown', fakeFetch)).rejects.toThrow(
      'Unable to resolve Letterboxd short link'
    );
  });

  it('leaves regular usernames untouched', async () => {
    await expect(resolveLetterboxdShortLink('cineast')).resolves.toBe('cineast');
  });
});

describe('Letterboxd RSS Parser', () => {
  const sampleXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:letterboxd="https://boxd.it">
  <channel>
    <title>Letterboxd - cineast</title>
    <link>https://letterboxd.com/cineast/</link>
    <item>
      <title>Past Lives, 2023 - ★★★★★</title>
      <link>https://letterboxd.com/cineast/film/past-lives/</link>
      <guid isPermaLink="false">letterboxd-watch-1001</guid>
      <pubDate>Fri, 28 Nov 2026 20:00:00 +0000</pubDate>
      <letterboxd:watchedDate>2026-11-28</letterboxd:watchedDate>
      <letterboxd:rewatch>No</letterboxd:rewatch>
      <letterboxd:filmTitle>Past Lives</letterboxd:filmTitle>
      <letterboxd:filmYear>2023</letterboxd:filmYear>
      <letterboxd:memberRating>5.0</letterboxd:memberRating>
      <description><![CDATA[<p><img src="https://a.ltrbxd.com/resized/film-poster/past-lives.jpg"/></p><p>A quiet, aching masterpiece about the lives we leave behind.</p>]]></description>
    </item>
    <item>
      <title>Anatomy of a Fall, 2023 - ★★★★½</title>
      <link>https://letterboxd.com/cineast/film/anatomy-of-a-fall/</link>
      <guid isPermaLink="false">letterboxd-watch-1002</guid>
      <pubDate>Mon, 23 Nov 2026 19:30:00 +0000</pubDate>
      <letterboxd:watchedDate>2026-11-23</letterboxd:watchedDate>
      <letterboxd:rewatch>No</letterboxd:rewatch>
      <letterboxd:filmTitle>Anatomy of a Fall</letterboxd:filmTitle>
      <letterboxd:filmYear>2023</letterboxd:filmYear>
      <letterboxd:memberRating>4.5</letterboxd:memberRating>
      <description><![CDATA[<p><img src="https://a.ltrbxd.com/resized/film-poster/anatomy.jpg"/></p><p>Sensational courtroom drama.</p>]]></description>
    </item>
  </channel>
</rss>`;

  it('extracts movies and activities from XML correctly', () => {
    const result = parseLetterboxdRss(sampleXml, 'cineast');
    expect(result.username).toBe('cineast');
    expect(result.movies.length).toBe(2);
    expect(result.activities.length).toBe(2);

    const pastLives = result.movies[0]!;
    expect(pastLives.title).toBe('Past Lives');
    expect(pastLives.releaseYear).toBe(2023);
    expect(pastLives.posterUrl).toBe('https://a.ltrbxd.com/resized/film-poster/past-lives.jpg');

    const activity = result.activities[0]!;
    expect(activity.rating).toBe(5.0);
    expect(activity.watchedDate).toBe('2026-11-28');
    expect(activity.isRewatch).toBe(false);
    expect(activity.reviewText).toBe('A quiet, aching masterpiece about the lives we leave behind.');
    expect(activity.source).toBe('letterboxd_rss');
  });

  it('converts blockquote HTML into quote blocks', () => {
    const quoteXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:letterboxd="https://boxd.it">
  <channel>
    <title>Letterboxd - cineast</title>
    <item>
      <title>The Handmaiden, 2016 - ★★★★★</title>
      <link>https://letterboxd.com/cineast/film/the-handmaiden/</link>
      <guid isPermaLink="false">letterboxd-watch-quote</guid>
      <pubDate>Fri, 28 Nov 2026 20:00:00 +0000</pubDate>
      <letterboxd:filmTitle>The Handmaiden</letterboxd:filmTitle>
      <letterboxd:filmYear>2016</letterboxd:filmYear>
      <description><![CDATA[
        <blockquote><p>The daughter of the legendary thief, who sewed winter coats out of stolen purses. The saviour who came to tear my life apart.</p></blockquote>
        <p>and on a cold December night, this film feels particularly beautiful.</p>
      ]]></description>
    </item>
  </channel>
</rss>`;

    const result = parseLetterboxdRss(quoteXml, 'cineast');
    expect(result.activities[0]?.reviewText).toBe(
      '> The daughter of the legendary thief, who sewed winter coats out of stolen purses. The saviour who came to tear my life apart.\n\nand on a cold December night, this film feels particularly beautiful.'
    );
    expect(result.activities[0]?.letterboxdUsername).toBe('cineast');
  });
});

describe('Letterboxd CSV Parser & Scale Handling', () => {
  it('parses large dataset (500+ diary entries) without crashing', () => {
    const rows = ['Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date'];
    for (let i = 1; i <= 550; i++) {
      const year = 1990 + (i % 35);
      const rating = (1 + (i % 9) * 0.5).toFixed(1);
      const rewatch = i % 4 === 0 ? 'Yes' : 'No';
      rows.push(
        `2026-01-01,Film Number ${i},${year},https://boxd.it/${i},${rating},${rewatch},"criterion, favorites",2026-05-${(i % 28) + 1}`
      );
    }
    const csvContent = rows.join('\n');

    const start = performance.now();
    const result = parseLetterboxdCsvText('diary.csv', csvContent);
    const durationMs = performance.now() - start;

    expect(result.activities.length).toBe(550);
    expect(result.movies.length).toBe(550);
    expect(durationMs).toBeLessThan(250);
  });
});

describe('Deduplication & Multiple Viewing Preservation', () => {
  it('preserves separate viewing records for the same movie watched on different dates', () => {
    const movie = {
      id: 'movie-aftersun-2022',
      title: 'Aftersun',
      releaseYear: 2022,
      posterUrl: 'https://example.com/poster.jpg',
      genres: [],
    };

    const firstWatch = {
      id: 'act-1',
      movieId: 'movie-aftersun-2022',
      type: 'watch' as const,
      watchedDate: '2023-01-10',
      loggedDate: '2023-01-10T20:00:00Z',
      rating: 4.5,
      isRewatch: false,
      like: true,
      tags: [],
      source: 'letterboxd_csv' as const,
    };

    const secondWatch = {
      id: 'act-2',
      movieId: 'movie-aftersun-2022',
      type: 'watch' as const,
      watchedDate: '2024-05-15',
      loggedDate: '2024-05-15T21:00:00Z',
      rating: 5.0,
      isRewatch: true,
      like: true,
      tags: [],
      source: 'letterboxd_csv' as const,
    };

    const merged = mergeImportedLibrary([movie], [firstWatch], [movie], [secondWatch]);

    expect(merged.mergedMovies.length).toBe(1);
    expect(merged.mergedActivities.length).toBe(2);
    expect(merged.newActivitiesCount).toBe(1);
    expect(merged.duplicateActivitiesSkipped).toBe(0);
  });

  it('skips duplicate when exact same movie watch on same date is imported twice', () => {
    const movie = {
      id: 'movie-aftersun-2022',
      title: 'Aftersun',
      releaseYear: 2022,
      posterUrl: 'https://example.com/poster.jpg',
      genres: [],
    };

    const watch = {
      id: 'act-1',
      movieId: 'movie-aftersun-2022',
      type: 'watch' as const,
      watchedDate: '2023-01-10',
      loggedDate: '2023-01-10T20:00:00Z',
      rating: 4.5,
      isRewatch: false,
      like: true,
      tags: [],
      source: 'letterboxd_csv' as const,
    };

    const merged = mergeImportedLibrary([movie], [watch], [movie], [watch]);

    expect(merged.mergedMovies.length).toBe(1);
    expect(merged.mergedActivities.length).toBe(1);
    expect(merged.newActivitiesCount).toBe(0);
    expect(merged.duplicateActivitiesSkipped).toBe(1);
  });
});

