import puppeteer from 'puppeteer-core';
import { reviewFonts } from '@reelstory/ui-tokens';

const baseUrl = process.env.BASE_URL ?? 'http://localhost:3001';
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome-stable',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});

try {
  const page = await browser.newPage();
  await page.goto(baseUrl, { waitUntil: 'networkidle0' });

  const manifest = await page.evaluate(async () => {
    const response = await fetch('/fonts/fontshare/manifest.json');
    return response.ok ? response.json() : null;
  });

  const fonts = reviewFonts.map((font) => {
    let file = null;
    if (font.source === 'google') {
      file = 'normal-400.woff2';
    } else {
      file =
        manifest?.[font.id]?.find(
          (face) =>
            face.style === 'normal' &&
            Number(face.weight.split(/\s+/)[0]) <= 400 &&
            Number(face.weight.split(/\s+/)[1] ?? face.weight.split(/\s+/)[0]) >= 400,
        )?.file ?? null;
    }
    return {
      id: font.id,
      family: font.family,
      url: file
        ? font.source === 'google'
          ? `/fonts/google/${font.id}/${file}`
          : `/fonts/fontshare/${font.id}/${file}`
        : null,
    };
  });

  const factors = await page.evaluate(async (list) => {
    const sample = 'The quiet ache of leaving and the threads that keep pulling us back.';
    const results = {};
    for (const font of list) {
      if (!font.url) {
        results[font.id] = null;
        continue;
      }
      const face = new FontFace(font.family, `url(${font.url})`, { weight: '400' });
      document.fonts.add(face);
      await face.load();
      const context = document.createElement('canvas').getContext('2d');
      context.font = `400 100px "${font.family}"`;
      results[font.id] = Number(
        (context.measureText(sample).width / sample.length / 100).toFixed(4),
      );
    }
    for (const family of ['Cormorant Garamond', 'Inter', 'JetBrains Mono']) {
      const context = document.createElement('canvas').getContext('2d');
      context.font = `400 100px "${family}"`;
      results[`template:${family}`] = Number(
        (context.measureText(sample).width / sample.length / 100).toFixed(4),
      );
    }
    return results;
  }, fonts);

  console.log(JSON.stringify(factors, null, 2));
} finally {
  await browser.close();
}
