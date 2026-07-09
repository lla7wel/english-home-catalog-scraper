// Optional barcode fallback sourced from the reference catalog.csv (never modified).
// Maps a product code (leading zeros stripped) -> barcode.
import fs from 'node:fs';
import { CONFIG } from './config.js';

let cache = null;

export function loadCatalogBarcodes() {
  if (cache) return cache;
  cache = new Map();
  if (!fs.existsSync(CONFIG.catalogCsv)) return cache;
  try {
    const text = fs.readFileSync(CONFIG.catalogCsv, 'utf8');
    const lines = text.split(/\r?\n/);
    // Header: Product Code,Barcode,Product Name,...  (first two fields are plain numbers)
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      if (!line) continue;
      const firstComma = line.indexOf(',');
      const secondComma = line.indexOf(',', firstComma + 1);
      if (firstComma < 0 || secondComma < 0) continue;
      const code = line.slice(0, firstComma).trim().replace(/^0+/, '');
      const barcode = line.slice(firstComma + 1, secondComma).trim();
      if (code && barcode) cache.set(code, barcode);
    }
    console.log(`Loaded ${cache.size} barcodes from catalog.csv (fallback only).`);
  } catch (e) {
    console.warn(`Could not read catalog.csv: ${e.message}`);
  }
  return cache;
}

export function barcodeForCode(productCode) {
  const map = loadCatalogBarcodes();
  return map.get(String(productCode).replace(/^0+/, '')) || '';
}
