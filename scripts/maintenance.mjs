// Maintenance build: replaces dist/ with a single "down for maintenance" page.
// main runs this instead of build.mjs while the site is private; real work lives on dev.
import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'dist');
const page = await fs.readFile(path.join(ROOT, 'maintenance/index.html'));

await fs.rm(OUT, { recursive: true, force: true });
await fs.mkdir(OUT, { recursive: true });
await fs.writeFile(path.join(OUT, 'index.html'), page);
await fs.writeFile(path.join(OUT, '404.html'), page);
await fs.copyFile(path.join(ROOT, 'public/favicon.svg'), path.join(OUT, 'favicon.svg'));
await fs.writeFile(path.join(OUT, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
await fs.writeFile(path.join(OUT, '_headers'), '/*\n  X-Robots-Tag: noindex, nofollow\n  Cache-Control: no-cache\n');
console.log('Built maintenance page to dist/');
