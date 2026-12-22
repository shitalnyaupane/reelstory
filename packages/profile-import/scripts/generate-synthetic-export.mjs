import { zipSync } from 'fflate';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const output = path.join(here, '../test/fixtures/letterboxd-synthetic-export.zip');

const USERNAME = 'synthetic_user';
const FIRST = 'Synthetic';
const LAST = 'Cinephile';

function csv(headers, rows) {
  const escape = (value) => {
    const text = String(value ?? '');
    return /[",\n\r]/.test(text)
      ? `"${text.replace(/"/g, '""')}"`
      : text;
  };
  return (
    [headers, ...rows].map((row) => row.map(escape).join(',')).join('\n') + '\n'
  );
}

const films = [];
for (let index = 1; index <= 36; index++) {
  films.push({
    title: `Synthetic Film ${String(index).padStart(2, '0')}`,
    year: 1980 + index,
    uri: `https://boxd.it/syn${String(index).padStart(4, '0')}`,
  });
}
films.push(
  { title: 'Amélie of the Sea', year: 2001, uri: 'https://boxd.it/synamelie' },
  { title: 'The Quoted Comet', year: 2020, uri: 'https://boxd.it/syncomet' },
  { title: 'Solaris', year: 1972, uri: 'https://boxd.it/synsolaris72' },
  { title: 'Solaris', year: 2002, uri: 'https://boxd.it/synsolaris02' },
);
const likedOnly = { title: 'Midnight Signal', year: 2024, uri: 'https://boxd.it/synmidnight' };

const unicodeReview =
  'A 日本語 review with emoji 🎬, an accent é and a comma, plus “curly quotes”.';
const multiLineReview =
  'First line with a comma, and "double quotes".\nSecond line after a newline.\nThird line has a tab\there.';
const blockquoteReview =
  '> A quoted line from the film.\n\nA short response below the quote.';
const noRatingReview = 'This review deliberately has no rating.';

const diaryRows = films.slice(0, 15).map((film, index) => [
  `2024-0${(index % 9) + 1}-1${index % 10}`,
  film.title,
  film.year,
  film.uri,
  (index % 5) + 0.5,
  index === 7 || index === 8 ? 'Yes' : 'No',
  index % 3 === 0 ? 'synthetic, tag' : '',
  `2024-0${(index % 9) + 1}-1${index % 10}`,
]);

const ratingRows = films.slice(0, 20).map((film, index) => [
  `2024-02-${String((index % 20) + 1).padStart(2, '0')}`,
  film.title,
  film.year,
  film.uri,
  ((index % 10) + 1) / 2,
]);

const reviewTargets = [
  { film: films[37], date: '2024-03-01', rating: '', review: unicodeReview, rewatch: 'No' },
  { film: films[38], date: '2024-03-02', rating: '4.5', review: multiLineReview, rewatch: 'No' },
  { film: films[5], date: '2024-03-03', rating: '3.5', review: blockquoteReview, rewatch: 'Yes' },
  { film: films[36], date: '2024-03-04', rating: '', review: noRatingReview, rewatch: 'No' },
  ...[10, 11, 12, 13, 14, 15].map((index) => ({
    film: films[index],
    date: '2024-04-01',
    rating: '4.0',
    review: `Synthetic review for ${films[index].title}.`,
    rewatch: 'No',
  })),
];
const reviewRows = reviewTargets.map((target) => [
  target.date,
  target.film.title,
  target.film.year,
  target.film.uri,
  target.rating,
  target.rewatch,
  target.review,
  '',
  target.date,
]);

const likeRows = [
  likedOnly,
  ...films.slice(20, 26),
].map((film, index) => [`2024-05-${String(index + 1).padStart(2, '0')}`, film.title, film.year, film.uri]);

const profileRow = [
  '2020-01-01',
  USERNAME,
  FIRST,
  LAST,
  'synthetic@example.invalid',
  'Synthetic City',
  '',
  'A synthetic profile.',
  'they/them',
  'No',
  'https://boxd.it/syn0001, https://boxd.it/syn0002',
];

const entries = {
  'profile.csv': csv(
    ['Date Joined', 'Username', 'Given Name', 'Family Name', 'Email Address', 'Location', 'Website', 'Bio', 'Pronoun', 'Gender', 'Favorite Films'],
    [profileRow],
  ),
  'watched.csv': csv(
    ['Date', 'Name', 'Year', 'Letterboxd URI'],
    films.map((film, index) => [
      `2024-01-${String((index % 28) + 1).padStart(2, '0')}`,
      film.title,
      film.year,
      film.uri,
    ]),
  ),
  'diary.csv': csv(
    ['Date', 'Name', 'Year', 'Letterboxd URI', 'Rating', 'Rewatch', 'Tags', 'Watched Date'],
    diaryRows,
  ),
  'ratings.csv': csv(
    ['Date', 'Name', 'Year', 'Letterboxd URI', 'Rating'],
    ratingRows,
  ),
  'reviews.csv': csv(
    ['Date', 'Name', 'Year', 'Letterboxd URI', 'Rating', 'Rewatch', 'Review', 'Tags', 'Watched Date'],
    reviewRows,
  ),
  'likes/films.csv': csv(['Date', 'Name', 'Year', 'Letterboxd URI'], likeRows),
};

const encoded = {};
for (const [name, content] of Object.entries(entries)) {
  const bytes = new TextEncoder().encode(content);
  if (name === 'watched.csv') {
    const withBom = new Uint8Array(bytes.length + 3);
    withBom.set([0xef, 0xbb, 0xbf]);
    withBom.set(bytes, 3);
    encoded[name] = withBom;
  } else {
    encoded[name] = bytes;
  }
}

fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, Buffer.from(zipSync(encoded, { level: 9 })));
console.log('wrote', output);
console.log(
  Object.entries(entries)
    .map(([name, content]) => `${name}: ${content.trimEnd().split('\n').length - 1} rows`)
    .join('\n'),
);
