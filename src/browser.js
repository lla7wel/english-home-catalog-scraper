// Launches a *real* Google Chrome with remote debugging and attaches Playwright
// over CDP. English Home sits behind a Cloudflare "managed challenge" that detects
// Playwright's normal automation flags. A genuine headed Chrome (no automation
// switches) clears that challenge on its own within a few seconds, and reusing the
// same browser/profile keeps the cf_clearance cookie alive for the whole run.

import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright';
import { CONFIG } from './config.js';
import { sleep } from './utils.js';

// Reasonable default Chrome locations per platform; override with CHROME_PATH.
const CHROME_CANDIDATES = {
  darwin: [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
  ],
  linux: ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium-browser', '/usr/bin/chromium'],
  win32: [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  ],
};

function resolveChromePath() {
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const candidates = CHROME_CANDIDATES[process.platform] || [];
  for (const p of candidates) if (existsSync(p)) return p;
  throw new Error(
    'Could not find Google Chrome. Install it, or set CHROME_PATH to the Chrome executable.'
  );
}

async function waitForDebugger(port, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (res.ok) return await res.json();
    } catch {
      /* not up yet */
    }
    await sleep(500);
  }
  throw new Error(`Chrome remote debugging port ${port} never came up.`);
}

// Starts Chrome, connects Playwright, and returns { browser, page, close }.
export async function launchBrowser() {
  const chromePath = resolveChromePath();
  const port = CONFIG.debugPort;

  const args = [
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${CONFIG.chromeProfileDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-popup-blocking',
    'about:blank',
  ];
  if (CONFIG.headless) args.push('--headless=new');

  console.log(`Launching Chrome: ${chromePath}`);
  const proc = spawn(chromePath, args, { stdio: 'ignore', detached: false });
  proc.on('error', (e) => console.error('Chrome process error:', e.message));

  await waitForDebugger(port);

  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`);
  const context = browser.contexts()[0] || (await browser.newContext());
  const page = context.pages()[0] || (await context.newPage());

  const close = async () => {
    try {
      await browser.close();
    } catch {
      /* ignore */
    }
    try {
      proc.kill('SIGTERM');
    } catch {
      /* ignore */
    }
  };

  return { browser, context, page, close };
}
