// Local server that routes like Cloudflare Pages: /plugins -> plugins.html, unknown paths -> 404.html.
//   npm run dev      build, serve, and rebuild when site/, public/ or data/ change
//   npm run preview  serve the existing dist/ as-is
import http from 'http';
import { promises as fs, watch } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { build } from './build.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'dist');
const PORT = Number(process.env.PORT) || 8788;
const DEV = process.argv.includes('--dev');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.gif': 'image/gif', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
};

async function resolveFile(urlPath) {
  let rel;
  try { rel = decodeURIComponent(urlPath.split('?')[0]); } catch { return null; }
  const base = path.join(OUT, path.normalize(rel));
  if (!base.startsWith(OUT)) return null;
  for (const candidate of [base, `${base}.html`, path.join(base, 'index.html')]) {
    try { if ((await fs.stat(candidate)).isFile()) return candidate; } catch { /* next */ }
  }
  return null;
}

const server = http.createServer(async (req, res) => {
  // Pages drops the .html extension; mirror that so links stay honest
  if (/\.html$/.test(req.url.split('?')[0])) {
    res.writeHead(308, { Location: req.url.replace(/(index)?\.html(?=$|\?)/, '') });
    return res.end();
  }
  // mirror dist/_redirects: canonical URLs have no trailing slash
  const pathOnly = req.url.split('?')[0];
  if (pathOnly.length > 1 && pathOnly.endsWith('/')) {
    res.writeHead(301, { Location: pathOnly.slice(0, -1) + req.url.slice(pathOnly.length) });
    return res.end();
  }
  const file = await resolveFile(req.url);
  const target = file || path.join(OUT, '404.html');
  try {
    const body = await fs.readFile(target);
    res.writeHead(file ? 200 : 404, { 'Content-Type': TYPES[path.extname(target)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end('dist/ is missing: run npm run build');
  }
});

if (DEV) {
  await build();
  let timer = null;
  const rebuild = () => { clearTimeout(timer); timer = setTimeout(() => build().catch(e => console.error(e.message)), 120); };
  for (const dir of ['site', 'public', 'data']) watch(path.join(ROOT, dir), { recursive: true }, rebuild);
}
const HOST = process.env.HOST; // e.g. a Tailscale IP, to open it from a phone
server.listen(PORT, HOST, () => console.log(`→ http://${HOST || "localhost"}:${PORT}${DEV ? "  (rebuilding on change)" : ""}`));
