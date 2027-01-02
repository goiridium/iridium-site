// Runs a Go app built with iridium-wasm inside a service worker. Your sw.js
// imports it after wasm_exec.js and build.js, then calls
//
//   iridium({ paths: ['/admin'] });
//
// build.js names the app's .wasm file, so each new build is a new worker to
// the browser. It loads the app while it installs, and the one before it goes
// on answering until then.
//
// Options:
//   paths     the paths your app answers, and everything below them
//   runtime   the folder build.js and the .wasm file are in ('/runtime/')
//   host      paths below yours that the static host serves all the same
//   maxBody   the largest request body in bytes; a larger one gets a 413
//   ready     returns what to add to the 'iridium-ready' message
//   answered  called after each response, with { event, request, status, headers, ms }
//
// It returns { boot }, which resolves once the app runs, for a worker that
// calls JavaScript functions of the app's own.
//
// Pages get these messages (start.js handles them for you):
//   iridium-progress  { phase: 'download' | 'starting', loaded, total }
//   iridium-ready     { ...IRIDIUM_BUILD }, the answer to a page's 'boot'
//   iridium-error     { message }
//   iridium-exit      the app stopped; the next request starts it again
self.iridium = ({ paths, runtime = '/runtime/', host = [], maxBody = Infinity, ready = () => ({}), answered }) => {
  const RUNTIME = runtime;
  const BUILD = self.IRIDIUM_BUILD; // { wasm, size }, from build.js
  // What the static host always serves, even when the app answers '/', and what
  // the app always answers: the assets it registers.
  const HOST = [self.location.pathname, RUNTIME, '/static/assets/', ...host];
  const APP = [...paths.map(p => p.replace(/\/+$/, '')), '/static/registered'];
  const COOKIES = new Request(RUNTIME + 'cookies.json');

  // The session, kept so it outlives the browser stopping this worker.
  let saving = Promise.resolve();
  const store = () => caches.open('iridium-wasm');
  self.irSaveCookies = state => {
    saving = saving.then(async () => (await store()).put(COOKIES, new Response(state))).catch(() => {});
  };
  const savedCookies = async () => {
    try {
      return await (await (await store()).match(COOKIES))?.text() ?? '';
    } catch {
      return '';
    }
  };

  const tell = async message => {
    for (const c of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) c.postMessage(message);
  };

  let booting = null;
  const boot = () => booting ??= start().catch(err => { booting = null; throw err; });

  async function start() {
    let res = await fetch(RUNTIME + BUILD.wasm);
    // The browser may have kept a 404 from before the file was deployed.
    if (res.status === 404) res = await fetch(RUNTIME + BUILD.wasm, { cache: 'reload' });
    if (!res.ok) throw Object.assign(new Error(`${BUILD.wasm}: ${res.status}`), { status: res.status });
    const go = new Go();
    const wasm = new Response(await inflate(res.body), { headers: { 'Content-Type': 'application/wasm' } });
    const { instance } = await WebAssembly.instantiateStreaming(wasm, go.importObject);
    self.irCookieState = await savedCookies();
    await new Promise((resolve, fail) => {
      let started = false;
      self.irReady = () => { started = true; resolve(); };
      go.run(instance).then(() => {
        booting = null; // start again on the next request
        if (started) tell({ type: 'iridium-exit' });
        fail(new Error('the app exited; its log is in the console'));
      }, fail);
    });
  }

  // Some hosts send a .gz file with Content-Encoding: gzip, and the browser has
  // inflated it by now. So look at the bytes: gzip starts with 1f 8b.
  async function inflate(body) {
    const reader = body.getReader();
    let head = new Uint8Array(0);
    while (head.length < 2) {
      const { done, value } = await reader.read();
      if (done) throw new Error(`${BUILD.wasm} is empty`);
      const joined = new Uint8Array(head.length + value.length);
      joined.set(head);
      joined.set(value, head.length);
      head = joined;
    }
    const gzipped = head[0] === 0x1f && head[1] === 0x8b;
    let got = head.length, told = -Infinity;
    const progress = phase => {
      if (phase === 'download' && (!gzipped || performance.now() - told < 100)) return;
      told = performance.now();
      tell({ type: 'iridium-progress', phase, loaded: gzipped ? got : BUILD.size, total: BUILD.size });
    };
    const rest = new ReadableStream({
      start(c) { c.enqueue(head); progress('download'); },
      async pull(c) {
        const { done, value } = await reader.read();
        if (done) {
          progress('starting');
          return c.close();
        }
        got += value.length;
        progress('download');
        c.enqueue(value);
      },
      cancel: reason => reader.cancel(reason),
    });
    return gzipped ? rest.pipeThrough(new DecompressionStream('gzip')) : rest;
  }

  self.addEventListener('install', e => e.waitUntil(boot().then(() => {
    // The browser waits for the old worker's open streams before it switches.
    self.registration.active?.postMessage('iridium-end-streams');
    return self.skipWaiting();
  }, async err => {
    await tell({ type: 'iridium-error', message: err.message });
    throw err;
  })));
  self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
  // Any other message, such as client.js's, just keeps this worker running.
  self.addEventListener('message', e => {
    if (e.data === 'iridium-end-streams') self.irEndStreams?.();
    if (e.data === 'boot') {
      e.waitUntil(boot().then(
        () => e.source?.postMessage({ type: 'iridium-ready', ...BUILD, ...ready() }),
        err => e.source?.postMessage({ type: 'iridium-error', message: err.message }),
      ));
    }
  });

  self.addEventListener('fetch', e => {
    const { origin, pathname } = new URL(e.request.url);
    if (origin !== location.origin) return;
    if (HOST.some(p => pathname.startsWith(p)) || !APP.some(p => pathname === p || pathname.startsWith(p + '/'))) return;
    const t0 = performance.now();
    const answering = answer(e.request);
    e.respondWith(answering);
    e.waitUntil(answering.then(async ({ status, headers }) => {
      const ms = performance.now() - t0;
      // Keeps the worker up until a cookie this request set is stored.
      await Promise.all([saving, answered?.({ event: e, request: e.request, status, headers, ms })]);
    }));
  });

  async function answer(req) {
    try {
      await boot();
      const body = req.method === 'GET' || req.method === 'HEAD' ? null : new Uint8Array(await req.arrayBuffer());
      if (body?.length > maxBody) return new Response('The request is too large.', { status: 413 });
      const res = await self.irHandle(req.method, req.url, [...req.headers], body);
      const headers = new Headers(res.headers);
      // A made-up response has no URL for a relative Location to start from.
      if ([301, 302, 303, 307, 308].includes(res.status) && headers.has('Location')) {
        return Response.redirect(new URL(headers.get('Location'), req.url), res.status);
      }
      const empty = req.method === 'HEAD' || [204, 205, 304].includes(res.status);
      return new Response(empty ? null : res.body, { status: res.status, headers });
    } catch (err) {
      const headers = { 'Content-Type': 'text/plain; charset=utf-8' };
      if (err.status === 404) {
        // A newer build has replaced this one's file: fetch its worker.
        self.registration.update().catch(() => {});
        headers.Refresh = '3';
        return new Response('Updating to a new version…', { status: 503, headers });
      }
      return new Response(`The app failed to answer: ${err.message}`, { status: 500, headers });
    }
  }
  return { boot };
};
