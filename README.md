# english-home-catalog-scraper

> Feeds the catalog of [Customer-Service-Agent](https://github.com/lla7wel/Customer-Service-Agent), a production AI customer-service platform.

**Portfolio case study:** [how the catalog fits the production system](https://www.mohamedelbahlool.com/en/work/english-home-platform/)

A local scraper for **English Home Turkey** (`englishhome.com`). It discovers every
product on the site, opens each product page, and builds a **local product-image
database**: for every product it saves the product name, product code, barcode,
page URL, category, and all large product images on disk.

The output is designed to be easy to import later into a real database for a
multi-agent system.

---

## What it produces

```
data/
├── input/
│   └── catalog.csv (local; see data/input/catalog.sample.csv for the format)                     # your reference file (NEVER modified)
├── images/
│   └── <code>-<slug>/                  # one folder per product
│       ├── 01.jpg
│       ├── 02.jpg
│       └── ...
└── output/
    ├── products-with-images.json       # main database
    ├── products-with-images.csv        # CSV version
    ├── errors.json                     # any products that failed
    └── product-urls.json               # cached list of discovered product URLs
```

Each product in `products-with-images.json`:

```json
{
  "product_name": "Keep Me Plastik 5 Parça Saklama Kabı Kırmızı",
  "product_code": "000000010038683001",
  "barcode": "8680887739570",
  "product_url": "https://www.englishhome.com/...",
  "category": "Mutfak",
  "local_image_folder": "data/images/000000010038683001-keep-me-plastik-5-parca-saklama-kabi-kirmizi",
  "images": [
    "data/images/000000010038683001-keep-me-plastik-5-parca-saklama-kabi-kirmizi/01.jpg",
    "data/images/000000010038683001-keep-me-plastik-5-parca-saklama-kabi-kirmizi/02.jpg"
  ],
  "scraped_at": "2026-06-06T01:00:49.152Z"
}
```

The CSV has the columns: `product_name, product_code, barcode, product_url,
category, local_image_folder, images` (the `images` column holds all image paths
separated by commas).

Only **real, large product images** are downloaded (the product's photo gallery).
Logos, banners, icons, thumbnails, footer/app/social images are never saved.

---

## Requirements

- **Node.js 18+** (uses the built-in `fetch`).
- **Google Chrome** installed (the normal desktop browser).
  The site is protected by a Cloudflare "managed challenge". The scraper launches
  your real Chrome and drives it with Playwright, which clears that challenge
  automatically. A Chrome window will briefly open while it runs — that's normal,
  just leave it alone.
  - On macOS Chrome is found automatically at `/Applications/Google Chrome.app`.
  - On other systems, or a custom install, set `CHROME_PATH` (see below).

---

## Install

```bash
npm install
```

This also downloads the Playwright Chromium driver. (The scraper itself uses your
installed Google Chrome for the actual scraping.)

---

## Run

```bash
npm run scrape
```

That's it. When it finishes you will have:

1. product images saved inside `data/images/`
2. the main database at `data/output/products-with-images.json`
3. a CSV version at `data/output/products-with-images.csv`
4. `data/output/errors.json` listing anything that failed

The full catalog is ~4,800 products, so a complete run takes a while. It is
**safe to stop and restart** at any time (Ctrl-C saves progress): already-scraped
products and already-downloaded images are skipped, so re-running continues where
it left off.

### Quick test first

Scrape just a handful to confirm everything works:

```bash
LIMIT=5 npm run scrape
```

---

## Options (environment variables)

All optional — plain `npm run scrape` does the full job.

| Variable             | Default            | Description                                            |
| -------------------- | ------------------ | ------------------------------------------------------ |
| `LIMIT`              | `0` (all)          | Only scrape the first N products. Great for testing.   |
| `START`              | `0`                | Skip the first N discovered URLs.                      |
| `FORCE`              | `0`                | Re-scrape products already present in the JSON output. |
| `DELAY_MS`           | `800`              | Pause between product pages (be polite).               |
| `HEADLESS`           | `false`            | Run Chrome headless. The challenge usually needs a real, visible window — leave this off unless you know it works for you. |
| `CHROME_PATH`        | auto-detect        | Path to the Chrome executable.                         |
| `CHROME_PROFILE_DIR` | `./.chrome-profile`| Where Chrome stores its session (keeps you "verified").|
| `SAVE_EVERY`         | `10`               | Checkpoint the output files every N products.          |
| `CHALLENGE_WAIT_MS`  | `45000`            | Max time to wait for Cloudflare to clear per page.     |

Examples:

```bash
# Test the first 10 products
LIMIT=10 npm run scrape

# Re-scrape everything from scratch
FORCE=1 npm run scrape

# Use a Chrome in a non-standard location
CHROME_PATH="/path/to/chrome" npm run scrape
```

---

## How it works

1. **Discover** – reads the site's XML sitemaps (`/sitemap/products/*.xml`) to get
   every product URL. Cached to `data/output/product-urls.json`.
2. **Open each product page** – via your real Chrome (Playwright over CDP), waiting
   past the Cloudflare challenge until the product content is present.
3. **Extract** – product name, code (`sku`), barcode, category (breadcrumb), and the
   large image URLs from the page's structured `Product` data (JSON-LD).
4. **Download images** – into `data/images/<code>-<slug>/`, numbered `01.jpg`,
   `02.jpg`, … Existing files are not re-downloaded; duplicate URLs are ignored.
5. **Write outputs** – the JSON and CSV databases, plus `errors.json`.

If a single product fails, it is logged to `errors.json` and the scraper keeps
going.

### Barcode note

The barcode is read from the product page. For the rare page that doesn't show one,
the scraper falls back to matching the product code against your reference
`data/input/catalog.csv` (which is only ever **read**, never modified).

---

## Project layout

```
src/
├── scrape.js     # entry point / orchestration (npm run scrape)
├── config.js     # paths and tunable settings (env vars)
├── sitemap.js    # discovers all product URLs
├── browser.js    # launches real Chrome + connects Playwright (Cloudflare)
├── extract.js    # waits past the challenge and extracts product data
├── download.js   # downloads the large product images
├── catalog.js    # barcode fallback from catalog.csv
├── output.js     # writes JSON / CSV / errors
└── utils.js      # slugify, CSV helpers, etc.
```
