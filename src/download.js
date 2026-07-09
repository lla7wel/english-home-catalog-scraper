// Downloads a product's large images into its own folder. The CDN
// (static.ticimax.cloud) is not behind Cloudflare, so a plain fetch works.
// Skips any file that already exists so re-runs never re-download.

import fs from 'node:fs';
import path from 'node:path';
import { CONFIG } from './config.js';
import { slugify } from './utils.js';

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function extOf(url) {
  const m = url.split('?')[0].match(/\.(jpe?g|png|webp|gif|avif)$/i);
  return m ? '.' + m[1].toLowerCase().replace('jpeg', 'jpg') : '.jpg';
}

async function fetchToFile(url, dest) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, Referer: CONFIG.baseUrl } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 1024) throw new Error(`Too small (${buf.length} bytes), likely not a real image`);
  fs.writeFileSync(dest, buf);
  return buf.length;
}

// product: { product_code, product_name, slug, images:[urls] }
// Returns { folderRel, folderAbs, files:[relPaths] }.
export async function downloadProductImages(product) {
  const slug = product.slug || slugify(product.product_name);
  const folderName = `${product.product_code}-${slug}`.replace(/[^A-Za-z0-9._-]/g, '-');
  const folderAbs = path.join(CONFIG.imagesDir, folderName);
  const folderRel = path.posix.join('data', 'images', folderName);
  fs.mkdirSync(folderAbs, { recursive: true });

  const files = [];
  let n = 0;
  for (const url of product.images) {
    n += 1;
    const fileName = String(n).padStart(2, '0') + extOf(url);
    const destAbs = path.join(folderAbs, fileName);
    const destRel = path.posix.join(folderRel, fileName);
    if (fs.existsSync(destAbs) && fs.statSync(destAbs).size > 1024) {
      files.push(destRel); // already downloaded
      continue;
    }
    try {
      await fetchToFile(url, destAbs);
      files.push(destRel);
    } catch (e) {
      console.warn(`    image ${n} failed (${url}): ${e.message}`);
    }
  }

  return { folderRel, folderAbs, files };
}
