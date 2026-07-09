// English Home Turkey product-image scraper.
//
//   npm run scrape                # scrape everything (resumable)
//   LIMIT=5 npm run scrape        # only the first 5 (quick test)
//   FORCE=1 npm run scrape        # re-scrape products already saved
//
// Outputs:
//   data/images/<code>-<slug>/NN.jpg
//   data/output/products-with-images.json
//   data/output/products-with-images.csv
//   data/output/errors.json

import fs from 'node:fs';
import { CONFIG } from './config.js';
import { sleep } from './utils.js';
import { discoverProductUrls } from './sitemap.js';
import { launchBrowser } from './browser.js';
import { extractProduct } from './extract.js';
import { downloadProductImages } from './download.js';
import { loadProducts, loadErrors, saveProducts, saveErrors } from './output.js';

function ensureDirs() {
  for (const d of [CONFIG.inputDir, CONFIG.imagesDir, CONFIG.outputDir]) {
    fs.mkdirSync(d, { recursive: true });
  }
}

async function main() {
  ensureDirs();
  console.log('=== English Home TR scraper ===');

  // 1. Discover all product pages.
  let urls = await discoverProductUrls();
  if (CONFIG.startIndex > 0) urls = urls.slice(CONFIG.startIndex);
  if (CONFIG.limit > 0) urls = urls.slice(0, CONFIG.limit);
  console.log(`Will process ${urls.length} product URLs.\n`);

  // 2. Resume: keep products already scraped (keyed by URL).
  const products = loadProducts();
  const errors = loadErrors();
  const doneUrls = new Set(products.map((p) => p.product_url));

  // 3. Launch a real Chrome and attach over CDP (clears Cloudflare).
  const { page, close } = await launchBrowser();

  let scraped = 0;
  let skipped = 0;
  let failed = 0;

  const flush = () => {
    saveProducts(products);
    saveErrors(errors);
  };

  // Always save on Ctrl-C so progress is never lost.
  let stopping = false;
  const onSignal = async () => {
    if (stopping) return;
    stopping = true;
    console.log('\nInterrupted — saving progress...');
    flush();
    await close();
    process.exit(0);
  };
  process.on('SIGINT', onSignal);
  process.on('SIGTERM', onSignal);

  try {
    for (let i = 0; i < urls.length; i++) {
      const url = urls[i];
      const tag = `[${i + 1}/${urls.length}]`;

      if (!CONFIG.forceRescrape && doneUrls.has(url)) {
        skipped += 1;
        continue;
      }

      try {
        const product = await extractProduct(page, url);
        const { folderRel, files } = await downloadProductImages(product);

        const record = {
          product_name: product.product_name,
          product_code: product.product_code,
          barcode: product.barcode,
          product_url: product.product_url,
          category: product.category,
          local_image_folder: folderRel,
          images: files,
          scraped_at: new Date().toISOString(),
        };

        // Replace if re-scraping, else append.
        const idx = products.findIndex((p) => p.product_url === url);
        if (idx >= 0) products[idx] = record;
        else products.push(record);
        doneUrls.add(url);

        scraped += 1;
        console.log(`${tag} OK  ${product.product_code}  ${product.product_name}  (${files.length} imgs)`);
      } catch (e) {
        failed += 1;
        const err = { product_url: url, error: e.message, failed_at: new Date().toISOString() };
        // De-dup error entries by URL.
        const ei = errors.findIndex((x) => x.product_url === url);
        if (ei >= 0) errors[ei] = err;
        else errors.push(err);
        console.warn(`${tag} FAIL ${url} -> ${e.message}`);
      }

      if ((scraped + failed) % CONFIG.saveEvery === 0) flush();
      if (CONFIG.delayMs) await sleep(CONFIG.delayMs);
    }
  } finally {
    flush();
    await close();
  }

  console.log(`\nDone. scraped=${scraped} skipped=${skipped} failed=${failed} total=${products.length}`);
  console.log(`JSON : ${CONFIG.productsJson}`);
  console.log(`CSV  : ${CONFIG.productsCsv}`);
  if (failed) console.log(`Errors: ${CONFIG.errorsJson}`);
}

main().catch((e) => {
  console.error('Fatal:', e);
  process.exit(1);
});
