import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const baseUrl = process.env.BASE_URL ?? 'http://localhost:3001';
const chromePath = process.env.CHROME_PATH ?? '/usr/bin/google-chrome-stable';
const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(here, '../../../.hallmark/shots');

const sizes = [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
  { width: 390, height: 844 },
];
const themes = ['dark', 'light'];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function setTheme(page, theme) {
  await page.evaluate((value) => {
    if (value === 'light') document.documentElement.setAttribute('data-theme', 'light');
    else document.documentElement.removeAttribute('data-theme');
  }, theme);
  await sleep(120);
}

async function clickNav(page, label) {
  await page.evaluate((text) => {
    const button = [...document.querySelectorAll('header nav button')].find(
      (item) => item.textContent?.trim() === text,
    );
    button?.click();
  }, label);
  await sleep(320);
}

async function typeSearch(page, value) {
  await page.evaluate((text) => {
    const input = document.getElementById('library-search');
    if (!input) return;
    const setter = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      'value',
    ).set;
    setter.call(input, text);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, value);
  await sleep(1000);
}

async function openImport(page) {
  await clickNav(page, 'Studio');
  await page.evaluate(() => {
    const button = [...document.querySelectorAll('button')].find((item) =>
      item.textContent?.includes('Upload CSV'),
    );
    button?.click();
  });
  await sleep(320);
}

async function openTopFour(page) {
  await clickNav(page, 'Studio');
  await page.evaluate(() => {
    const button = [...document.querySelectorAll('button')].find(
      (item) => item.textContent?.trim() === 'Top Four',
    );
    button?.click();
  });
  await sleep(200);
  await page.evaluate(() => {
    const button = [...document.querySelectorAll('button')].find((item) =>
      item.textContent?.includes('Customize 4 slots'),
    );
    button?.click();
  });
  await sleep(320);
}

async function closeModal(page) {
  await page.evaluate(() => {
    const close = document.querySelector(
      '[aria-label="Close modal"], [aria-label="Close dialog"]',
    );
    close?.click();
  });
  await sleep(260);
}

async function shot(page, name, fullPage = true) {
  await page.screenshot({
    path: path.join(outDir, `${name}.png`),
    fullPage,
  });
  process.stdout.write(`${name}\n`);
}

await mkdir(outDir, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: chromePath,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});

try {
  const page = await browser.newPage();
  await page.goto(baseUrl, { waitUntil: 'networkidle0' });

  for (const size of sizes) {
    await page.setViewport({ ...size, deviceScaleFactor: 1 });
    await page.goto(baseUrl, { waitUntil: 'networkidle0' });

    for (const theme of themes) {
      await setTheme(page, theme);

      await clickNav(page, 'Studio');
      await shot(page, `studio-${size.width}-${theme}`);

      await clickNav(page, 'Library');
      await shot(page, `library-${size.width}-${theme}`);

      await typeSearch(page, 'zzzzzzzz');
      await shot(page, `library-empty-${size.width}-${theme}`);
      await typeSearch(page, '');

      await clickNav(page, 'Templates');
      await shot(page, `templates-${size.width}-${theme}`);

      await openImport(page);
      await shot(page, `import-modal-${size.width}-${theme}`, false);
      await closeModal(page);

      await openTopFour(page);
      await shot(page, `topfour-modal-${size.width}-${theme}`, false);
      await closeModal(page);
    }
  }
} finally {
  await browser.close();
}
