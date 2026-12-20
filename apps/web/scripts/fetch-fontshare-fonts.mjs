import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const families = [
  'general-sans',
  'satoshi',
  'switzer',
  'clash-display',
  'cabinet-grotesk',
  'sentient',
  'gambetta',
];

const here = path.dirname(fileURLToPath(import.meta.url));
const output = path.resolve(here, '../public/fonts/fontshare');

const withinRange = (weight) => {
  const numbers = weight.split(/\s+/).map(Number);
  const low = Math.min(...numbers);
  const high = Math.max(...numbers);
  return high >= 400 && low <= 700;
};

const manifest = {};

for (const family of families) {
  const cssUrl = `https://api.fontshare.com/v2/css?f[]=${family}&display=swap`;
  const response = await fetch(cssUrl);
  if (!response.ok) {
    console.warn(`${family}: CSS request failed (${response.status})`);
    continue;
  }
  const css = await response.text();
  const folder = path.join(output, family);
  await mkdir(folder, { recursive: true });

  const faces = [];
  for (const match of css.matchAll(/@font-face\s*{([^}]*)}/g)) {
    const body = match[1];
    const weight = body.match(/font-weight:\s*([^;]+);/)?.[1]?.trim();
    const style = body.match(/font-style:\s*([^;]+);/)?.[1]?.trim() ?? 'normal';
    const url = body.match(/url\('([^']+\.woff2)'\)/)?.[1];
    if (!weight || !url || !withinRange(weight)) continue;
    if (faces.some((face) => face.weight === weight && face.style === style)) {
      continue;
    }

    const file = `${style}-${weight.replace(/\s+/g, '-')}.woff2`;
    const absolute = url.startsWith('//') ? `https:${url}` : url;
    const fontResponse = await fetch(absolute);
    if (!fontResponse.ok) {
      console.warn(`${family} ${style} ${weight}: download failed`);
      continue;
    }
    await writeFile(path.join(folder, file), Buffer.from(await fontResponse.arrayBuffer()));
    faces.push({ weight, style, file });
  }

  manifest[family] = faces;
  console.log(`${family}: ${faces.length} faces`);
}

await writeFile(
  path.join(output, 'manifest.json'),
  `${JSON.stringify(manifest, null, 2)}\n`,
);
console.log(`Wrote ${path.join(output, 'manifest.json')}`);
