// Service worker for the playground (/playground). It runs playground/ (Yaegi
// plus a precompiled Iridium, compiled to WebAssembly) and answers every
// request under /playground/ with it. The page sends the visitor's code with
// a 'run' message ({form, table}); the pages it builds are what the iframe shows.
// Built by scripts/playground.mjs; started by site/assets/playground.js.
// The work is done by the Iridium WASM plugin's worker.js.
importScripts('/playground/rt/wasm_exec.js', '/playground/rt/build.js', '/playground/rt/worker.js');

const app = iridium({
  paths: ['/playground'],
  runtime: '/playground/rt/',
  async answered({ request, status, ms }) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/playground/_')) return;
    const msg = { type: 'iridium-request', method: request.method, path: url.pathname + url.search, status, ms: Math.max(1, Math.round(ms)) };
    for (const c of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) c.postMessage(msg);
  },
});

self.addEventListener('message', e => {
  if (e.data?.type !== 'run') return;
  // id lets the page match the answer to the run it asked for
  const reply = msg => e.source?.postMessage({ type: 'iridium-ran', id: e.data.id, ...msg });
  e.waitUntil(app.boot().then(() => self.irRun(e.data.code)).then(reply, err => reply({ ok: false, error: err.message })));
});
