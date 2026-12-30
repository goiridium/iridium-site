// /playground. Plays the build in playground-steps.js: each step's code is typed
// into the editor and run by the real Iridium (Yaegi + Iridium compiled to
// WebAssembly, in public/playground/sw.js), and the pages it builds appear in
// the frame. Then the editor is the visitor's: edits rebuild the pages, the
// "Try" buttons type in a change the same way the build did, and completions
// come from Iridium's own types (public/playground/rt/completions.json).
(() => {
  'use strict';
  const { STEPS, TRIES } = window.PG;
  const $ = s => document.querySelector(s);
  const html = document.documentElement;
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const CANCEL = { cancelled: true };
  // live: Iridium in a service worker builds every version (/playground).
  // replay: the landing page. The same build plays from a recording of the
  // live one (public/playground-replay, written by npm run playground:record),
  // with no WebAssembly, until the visitor asks for the live editor.
  // record: live, saving what the panel shows at each point of the build.
  const host = document.querySelector('[data-pg-mode]');
  let MODE = new URLSearchParams(location.search).has('record') ? 'record' : host?.dataset.pgMode || 'live';
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  /* ---------------- Go highlighter (as on the home page) ---------------- */
  const KW = new Set(['func', 'return', 'if', 'else', 'bool', 'string', 'error', 'map', 'var', 'nil', 'true', 'false', 'range', 'for', 'type', 'struct', 'int', 'package', 'import', 'const', 'switch', 'case', 'default']);
  const TY = new Set(['Customer', 'CustomerForm', 'CustomerTable', 'Field', 'FormSubmit', 'TableCell', 'Column', 'Table', 'TableRowAction', 'Pair', 'Time', 'IDriver', 'Icon']);
  function hl(src) {
    const re = /("(?:[^"\\]|\\.)*"?)|(\/\/.*$)|([A-Za-z_]\w*)|(\s+)|([^\sA-Za-z_"]+)/g;
    let out = '', m;
    while ((m = re.exec(src))) {
      if (m[1]) out += `<span class="s">${esc(m[1])}</span>`;
      else if (m[2]) out += `<span class="c">${esc(m[2])}</span>`;
      else if (m[3]) {
        const w = m[3], next = src[re.lastIndex];
        if (KW.has(w)) out += `<span class="k">${w}</span>`;
        else if (TY.has(w)) out += `<span class="t">${w}</span>`;
        else if (next === '(' || next === '[') out += `<span class="f">${w}</span>`;
        else out += w;
      } else out += esc(m[0]);
    }
    return out;
  }

  const editor = $('#pgEditor'), hlEl = $('#pgHl'), ta = $('#pgTa'), gutter = $('#pgGutter'), term = $('#pgTerm');
  // iOS zooms the page in when you focus a field set under 16px, and the
  // editor is 11.5px on phones. While you're in the editor, cap the scale so
  // it doesn't (Safari still lets you pinch-zoom); put it back when you leave.
  const vp = document.querySelector('meta[name="viewport"]');
  if (vp && (/iP(hone|od|ad)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))) {
    const base = vp.content;
    addEventListener('touchstart', e => { if (e.target.closest?.('#pg')) vp.content = base + ', maximum-scale=1'; }, { passive: true, capture: true });
    ta.addEventListener('blur', () => { vp.content = base; });
  }
  const frame = $('#pgFrame'), stage = frame.closest('.pg-stage'), boot = $('#pgBoot'), stepsEl = $('#pgSteps'), modeEl = $('#pgMode');
  const status = h => { $('#pgStatus').innerHTML = h; };
  const progress = p => { $('#pgProg').style.width = p * 100 + '%'; };

  /* ---------------- the editor: two files, one shown ---------------- */
  const NAMES = { form: 'customer_form.go', table: 'customer_table.go' };
  const PAGES = { form: '/playground/customers/create', table: '/playground/customers' };
  const files = { form: '', table: '' };
  let cur = 'form';
  let text = '';
  let marks = new Map(); // line index -> 'add' | 'err'
  function paint(caret) {
    const lines = text.split('\n');
    hlEl.innerHTML = lines.map((l, i) => {
      const h = caret && caret.line === i ? hl(l.slice(0, caret.col)) + '<span class="caret"></span>' + hl(l.slice(caret.col)) : hl(l);
      const m = marks.get(i);
      return `<span class="ln${m ? ' ' + m : ''}${caret && caret.line === i ? ' hl' : ''}">${h}</span>`;
    }).join('');
    gutter.innerHTML = lines.map((_, i) => `<span${marks.get(i) === 'err' ? ' class="err"' : ''}>${i + 1}</span>`).join('');
    if (ta.value !== text) ta.value = text;
  }
  const tabBtns = [...$('#pgFiles').children];
  // show another file; its page too, unless told not to
  function show(f, page = true) {
    if (f === cur) return;
    files[cur] = text;
    cur = f; text = files[f]; marks = new Map();
    tabBtns.forEach(b => b.setAttribute('aria-selected', b.dataset.file === f));
    acClose(); paint(); editor.scrollTop = 0;
    if (errAt?.file === f) { marks.set(errAt.line - 1, 'err'); paint(); }
    if (page && built) load(PAGES[f]);
  }
  tabBtns.forEach(b => b.addEventListener('click', () => { show(b.dataset.file); if (!playing) refreshTries(); }));
  const both = () => ({ ...files, [cur]: text });

  // keep line i in view, scrolling the editor only, never the page
  function follow(i) {
    const ln = hlEl.children[i];
    if (!ln) return;
    const pad = parseFloat(getComputedStyle(editor).paddingBottom) || 0;
    const e = editor.getBoundingClientRect(), r = ln.getBoundingClientRect();
    if (r.bottom > e.bottom - pad) editor.scrollTop += r.bottom - (e.bottom - pad) + 8;
    else if (r.top < e.top) editor.scrollTop -= e.top - r.top + 8;
  }
  // the terminal sits over the bottom of the editor, so the code gets room to scroll past it
  function termShow(h) {
    term.innerHTML = h || ''; term.hidden = !h;
    editor.style.paddingBottom = h ? term.offsetHeight + 16 + 'px' : '';
  }

  /* ---------------- cancellable timing (as the hero's) ---------------- */
  // The build holds still while the playground is off screen: someone reading
  // further down shouldn't have it change the page under them.
  const pgEl = $('#pg');
  const held = () => {
    if (MODE === 'record') return false;
    const r = pgEl.getBoundingClientRect();
    return r.bottom <= 0 || r.top >= innerHeight;
  };
  let gen = 0;
  function mk(instant = REDUCED) {
    const id = ++gen;
    const wait = ms => new Promise((res, rej) => {
      if (id !== gen) return rej(CANCEL);
      if (instant) return res();
      const go = () => {
        if (id !== gen) return rej(CANCEL);
        if (held()) return setTimeout(go, 250);
        res();
      };
      setTimeout(go, ms);
    });
    return { id, instant, wait, live: () => id === gen };
  }

  /* ---------------- typing from one version to the next ---------------- */
  // line diff (LCS), as a list of keep / del / ins in order
  function diff(a, b) {
    const n = a.length, m = b.length, L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const ops = [];
    let i = 0, j = 0;
    while (i < n || j < m) {
      if (i < n && j < m && a[i] === b[j]) { ops.push({ t: 'keep' }); i++; j++; }
      else if (j < m && (i >= n || L[i][j + 1] >= L[i + 1][j])) ops.push({ t: 'ins', line: b[j++] });
      else { ops.push({ t: 'del', line: a[i++] }); }
    }
    return ops;
  }
  const lead = s => s.length - s.trimStart().length;
  const similar = (a, b) => { let p = 0; while (p < a.length && p < b.length && a[p] === b[p]) p++; return p - lead(a) >= Math.min(a.trim().length, b.trim().length) * 0.4; };

  async function transition(to, c) {
    marks = new Map();
    if (c.instant) { text = to; paint(); return; }
    const cur = text.split('\n'), ops = diff(cur, to.split('\n'));
    let k = 0;
    const set = () => { text = cur.join('\n'); };
    for (let o = 0; o < ops.length;) {
      if (ops[o].t === 'keep') { k++; o++; continue; }
      const dels = [], inss = [];
      while (o < ops.length && ops[o].t !== 'keep') (ops[o].t === 'del' ? dels : inss).push(ops[o++].line);
      // a changed line is edited in place; the rest are removed, then typed in
      let d = 0;
      for (; d < Math.min(dels.length, inss.length) && similar(dels[d], inss[d]); d++) {
        const a = dels[d], b = inss[d];
        let p = 0; while (p < a.length && p < b.length && a[p] === b[p]) p++;
        let s = 0; while (s < a.length - p && s < b.length - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s++;
        for (let x = a.length - s; x > p; x -= 2) { cur[k] = a.slice(0, Math.max(p, x - 2)) + a.slice(a.length - s); set(); paint({ line: k, col: Math.max(p, x - 2) }); follow(k); await c.wait(16); }
        const mid = b.slice(p, b.length - s), step = Math.max(1, Math.ceil(mid.length / 14));
        for (let x = 0; x <= mid.length; x += step) { cur[k] = b.slice(0, p) + mid.slice(0, x) + b.slice(b.length - s); set(); paint({ line: k, col: p + x }); await c.wait(16); }
        cur[k] = b; set(); marks.set(k, 'add'); paint(); k++;
        await c.wait(90);
      }
      for (let x = d; x < dels.length; x++) { cur.splice(k, 1); set(); paint(); await c.wait(60); }
      for (let x = d; x < inss.length; x++) {
        const b = inss[x], from = lead(b), step = Math.max(1, Math.ceil((b.length - from) / 16));
        cur.splice(k, 0, b.slice(0, from)); set(); follow(k);
        for (let y = from; y <= b.length; y += step) { cur[k] = b.slice(0, y); set(); paint({ line: k, col: y }); await c.wait(16); }
        cur[k] = b; set(); marks.set(k, 'add'); paint(); follow(k); k++;
        await c.wait(110);
      }
    }
    text = to; paint();
  }

  /* ---------------- the worker ---------------- */
  let worker = null, ready = null, runId = 0;
  const pending = new Map();
  const bar = $('#pgBootBar'), bootMsg = $('#pgBootMsg');
  const mb = n => (n / 1048576).toFixed(1);
  navigator.serviceWorker?.addEventListener('message', e => {
    const m = e.data || {};
    if (m.type === 'iridium-progress') {
      dispatchEvent(new CustomEvent('pg-progress', { detail: { got: m.got, total: m.total } }));
      bar.style.width = Math.min(100, m.got / m.total * 100) + '%';
      bootMsg.textContent = m.got >= m.total ? 'Compiling Iridium…' : `Downloading Iridium · ${mb(m.got)} / ${mb(m.total)} MB`;
    } else if (m.type === 'iridium-ran') {
      pending.get(m.id)?.(m); pending.delete(m.id);
    } else if (m.type === 'iridium-request') {
      net(m);
      if (m.method === 'POST' && m.status < 400) setTimeout(showGot, 30);
    } else if (m.type === 'iridium-exit') {
      fail('Iridium stopped. Reload the page to start it again.');
    }
  });
  navigator.serviceWorker?.startMessages();
  function activated(w) {
    return new Promise(res => {
      if (w.state === 'activated') return res(w);
      w.addEventListener('statechange', () => { if (w.state === 'activated') res(w); });
    });
  }
  function start() {
    return ready ??= (async () => {
      if (!('serviceWorker' in navigator)) throw new Error('This browser has no service workers, which the playground needs.');
      const reg = await navigator.serviceWorker.register('/playground/sw.js', { scope: '/playground/' });
      const w = reg.installing ?? reg.waiting;
      worker = w ? await activated(w) : reg.active;
      const m = await new Promise((resolve, reject) => {
        const t = setTimeout(() => reject(new Error('Iridium took too long to start.')), 120000);
        const on = e => {
          if (e.data?.type !== 'iridium-ready' && e.data?.type !== 'iridium-error') return;
          clearTimeout(t); navigator.serviceWorker.removeEventListener('message', on);
          e.data.type === 'iridium-error' ? reject(new Error(e.data.message)) : resolve(e.data);
        };
        navigator.serviceWorker.addEventListener('message', on);
        worker.postMessage('boot');
      });
      $('#pgVer').textContent = 'iridium ' + (m.iridium || '');
      // the browser stops an idle worker after ~30s, which would lose the form's state
      setInterval(() => { if (document.visibilityState === 'visible') worker.postMessage('ping'); }, 20000);
      return m;
    })();
  }
  function fail(msg) {
    boot.classList.remove('gone');
    $('#pgErr').textContent = msg; $('#pgErr').hidden = false;
    bootMsg.textContent = 'The playground couldn’t start';
    status('<span style="color:var(--err)">✗</span> ' + esc(msg));
  }
  async function run(code) {
    await start();
    const id = ++runId;
    return new Promise(res => { pending.set(id, res); worker.postMessage({ type: 'run', id, code }); });
  }
  // the browser can be the one to stop: an aborted fetch is no reason to fail
  const frameFetch = (u, o) => frame.contentWindow.fetch(u, o).catch(() => null);

  /* ---------------- building and showing the pages ---------------- */
  let built = '', errAt = null;
  const key = f => f.form + '\0' + f.table;
  // build both files in Iridium; show the page if they build, the error if not
  async function build(fs = both(), page = PAGES[cur]) {
    const t0 = performance.now();
    status('<i class="spin"></i>building…');
    if (MODE === 'replay') return replayBuild(page, t0);
    const r = await run(fs);
    for (const [k, v] of marks) if (v === 'err') marks.delete(k);
    errAt = null;
    if (!r.ok) {
      const name = NAMES[r.file] || 'customers';
      const where = r.line ? `${name}:${r.line}:${r.col}` : name;
      if (r.file && r.line) {
        errAt = { file: r.file, line: r.line };
        if (r.file !== cur) show(r.file, false);
        marks.set(r.line - 1, 'err');
      }
      paint();
      if (errAt) follow(r.line - 1);
      termShow(`<div><span class="p">$</span> go run .</div><div><span class="bad">${where}:</span> ${esc(r.error)}</div><div class="o">the pages on the right are your last version that built</div>`);
      status(`<span style="color:var(--err)">✗</span> doesn't build: ${esc(r.error)}`);
      return false;
    }
    paint();
    built = key(fs);
    await load(page);
    const ms = Math.round(r.interpMs + r.evalMs + r.mountMs), screen = Math.round(performance.now() - t0);
    termShow('');
    status(`✓ interpreted and rendered · <b>${ms} ms</b> in Go, ${screen} ms to the screen`);
    // (less the recorder's own wait for the page to settle)
    if (MODE === 'record' && rec.step >= 0) Object.assign(rec.steps[rec.step], { ms, screen: screen - 500 });
    return true;
  }

  let D = null, lastAt = ''; // the frame's document; where its pointer is
  const CURSOR = '<div id="pg-cursor"><svg viewBox="0 0 18 18" width="18" height="18"><path d="M2 1.5 15.5 9l-6 1.2L6.6 16z" fill="#fff" stroke="#14171c" stroke-width="1.3" stroke-linejoin="round"/></svg></div>';
  function load(path = PAGES[cur]) {
    $('#pgRoute').textContent = path.replace('/playground/', '');
    stage.scrollTop = 0;
    if (MODE === 'replay') return replayLoad(path);
    return new Promise(res => {
      frame.addEventListener('load', async () => {
        D = frame.contentDocument;
        sync();
        // a pointer for the build to click with
        D.body.insertAdjacentHTML('beforeend', CURSOR);
        if (lastAt) F('#pg-cursor').style.transform = lastAt;
        fit();
        boot.classList.add('gone');
        if (MODE === 'record') { await sleep(500); recPush('load', path); }
        res();
      }, { once: true });
      // laid out at desktop width from the start: Iridium picks its sidebar
      // layout when the page loads
      const w = stage.clientWidth;
      if (w) { const vw = panelW(w); frame.style.width = vw + 'px'; frame.style.transform = vw > w ? `scale(${w / vw})` : ''; }
      frame.src = path;
    });
  }
  // Iridium keeps its light/dark choice in localStorage "theme"; follow the site's.
  const theme = () => (html.dataset.theme === 'light' ? 'light' : 'dark');
  function sync() {
    try { localStorage.setItem('theme', theme()); } catch (e) { /* private mode */ }
    try {
      const dm = frame.contentWindow?.Alpine?.store('darkMode');
      if (dm && dm.on !== (theme() === 'dark')) dm.toggle();
      else if (!dm && D) { D.documentElement.classList.toggle('dark', theme() === 'dark'); D.documentElement.classList.toggle('light', theme() !== 'dark'); }
    } catch (e) { /* not loaded yet */ }
  }
  new MutationObserver(sync).observe(html, { attributes: true, attributeFilter: ['data-theme'] });
  // The panel is laid out at a desktop width at least (Iridium folds its
  // sidebar into a drawer under 768px) and scaled down to the pane when the
  // pane is narrower. It takes the height of its content, and the pane, whose
  // height is fixed, scrolls.
  // On a phone it takes the phone's width instead: scaled down, a desktop
  // layout would be too small to read, and Iridium has a phone layout.
  const DESK = 860, panelW = w => (w < 600 ? w : Math.max(w, DESK));
  let ro = null, fitNow = () => {};
  function fit() {
    const content = D?.getElementById('content');
    if (!content) return;
    fitNow = () => {
      const w = stage.clientWidth, vw = panelW(w), k = w / vw;
      frame.style.width = vw + 'px';
      frame.style.transform = k < 1 ? `scale(${k})` : '';
      const h = Math.max(Math.floor(stage.clientHeight / k), Math.ceil(content.getBoundingClientRect().bottom) + 24);
      frame.style.height = h + 'px';
      frame.parentElement.style.height = Math.floor(h * k) + 'px';
    };
    ro?.disconnect(); ro = new ResizeObserver(() => fitNow()); ro.observe(content); ro.observe(stage); fitNow();
  }

  function net(r) {
    const path = r.path.replace(/([?&])(_iridium_state|feid)=[^&]*/g, '$1$2=…');
    const n = $('#pgNet'), bad = r.status >= 400;
    n.innerHTML = `<span class="m${bad ? ' bad' : ''}">${r.method}</span><span class="p">${esc(path)}</span><span${bad ? ' class="bad"' : ''}>${r.status} · ${r.ms}ms</span>`;
    n.classList.remove('ping'); void n.offsetWidth; n.classList.add('ping');
  }
  let saved = 0;
  async function showGot() {
    try {
      const r = await (await frameFetch('/playground/_last')).json();
      if (!r.ok || r.count === saved) return;
      saved = r.count;
      $('#pgGotSrc').innerHTML = r.go.split('\n').map(hl).join('\n');
      $('#pgGotN').textContent = `${r.count} saved to the slice`;
      const g = $('#pgGot'); g.classList.remove('flash'); void g.offsetWidth; g.classList.add('flash');
    } catch (e) { /* frame between pages */ }
  }

  /* ---------------- clicking around in the real form ---------------- */
  const F = s => D?.querySelector(s);
  async function waitFor(fn, c, ms = 4000) {
    for (let t = 0; t < ms; t += 80) { const v = fn(); if (v) return v; await c.wait(80); }
    return null;
  }
  async function cursorTo(el, c) {
    const cur = F('#pg-cursor');
    if (!el || !cur || c.instant) return;
    const r = el.getBoundingClientRect();
    if (!r.width && !r.height) return; // not on screen: stay put rather than fly to the corner
    cur.classList.add('show');
    // bring it into the pane; not scrollIntoView, which would scroll the page too
    const k = stage.clientWidth / frame.offsetWidth, top = r.top * k, bottom = r.bottom * k;
    if (top < stage.scrollTop) stage.scrollTo({ top: Math.max(0, top - 24), behavior: 'smooth' });
    else if (bottom > stage.scrollTop + stage.clientHeight) stage.scrollTo({ top: bottom - stage.clientHeight + 24, behavior: 'smooth' });
    // animated from script: Iridium's CSS turns transitions off in places
    // (its reduced-motion modes, and the replay's clicks)
    const from = getComputedStyle(cur).transform, to = `translate(${(r.left + Math.min(r.width * .5, 50)).toFixed(1)}px, ${(r.top + r.height * .55).toFixed(1)}px)`;
    lastAt = cur.style.transform = to;
    if (from && from !== 'none') cur.animate([{ transform: from }, { transform: to }], { duration: 600, easing: 'cubic-bezier(.3,.7,.2,1)' });
    await c.wait(680);
  }
  async function click(el, c) {
    if (!el) return;
    await cursorTo(el, c);
    const cur = F('#pg-cursor');
    cur?.querySelector('svg')?.animate([{ transform: 'scale(1)' }, { transform: 'scale(.82)' }, { transform: 'scale(1)' }], { duration: 220 });
    await c.wait(110);
    if (MODE === 'replay') return point(c);
    // as a pointer would: some of Iridium's rows listen for pointerdown first
    const W = D.defaultView;
    el.dispatchEvent(new W.PointerEvent('pointerdown', { bubbles: true }));
    el.click();
    await point(c);
  }
  // a point in a show where the panel may have changed: the recording saves
  // it, the replay puts it back
  async function point(c) {
    if (MODE === 'record') { await sleep(700); recPush('point'); }
    else if (MODE === 'replay') replayNext('point');
  }
  async function typeInto(el, s, c) {
    if (!el) return;
    await click(el, c);
    if (MODE === 'replay' && el.id) el = F('#' + CSS.escape(el.id)) || el; // the replay put the page back
    el.focus({ preventScroll: true }); // a focus in the iframe would scroll the whole page to it
    for (const ch of s) {
      el.value += ch;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      await c.wait(42);
    }
    el.dispatchEvent(new Event('change', { bubbles: true }));
    await point(c);
  }
  const hideCursor = () => F('#pg-cursor')?.classList.remove('show');
  const SHOWS = {
    async customize(c) {
      status('Submitting it empty: <b>Required()</b> stops it');
      await cursorTo(F('form button[type="submit"]'), c);
      // reportValidity scrolls its field into view, and that would drag the
      // whole page down to the playground: show the bubble only when it's on screen
      { const r = $('#pgFrame').getBoundingClientRect();
        if (r.top >= 0 && r.top + 160 <= innerHeight) F('form.ir-form')?.reportValidity(); }
      await c.wait(1500);
      status('<b>Options(Plans())</b> fills the select');
      await click(F('#Plan-trigger'), c);
      await c.wait(600);
      await click(await waitFor(() => D.querySelectorAll('#Plan-listbox [role="option"]')[1], c, 1500), c);
      await c.wait(700);
    },
    async sortAndSearch(c) {
      status('<b>Sortable()</b>: click a header');
      await click(F('th[data-col-key="Seats"] [data-sort-col]'), c);
      await c.wait(1300);
      status('<b>Searchable()</b>: the search box looks in Name');
      const search = '[data-table-search]';
      await typeInto(F(search), 'Go', c);
      await c.wait(1500);
      const s = F(search);
      if (s) { s.value = ''; s.dispatchEvent(new Event('input', { bubbles: true })); }
      await c.wait(900);
      await point(c);
    },
    async filterAndEdit(c) {
      status('A <b>TabFilter</b> over Plan');
      const tab = () => F('[role="tab"][data-filter-key="enterprise"]');
      await click(tab(), c);
      await c.wait(1500);
      status('Click a row: your form, in a modal');
      await click(await waitFor(() => F('tr.ir-table-row'), c), c);
      const dlg = await waitFor(() => F('[role="dialog"]'), c);
      if (dlg) await cursorTo(dlg.querySelector('input:not([type="hidden"])'), c);
      await c.wait(1800);
      D.activeElement?.dispatchEvent(new D.defaultView.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await c.wait(600);
      await point(c);
      await click(tab(), c); // and the filter off again
      await c.wait(800);
    },
    async toggleInvoice(c) {
      status('Switching on <b>Pay by invoice</b>: the server decides <b>BillingEmail</b> is visible');
      await click(F('#Invoiced'), c);
      const email = await waitFor(() => F('#BillingEmail'), c);
      if (email) await cursorTo(email, c);
      await c.wait(1100);
      status('…and hides it again');
      await click(F('#Invoiced'), c);
      await waitFor(() => !F('#BillingEmail'), c);
      await c.wait(900);
    },
    async fillAndSave(c) {
      await typeInto(F('#Name'), 'Lambda Logistics', c);
      await click(F('#Plan-trigger'), c);
      await click(await waitFor(() => D.querySelectorAll('#Plan-listbox [role="option"]')[1], c, 1500), c);
      await click(F('#Invoiced'), c);
      const email = await waitFor(() => F('#BillingEmail'), c);
      await typeInto(email, 'billing@lambda.example', c);
      await typeInto(F('#Seats'), '25', c);
      status('Saving: the slice driver gets a <b>customers.Customer</b>');
      const before = saved;
      await click(F('form button[type="submit"]'), c);
      // the saved customer stays in the pane below; the table will list it
      await waitFor(() => saved !== before, c, 5000);
      await c.wait(1400);
    },
  };

  /* ---------------- the build, then the visitor's turn ---------------- */
  stepsEl.innerHTML = STEPS.map((s, i) => `<button class="step" type="button" role="tab" aria-selected="false" data-i="${i}"><span class="n">${String(i + 1).padStart(2, '0')}</span><span class="what">${s.what}</span><i class="bar"></i></button>`).join('');
  const stepBtns = [...stepsEl.children];
  function select(i) {
    // when the tabs scroll (narrow screens), bring this one into view: the
    // row only, not the page
    const b = stepBtns[i];
    if (b && stepsEl.scrollWidth > stepsEl.clientWidth) stepsEl.scrollTo({ left: stepsEl.scrollLeft + b.getBoundingClientRect().left - stepsEl.getBoundingClientRect().left - 16, behavior: 'smooth' });
    stepBtns.forEach((b, j) => {
      b.classList.toggle('on', j === i); b.setAttribute('aria-selected', j === i);
      b.classList.toggle('done', j < i || (i < 0 && playing === false));
      b.querySelector('.bar').style.width = j < i ? '100%' : '0';
    });
  }
  const stepBar = (i, p) => { const b = stepBtns[i]?.querySelector('.bar'); if (b) b.style.width = p * 100 + '%'; };

  let playing = false, stepNow = -1;
  async function play(from = 0) {
    const c = mk();
    playing = true; setMode(false);
    try {
      for (let i = from; i < STEPS.length; i++) {
        const s = STEPS[i];
        stepNow = i;
        if (MODE === 'record') { rec.step = i; rec.steps[i] = { code: hash(s.form + s.table), build: null, show: [] }; rec.phase = 'build'; }
        if (MODE === 'replay') replayQ = [...(REC.steps[i]?.show || [])];
        select(i); stepBar(i, .15); progress(i / STEPS.length);
        status(s.say);
        if (s.file !== cur) { show(s.file, false); await c.wait(400); }
        files.form = s.form; files.table = s.table;
        await transition(s[s.file], c);
        stepBar(i, .6);
        if (!c.live()) return;
        if (!(await build({ form: s.form, table: s.table }, PAGES[s.file]))) break;
        if (!c.live()) return;
        if (MODE === 'record') rec.phase = 'show';
        if (s.show && !c.instant) { status(s.say); await SHOWS[s.show](c); hideCursor(); }
        if (MODE === 'record') rec.phase = null;
        stepBar(i, 1); progress((i + 1) / STEPS.length);
        await c.wait(700);
      }
      if (MODE === 'record') return recFinish();
      if (MODE === 'replay') return c.live() && replayDone(c);
      if (c.live()) yourTurn();
    } catch (e) {
      if (e !== CANCEL) { console.error(e); fail(e.message); }
    }
  }

  function takeOver() {
    if (MODE === 'replay') return offerLive(true);
    if (playing) jump({ ...STEPS.at(-1), file: cur });
    requestAnimationFrame(() => {
      ta.focus();
      // at the end of the last field or column, ready for Enter and a new one
      const i = ta.value.lastIndexOf('\n\t\t)');
      if (i > 0) ta.setSelectionRange(i, i);
      follow(caretLine());
    });
  }
  // from the keyboard, Enter in the code does what a click does
  ta.addEventListener('keydown', e => { if (e.key === 'Enter' && ta.readOnly) { e.preventDefault(); takeOver(); } });

  // The row under the editor. It takes its place as soon as the editor is (or is
  // being made) live, not when the download ends and the visitor has moved on.
  function showPlay(ready) {
    const row = $('#pgPlay');
    row.hidden = MODE === 'replay' && !golive && !ready;
    row.inert = !ready;
  }
  function setMode(mine) {
    ta.readOnly = !mine;
    modeEl.textContent = mine ? 'yours · rebuilds as you type' : 'watching · click to take over';
    modeEl.classList.toggle('live', mine);
    showPlay(mine);
  }
  function yourTurn(msg) {
    playing = false;
    hideCursor();
    stepBtns.forEach(b => { b.classList.remove('on'); b.classList.add('done'); b.querySelector('.bar').style.width = '100%'; });
    progress(1);
    setMode(true);
    refreshTries();
    if (msg !== false) status(msg || 'Your turn: change anything, or pick something to try below');
  }

  // jump: show a version at once, build it, hand over the editor
  async function jump(s, msg) {
    mk(); // cancels whatever is playing
    files.form = s.form; files.table = s.table;
    if (s.file && s.file !== cur) show(s.file, false);
    marks = new Map(); text = files[cur]; paint();
    yourTurn(false);
    if (await build()) status(msg || 'Your turn: change anything, or pick something to try below');
  }
  stepBtns.forEach((b, i) => b.addEventListener('click', () => {
    if (MODE === 'replay') { // play the recording from there
      const prev = STEPS[i - 1];
      files.form = prev?.form || ''; files.table = prev?.table || '';
      if (cur !== STEPS[i].file) show(STEPS[i].file, false);
      marks = new Map(); text = files[cur]; paint();
      return play(i);
    }
    jump(STEPS[i], `Step ${i + 1}: ${STEPS[i].say} · now it's yours to change`);
    stepBtns.forEach((x, j) => { x.classList.toggle('on', j === i); x.classList.toggle('done', j < i); });
  }));
  // clicking into the code during the build skips to the end of it
  editor.addEventListener('mousedown', () => {
    if (MODE === 'replay') return offerLive(true);
    if (playing) { jump({ ...STEPS.at(-1), file: cur }); requestAnimationFrame(() => ta.focus()); }
  });

  /* ---------------- editing ---------------- */
  let timer = 0;
  const caretLine = () => ta.value.slice(0, ta.selectionStart).split('\n').length - 1;
  ta.addEventListener('input', () => {
    text = ta.value;
    for (const [k, v] of marks) if (v === 'add') marks.delete(k);
    paint(); follow(caretLine());
    refreshTries();
    acUpdate();
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (key(both()) !== built) return build();
      // back to what's already running: nothing to build, just drop the error
      for (const [k, v] of marks) if (v === 'err') marks.delete(k);
      paint(); termShow('');
      status('✓ back to the version that built');
    }, 650);
  });
  ta.addEventListener('keydown', e => {
    if (ta.readOnly) return;
    if (acKey(e)) return;
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); clearTimeout(timer); build(); return; }
    const insert = s => { e.preventDefault(); document.execCommand('insertText', false, s); };
    if (e.key === 'Tab' && !e.shiftKey) insert('\t');
    else if (e.key === 'Enter') {
      // keep the indent, one deeper after an opening ( or { or a trailing .
      const line = ta.value.slice(0, ta.selectionStart).split('\n').pop();
      const ind = line.match(/^\t*/)[0] + (/[({.]\s*$/.test(line) ? '\t' : '');
      insert('\n' + ind);
    }
  });

  /* ---------------- things to try ---------------- */
  const triesEl = $('#pgTries');
  triesEl.insertAdjacentHTML('beforeend', TRIES.map(t => `<button class="pg-try" type="button" data-id="${t.id}" data-file="${t.file}">${t.label}<small>${t.hint}</small></button>`).join(''));
  const tryBtns = [...triesEl.querySelectorAll('.pg-try')];
  function refreshTries() {
    const fs = both();
    tryBtns.forEach(b => { const t = TRIES.find(x => x.id === b.dataset.id); b.disabled = playing || t.fn(fs[t.file]) == null; });
  }
  tryBtns.forEach(b => b.addEventListener('click', async () => {
    const t = TRIES.find(x => x.id === b.dataset.id), next = t.fn(both()[t.file]);
    if (next == null) return;
    const c = mk();
    playing = true; refreshTries(); ta.readOnly = true;
    try {
      status(`${t.label}…`);
      if (t.file !== cur) { show(t.file, false); await c.wait(250); }
      await transition(next, c);
      b.classList.add('used');
      await build();
    } catch (e) { if (e !== CANCEL) throw e; } finally {
      if (c.live()) { playing = false; ta.readOnly = false; refreshTries(); }
    }
  }));
  const resetData = () => frameFetch('/playground/_reset', { method: 'POST' });
  $('#pgReplay').addEventListener('click', async () => {
    mk(); await resetData(); saved = 0;
    if (cur !== 'form') show('form', false);
    files.form = files.table = text = ''; marks = new Map(); paint();
    window.scrollTo({ top: $('#pg').offsetTop - 80, behavior: 'smooth' });
    play(0);
  });
  $('#pgReset').addEventListener('click', async () => { tryBtns.forEach(b => b.classList.remove('used')); await resetData(); jump({ ...STEPS.at(-1), file: cur }, 'Back to the finished build, with the sample events'); });

  /* ---------------- recording and replaying ---------------- */
  const hash = str => { let h = 5381; for (let i = 0; i < str.length; i++) h = (Math.imul(h, 33) ^ str.charCodeAt(i)) >>> 0; return h.toString(36); };
  // What the panel shows, as HTML: values typed into inputs become attributes,
  // and the sidebar, the same in most snapshots, is kept once.
  const rec = { step: -1, phase: null, steps: [], sidebars: [], final: {}, finalPhase: false };
  function capture() {
    const body = D.body.cloneNode(true);
    const from = D.body.querySelectorAll('input, textarea, select'), to = body.querySelectorAll('input, textarea, select');
    from.forEach((el, i) => {
      const k = to[i];
      if (!k) return;
      if (el.type === 'checkbox' || el.type === 'radio') k.toggleAttribute('checked', el.checked);
      else if (el.tagName === 'TEXTAREA') k.textContent = el.value;
      else if (el.tagName === 'SELECT') [...k.options].forEach((o, j) => o.toggleAttribute('selected', !!el.options[j]?.selected));
      else if (el.type !== 'hidden' && el.type !== 'file') k.setAttribute('value', el.value);
    });
    body.querySelectorAll('script, #pg-cursor').forEach(e => e.remove());
    let sb = -1;
    const side = body.querySelector('#sidebar');
    if (side) {
      const h = side.outerHTML;
      sb = rec.sidebars.indexOf(h);
      if (sb < 0) sb = rec.sidebars.push(h) - 1;
      side.replaceWith(document.createComment('pg-sidebar'));
    }
    return { body: body.innerHTML, sb, route: $('#pgRoute').textContent, net: $('#pgNet').innerHTML, got: $('#pgGotSrc').innerHTML, gotN: $('#pgGotN').textContent, saved };
  }
  function recPush(kind, path) {
    if (rec.finalPhase) { rec.final[path] = { kind, ...capture() }; return; }
    const st = rec.steps[rec.step];
    if (!st) return;
    if (rec.phase === 'build' && kind === 'load') st.build = { kind, ...capture() };
    else if (rec.phase === 'show') st.show.push({ kind, ...capture() });
  }
  async function recFinish() {
    // each page as the finished build leaves it, for the replay's file tabs
    rec.finalPhase = true;
    for (const f of ['form', 'table']) await load(PAGES[f]);
    const head = D.head.cloneNode(true);
    head.querySelectorAll('script').forEach(e => e.remove());
    const cls = [...D.documentElement.classList].filter(c => c !== 'dark' && c !== 'light').join(' ');
    window.__pgRecording = {
      iridium: $('#pgVer').textContent,
      shell: `<!doctype html>\n<html lang="en" class="${cls}" data-iridium-animation-mode="full"><head>${head.innerHTML}</head><body></body></html>\n`,
      steps: rec.steps, sidebars: rec.sidebars, final: rec.final,
    };
    status('✓ recorded');
  }

  let REC = null, replayQ = [];
  function apply(snap) {
    if (!snap || !D) return;
    const cursor = D.getElementById('pg-cursor'), side = D.getElementById('sidebar');
    // Iridium's entrance animation for a page that loads, not for a click on one
    D.documentElement.dataset.iridiumAnimationMode = snap.kind === 'load' ? 'full' : 'none';
    if (snap.kind === 'load') stage.scrollTop = 0;
    // the same sidebar stays put rather than appearing again
    const same = side && side.dataset.pgSb === String(snap.sb);
    // everything but the pointer: detached, it would lose its place and jump
    for (const n of [...D.body.childNodes]) if (n !== cursor) n.remove();
    D.body.insertAdjacentHTML('afterbegin', snap.body.replace('<!--pg-sidebar-->', same ? '<i id="pg-sb-here"></i>' : REC.sidebars[snap.sb] ?? ''));
    if (same) D.getElementById('pg-sb-here').replaceWith(side);
    else if (D.getElementById('sidebar')) D.getElementById('sidebar').dataset.pgSb = snap.sb;
    $('#pgRoute').textContent = snap.route;
    if (snap.net && snap.net !== $('#pgNet').innerHTML) { const n = $('#pgNet'); n.innerHTML = snap.net; n.classList.remove('ping'); void n.offsetWidth; n.classList.add('ping'); }
    if (snap.saved !== saved) {
      $('#pgGotSrc').innerHTML = snap.got; $('#pgGotN').textContent = snap.gotN;
      if (snap.saved > saved) { const g = $('#pgGot'); g.classList.remove('flash'); void g.offsetWidth; g.classList.add('flash'); }
      saved = snap.saved;
    }
    fit();
  }
  const replayNext = () => apply(replayQ.shift());
  async function replayBuild(page, t0) {
    const st = REC.steps[stepNow] || REC.steps.at(-1);
    await sleep(40);
    built = key(both());
    for (const [k, v] of marks) if (v === 'err') marks.delete(k);
    paint();
    apply(st.build);
    termShow('');
    status(`✓ interpreted and rendered · <b>${st.ms} ms</b> in Go, ${st.screen} ms to the screen`);
    return true;
  }
  async function replayLoad(path) {
    // in a show, the next page it recorded; otherwise the finished build's
    if (playing && replayQ[0]?.kind === 'load') return replayNext();
    apply(REC.final[path]);
  }
  async function replayInit() {
    // the recording made at a phone's width for a phone: the panel's layout differs
    const w = stage.clientWidth;
    REC = await (await fetch(`/playground-replay/${panelW(w) < DESK ? 'rec-phone' : 'rec'}.json`)).json();
    if (REC.steps.some((st, i) => st.code !== hash(STEPS[i].form + STEPS[i].table))) console.warn('playground: the recording is older than the steps; run npm run playground:record');
    if (w) { const vw = panelW(w); frame.style.width = vw + 'px'; frame.style.transform = vw > w ? `scale(${w / vw})` : ''; }
    await new Promise(res => { frame.addEventListener('load', res, { once: true }); frame.src = '/playground-replay/shell.html'; });
    D = frame.contentDocument;
    D.body.insertAdjacentHTML('beforeend', CURSOR);
    sync();
    boot.classList.add('gone');
    $('#pgVer').textContent = REC.iridium;
  }
  // the end of the replay: an invitation, then from the top again
  async function replayDone(c) {
    playing = false; hideCursor();
    stepBtns.forEach(b => { b.classList.remove('on'); b.classList.add('done'); b.querySelector('.bar').style.width = '100%'; });
    progress(1);
    status('That was real Iridium, recorded. <b>Make it live</b> to change the code yourself');
    try {
      await c.wait(9000);
      while (pop.dataset.state && pop.dataset.state !== 'closed') await c.wait(1000);
      if (cur !== 'form') show('form', false);
      files.form = files.table = text = ''; marks = new Map(); paint(); saved = 0;
      $('#pgGotSrc').innerHTML = '<span class="c">// Save the form: the slice driver stores an customers.Customer, shown here.</span>'; $('#pgGotN').textContent = '';
      play(0);
    } catch (e) { if (e !== CANCEL) throw e; }
  }

  /* ---------------- the popover: make it live ---------------- */
  const pop = $('#pgPop');
  let dismissed = false, golive = null;
  function offerLive(asked) {
    if (MODE !== 'replay' || !pop || golive) return;
    if (dismissed && !asked) return;
    pop.hidden = false; pop.dataset.state = 'ask';
    $('#pgPopGo').focus({ preventScroll: true });
  }
  function closePop() { pop.dataset.state = 'closed'; pop.hidden = true; }
  if (pop) {
    fetch('/playground/rt/manifest.json').then(r => r.json()).then(m => { $('#pgPopSize').textContent = mb(m.size) + ' MB'; }).catch(() => {});
    $('#pgPopNo').addEventListener('click', () => { dismissed = true; closePop(); });
    pop.addEventListener('keydown', e => { if (e.key === 'Escape') { dismissed = true; closePop(); } });
    $('#pgPopGo').addEventListener('click', goLive);
    // a mouse moved onto the playground; not one passing over it, or the page scrolling under it
    let t = 0;
    const cancel = () => { clearTimeout(t); t = 0; };
    $('#pg').addEventListener('pointermove', e => {
      if (t || e.pointerType !== 'mouse' || MODE !== 'replay' || !(e.movementX || e.movementY)) return;
      t = setTimeout(() => { t = 0; offerLive(false); }, 200);
    });
    $('#pg').addEventListener('pointerleave', cancel);
    addEventListener('scroll', cancel, { passive: true });
    addEventListener('pg-progress', e => {
      const { got, total } = e.detail;
      $('#pgPopBar').style.width = Math.min(100, got / total * 100) + '%';
      $('#pgPopMsg').textContent = got >= total ? 'Starting Iridium…' : `Downloading · ${mb(got)} / ${mb(total)} MB`;
    });
  }
  function goLive() {
    return golive ??= (async () => {
      $('#pgPlay').hidden = false; $('#pgPlay').inert = true;
      pop.dataset.state = 'loading';
      $('#pgPopMsg').textContent = 'Downloading…';
      try {
        await start(); // the recording keeps playing meanwhile
      } catch (e) {
        pop.dataset.state = 'failed';
        $('#pgPopMsg').textContent = 'The live editor couldn’t start in this browser: ' + e.message;
        golive = null; showPlay(false);
        return;
      }
      mk(); // stop the replay
      MODE = 'live';
      closePop();
      host?.setAttribute('data-pg-mode', 'live');
      // the finished build, wherever the recording was: the most code to change
      await jump({ ...STEPS.at(-1), file: cur }, 'Live: this is real Iridium in your browser now. Change anything');
      loadApi();
    })();
  }

  /* ---------------- the model, for reference ---------------- */
  const MODEL = [
    '// the model: form fields and columns name its fields',
    'type Customer struct {',
    '\tID           string',
    '\tName         string',
    '\tEmail        string',
    '\tPlan         string',
    '\tInvoiced     bool',
    '\tBillingEmail string',
    '\tCountry      string',
    '\tSignedUpAt   time.Time',
    '\tSeats        int',
    '\tNotes        string',
    '}',
    '',
    '// the in-memory slice driver the form and table share,',
    '// holding six sample customers to start',
    'func CustomerStore() driver.IDriver[Customer]',
    '',
    '// the options for Plan, and a badge colour for each',
    'func Plans() []Pair',
    'func PlanColor(plan string) string',
    '',
    '// what the pages call: the form is the create and edit page,',
    '// the table the list page',
    'func GetCustomerForm() *CustomerForm',
    'func GetCustomerTable() *CustomerTable',
  ];
  const modelEl = $('#pgModel'); // only on /playground
  if (modelEl) { modelEl.innerHTML = MODEL.map(l => `<span class="ln">${hl(l) || ' '}</span>`).join(''); modelEl.style.tabSize = 4; }

  /* ---------------- completions ---------------- */
  // From completions.json, written by playground/cmd/completions: the helpers
  // in scope, and for each type its methods and fields. The receiver before a
  // dot is resolved by walking the chain back to a helper or a parameter, so
  // Form(CustomerStore()).Schema(FormInput("Name").| completes InputResolvable's
  // methods and ctx.Model.| Customer's fields.
  let API = null;
  let apiP = null;
  const loadApi = () => apiP ??= fetch('/playground/rt/completions.json').then(r => r.json()).then(d => {
    d.global = Object.fromEntries(d.globals.map(m => [m.n, m]));
    API = d;
  }).catch(() => { apiP = null; });
  const acEl = $('#pgAc');
  document.body.appendChild(acEl);
  let ac = null; // { items, sel, from, to, quote }
  const HIDE = new Set(['Resolve']);

  // the expression ending at i (exclusive), as segments [{name, call}], or null
  function chainBefore(src, i) {
    const segs = [];
    for (;;) {
      while (i > 0 && /\s/.test(src[i - 1])) i--;
      let call = false;
      if (src[i - 1] === ')') {
        let depth = 0, q = false;
        for (i--; i >= 0; i--) {
          const ch = src[i];
          if (ch === '"' && src[i - 1] !== '\\') q = !q;
          if (q) continue;
          if (ch === ')') depth++;
          else if (ch === '(' && --depth === 0) break;
        }
        if (i < 0) return null;
        call = true;
        while (i > 0 && /\s/.test(src[i - 1])) i--;
      }
      const m = src.slice(0, i).match(/[A-Za-z_]\w*$/);
      if (!m) return null;
      segs.unshift({ name: m[0], call });
      i -= m[0].length;
      let j = i;
      while (j > 0 && /\s/.test(src[j - 1])) j--;
      if (src[j - 1] !== '.') return segs;
      i = j - 1;
    }
  }
  // the type of a parameter declared in the code: ctx *ctxform.Field[Customer]
  function localType(src, name) {
    const re = new RegExp(`\\b${name}\\s+\\*?([A-Za-z_][\\w.]*(?:\\[[\\w.]+\\])?)`, 'g');
    let m, t = null;
    while ((m = re.exec(src))) {
      const k = m[1].replace('[customers.Customer]', '[Customer]'), g = API.global[k];
      if (API.types[k]) t = k;
      else if (g && g.k === 't') t = g.t;
    }
    return t;
  }
  // members after a dot, given the chain before it
  function membersOf(segs, src) {
    const [head, ...rest] = segs;
    let t;
    if (!head.call && API.pkgs[head.name]) {
      if (!rest.length) return API.pkgs[head.name];
      const m = API.pkgs[head.name].find(x => x.n === rest[0].name);
      t = m?.t; rest.shift();
    } else {
      const g = API.global[head.name];
      t = g && g.k !== 't' ? g.t : (!head.call ? localType(src, head.name) : null);
    }
    for (const s of rest) {
      const m = (API.types[t] || []).find(x => x.n === s.name);
      if (!m) return null;
      t = m.t;
    }
    return API.types[t] || null;
  }
  const rank = (items, p) => {
    const lp = p.toLowerCase();
    const a = items.filter(m => !HIDE.has(m.n) && m.k !== 'x');
    return [...a.filter(m => m.n.startsWith(p)), ...a.filter(m => !m.n.startsWith(p) && m.n.toLowerCase().startsWith(lp)),
      ...(p.length > 1 ? a.filter(m => !m.n.toLowerCase().startsWith(lp) && m.n.toLowerCase().includes(lp)) : [])].slice(0, 60);
  };
  // what to offer at the caret, or null
  function suggest(force) {
    if (!API) return null;
    const pos = ta.selectionStart, src = ta.value, before = src.slice(0, pos);
    // a field name: FormInput("Na| or TextColumn("|
    const q = before.match(/\b(Form\w+|\w+Column|\w+Filter)\(\s*"(\w*)$/);
    if (q) return { items: rank(API.fields, q[2]), from: pos - q[2].length, quote: src[pos] !== '"' };
    const line = before.slice(before.lastIndexOf('\n') + 1);
    if (/\/\//.test(line) || (line.split('"').length % 2 === 0)) return null; // in a comment or a string
    const w = before.match(/[A-Za-z_]\w*$/)?.[0] || '';
    let j = pos - w.length;
    while (j > 0 && /[ \t]/.test(src[j - 1])) j--;
    if (src[j - 1] === '.') {
      const segs = chainBefore(src, j - 1);
      const ms = segs && membersOf(segs, src);
      return ms ? { items: rank(ms, w), from: pos - w.length } : null;
    }
    if (!w && !force) return null;
    if (/\b(func|type|var|const|package)\s+\w*$/.test(before)) return null;
    const locals = [...new Set([...src.matchAll(/\b([a-z]\w*)\s+(?:\*?[A-Z][\w.]*)[,)]/g)].map(m => m[1]))]
      .filter(n => n !== w).map(n => ({ n, k: 'v', s: 'parameter' }));
    return { items: rank([...locals, ...API.globals], w), from: pos - w.length };
  }
  const KIND = { f: 'func', m: 'method', v: 'field', c: 'const', t: 'type', p: 'package' };
  function acRender() {
    const it = ac.items[ac.sel];
    acEl.innerHTML = `<ul role="listbox">${ac.items.map((m, i) => `<li role="option" data-i="${i}" aria-selected="${i === ac.sel}"><span class="k k-${m.k}">${m.k === 'm' || m.k === 'f' ? 'ƒ' : (m.k || 'v')[0]}</span><b>${esc(m.n)}</b><span class="sig">${esc(m.s || '')}</span></li>`).join('')}</ul>`
      + (it ? `<div class="doc"><code>${esc(it.n + (it.k === 'f' || it.k === 'm' ? it.s || '' : it.s ? ' ' + it.s : ''))}</code>${it.d ? `<p>${esc(it.d)}</p>` : `<p class="mute">${KIND[it.k] || ''}</p>`}</div>` : '');
    acEl.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }
  function acPlace() {
    const pos = ta.selectionStart, before = ta.value.slice(0, ac.from);
    const line = before.split('\n').length - 1, col = before.length - before.lastIndexOf('\n') - 1;
    paint({ line, col });
    const r = hlEl.querySelector('.caret')?.getBoundingClientRect();
    paint();
    if (!r || pos < 0) return acClose();
    const below = r.bottom + 4, h = Math.min(320, innerHeight * .5);
    acEl.style.left = Math.min(r.left - 28, innerWidth - 460) + 'px';
    acEl.style.top = (below + h > innerHeight && r.top > h ? r.top - h - 4 : below) + 'px';
    acEl.style.maxHeight = h + 'px';
  }
  function acOpen(force) {
    const s = suggest(force);
    if (!s || !s.items.length || (s.items.length === 1 && s.items[0].n === ta.value.slice(s.from, ta.selectionStart))) return acClose();
    ac = { ...s, sel: 0 };
    acEl.hidden = false; acRender(); acPlace();
  }
  function acClose() { ac = null; acEl.hidden = true; }
  // keep it open while typing a name; open it after a dot or an opening quote
  function acUpdate() {
    const ch = ta.value[ta.selectionStart - 1] || '';
    // the first letter of a name, anywhere: after a dot, a paren or a tab
    const word = ta.value.slice(0, ta.selectionStart).match(/[A-Za-z_]\w*$/)?.[0] || '';
    if (ac || ch === '.' || ch === '"' || word.length === 1) {
      if (API) acOpen(false); else loadApi().then(() => acOpen(false));
    }
  }
  // the index just past the parenthesis that closes the one at i
  const closer = (str, i) => { for (let d = 0; i < str.length; i++) { if (str[i] === '(') d++; else if (str[i] === ')' && --d === 0) return i + 1; } return -1; };
  // a type the visitor's code can't name: one from a package the prelude doesn't import
  const CTX = /\*(?:ctxform\.(?:Field|FormSubmit)|ctxdriver\.TableCell|ctxtable\.(?:Table|TableRowAction))\[Customer\]|\*ctxdriver\.(?:Column|Table)\b/g;
  const unnamed = t => /\b(?!(?:time|icon|icons|notification|fmt|strings)\.)[a-z]\w*\.[A-Z]/.test(t.replace(CTX, ''));
  function zero(t, params) {
    const same = params.find(p => p.type === t && !/^\*ctx/.test(t));
    if (same) return same.name; // StateFn(func(value string, …) (string, error)) → return value, nil
    if (t === 'string') return '""';
    if (t === 'bool') return 'false';
    if (t === 'error' || t === 'any' || /^(\*|\[\]|map\[|func\(|chan )/.test(t)) return 'nil';
    if (/^(u?int\d*|float\d+|byte|rune)$/.test(t)) return '0';
    return t + '{}';
  }
  // A method taking one callback: write the function, ready to fill in.
  // AfterStateUpdated(func(state string, ctx *ctxform.Field[Customer]) (string, error) {
  // 	|
  // 	return state, nil
  // })
  function snippet(m, indent) {
    const sig = m.s || '';
    if (sig[0] !== '(') return null;
    const one = sig.slice(1, closer(sig, 0) - 1).match(/^\w+ (func\(.*)$/);
    if (!one || unnamed(one[1])) return null;
    const fn = one[1], pe = closer(fn, 4);
    const params = fn.slice(5, pe - 1).split(/,(?![^[]*\])/).map(p => p.trim().split(' ')).filter(p => p.length === 2).map(([name, type]) => ({ name, type }));
    const res = fn.slice(pe).trim().replace(/^\((.*)\)$/, '$1');
    const results = res ? res.split(/,(?![^[]*\])/).map(r => r.trim().split(' ').pop()) : [];
    const ret = results.length ? `\n${indent}\treturn ${results.map(r => zero(r, params)).join(', ')}` : '';
    return { text: `${m.n}(${fn} {\n${indent}\t${ret}\n${indent}})`, caret: m.n.length + fn.length + 4 + indent.length + 1 };
  }
  function acAccept(i = ac.sel) {
    const m = ac.items[i], pos = ta.selectionStart;
    let ins = m.n, back = 0, caret = -1;
    if (ac.quote !== undefined) { if (ac.quote) ins += '"'; }
    else if ((m.k === 'f' || m.k === 'm') && ta.value[pos] !== '(') {
      const indent = ta.value.slice(0, ac.from).split('\n').pop().match(/^\t*/)[0];
      const sn = snippet(m, indent);
      if (sn) { ins = sn.text; caret = sn.caret; } else { ins += '()'; back = m.p ? 1 : 0; }
      // mid-chain (the next thing is a method name): keep the chain going
      if (/^\s*[A-Za-z_]/.test(ta.value.slice(pos))) ins += '.';
    }
    const from = ac.from;
    ta.setSelectionRange(from, pos);
    document.execCommand('insertText', false, ins);
    if (caret >= 0) ta.setSelectionRange(from + caret, from + caret);
    else if (back) ta.setSelectionRange(ta.selectionStart - back, ta.selectionStart - back);
    acClose();
    if (caret >= 0) { text = ta.value; paint(); follow(caretLine() + 1); }
  }
  function acKey(e) {
    if ((e.ctrlKey || e.metaKey) && (e.key === ' ' || e.code === 'Space')) { e.preventDefault(); loadApi().then(() => acOpen(true)); return true; }
    if (!ac) return false;
    const n = ac.items.length;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); ac.sel = (ac.sel + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; acRender(); return true; }
    if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); acAccept(); return true; }
    if (e.key === 'Escape') { e.preventDefault(); acClose(); return true; }
    return false;
  }
  acEl.addEventListener('mousedown', e => {
    const li = e.target.closest('li');
    e.preventDefault();
    if (li) acAccept(+li.dataset.i);
  });
  ta.addEventListener('blur', () => setTimeout(acClose, 100));
  ta.addEventListener('click', () => { if (ac) acOpen(false); });
  editor.addEventListener('scroll', () => ac && acPlace());
  addEventListener('scroll', () => ac && acPlace(), { passive: true });

  /* ---------------- go ---------------- */
  paint();
  if (MODE === 'record') {
    status('<i class="spin"></i>recording…');
    start().then(() => play(0)).catch(e => fail(e.message));
  } else if (MODE === 'replay') {
    status('<i class="spin"></i>loading…');
    replayInit().then(() => play(0)).catch(e => { console.error(e); fail('The recording couldn’t load.'); });
  } else {
    status('<i class="spin"></i>starting Iridium in your browser…');
    start().then(loadApi).catch(e => fail(e.message));
    play(0);
  }
})();
