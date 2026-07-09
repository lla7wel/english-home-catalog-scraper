// Discover every product page from the Cloudflare-free XML sitemaps.
import fs from 'node:fs';
import { CONFIG } from './config.js';

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

async function fetchText(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.text();
}

function extractLocs(xml) {
  return [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1]);
}

// Returns a de-duplicated, ordered list of all product URLs.
export async function discoverProductUrls({ useCache = true } = {}) {
  if (useCache && fs.existsSync(CONFIG.urlsCache)) {
    try {
      const cached = JSON.parse(fs.readFileSync(CONFIG.urlsCache, 'utf8'));
      if (Array.isArray(cached) && cached.length) {
        console.log(`Loaded ${cached.length} product URLs from cache.`);
        return cached;
      }
    } catch {
      /* fall through and re-fetch */
    }
  }

  console.log('Fetching sitemap index...');
  const indexXml = await fetchText(CONFIG.sitemapIndex);
  const productSitemaps = extractLocs(indexXml).filter((u) => /\/sitemap\/products\/\d+\.xml/.test(u));
  console.log(`Found ${productSitemaps.length} product sitemaps.`);

  const urls = new Set();
  for (const sm of productSitemaps) {
    try {
      const xml = await fetchText(sm);
      // Every loc in a products sitemap is a product; they all end in "-<id>".
      // (Not all use the legacy "p-" prefix, so don't filter on that.)
      const locs = extractLocs(xml).filter((u) => /-\d+$/.test(u.split('?')[0]));
      locs.forEach((u) => urls.add(u));
      console.log(`  ${sm} -> ${locs.length} products (total ${urls.size})`);
    } catch (e) {
      console.warn(`  Failed ${sm}: ${e.message}`);
    }
  }

  const list = [...urls];
  fs.mkdirSync(CONFIG.outputDir, { recursive: true });
  fs.writeFileSync(CONFIG.urlsCache, JSON.stringify(list, null, 2));
  console.log(`Discovered ${list.length} product URLs (cached to product-urls.json).`);
  return list;
}
