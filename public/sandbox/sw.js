// Service worker for the live table on the home page. It runs sandbox/ (a real
// Iridium app compiled to WebAssembly) and answers every request under
// /sandbox/ with it, so the table is Iridium itself with no server behind it.
// Built by scripts/sandbox.mjs; started by site/assets/home.js.
const RT = '/sandbox/rt/';
importScripts(RT + 'wasm_exec.js');

let booting = null; // resolves to the manifest of the running build
let running = '';   // that build's module name

const latest = async () => (await fetch(RT + 'manifest.json', { cache: 'no-cache' })).json();

// Requests reuse whatever build is running, starting one if needed.
function boot() {
  return booting ?? start(latest());
}

// The page's 'boot' also checks for a newer deploy, and restarts Iridium on it.
async function refresh() {
  const manifest = await latest();
  return booting && running === manifest.wasm ? booting : start(manifest);
}

function start(manifest) {
  booting = (async () => {
    const m = await manifest;
    running = m.wasm;
    const res = await fetch(RT + m.wasm);
    if (!res.ok) throw new Error(`${m.wasm}: ${res.status}`);
    // Some servers send .gz files with Content-Encoding: gzip, so the browser
    // has already inflated the body
    const inflated = /gzip/.test(res.headers.get('Content-Encoding') || '');
    const body = inflated ? res.body : res.body.pipeThrough(new DecompressionStream('gzip'));
    const wasm = new Response(body, { headers: { 'Content-Type': 'application/wasm' } });
    const go = new Go();
    const { instance } = await WebAssembly.instantiateStreaming(wasm, go.importObject);
    self.irHandle = undefined;
    let exited = false;
    go.run(instance).finally(() => { exited = true; });
    while (!self.irHandle) {
      if (exited) throw new Error('Iridium exited while starting');
      await new Promise(r => setTimeout(r, 1));
    }
    return m;
  })().catch(err => {
    booting = null;
    running = '';
    throw err;
  });
  return booting;
}

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

// The page sends 'boot' when it starts the demo, and 'ping' while it's on
// screen: any message keeps the browser from stopping the worker (and losing state).
self.addEventListener('message', e => {
  if (e.data !== 'boot') return;
  e.waitUntil(refresh().then(
    m => e.source?.postMessage({ type: 'iridium-ready', iridium: m.iridium }),
    err => e.source?.postMessage({ type: 'iridium-error', message: err.message }),
  ));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin || !url.pathname.startsWith('/sandbox/')) return;
  if (url.pathname.startsWith(RT) || url.pathname === '/sandbox/sw.js') return;
  e.respondWith(handle(e));
});

async function handle(e) {
  const req = e.request;
  const t0 = performance.now();
  try {
    await boot();
  } catch (err) {
    return new Response(`Iridium failed to start: ${err.message}`, { status: 503, headers: { 'Content-Type': 'text/plain' } });
  }
  const body = req.method === 'GET' || req.method === 'HEAD' ? null : new Uint8Array(await req.arrayBuffer());
  const r = await self.irHandle(req.method, req.url, [...req.headers], body);
  const sse = r.headers.some(([k, v]) => k.toLowerCase() === 'content-type' && v.includes('text/event-stream'));
  const trigger = r.headers.find(([k]) => k.toLowerCase() === 'hx-trigger')?.[1] ?? '';
  e.waitUntil(report(req, r.status, performance.now() - t0, sse, trigger));
  return new Response([101, 204, 205, 304].includes(r.status) ? null : r.body, { status: r.status, headers: r.headers });
}

// tell the home page which requests the table made, for its request log
async function report(req, status, ms, stream, trigger) {
  const url = new URL(req.url);
  const msg = {
    type: 'iridium-request',
    method: req.method,
    path: url.pathname + url.search,
    status,
    ms: Math.max(1, Math.round(ms)),
    stream, // an event stream (SSE) stays open after its first bytes
    trigger, // the response's HX-Trigger header: the events the server sent
  };
  for (const c of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) c.postMessage(msg);
}
