export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Turn a Turkish product slug / name into a safe ASCII folder slug.
const TR_MAP = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', İ: 'i', Ç: 'c', Ğ: 'g', Ö: 'o', Ş: 's', Ü: 'u' };
export function slugify(input) {
  return String(input || '')
    .replace(/[çğıöşüİÇĞÖŞÜ]/g, (c) => TR_MAP[c] || c)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
}

// English Home product URLs look like:  /p-aura-boncuk-elyaf-yastik-gri-10693
// -> slug "aura-boncuk-elyaf-yastik-gri" (drop the "p-" prefix and trailing id).
export function slugFromUrl(url) {
  try {
    const last = new URL(url).pathname.split('/').filter(Boolean).pop() || '';
    return last.replace(/^p-/, '').replace(/-\d+$/, '');
  } catch {
    return '';
  }
}

// Extract the first run of N+ digits (used for barcode / code parsing).
export function firstDigits(text, min = 8) {
  const m = String(text || '').match(new RegExp(`\\d{${min},}`));
  return m ? m[0] : '';
}

// Minimal RFC-4180-ish CSV field escaping.
export function csvField(value) {
  const s = value === null || value === undefined ? '' : String(value);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows, headers) {
  const lines = [headers.map(csvField).join(',')];
  for (const row of rows) lines.push(headers.map((h) => csvField(row[h])).join(','));
  return lines.join('\n') + '\n';
}
