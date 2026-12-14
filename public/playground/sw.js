// Service worker for the playground (/playground). It runs playground/ (Yaegi
// plus a precompiled Iridium, compiled to WebAssembly) and answers every
// request under /playground/ with it. The page sends the visitor's code with
// a 'run' message ({form, table}); the pages it builds are what the iframe shows.
// Built by scripts/playground.mjs; started by site/assets/playground.js.
const RT = '/playground/rt/';
importScripts(RT + 'wasm_exec.js');

let booting = null; // resolves to the manifest of the running build
let running = '';

const latest = async () => (await fetch(RT + 'manifest.json', { cache: 'no-cache' })).json();
const boot = () => booting ?? start(latest());
async function refresh() {
  const manifest = await latest();
  return booting && running === manifest.wasm ? booting : start(manifest);
}

async function tell(msg) {
  for (const c of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) c.postMessage(msg);
}

function start(manifest) {
  booting = (async () => {
    const m = await manifest;
    running = m.wasm;
    const res = await fetch(RT + m.wasm);
    if (!res.ok) throw new Error(`${m.wasm}: ${res.status}`);
    // count the bytes as they arrive, so the page can show the download
    let got = 0, last = 0;
    const count = new TransformStream({
      transform(chunk, ctl) {
        got += chunk.byteLength;
        if (got - last > 262144 || got === m.size) { last = got; tell({ type: 'iridium-progress', got, total: m.size }); }
        ctl.enqueue(chunk);
      },
    });
    // some servers send .gz with Content-Encoding: gzip, so it arrives inflated
    const inflated = /gzip/.test(res.headers.get('Content-Encoding') || '');
    const body = inflated ? res.body.pipeThrough(count) : res.body.pipeThrough(count).pipeThrough(new DecompressionStream('gzip'));
    const go = new Go();
    const { instance } = await WebAssembly.instantiateStreaming(new Response(body, { headers: { 'Content-Type': 'application/wasm' } }), go.importObject);
    self.irHandle = self.irRun = undefined;
    let exited = false;
    go.run(instance).finally(() => { exited = true; tell({ type: 'iridium-exit' }); });
    while (!self.irHandle) {
      if (exited) throw new Error('Iridium exited while starting');
      await new Promise(r => setTimeout(r, 1));
    }
    return m;
  })().catch(err => { booting = null; running = ''; throw err; });
  return booting;
}

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('message', e => {
  const reply = msg => e.source?.postMessage(msg);
  if (e.data === 'boot') {
    e.waitUntil(refresh().then(
      m => reply({ type: 'iridium-ready', iridium: m.iridium, size: m.size }),
      err => reply({ type: 'iridium-error', message: err.message }),
    ));
  } else if (e.data?.type === 'run') {
    // id lets the page match the answer to the run it asked for
    e.waitUntil(boot().then(() => self.irRun(e.data.code)).then(
      r => reply({ type: 'iridium-ran', id: e.data.id, ...r }),
      err => reply({ type: 'iridium-ran', id: e.data.id, ok: false, error: err.message }),
    ));
  }
  // anything else ('ping') just keeps the worker alive
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin || !url.pathname.startsWith('/playground/')) return;
  if (url.pathname.startsWith(RT) || url.pathname === '/playground/sw.js') return;
  e.respondWith(handle(e));
});

async function handle(e) {
  const req = e.request, t0 = performance.now();
  try {
    await boot();
  } catch (err) {
    return new Response(`Iridium failed to start: ${err.message}`, { status: 503, headers: { 'Content-Type': 'text/plain' } });
  }
  const body = req.method === 'GET' || req.method === 'HEAD' ? null : new Uint8Array(await req.arrayBuffer());
  const r = await self.irHandle(req.method, req.url, [...req.headers], body);
  const url = new URL(req.url);
  if (!url.pathname.startsWith('/playground/_')) {
    const ms = Math.max(1, Math.round(performance.now() - t0));
    e.waitUntil(tell({ type: 'iridium-request', method: req.method, path: url.pathname + url.search, status: r.status, ms }));
  }
  return new Response([101, 204, 205, 304].includes(r.status) ? null : r.body, { status: r.status, headers: r.headers });
}
