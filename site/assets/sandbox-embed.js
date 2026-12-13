// Live Iridium pages inside blog posts. A post places
//   <div class="sb-embed" data-path="/sandbox/import" data-label="import hosts"></div>
// and this turns it into a frame that runs the sandbox app (sandbox/, compiled
// to WebAssembly) in a service worker (public/sandbox/sw.js), with a log of the
// requests the page makes. Same machinery as the home page's live table.
//
// With data-events, a second log lists the events the server sends in each
// response's HX-Trigger header, names what on the page listens for each one,
// and outlines that listener in the frame. Listeners declared with an
// hx-trigger attribute are found on their own; data-events names the ones an
// attribute can't show, as {"event": {"label": "…", "selector": "…"}}.
(() => {
  const embeds = document.querySelectorAll('.sb-embed[data-path]');
  if (!embeds.length) return;
  const html = document.documentElement;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let booted = null, worker = null;
  const logs = new Set();
  function activated(w) {
    return new Promise(res => {
      if (w.state === 'activated') return res(w);
      w.addEventListener('statechange', () => { if (w.state === 'activated') res(w); });
    });
  }
  // One worker for every embed on the page.
  function boot() {
    return booted ??= (async () => {
      if (!('serviceWorker' in navigator)) throw new Error('This browser has no service workers, which the demo needs.');
      navigator.serviceWorker.addEventListener('message', e => { if (e.data?.type === 'iridium-request') logs.forEach(f => f(e.data)); });
      navigator.serviceWorker.startMessages();
      const reg = await navigator.serviceWorker.register('/sandbox/sw.js', { scope: '/sandbox/' });
      const pending = reg.installing ?? reg.waiting;
      worker = pending ? await activated(pending) : reg.active;
      await new Promise((resolve, reject) => {
        const t = setTimeout(() => reject(new Error('Iridium took too long to start.')), 90000);
        const on = e => {
          if (e.data?.type !== 'iridium-ready' && e.data?.type !== 'iridium-error') return;
          clearTimeout(t);
          navigator.serviceWorker.removeEventListener('message', on);
          e.data.type === 'iridium-error' ? reject(new Error(e.data.message)) : resolve();
        };
        navigator.serviceWorker.addEventListener('message', on);
        worker.postMessage('boot');
      });
      // the browser stops an idle worker after ~30s, which would restart Iridium
      setInterval(() => { if (document.visibilityState === 'visible') worker?.postMessage('ping'); }, 20000);
    })().catch(e => { booted = null; throw e; });
  }

  // Iridium keeps its light/dark choice in localStorage "theme"; follow the site's.
  const theme = () => (html.dataset.theme === 'light' ? 'light' : 'dark');
  const frames = [];
  function sync() {
    try { localStorage.setItem('theme', theme()); } catch (e) { /* private mode */ }
    for (const frame of frames) {
      try {
        const dm = frame.contentWindow?.Alpine?.store('darkMode');
        if (dm && dm.on !== (theme() === 'dark')) dm.toggle();
      } catch (e) { /* not loaded yet */ }
    }
  }
  document.addEventListener('iridium:theme', sync);

  let size = '';
  fetch('/sandbox/rt/manifest.json').then(r => r.json()).then(m => {
    if (!m.size) return;
    size = (m.size / 1048576).toFixed(1) + ' MB';
    document.querySelectorAll('.sb-size').forEach(el => { el.textContent = size; });
  }).catch(() => {});

  // HX-Trigger is a comma-separated list of names or a JSON object keyed by name.
  const eventNames = header => {
    if (!header) return [];
    try {
      const o = JSON.parse(header);
      return typeof o === 'string' ? [o] : Object.keys(o);
    } catch (e) {
      return header.split(',').map(s => s.trim()).filter(Boolean);
    }
  };

  function watchEvents(el, frame, hints) {
    const list = el.querySelector('.sb-events ol'), count = el.querySelector('[data-en]');
    let n = 0;
    const doc = () => frame.contentDocument;
    // What listens for an event: an element whose hx-trigger names it, or the hint.
    function listener(name) {
      const D = doc();
      const byAttr = () => [...D.querySelectorAll('[hx-trigger]')]
        .filter(node => node.getAttribute('hx-trigger').split(/[\s,]+/).includes(name));
      const found = D ? byAttr() : [];
      if (found.length) {
        const node = found[0];
        return { label: `hx-trigger="${node.getAttribute('hx-trigger')}"`, kind: 'htmx', find: byAttr };
      }
      const hint = hints[name];
      if (hint) return { label: hint.label, kind: hint.kind || 'hidden', hidden: true, find: () => (D ? [...D.querySelectorAll(hint.selector)] : []) };
      return { label: 'nothing on the page', kind: '', find: () => [] };
    }
    // Outline the listener in the frame, then again after it has reloaded itself.
    function flash(find) {
      const D = doc();
      if (!D) return;
      if (!D.getElementById('sb-flash-style')) {
        const style = D.createElement('style');
        style.id = 'sb-flash-style';
        style.textContent = '.sb-flash { outline: 2px solid #f59e0b !important; outline-offset: 3px; border-radius: 6px; animation: sb-flash 1.6s ease-out forwards; } @keyframes sb-flash { 0%, 50% { outline-color: #f59e0b; } 100% { outline-color: transparent; } }';
        D.head.append(style);
      }
      const mark = () => find().forEach(node => {
        node.classList.remove('sb-flash');
        void node.offsetWidth;
        node.classList.add('sb-flash');
        setTimeout(() => node.classList.remove('sb-flash'), 1700);
      });
      mark();
      setTimeout(mark, 400);
    }
    logs.add(r => {
      if (frame.hidden) return;
      const names = eventNames(r.trigger);
      if (!names.length) return;
      list.querySelector('.sb-hint')?.remove();
      const from = r.method + ' ' + r.path.replace(/^\/sandbox/, '').replace(/\?.*$/, '');
      for (const name of names) {
        const l = listener(name);
        const li = document.createElement('li');
        li.className = 'ev' + (l.hidden ? ' sb-hidden' : '');
        li.title = 'Sent by ' + from;
        li.innerHTML = `<span class="k">event</span><span class="v"><b class="sb-ev">${esc(name)}</b> → ${esc(l.label)}</span><span class="ms">${esc(l.kind)}</span>`;
        list.append(li);
        flash(l.find);
      }
      while (list.children.length > 40) list.firstChild.remove();
      count.textContent = (n += names.length);
    });
  }

  embeds.forEach(el => {
    const path = el.dataset.path, label = el.dataset.label || path.split('/').pop();
    el.innerHTML = `<div class="browser try-browser">
  <div class="browser-h"><span class="who">${esc(label)}</span><span class="url">service worker · ${esc(path)}</span><span class="st idle" data-st>not started</span></div>
  <div class="try-stage">
    <div class="try-poster">
      <button class="btn primary" type="button">Start the live page</button>
      <p>Runs Iridium in your browser. A <span class="sb-size">${size || '6 MB'}</span> download.</p>
      <p class="try-err" hidden></p>
    </div>
    <iframe title="Live Iridium page: ${esc(label)}" hidden></iframe>
  </div>
</div>
${el.dataset.events ? '<div class="sb-logs"><div class="live-log try-log sb-events" aria-live="off"><div class="live-log-h"><span>events the server sent</span><span data-en>0</span></div><ol><li class="sb-hint"><span class="v">Start the page, then press Load sample or edit a host.</span></li></ol></div>' : ''}
<div class="live-log try-log sb-log" aria-live="off"><div class="live-log-h"><span>requests Iridium made</span><span data-n>0</span></div><ol></ol></div>${el.dataset.events ? '</div>' : ''}`;
    const start = el.querySelector('button'), poster = el.querySelector('.try-poster'), err = el.querySelector('.try-err');
    const frame = el.querySelector('iframe'), st = el.querySelector('[data-st]');
    const lines = el.querySelector('.sb-log ol'), count = el.querySelector('[data-n]');
    frames.push(frame);
    const setState = (text, cls) => { st.textContent = text; st.className = 'st ' + (cls || ''); };

    let n = 0;
    logs.add(r => {
      if (frame.hidden) return;
      const p = r.path.replace(/^\/sandbox/, '').replace(/([?&])(_iridium_state|feid)=[^&]*/g, '$1$2=…');
      const li = document.createElement('li');
      li.className = r.stream ? 'sse' : r.method === 'GET' ? 'get' : 'ev';
      li.innerHTML = `<span class="k">${r.method}</span><span class="v" title="${esc(p)}">${esc(p)}</span><span class="ms">${r.stream ? 'stream' : r.status + ' · ' + r.ms + 'ms'}</span>`;
      lines.append(li);
      while (lines.children.length > 40) lines.firstChild.remove();
      count.textContent = ++n;
    });

    if (el.dataset.events) watchEvents(el, frame, JSON.parse(el.dataset.events));

    // Size the frame to the page inside it, so nothing scrolls twice.
    function fit() {
      const D = frame.contentDocument, content = D && D.getElementById('content');
      if (!content) return;
      const apply = () => { frame.style.height = Math.max(420, Math.ceil(content.getBoundingClientRect().bottom) + 24) + 'px'; };
      new ResizeObserver(apply).observe(content.firstElementChild || content);
      apply();
    }

    start.addEventListener('click', async () => {
      start.disabled = true; err.hidden = true;
      start.textContent = 'Starting Iridium…'; setState('downloading', 'busy');
      try {
        await boot();
        sync();
        setState('loading page', 'busy');
        frame.addEventListener('load', () => { sync(); fit(); setState('running in your browser'); }, { once: true });
        frame.src = path;
        frame.hidden = false; poster.hidden = true;
      } catch (e) {
        start.disabled = false; start.textContent = 'Try again';
        err.textContent = e.message; err.hidden = false; setState('failed', 'err');
      }
    });
  });
})();
