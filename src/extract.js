// Navigates to a product page, waits past the Cloudflare challenge, and pulls out
// the structured product data. Image URLs come only from the product's large-image
// set (JSON-LD `image` + the /buyuk/ gallery), so logos, banners, icons, thumbnails,
// footer/app/social images are never collected.

import { CONFIG } from './config.js';
import { slugFromUrl } from './utils.js';
import { barcodeForCode } from './catalog.js';

// Product page is "ready" once a JSON-LD Product (or a product <h1>) is present.
// The Cloudflare interstitial has neither, so this reliably distinguishes them.
function pageReady() {
  const lds = [...document.querySelectorAll('script[type="application/ld+json"]')];
  for (const s of lds) if (/"@type"\s*:\s*"Product"/.test(s.textContent || '')) return true;
  const h1 = document.querySelector('h1');
  return !!(h1 && !/englishhome\.com/i.test(h1.textContent || '') && h1.textContent.trim().length > 3);
}

async function waitPastChallenge(page) {
  try {
    await page.waitForFunction(pageReady, null, { timeout: CONFIG.challengeWaitMs, polling: 1000 });
    return true;
  } catch {
    // One reload in case the challenge got wedged, then wait again.
    await page.reload({ waitUntil: 'domcontentloaded' }).catch(() => {});
    try {
      await page.waitForFunction(pageReady, null, { timeout: CONFIG.challengeWaitMs, polling: 1000 });
      return true;
    } catch {
      return false;
    }
  }
}

// Everything below runs inside the page (browser context).
function pageScrape() {
  const out = { name: '', code: '', barcode: '', category: '', images: [] };

  // --- JSON-LD Product ---
  const lds = [...document.querySelectorAll('script[type="application/ld+json"]')];
  for (const s of lds) {
    let data;
    try {
      data = JSON.parse(s.textContent);
    } catch {
      continue;
    }
    const nodes = Array.isArray(data) ? data : data['@graph'] ? data['@graph'] : [data];
    for (const node of nodes) {
      if (!node || node['@type'] !== 'Product') continue;
      out.name = node.name || out.name;
      out.code = node.sku || node.mpn || out.code;
      if (node.gtin13 || node.gtin || node.gtin12) out.barcode = node.gtin13 || node.gtin || node.gtin12;
      const imgs = Array.isArray(node.image) ? node.image : node.image ? [node.image] : [];
      out.images.push(...imgs);
    }
  }

  // --- Name fallback ---
  if (!out.name) {
    const h1 = document.querySelector('h1');
    if (h1) out.name = h1.textContent.trim();
  }

  // --- Barcode / Stock code from the spec table ---
  const leaves = [...document.querySelectorAll('*')].filter((el) => el.children.length === 0);
  for (const el of leaves) {
    const t = el.textContent.trim();
    if (!out.barcode && /^barkod$/i.test(t)) {
      const ctx = (el.parentElement?.innerText || '').match(/\d{8,14}/);
      if (ctx) out.barcode = ctx[0];
    }
    if (!out.code && /^stok kodu$/i.test(t)) {
      const ctx = (el.parentElement?.innerText || '').match(/\d{6,}/);
      if (ctx) out.code = ctx[0];
    }
  }

  // --- Category from breadcrumb (first real crumb after the home link) ---
  const crumbSel = '[class*="breadcrumb" i] a, nav[aria-label*="bread" i] a, .breadcrumb li a';
  const crumbs = [...document.querySelectorAll(crumbSel)]
    .map((a) => a.textContent.trim())
    .filter(Boolean)
    .filter((t) => !/^anasayfa$|önceki sayfaya|^<+/i.test(t));
  // Drop the trailing crumb if it is just the product name.
  const path = crumbs.filter((c) => c !== out.name);
  if (path.length) out.category = path[0];

  // --- Image gallery fallback (large product photos only) ---
  if (!out.images.length) {
    const gal = [...document.querySelectorAll('img')]
      .map((i) => i.getAttribute('data-src') || i.getAttribute('src') || '')
      .filter((u) => /urunresimleri\/buyuk\//i.test(u));
    out.images.push(...gal);
  }

  return out;
}

export async function extractProduct(page, url) {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: CONFIG.navTimeoutMs });
  const cleared = await waitPastChallenge(page);
  if (!cleared) throw new Error('Cloudflare challenge did not clear in time.');

  const raw = await page.evaluate(pageScrape);

  // Keep only genuine large product images, normalise & de-duplicate.
  const seen = new Set();
  const images = [];
  for (let u of raw.images) {
    if (!u) continue;
    u = u.startsWith('//') ? 'https:' + u : u;
    if (!/urunresimleri/i.test(u)) continue; // product photos live under /urunresimleri/
    if (/\/(kucuk|orta|mini|thumb)\//i.test(u)) continue; // skip thumbnails/medium
    const key = u.split('?')[0];
    if (seen.has(key)) continue;
    seen.add(key);
    images.push(key);
  }

  const code = (raw.code || '').trim();
  let barcode = (raw.barcode || '').trim();
  if (!barcode && code) barcode = barcodeForCode(code); // catalog fallback

  const name = (raw.name || '').trim();
  if (!name || !images.length) {
    throw new Error(`Incomplete product (name="${name}", images=${images.length}).`);
  }

  return {
    product_name: name,
    product_code: code,
    barcode,
    product_url: url,
    category: raw.category || '',
    slug: slugFromUrl(url),
    images, // remote URLs at this stage
  };
}
