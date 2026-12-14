// Records the playground's build for the landing page. Opens /playground?record
// in headless Chromium, where playground.js plays the build against the real
// Iridium (npm run playground first) and saves what the panel shows at each
// point; writes public/playground-replay/ (shell.html, rec.json), which the
// landing page replays with no WebAssembly. Run it again after changing
// site/assets/playground-steps.js: the replay warns when the steps changed.
//
//   npm run build && npm run playground:record
//
// Needs Playwright: from this repo's node_modules, or PLAYWRIGHT=/path/to/playwright.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public/playground-replay');
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');

const PORT = 8790 + Math.floor(Math.random() * 100);
const server = spawn(process.execPath, [path.join(ROOT, 'scripts/serve.mjs')], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
const base = `http://localhost:${PORT}`;
try {
  for (let i = 0; ; i++) {
    try { await fetch(base + '/'); break; } catch { if (i > 50) throw new Error('the preview server didn’t start'); await new Promise(r => setTimeout(r, 100)); }
  }
  const browser = await chromium.launch();
  fs.mkdirSync(OUT, { recursive: true });
  const { gzipSync } = await import('node:zlib');
  // twice: at a desktop width, and at a phone's, where the panel has
  // Iridium's phone layout; the replay picks the one that fits
  for (const [name, viewport] of [['rec.json', { width: 1440, height: 1000 }], ['rec-phone.json', { width: 390, height: 844 }]]) {
    const page = await browser.newPage({ viewport });
    page.on('pageerror', e => console.error('page:', e.message));
    await page.goto(base + '/playground?record');
    const t0 = Date.now();
    await page.waitForFunction(() => window.__pgRecording, null, { timeout: 240000, polling: 500 });
    const r = await page.evaluate(() => window.__pgRecording);
    await page.close();
    fs.writeFileSync(path.join(OUT, 'shell.html'), r.shell);
    delete r.shell;
    r.width = viewport.width;
    const json = JSON.stringify(r);
    fs.writeFileSync(path.join(OUT, name), json);
    const snaps = r.steps.reduce((n, s) => n + 1 + s.show.length, 0) + Object.keys(r.final).length;
    console.log(`${name}: ${r.steps.length} steps, ${snaps} snapshots, ${(json.length / 1024).toFixed(0)} KB, ${(gzipSync(json).length / 1024).toFixed(0)} KB gzipped (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
  }
  await browser.close();
} finally {
  server.kill();
}
