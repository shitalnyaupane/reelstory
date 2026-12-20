import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { reviewFonts } from '@reelstory/ui-tokens';

const baseUrl = process.env.BASE_URL ?? 'http://localhost:3001';
const output = process.env.OUTPUT_DIR ?? '/tmp/opencode/font-pngs';
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome-stable',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});

try {
  const page = await browser.newPage();
  await page.goto(baseUrl, { waitUntil: 'networkidle0' });
  await mkdir(output, { recursive: true });

  const manifest = await page.evaluate(async () => {
    const response = await fetch('/fonts/fontshare/manifest.json');
    return response.ok ? response.json() : null;
  });

  const fonts = reviewFonts.map((font) => {
    const file =
      font.source === 'google'
        ? 'normal-400.woff2'
        : manifest?.[font.id]?.find(
            (face) =>
              face.style === 'normal' &&
              Number(face.weight.split(/\s+/)[0]) <= 400 &&
              Number(face.weight.split(/\s+/)[1] ?? face.weight.split(/\s+/)[0]) >=
                400,
          )?.file;
    return {
      id: font.id,
      family: font.family,
      group: font.group,
      url: file
        ? font.source === 'google'
          ? `/fonts/google/${font.id}/${file}`
          : `/fonts/fontshare/${font.id}/${file}`
        : null,
    };
  });

  const results = await page.evaluate(async (list) => {
    const width = 1080;
    const height = 1920;
    const text =
      'A quiet, aching masterpiece about the lives we leave behind and the threads that keep pulling us back.';
    const draw = (family) => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      context.fillStyle = '#101215';
      context.fillRect(0, 0, width, height);
      context.fillStyle = '#F2EFE8';
      context.textAlign = 'center';
      context.font = `400 31px "${family}"`;
      const words = text.split(' ');
      const lines = [];
      let line = '';
      for (const word of words) {
        const candidate = line ? `${line} ${word}` : word;
        if (context.measureText(candidate).width > 780 && line) {
          lines.push(line);
          line = word;
        } else {
          line = candidate;
        }
      }
      if (line) lines.push(line);
      lines.forEach((value, index) => {
        context.fillText(value, 540, 820 + index * 48);
      });
      return {
        data: context.getImageData(0, 0, width, height).data,
        png: canvas.toDataURL('image/png'),
      };
    };

    const fallbacks = {
      editorial: draw('serif'),
      modern: draw('sans-serif'),
      'gen-z': draw('sans-serif'),
    };
    const output = {};
    for (const font of list) {
      if (!font.url) {
        output[font.id] = { skipped: 'no local file' };
        continue;
      }
      const face = new FontFace(font.family, `url(${font.url})`, { weight: '400' });
      document.fonts.add(face);
      await face.load();
      const rendered = draw(font.family);
      const fallback = fallbacks[font.group] ?? fallbacks.modern;
      let changed = 0;
      for (let i = 0; i < rendered.data.length; i += 4) {
        const delta =
          Math.abs(rendered.data[i] - fallback.data[i]) +
          Math.abs(rendered.data[i + 1] - fallback.data[i + 1]) +
          Math.abs(rendered.data[i + 2] - fallback.data[i + 2]);
        if (delta > 24) changed += 1;
      }
      output[font.id] = {
        png: rendered.png,
        changedRatio: Number((changed / (width * height)).toFixed(4)),
      };
    }
    return output;
  }, fonts);

  for (const [id, result] of Object.entries(results)) {
    if (result.skipped) {
      console.log(`${id.padEnd(20)} skipped (${result.skipped})`);
      continue;
    }
    await writeFile(
      path.join(output, `${id}.png`),
      Buffer.from(result.png.split(',')[1], 'base64'),
    );
    console.log(`${id.padEnd(20)} glyph diff vs fallback: ${(result.changedRatio * 100).toFixed(1)}%`);
  }
  console.log(`PNGs written to ${output}`);
} finally {
  await browser.close();
}
