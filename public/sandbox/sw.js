// Service worker for the live table on the home page. It runs sandbox/ (a real
// Iridium app compiled to WebAssembly) and answers every request under
// /sandbox/ with it, so the table is Iridium itself with no server behind it.
// Built by scripts/sandbox.mjs; started by site/assets/home.js.
// The work is done by the Iridium WASM plugin's worker.js.
importScripts('/sandbox/rt/wasm_exec.js', '/sandbox/rt/build.js', '/sandbox/rt/worker.js');

iridium({
  paths: ['/sandbox'],
  runtime: '/sandbox/rt/',
  // tell the page which requests the app answered, for its request log
  async answered({ request, status, headers, ms }) {
    const url = new URL(request.url);
    const msg = {
      type: 'iridium-request',
      method: request.method,
      path: url.pathname + url.search,
      status,
      ms: Math.max(1, Math.round(ms)),
      stream: (headers.get('Content-Type') ?? '').includes('text/event-stream'), // stays open after its first bytes
      trigger: headers.get('HX-Trigger') ?? '', // the events the server sent
    };
    for (const c of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) c.postMessage(msg);
  },
});
