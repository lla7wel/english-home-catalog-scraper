// Reads/writes the output artifacts: products JSON, products CSV, errors JSON.
import fs from 'node:fs';
import { CONFIG } from './config.js';
import { toCsv } from './utils.js';

const CSV_HEADERS = [
  'product_name',
  'product_code',
  'barcode',
  'product_url',
  'category',
  'local_image_folder',
  'images',
];

export function loadProducts() {
  if (!fs.existsSync(CONFIG.productsJson)) return [];
  try {
    const data = JSON.parse(fs.readFileSync(CONFIG.productsJson, 'utf8'));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export function loadErrors() {
  if (!fs.existsSync(CONFIG.errorsJson)) return [];
  try {
    const data = JSON.parse(fs.readFileSync(CONFIG.errorsJson, 'utf8'));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export function saveProducts(products) {
  fs.mkdirSync(CONFIG.outputDir, { recursive: true });
  fs.writeFileSync(CONFIG.productsJson, JSON.stringify(products, null, 2));
  const rows = products.map((p) => ({
    ...p,
    images: (p.images || []).join(', '),
  }));
  fs.writeFileSync(CONFIG.productsCsv, toCsv(rows, CSV_HEADERS));
}

export function saveErrors(errors) {
  fs.mkdirSync(CONFIG.outputDir, { recursive: true });
  fs.writeFileSync(CONFIG.errorsJson, JSON.stringify(errors, null, 2));
}
