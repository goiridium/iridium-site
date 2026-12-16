// Takes the still shown behind "Open the shipments table" on the home page: opens
// the real table (npm run sandbox first) in headless Chromium, light and dark, and
// writes public/shipments-{dark,light}.webp. Run it again when the table changes.
//
//   npm run build && node scripts/shipments-poster.mjs
//
// Needs cwebp, and Playwright: from this repo's node_modules, or PLAYWRIGHT=/path/to/playwright.
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const PORT = 8890 + Math.floor(Math.random() * 100);
const base = `http://localhost:${PORT}`;
const server = spawn(process.execPath, [path.join(ROOT, 'scripts/serve.mjs')], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'poster-'));
let browser;
try {
  for (let i = 0; ; i++) {
    try { await fetch(base + '/'); break; } catch { if (i > 50) throw new Error('the preview server didn’t start'); await new Promise(r => setTimeout(r, 100)); }
  }
  browser = await chromium.launch();
  for (const theme of ['dark', 'light']) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
    await context.addInitScript(t => localStorage.setItem('ir-theme', t), theme);
    const page = await context.newPage();
    await page.goto(base + '/');
    await page.click('#tryStart');
    await page.frameLocator('#tryFrame').locator('tbody tr').nth(5).waitFor({ timeout: 120000 });
    // Iridium now runs in the service worker, so its page opens on its own, at the size the panel has
    const { width, height } = await page.locator('#tryStage').evaluate(el => ({ width: el.clientWidth, height: el.clientHeight }));
    const table = await context.newPage();
    await table.setViewportSize({ width, height });
    await table.goto(base + '/sandbox/shipments');
    await table.locator('tbody tr').nth(5).waitFor({ timeout: 60000 });
    await table.waitForTimeout(1500);
    const png = path.join(tmp, theme + '.png');
    await table.screenshot({ path: png });
    execFileSync('cwebp', ['-quiet', '-q', '72', png, '-o', path.join(ROOT, `public/shipments-${theme}.webp`)]);
    await context.close();
  }
} finally {
  await browser?.close();
  server.kill();
  fs.rmSync(tmp, { recursive: true, force: true });
}
