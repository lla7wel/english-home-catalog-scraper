// Central configuration. Everything important can be tuned with env vars so the
// scraper stays simple to run: `npm run scrape`.

import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, '..');

const num = (v, d) => (v === undefined || v === '' ? d : Number(v));
const bool = (v, d) => (v === undefined ? d : /^(1|true|yes)$/i.test(v));

export const CONFIG = {
  baseUrl: 'https://www.englishhome.com',
  sitemapIndex: 'https://www.englishhome.com/sitemap.xml',

  // Paths
  inputDir: path.join(ROOT, 'data', 'input'),
  imagesDir: path.join(ROOT, 'data', 'images'),
  outputDir: path.join(ROOT, 'data', 'output'),
  catalogCsv: path.join(ROOT, 'data', 'input', 'catalog.csv'),
  productsJson: path.join(ROOT, 'data', 'output', 'products-with-images.json'),
  productsCsv: path.join(ROOT, 'data', 'output', 'products-with-images.csv'),
  errorsJson: path.join(ROOT, 'data', 'output', 'errors.json'),
  urlsCache: path.join(ROOT, 'data', 'output', 'product-urls.json'),

  // Chrome / CDP
  chromeProfileDir: process.env.CHROME_PROFILE_DIR || path.join(ROOT, '.chrome-profile'),
  debugPort: num(process.env.DEBUG_PORT, 9333),
  headless: bool(process.env.HEADLESS, false), // managed challenge needs headed Chrome

  // Behaviour
  limit: num(process.env.LIMIT, 0), // 0 = all products (handy: LIMIT=5 npm run scrape)
  startIndex: num(process.env.START, 0),
  delayMs: num(process.env.DELAY_MS, 800), // polite pause between product pages
  navTimeoutMs: num(process.env.NAV_TIMEOUT_MS, 60000),
  challengeWaitMs: num(process.env.CHALLENGE_WAIT_MS, 45000), // max wait for Cloudflare
  saveEvery: num(process.env.SAVE_EVERY, 10), // checkpoint output every N products
  forceRescrape: bool(process.env.FORCE, false), // re-scrape products already saved
};
