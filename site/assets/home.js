// Home page demos. The hero demo drives /demo/app.html, a mock panel that is styled
// by Iridium's own compiled CSS and mirrors its templ markup, strings and requests.
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const html = document.documentElement;
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const CANCEL = { cancelled: true };

  /* ---------------- tiny Go highlighter ---------------- */
  const KW = new Set(['func', 'return', 'if', 'else', 'bool', 'string', 'error', 'map', 'var', 'nil', 'true', 'false', 'range', 'for', 'type']);
  const TY = new Set(['ServeMux', 'Panel', 'Field', 'Appointment', 'TableCellContext', 'FieldContext', 'Icon', 'UserTable', 'AppointmentForm', 'User', 'SwitchConcrete', 'Component', 'Attributes', 'OrderTable', 'Order', 'ShipmentTable', 'Shipment', 'TableBulkAction', 'TableRowAction']);
  function hl(src) {
    const re = /("[^"]*")|(\/\/.*$)|([A-Za-z_]\w*)|(\s+)|([^\sA-Za-z_"]+)/g;
    let out = '', m;
    while ((m = re.exec(src))) {
      if (m[1]) out += `<span class="s">${esc(m[1])}</span>`;
      else if (m[2]) out += `<span class="c">${esc(m[2])}</span>`;
      else if (m[3]) {
        const w = m[3], next = src[re.lastIndex];
        if (KW.has(w)) out += `<span class="k">${w}</span>`;
        else if (TY.has(w)) out += `<span class="t">${w}</span>`;
        else if (next === '(' || next === '[') out += `<span class="f">${w}</span>`;
        else if (w === 'NavTop') out += `<span class="o">${w}</span>`;
        else out += w;
      } else out += esc(m[0]);
    }
    return out;
  }
  function hlHtml(src) {
    // attributes first, so the spans added for tag names aren't re-matched
    return esc(src)
      .replace(/([a-z-]+)="([^"]*)"/g, '<span class="t">$1</span>=<span class="s">"$2"</span>')
      .replace(/(&lt;\/?)([a-z]+)/g, '$1<span class="f">$2</span>');
  }
  function segs(h) { const d = document.createElement('div'); d.innerHTML = h; return Array.from(d.childNodes, n => ({ c: n.nodeType === 1 ? n.className : '', t: n.textContent })); }
  function upTo(sg, k) { let o = ''; for (const s of sg) { if (k <= 0) break; const t = s.t.slice(0, k); k -= t.length; o += s.c ? `<span class="${s.c}">${esc(t)}</span>` : esc(t); } return o; }

  function onVisible(el, fn) {
    if (!el) return;
    if (REDUCED) { fn(true); return; }
    const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { io.disconnect(); fn(false); } }, { threshold: .3 });
    io.observe(el);
  }

  // The mocks' primary colour follows the site accent, applied the way an Iridium theme would be.
  const MOCK_THEME = { light: ['oklch(0.54 0.1 222)', 'oklch(0.985 0 0)', 'oklch(0.62 0.1 222)'], dark: ['oklch(0.69 0.13 222)', 'oklch(0.2 0.03 222)', 'oklch(0.69 0.13 222)'] };
  function paintMock(D) {
    if (!D) return;
    D.documentElement.classList.toggle('dark', html.dataset.theme !== 'light');
    const v = ([p, f, r]) => `--primary:${p};--primary-foreground:${f};--ring:${r};--sidebar-primary:${p};--sidebar-primary-foreground:${f};--sidebar-ring:${r};`;
    D.getElementById('mock-theme').textContent = `:root{${v(MOCK_THEME.light)}}.dark{${v(MOCK_THEME.dark)}}`;
  }

  /* =====================================================================
     FORGE — code on the left drives the mock panel on the right
     ===================================================================== */
  const Forge = (() => {
    const frame = $('#appFrame'), wrap = $('#appwrap'), code = $('#code'), gutter = $('#gutter');
    if (!frame || !wrap) return { start() {}, syncMock() {} };
    const steps = $$('.step');
    const ORDER = ['panel', 'table', 'form'];
    const FILES = { panel: 'panel.go', table: 'users_table.go', form: 'appointment_form.go' };
    const FEID = 'iridium-3f9a1c2b';
    const narrowCode = () => matchMedia('(max-width: 600px)').matches;
    let run = 0, started = false, D = null, W = null, mobile = false;
    const F = s => D.querySelector(s), FA = s => Array.from(D.querySelectorAll(s));

    const PANEL = [
      ['func AdminPanel(mux *http.ServeMux) *panel.Panel {'],
      ['    return panel.NewPanel(mux).'],
      ['        ID("admin").'],
      ['        Path("admin").', 'mount'],
      ['        PanelItems('],
      ['            users.NewResource(),', 'users'],
      ['            appointments.NewResource(),', 'appts'],
      ['            settings.NewPage(),', 'settings'],
      ['        ).'],
      ['        NavStyle(panel.NavTop).', 'top'],
      ['        PanelMiddleware(middleware.Spa)'],
      ['}'],
    ];
    const TABLE = [
      ['func GetUsersTable() *UserTable {'],
      ['    return Table(gormdriver.Get[User]()).'],
      ['        Columns('],
      ['            TextColumn("ID").Sortable(),', 'c0'],
      ['            TextColumn("Name").Searchable(),', 'c1'],
      ['            TextColumn("Email").Searchable(),', 'c2'],
      ['            IconColumn("Role").IconFn(roleIcon),', 'c3'],
      ['        ).'],
      ['        Filters('],
      ['            TextFilter("Role").AboveTable(),', 'filter'],
      ['        )'],
      ['}'],
    ];
    const FORM = [
      ['func GetAppointmentForm() *AppointmentForm {'],
      ['    return Form(gormdriver.Get[Appointment]()).Schema(', 'form'],
      ['        FormInput("Title").Required(),', 'title'],
      ['        FormSwitch("HasTime").Label("Has time").Live(),', 'switch'],
      ['        FormTime("StartsAt").Label("Starts at").'],
      ['            VisibleFn(func(ctx FieldContext) bool {'],
      ['                v, _ := Get[bool](ctx, "HasTime")'],
      ['                return v'],
      ['            }),'],
      ['        FormSelect("Type").Searchable().', 'type'],
      ['            OptionsUnordered(appointmentTypes),'],
      ['    )'],
      ['}'],
    ];
    const USERS = [
      { id: 1, name: 'Ada Okafor', email: 'ada@acme.dev', role: 'admin' },
      { id: 2, name: 'Bo Lindqvist', email: 'bo@acme.dev', role: 'editor' },
      { id: 3, name: 'Chen Wei', email: 'chen@acme.dev', role: 'viewer' },
      { id: 4, name: 'Dara Singh', email: 'dara@acme.dev', role: 'admin' },
      { id: 5, name: 'Eli Navarro', email: 'eli@acme.dev', role: 'editor' },
    ];
    const COLS = [
      { label: 'ID', sortable: true, val: u => u.id },
      { label: 'Name', val: u => u.name },
      { label: 'Email', val: u => u.email },
      { label: 'Role', val: u => W.irIcon(u.role === 'admin' ? 'UserLock' : 'User') },
    ];
    const NAV = { users: ['Users', 'Users', '/admin/users'], appts: ['Appointments', 'Calendar', '/admin/appointments'], settings: ['Settings', 'Settings', '/admin/settings'] };

    function attach() {
      if (D) return true;
      try {
        const w = frame.contentWindow;
        if (w && w.mockReady) { W = w; D = frame.contentDocument; syncMock(); return true; }
      } catch (e) { /* not ready */ }
      return false;
    }
    const ready = new Promise(res => {
      if (attach()) return res();
      frame.addEventListener('load', () => { if (attach()) res(); });
      addEventListener('message', e => { if (e.data && e.data.type === 'iridium-mock-ready' && attach()) res(); });
    });

    function fit() {
      const Wd = wrap.clientWidth;
      if (!Wd) return;
      const phone = Wd < 600;
      const vw = phone ? Wd : Math.max(780, Wd);
      const vh = phone ? 540 : 570;
      const s = Wd / vw;
      Object.assign(frame.style, { width: vw + 'px', height: vh + 'px', transform: s === 1 ? 'none' : `scale(${s})` });
      wrap.style.height = Math.round(vh * s) + 'px';
      mobile = vw < 768;
    }
    addEventListener('resize', fit);
    fit();

    function syncMock() { paintMock(D); }

    function mk(id, instant) {
      const wait = ms => new Promise((res, rej) => {
        if (id !== run) return rej(CANCEL);
        if (instant) return res();
        setTimeout(() => (id === run ? res() : rej(CANCEL)), ms);
      });
      return { id, instant, wait };
    }
    const route = r => { $('#route').textContent = r; };
    const status = h => { $('#status').innerHTML = h; };
    function progress(p) { const b = $('.step.on .bar'); if (b) b.style.width = p * 100 + '%'; $('#prog').style.width = p * 100 + '%'; }
    const done = () => { status('✓ rendered · <b>0</b> lines of JavaScript written'); progress(1); };
    function net(method, path, note) {
      const n = $('#net'), bad = /^4/.test(note || '');
      n.innerHTML = `<span class="m${bad ? ' bad' : ''}">${method}</span><span class="p">${esc(path)}</span><span${bad ? ' class="bad"' : ''}>${esc(note || '')}</span>`;
      n.classList.remove('ping'); void n.offsetWidth; n.classList.add('ping');
    }

    async function typeAll(lines, actions, c) {
      code.innerHTML = ''; gutter.innerHTML = '';
      for (let i = 0; i < lines.length; i++) {
        const [raw, act] = lines[i];
        const src = narrowCode() ? raw.replace(/^ +/, m => ' '.repeat(m.length / 2)) : raw;
        const h = hl(src), sg = segs(h);
        const prev = code.lastElementChild; if (prev) prev.classList.remove('hl');
        const ln = document.createElement('span'); ln.className = 'ln hl';
        code.appendChild(ln);
        gutter.insertAdjacentHTML('beforeend', `<span>${i + 1}</span>`);
        if (!c.instant) {
          const from = Math.max(0, src.search(/\S/)), step = Math.max(1, Math.ceil((src.length - from) / 16));
          for (let k = from; k < src.length; k += step) { ln.innerHTML = upTo(sg, k) + '<span class="caret"></span>'; await c.wait(16); }
        }
        ln.innerHTML = h;
        progress((i + 1) / lines.length);
        if (act && actions[act]) await actions[act](c);
        await c.wait(110);
      }
      const lastLn = code.lastElementChild; if (lastLn) lastLn.classList.remove('hl');
    }

    /* ----- in-frame helpers ----- */
    function cursorTo(el, c, ox = .5, oy = .55) {
      if (c.instant || !el) return Promise.resolve();
      const r = el.getBoundingClientRect(), cur = F('#cursor');
      cur.classList.add('show');
      cur.style.transform = `translate(${(r.left + Math.min(r.width * ox, 60)).toFixed(1)}px, ${(r.top + r.height * oy).toFixed(1)}px)`;
      return c.wait(640);
    }
    const cursorHide = () => { if (D) F('#cursor').classList.remove('show'); };
    async function click(el, c) {
      if (c.instant) return;
      const cur = F('#cursor'); cur.classList.remove('click'); void cur.offsetWidth; cur.classList.add('click');
      if (el && el.animate) el.animate([{ transform: 'scale(.98)' }, { transform: 'none' }], { duration: 160 });
      await c.wait(170);
    }
    async function typeInto(el, text, c, ms) {
      if (c.instant) { el.value = text; return; }
      for (let i = 1; i <= text.length; i++) { el.value = text.slice(0, i); await c.wait(ms); }
    }
    const replay = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
    function show(el, c) { el.removeAttribute('data-mock-off'); if (!c.instant) replay(el, 'mock-in'); }
    const flash = el => { replay(el, 'mock-flash'); };
    const flashContent = () => replay(F('#content'), 'ir-content-load');

    function navLi(key) {
      const [label, icon, url] = NAV[key];
      return `<li data-sidebar-item data-nav-url="${url}" data-key="${key}"><a data-sidebar-link class="flex items-center" href="#">${W.irIcon(icon)}<span data-sidebar-label>${label}</span></a></li>`;
    }
    function setSide(mode) {
      const sb = F('#sidebar'), top = mode === 'top' && !mobile;
      sb.dataset.side = top ? 'top' : 'left';
      sb.dataset.sidebarState = top ? 'full' : (mobile ? (mode === 'drawer' ? 'full' : 'hidden') : 'full');
      F('#leftSection').toggleAttribute('data-mock-off', top);
      F('#topSection').toggleAttribute('data-mock-off', !top);
      F('#topFooter').toggleAttribute('data-mock-off', !top);
      F('#navHeader').toggleAttribute('data-mock-off', top);
    }
    function addNav(key, c) {
      F('#leftList').insertAdjacentHTML('beforeend', navLi(key));
      if (!c.instant) replay(F('#leftList').lastElementChild, 'mock-in');
    }
    function navLink(key) {
      const list = F('#sidebar').dataset.side === 'top' ? '#topList' : '#leftList';
      return F(`${list} li[data-key="${key}"] a`);
    }
    function active(key) {
      FA('li[data-key] > a').forEach(a => {
        if (a.parentElement.dataset.key === key) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      });
    }
    function view(id) { ['vHome', 'vUsers', 'vCreate'].forEach(v => F('#' + v).toggleAttribute('data-mock-off', v !== id)); }
    function flipToTop(c) {
      const items = FA('#leftList li[data-key]');
      const first = new Map(items.map(li => [li.dataset.key, li.querySelector('a').getBoundingClientRect()]));
      F('#topList').innerHTML = '<li data-topbar-sep></li>' + items.map(li => navLi(li.dataset.key)).join('');
      setSide('top');
      if (c.instant) return;
      FA('#topList li[data-key]').forEach((li, i) => {
        const a = li.querySelector('a'), f = first.get(li.dataset.key), l = a.getBoundingClientRect();
        a.animate([{ transform: `translate(${f.left - l.left}px, ${f.top - l.top}px)` }, { transform: 'translate(0px, 0px)' }], { duration: 640, delay: i * 40, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
      });
      F('#content').animate([{ transform: 'translateX(90px)', opacity: .5 }, { transform: 'none', opacity: 1 }], { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
    function buildShell() {
      F('#go404').hidden = true; F('#app').hidden = false;
      const keys = ['users', 'appts', 'settings'];
      F('#leftList').innerHTML = keys.map(navLi).join('');
      F('#topList').innerHTML = '<li data-topbar-sep></li>' + keys.map(navLi).join('');
      setSide('top');
    }
    function closePopover() { if (D) F('#typePopover').setAttribute('data-mock-off', ''); }
    function openPopover() {
      const pop = F('#typePopover'), r = F('#Type-trigger').getBoundingClientRect();
      FA('#Type-listbox [role=option]').forEach(o => {
        const sel = o.dataset.v === F('#Type').value;
        o.style.display = ''; o.style.background = ''; o.style.color = '';
        o.setAttribute('aria-selected', String(sel)); o.lastElementChild.innerHTML = sel ? W.irIcon('Check') : '';
      });
      F('#Type-search').value = '';
      pop.removeAttribute('data-mock-off');
      Object.assign(pop.style, { margin: '0', left: r.left + 'px', width: r.width + 'px' });
      const h = pop.offsetHeight;
      pop.style.top = (r.bottom + 4 + h > W.innerHeight ? r.top - 4 - h : r.bottom + 4) + 'px';
    }

    /* ----- table helpers ----- */
    function tableReset() {
      F('#headRow').innerHTML = '<th class="ir-table-spacer-cell"></th>';
      F('#tbody').innerHTML = '';
      F('#pinned').setAttribute('data-mock-off', ''); F('#searchWrap').setAttribute('data-mock-off', '');
      ['#Search', '#filter-Role'].forEach(s => { F(s).value = ''; F(s).removeAttribute('data-mock-focus'); });
      F('#searchClear').style.display = 'none';
      F('#total').textContent = 'Total: 5 records';
    }
    function addCol(i, c) {
      const col = COLS[i], head = F('#headRow'), th = D.createElement('th');
      th.className = 'ir-table-header-cell' + (col.sortable ? ' ir-table-header-cell-sortable' : '');
      th.dataset.colKey = col.label;
      th.innerHTML = col.sortable
        ? `<div class="ir-table-header-cell-inner"><div class="ir-table-header-sort-icon" id="sortID">${col.label}<span id="sortIcon">${W.irIcon('ChevronsUpDown')}</span></div></div><span class="ir-table-col-divider"></span>`
        : `<div class="ir-table-header-cell-inner"><span>${col.label}</span></div><span class="ir-table-col-divider"></span>`;
      head.insertBefore(th, head.lastElementChild);
      if (!c.instant) replay(th, 'mock-in');
      const body = F('#tbody');
      if (!body.children.length) body.innerHTML = USERS.map(u => `<tr class="ir-table-row" data-id="${u.id}" data-name="${(u.name + ' ' + u.email).toLowerCase()}" data-role="${u.role}"><td class="ir-table-spacer-cell"></td></tr>`).join('');
      Array.from(body.children).forEach((tr, j) => {
        const u = USERS.find(x => String(x.id) === tr.dataset.id), td = D.createElement('td');
        td.innerHTML = `<span class="ir-table-cell-content">${col.val(u)}</span>`;
        tr.insertBefore(td, tr.lastElementChild);
        if (!c.instant) { td.style.animationDelay = j * 45 + 'ms'; replay(td, 'mock-in'); }
      });
    }
    function filterRows(pred) {
      let n = 0;
      FA('#tbody tr').forEach(tr => { const keep = pred(tr); tr.style.display = keep ? '' : 'none'; n += keep; });
      F('#total').textContent = `Total: ${n} records`; // Iridium's own string: "Total: %s records"
    }
    function sortRows(dir, c) {
      F('#sortIcon').innerHTML = W.irIcon(dir === 'asc' ? 'ChevronUp' : 'ChevronDown');
      const body = F('#tbody'), rows = FA('#tbody tr');
      const first = new Map(rows.map(r => [r, r.getBoundingClientRect().top]));
      rows.sort((a, b) => dir === 'asc' ? a.dataset.id - b.dataset.id : b.dataset.id - a.dataset.id).forEach(r => body.appendChild(r));
      if (c.instant) return;
      rows.forEach(r => { const d = first.get(r) - r.getBoundingClientRect().top; if (d) r.animate([{ transform: `translateY(${d}px)` }, { transform: 'translateY(0px)' }], { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)' }); });
    }

    /* ----- form helpers ----- */
    function formReset() {
      FA('#apptForm [data-f]').forEach(e => e.setAttribute('data-mock-off', ''));
      const ti = F('#Title'); ti.value = ''; ti.removeAttribute('aria-invalid'); ti.removeAttribute('data-mock-focus');
      F('#titleError').setAttribute('data-mock-off', '');
      F('#HasTime').checked = false;
      F('#Type').value = ''; F('#typeValue').textContent = ''; F('#typeValue').setAttribute('data-mock-off', ''); F('#typePlaceholder').removeAttribute('data-mock-off');
      F('#Type-trigger').removeAttribute('data-mock-focus');
      F('#submitBtn svg').classList.remove('htmx-request');
      closePopover();
    }
    const field = name => F(`[data-f="${name}"]`);

    const scenes = {
      async panel(c) {
        cursorHide(); closePopover();
        F('#go404').hidden = false; F('#app').hidden = true;
        F('#leftList').innerHTML = ''; F('#topList').innerHTML = '';
        setSide(mobile ? 'drawer' : 'left'); view('vHome');
        route('admin'); net('GET', '/admin', '404 page not found');
        status('<i class="spin"></i>editing <b>panel.go</b>');
        await typeAll(PANEL, {
          mount: async () => { F('#go404').hidden = true; F('#app').hidden = false; flashContent(); net('GET', '/admin', '200'); },
          users: async c => addNav('users', c),
          appts: async c => addNav('appts', c),
          settings: async c => addNav('settings', c),
          top: async c => { if (mobile) setSide('left'); else flipToTop(c); await c.wait(500); },
        }, c);
        done();
        if (c.instant) return;
        await c.wait(600);
        if (mobile) {
          const btn = F('#navHeader .ir-nav-header-left button');
          await cursorTo(btn, c); await click(btn, c); setSide('drawer'); await c.wait(450);
        }
        const link = navLink('users');
        await cursorTo(link, c, .3); await click(link, c); active('users');
        net('GET', '/admin/users', '200 · hx-get → #content');
        if (mobile) setSide('left');
        await c.wait(300);
      },

      async table(c) {
        cursorHide(); closePopover(); buildShell(); active('users'); route('admin/users'); view('vUsers');
        tableReset(); net('GET', '/admin/users', '200');
        status('<i class="spin"></i>editing <b>users_table.go</b>');
        await typeAll(TABLE, {
          c0: async c => addCol(0, c),
          c1: async c => { addCol(1, c); show(F('#searchWrap'), c); },
          c2: async c => addCol(2, c),
          c3: async c => addCol(3, c),
          filter: async c => show(F('#pinned'), c),
        }, c);
        done();
        if (c.instant) return;
        await c.wait(500);
        // global search (debounced, server-side)
        const s = F('#Search');
        await cursorTo(s, c, .3); await click(s, c); s.setAttribute('data-mock-focus', '');
        await typeInto(s, 'ada', c, 130); F('#searchClear').style.display = '';
        await c.wait(300);
        net('GET', '/admin/users/table/data?search=ada', '200'); filterRows(tr => tr.dataset.name.includes('ada'));
        await c.wait(1400);
        const clr = F('#searchClear');
        await cursorTo(clr, c); await click(clr, c);
        s.value = ''; clr.style.display = 'none'; s.removeAttribute('data-mock-focus');
        net('GET', '/admin/users/table/data', '200'); filterRows(() => true);
        await c.wait(600);
        // the Role filter pinned above the table
        const fr = F('#filter-Role');
        await cursorTo(fr, c, .3); await click(fr, c); fr.setAttribute('data-mock-focus', '');
        await typeInto(fr, 'admin', c, 100);
        await c.wait(300);
        net('GET', '/admin/users/table/data?filter[Role]=admin', '200'); filterRows(tr => tr.dataset.role === 'admin');
        await c.wait(1400);
        fr.value = ''; fr.removeAttribute('data-mock-focus');
        net('GET', '/admin/users/table/data', '200'); filterRows(() => true);
        await c.wait(600);
        // sortable ID column
        const th = F('#sortID');
        await cursorTo(th, c, .2); await click(th, c);
        sortRows('asc', c); net('GET', '/admin/users/table/data?sort[ID]=asc&sort_order=ID', '200');
        await c.wait(900);
        await click(th, c);
        sortRows('desc', c); net('GET', '/admin/users/table/data?sort[ID]=desc&sort_order=ID', '200');
        await c.wait(1500);
        cursorHide();
      },

      async form(c) {
        cursorHide(); closePopover(); buildShell(); active('appts'); route('admin/appointments/create'); view('vCreate');
        formReset(); net('GET', '/admin/appointments/create', '200');
        status('<i class="spin"></i>editing <b>appointment_form.go</b>');
        await typeAll(FORM, {
          form: async c => show(field('footer'), c),
          title: async c => show(field('title'), c),
          switch: async c => show(field('switch'), c),
          type: async c => show(field('type'), c),
        }, c);
        done();
        if (c.instant) return;
        await c.wait(500);
        // 1. the Live() switch: the server re-renders the form and StartsAt becomes visible
        const sw = F('#HasTime');
        await cursorTo(sw, c, .5, .5); await click(sw, c); sw.checked = true;
        net('POST', `/admin/appointments/create/form/live?feid=${FEID}`, '200 · outerMorph');
        await c.wait(320);
        show(field('starts'), c); flash(field('starts'));
        await c.wait(1200);
        // 2. searchable select: options filter in the browser, no request
        const trg = F('#Type-trigger');
        await cursorTo(trg, c, .3); await click(trg, c); trg.setAttribute('data-mock-focus', ''); openPopover();
        await c.wait(400);
        await typeInto(F('#Type-search'), 'fol', c, 120);
        FA('#Type-listbox [role=option]').forEach(o => { o.style.display = o.dataset.v.toLowerCase().includes('fol') ? '' : 'none'; });
        await c.wait(300);
        const opt = F('#Type-listbox [data-v="Follow-up"]');
        await cursorTo(opt, c, .3);
        opt.style.background = 'var(--accent)'; opt.style.color = 'var(--accent-foreground)';
        await click(opt, c);
        F('#Type').value = 'Follow-up'; F('#typeValue').textContent = 'Follow-up';
        F('#typeValue').removeAttribute('data-mock-off'); F('#typePlaceholder').setAttribute('data-mock-off', '');
        closePopover(); trg.removeAttribute('data-mock-focus');
        await c.wait(500);
        // 3. submit with an empty title: 422 and a server-rendered error
        const btn = F('#submitBtn'), spin = btn.querySelector('svg');
        await cursorTo(btn, c, .4); await click(btn, c); spin.classList.add('htmx-request');
        await c.wait(650); spin.classList.remove('htmx-request');
        net('POST', `/admin/appointments/create/form/action?feid=${FEID}`, '422 · validation');
        F('#Title').setAttribute('aria-invalid', 'true'); F('#titleError').removeAttribute('data-mock-off'); flash(field('title'));
        await c.wait(1300);
        // 4. fill it in
        const ti = F('#Title');
        await cursorTo(ti, c, .2); await click(ti, c); ti.setAttribute('data-mock-focus', '');
        await typeInto(ti, 'Annual check-up', c, 55);
        ti.removeAttribute('data-mock-focus');
        await c.wait(300);
        // 5. submit: 200, then HX-Location reloads the create page
        await cursorTo(btn, c, .4); await click(btn, c); spin.classList.add('htmx-request');
        await c.wait(650); spin.classList.remove('htmx-request');
        net('POST', `/admin/appointments/create/form/action?feid=${FEID}`, '200 · HX-Location');
        await c.wait(400);
        net('GET', '/admin/appointments/create', '200 · morph #content');
        formReset(); ['footer', 'title', 'switch', 'type'].forEach(f => field(f).removeAttribute('data-mock-off'));
        flashContent(); cursorHide();
        await c.wait(1600);
      },
    };

    function select(name) {
      steps.forEach(s => {
        const on = s.dataset.scene === name;
        s.classList.toggle('on', on); s.setAttribute('aria-selected', String(on));
        $('.bar', s).style.width = '0%';
      });
      $('#fname').textContent = FILES[name];
    }
    async function loop(from) {
      const id = ++run;
      await ready;
      if (id !== run) return;
      fit();
      let i = ORDER.indexOf(from);
      for (;;) {
        const name = ORDER[i];
        select(name);
        try { await scenes[name](mk(id, REDUCED)); }
        catch (e) { if (e === CANCEL) return; throw e; }
        if (REDUCED) return;
        i = (i + 1) % ORDER.length;
      }
    }
    steps.forEach(s => s.addEventListener('click', () => { cursorHide(); loop(s.dataset.scene); }));
    return {
      start() { if (started) return; started = true; loop(REDUCED ? 'form' : 'panel'); },
      syncMock,
    };
  })();

  /* =====================================================================
     SPECIMENS
     ===================================================================== */

  // Ir-01: the compiler checks your admin
  (() => {
    const src = $('#tySrc'); if (!src) return;
    const lines = ['IconFn(func(ctx TableCellContext) *icon.Icon {', '    if ctx.Model.Role == "admin" {', '        return icons.UserLock', '    }', '    return icons.User', '})'];
    src.innerHTML = lines.map(l => `<span class="ln">${hl(l).replace('Model.Role', 'Model.<span class="fld" id="fld">Role</span>')}</span>`).join('');
    const fld = $('#fld'), out = $('#tyOut'), err = $('#tyErr');
    const ok = () => { out.innerHTML = '<span class="okc">✓ ok</span>'; err.classList.remove('show'); };
    onVisible($('#spTyped'), async still => {
      ok(); if (still) return;
      for (;;) {
        await sleep(1700);
        fld.classList.add('edit'); await sleep(450);
        fld.textContent = 'Rol'; await sleep(600);
        out.innerHTML = '<span>building…</span>'; await sleep(700);
        fld.classList.add('bad'); out.innerHTML = '<span class="errc">exit status 1</span>'; err.classList.add('show');
        await sleep(2700);
        fld.classList.remove('bad'); fld.textContent = 'Role'; await sleep(450);
        fld.classList.remove('edit'); err.classList.remove('show');
        out.innerHTML = '<span>building…</span>'; await sleep(600);
        ok();
      }
    });
  })();

  // Ir-02: a .Live() round trip
  (() => {
    const sw = $('#rSw'), rev = $('#rReveal'), val = $('#rVal');
    if (!sw) return;
    const fly = (el, there) => el.animate([
      { left: there ? '0%' : '100%', opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: 1, offset: .8 }, { left: there ? '100%' : '0%', opacity: 0 }
    ], { duration: 700, easing: 'cubic-bezier(.6,0,.3,1)' }).finished.catch(() => {});
    onVisible($('#spReact'), async still => {
      if (still) { sw.classList.add('on'); rev.classList.add('on'); val.textContent = 'true'; return; }
      let on = false;
      for (;;) {
        await sleep(1200);
        on = !on; sw.classList.toggle('on', on);
        await fly($('#pUp'), true);
        val.textContent = String(on); val.classList.add('flash'); await sleep(260); val.classList.remove('flash');
        await fly($('#pDn'), false);
        rev.classList.toggle('on', on);
        await sleep(1600);
      }
    });
  })();

  // Ir-03: same table, any driver
  (() => {
    const root = $('#spData .sd'); if (!root) return;
    const svg = $('#sdLines'), pulse = $('#sdPulse'), lab = $('#sdSrc');
    const srcs = $$('.dsrc', root), rows = $$('.sd-r', root);
    let geo = [], cur = 0;
    function layout() {
      const R = root.getBoundingClientRect(), T = $('#sdTbl').getBoundingClientRect();
      const tx = T.left - R.left + T.width / 2, ty = T.top - R.top;
      geo = srcs.map(s => { const S = s.getBoundingClientRect(); const x = S.left - R.left + S.width / 2, y = S.bottom - R.top; return { x, y, tx, ty, my: (y + ty) / 2 }; });
      svg.innerHTML = geo.map((p, i) => `<path class="${i === cur ? 'on' : ''}" d="M${p.x},${p.y} C${p.x},${p.my} ${p.tx},${p.my} ${p.tx},${p.ty}"/>`).join('');
    }
    const bez = (a, b, c, d, t) => { const u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d; };
    function set(i) { cur = i; srcs.forEach((s, j) => s.classList.toggle('on', j === i)); $$('path', svg).forEach((p, j) => p.classList.toggle('on', j === i)); }
    layout(); set(0);
    addEventListener('resize', layout);
    onVisible($('#spData'), async still => {
      layout(); if (still) return;
      for (;;) {
        await sleep(1500);
        set((cur + 1) % srcs.length);
        const p = geo[cur], kf = [];
        for (let k = 0; k <= 16; k++) { const t = k / 16; kf.push({ transform: `translate(${bez(p.x, p.x, p.tx, p.tx, t)}px, ${bez(p.y, p.my, p.my, p.ty, t)}px)`, opacity: k === 0 ? 0 : 1 }); }
        await pulse.animate(kf, { duration: 650, easing: 'ease-in-out' }).finished.catch(() => {});
        lab.textContent = srcs[cur].textContent;
        for (const r of rows) { r.classList.add('flash'); await sleep(80); }
        await sleep(260); rows.forEach(r => r.classList.remove('flash'));
      }
    });
  })();

  // Ir-04: themes + plugins (sunset is Iridium's out-of-the-box theme)
  (() => {
    const ui = $('#soUi'); if (!ui) return;
    const name = $('#soTheme');
    const THEMES = [
      ['sunset · default', '#c94a1c', '#ffffff', '10px'],
      ['neutral', '#27272a', '#fafafa', '10px'],
      ['cobalt', '#3466ff', '#ffffff', '8px'],
      ['emerald', '#059669', '#ffffff', '6px'],
      ['rose', '#e11d48', '#ffffff', '12px'],
      ['violet', '#7c3aed', '#ffffff', '10px'],
    ];
    const apply = ([n, c, f, r]) => { ui.style.setProperty('--acc-t', c); ui.style.setProperty('--acc-t-ink', f); ui.style.setProperty('--r', r); name.textContent = 'theme: ' + n; };
    onVisible($('#spOpen'), async still => {
      const plugs = ['#pl1', '#pl2', '#pl3'].map(s => $(s));
      if (still) { plugs.forEach(p => p.classList.add('show')); return; }
      for (const p of plugs) { await sleep(450); p.classList.add('show'); }
      let i = 0;
      for (;;) { await sleep(1600); i = (i + 1) % THEMES.length; apply(THEMES[i]); }
    });
  })();

  // 02: swapping a view in the bootstrap registry
  (() => {
    const codeEl = $('#swapCode'); if (!codeEl) return;
    const reg = $('#regSwitchVal'), row = $('#regSwitch'), st = $('#swapState'), slots = $$('.sw-slot');
    const SRC = [
      'bootstrap.RegisterNamedView[*components.SwitchConcrete](',
      '    views.FormSwitch,',
      '    func(s *components.SwitchConcrete) (templ.Component, error) {',
      '        return ui.PillSwitch(s), nil',
      '    },',
      ')',
    ];
    const def = s => `<span class="irk-switch${s.dataset.on === '1' ? ' on' : ''}"></span>`;
    const pill = s => `<span class="pill${s.dataset.on === '1' ? ' on' : ''}"><i>Off</i><i>On</i></span>`;
    const paint = fn => slots.forEach(s => { s.innerHTML = fn(s); });
    paint(def);
    onVisible($('#swapDemo'), async still => {
      if (still) { codeEl.innerHTML = SRC.map(l => `<span class="ln">${hl(l)}</span>`).join(''); paint(pill); reg.textContent = 'ui.PillSwitch'; row.classList.add('hot'); st.innerHTML = 'views.FormSwitch → <b>ui.PillSwitch</b> · 4 switches on 3 pages'; return; }
      for (;;) {
        codeEl.innerHTML = ''; paint(def); reg.textContent = 'iridium'; row.classList.remove('hot');
        st.innerHTML = 'views.FormSwitch → <b>iridium default</b>';
        await sleep(1500);
        for (const l of SRC) { codeEl.insertAdjacentHTML('beforeend', `<span class="ln">${hl(l)}</span>`); await sleep(170); }
        await sleep(400);
        row.classList.add('hot'); reg.textContent = 'ui.PillSwitch';
        for (const s of slots) { await sleep(150); s.innerHTML = pill(s); s.classList.add('swapflash'); setTimeout(() => s.classList.remove('swapflash'), 700); }
        st.innerHTML = 'views.FormSwitch → <b>ui.PillSwitch</b> · 4 switches on 3 pages';
        await sleep(3800);
      }
    });
  })();

  // 03: try it. A real Iridium app (sandbox/), compiled to WebAssembly and run by
  // a service worker (public/sandbox/sw.js) that answers /sandbox/* requests.
  const Try = (() => {
    const frame = $('#tryFrame'); if (!frame) return { sync() {} };
    const start = $('#tryStart'), poster = $('#tryPoster'), state = $('#tryState'), err = $('#tryErr');
    const lines = $('#tryLines'), count = $('#tryCount');
    const CODE = [
      'func GetShipmentsTable() *ShipmentTable {',
      '    return Table(getDriver()).',
      '        Live().',
      '        InfiniteScroll().',
      '        ClickToSelect().',
      '        DragSelectRows().',
      '        RightClickContextMenu().',
      '        DoubleClickModalForm(GetShipmentForm()).',
      '        Columns(',
      '            TextColumn("Ref").Searchable().ClickToCopy(),',
      '            TextColumn("Customer").Searchable().Sortable(),',
      '            SelectColumn("Carrier").Options(carrierOptions()).',
      '                UpdateUsing(changeCarrier),',
      '            BadgeColumn("Status").CustomColorFn(statusColor),',
      '            // … Route, Priority, Pkgs, Weight, ETA',
      '        ).',
      '        Filters(',
      '            TabFilter("Carrier").Tabs(carrierOptions()).Multiple(),',
      '            SelectFilter("Status").Options(statusOptions()).Multiple(),',
      '            SwitchFilter("Urgent").Label("High priority only"),',
      '        ).',
      '        BulkActions(',
      '            BulkAction("Hold").Shortcut("CMD+H").RequiresConfirmation().',
      '                Callback(func(ctx *TableBulkAction[Shipment]) error {',
      '                    return setStatus(ctx, ctx.Models, OnHold, "held")',
      '                }),',
      '            BulkAction("Reassign").Label("Change carrier").',
      '                ModalForm(GetReassignForm()),',
      '            BulkAction("Delete").Destructive().RequiresConfirmation(),',
      '        )',
      '}',
    ];
    $('#tryCode').innerHTML = CODE.map(l => `<span class="ln">${hl(l)}</span>`).join('');

    const setState = (text, cls) => { state.textContent = text; state.className = 'st ' + (cls || ''); };
    setState('not started', 'idle');
    fetch('/sandbox/rt/manifest.json').then(r => r.json()).then(m => { if (m.size) $('#trySize').textContent = (m.size / 1048576).toFixed(1) + ' MB'; }).catch(() => {});

    let n = 0, worker = null, timer = null;
    function log(r) {
      const path = r.path.replace(/^\/sandbox/, '').replace(/([?&])(_iridium_state|feid)=[^&]*/g, '$1$2=…');
      const li = document.createElement('li');
      li.className = r.stream ? 'sse' : r.method === 'GET' ? 'get' : 'ev';
      li.innerHTML = `<span class="k">${r.method}</span><span class="v" title="${esc(path)}">${esc(path)}</span><span class="ms">${r.stream ? 'stream' : r.status + ' · ' + r.ms + 'ms'}</span>`;
      lines.append(li);
      while (lines.children.length > 40) lines.firstChild.remove();
      count.textContent = ++n;
    }
    // Iridium keeps its light/dark choice in localStorage "theme"; follow the site's.
    const theme = () => (html.dataset.theme === 'light' ? 'light' : 'dark');
    function sync() {
      try { localStorage.setItem('theme', theme()); } catch (e) { /* private mode */ }
      try {
        const dm = frame.contentWindow?.Alpine?.store('darkMode');
        if (dm && dm.on !== (theme() === 'dark')) dm.toggle();
      } catch (e) { /* not loaded yet */ }
    }
    // Size the frame to the panel page, so the table sits at the height Iridium gives it.
    let ro = null;
    function fit() {
      const D = frame.contentDocument, content = D && D.getElementById('content');
      if (!content) return;
      const apply = () => { frame.style.height = Math.max(480, Math.ceil(content.getBoundingClientRect().bottom) + 4) + 'px'; };
      ro?.disconnect();
      ro = new ResizeObserver(apply);
      ro.observe(content.firstElementChild || content);
      apply();
    }
    function activated(w) {
      return new Promise(res => {
        if (w.state === 'activated') return res(w);
        w.addEventListener('statechange', () => { if (w.state === 'activated') res(w); });
      });
    }
    async function boot() {
      if (!('serviceWorker' in navigator)) throw new Error('This browser has no service workers, which the demo needs.');
      navigator.serviceWorker.addEventListener('message', e => { if (e.data?.type === 'iridium-request') log(e.data); });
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
      timer = setInterval(() => { if (document.visibilityState === 'visible') worker?.postMessage('ping'); }, 20000);
    }
    start.addEventListener('click', async () => {
      start.disabled = true; err.hidden = true;
      start.textContent = 'Starting Iridium…'; setState('downloading', 'busy');
      try {
        await boot();
        sync();
        setState('loading page', 'busy');
        frame.addEventListener('load', () => { sync(); fit(); setState('running in your browser'); }, { once: true });
        frame.src = '/sandbox/shipments';
        frame.hidden = false; poster.hidden = true;
      } catch (e) {
        clearInterval(timer);
        start.disabled = false; start.textContent = 'Try again';
        err.textContent = e.message; err.hidden = false; setState('failed', 'err');
      }
    });
    return { sync };
  })();

  // 03: htmx attributes, default debounce vs blur
  (() => {
    const hxCode = $('#hxCode'); if (!hxCode) return;
    const CODE = ['FormInput("Email").Live().', '    Attributes(templ.Attributes{', '        "hx-trigger": "blur",', '    }),'];
    hxCode.innerHTML = CODE.map(l => `<span class="ln">${hl(l)}</span>`).join('');
    const OUT = [
      '<input type="text" name="Email" class="ir-input"',
      '  data-iridium-live-field="Email"',
      '  data-iridium-live-policy="replace"',
      '  hx-post="/admin/users/create/form/live?feid=…"',
      '  hx-trigger="blur"',
      '  hx-target="closest form"',
      '  hx-swap="outerMorph">',
    ];
    $('#hxOut').innerHTML = OUT.map((l, i) => `<span class="ln${i === 4 ? ' won' : ''}">${hlHtml(l)}</span>`).join('');
    const lanes = ['#laneA', '#laneB'].map(s => {
      const el = $(s);
      return { el, val: $('.val', el), input: $('.lane-in', el), track: $('.track', el), cnt: $('.cnt b', el), n: 0 };
    });
    const TEXT = 'ada@acme.dev', WINDOW = 4600;
    // keystroke times: "ada@" then a pause, then "acme.dev", then the field loses focus
    const times = []; let t = 250;
    for (let i = 0; i < TEXT.length; i++) { times.push(t); t += i === 3 ? 900 : 120; }
    const blurAt = times[times.length - 1] + 900;
    const pos = ms => (ms / WINDOW * 100).toFixed(2) + '%';
    function reset() { lanes.forEach(l => { l.val.textContent = ''; l.track.innerHTML = ''; l.n = 0; l.cnt.textContent = '0'; l.input.classList.remove('focus'); }); }
    function req(l, at) { l.n++; l.cnt.textContent = String(l.n); l.track.insertAdjacentHTML('beforeend', `<span class="req" style="left:${pos(at)}">POST</span>`); }
    function finalState() {
      lanes.forEach(l => { l.val.textContent = TEXT; times.forEach(k => l.track.insertAdjacentHTML('beforeend', `<i class="kst" style="left:${pos(k)}"></i>`)); });
      req(lanes[0], times[3] + 500); req(lanes[0], times[times.length - 1] + 500);
      lanes[1].track.insertAdjacentHTML('beforeend', `<i class="blur" style="left:${pos(blurAt)}"></i>`); req(lanes[1], blurAt);
    }
    onVisible($('#hxDemo'), async still => {
      if (still) { finalState(); return; }
      for (;;) {
        reset();
        lanes.forEach(l => l.input.classList.add('focus'));
        const t0 = performance.now(), fired = new Set();
        const debounceAt = [times[3] + 500, times[times.length - 1] + 500];
        let k = 0;
        while (performance.now() - t0 < blurAt + 500) {
          const now = performance.now() - t0;
          while (k < times.length && now >= times[k]) {
            lanes.forEach(l => { l.val.textContent = TEXT.slice(0, k + 1); l.track.insertAdjacentHTML('beforeend', `<i class="kst" style="left:${pos(times[k])}"></i>`); });
            k++;
          }
          debounceAt.forEach(d => { if (now >= d && !fired.has(d)) { fired.add(d); req(lanes[0], d); } });
          if (now >= blurAt && !fired.has('blur')) {
            fired.add('blur');
            lanes.forEach(l => l.input.classList.remove('focus'));
            lanes[1].track.insertAdjacentHTML('beforeend', `<i class="blur" style="left:${pos(blurAt)}"></i>`);
            req(lanes[1], blurAt);
          }
          await sleep(30);
        }
        await sleep(2600);
      }
    });
  })();

  // 04: live tables, one UpdateByFEID call and every open copy refreshes over SSE
  const Live = (() => {
    const demo = $('#liveDemo'); if (!demo) return { sync() {} };
    const codeEl = $('#liveCode'), lines = $('#liveLines');
    const CODE = [
      ['func GetOrdersTable() *OrderTable {'],
      ['    return Table(gormdriver.Get[Order]()).'],
      ['        FEID("orders").'],
      ['        Live().', 'live'],
      ['        Columns('],
      ['            TextColumn("Customer"),'],
      ['            BadgeColumn("Status"),'],
      ['            TextColumn("Total"),'],
      ['        )'],
      ['}'],
      [''],
      ["// a webhook, a job, another user's save"],
      ['func markPaid(order *Order) {'],
      ['    db.Model(order).Update("Status", "paid")'],
      ['    sse.GlobalBroker.UpdateByFEID("orders")', 'push'],
      ['}'],
    ];
    codeEl.innerHTML = CODE.map(([l, k]) => `<span class="ln"${k ? ` data-k="${k}"` : ''}>${hl(l) || ' '}</span>`).join('');
    const hot = (k, on) => { const el = $(`[data-k="${k}"]`, codeEl); if (el) el.classList.toggle('won', on); };

    // Iridium's wire format for UpdateByFEID, and the refresh each listening table sends
    const FRAME = 'data: {"type":"sync-orders","payload":null}';
    const GET = 'GET /admin/orders/table/row?…&live_refresh=true';
    const TIP = {
      paused: 'Live updates paused. Click to resume.',
      waiting: 'Live updates paused; an update is waiting. Click to resume.',
    };
    const START = [
      { id: 1042, name: 'Ada Lovelace', status: 'pending', total: '$240.00' },
      { id: 1041, name: 'Grace Hopper', status: 'paid', total: '$1,180.00' },
      { id: 1040, name: 'Alan Turing', status: 'shipped', total: '$96.50' },
    ];
    let rows = [], changed = null;

    const viewers = $$('.browser', demo).map(b => ({ who: b.dataset.who, frame: $('iframe', b), body: $('.browser-body', b), mark: $('.mark', b), st: $('[data-st]', b), D: null, scale: 1, paused: false }));
    const attach = v => new Promise(res => {
      const tryIt = () => {
        try { if (v.frame.contentWindow && v.frame.contentWindow.mockReady) { v.D = v.frame.contentDocument; paintMock(v.D); fit(v); res(); return true; } } catch (e) { /* not ready */ }
        return false;
      };
      if (tryIt()) return;
      v.frame.addEventListener('load', tryIt);
      addEventListener('message', e => { if (e.source === v.frame.contentWindow && e.data && e.data.type === 'iridium-mock-ready') tryIt(); });
    });
    const ready = Promise.all(viewers.map(attach));

    function fit(v) {
      if (!v.D) return;
      const W = v.body.clientWidth - 10;
      if (W <= 0) return;
      const vw = Math.max(440, W), s = W / vw;
      v.frame.style.width = vw + 'px';
      const h = Math.ceil(v.D.querySelector('.mock-page').getBoundingClientRect().height);
      Object.assign(v.frame.style, { height: h + 'px', transform: s === 1 ? 'none' : `scale(${s})` });
      v.body.style.height = Math.round(h * s) + 'px';
      v.scale = s;
    }
    addEventListener('resize', () => viewers.forEach(fit));

    const rowHtml = r => `<tr class="ir-table-row" key="${r.id}" data-row-id="${r.id}" tabindex="-1"><td data-col-key="Customer"><span class="ir-table-cell-content">${esc(r.name)}</span></td><td data-col-key="Status"><span class="ir-badge-primary">${esc(r.status)} </span></td><td data-col-key="Total"><span class="ir-table-cell-content">${esc(r.total)}</span></td><td class="ir-table-spacer-cell"></td></tr>`;
    // Like Iridium's morph: rows that didn't change stay put, the rest are patched or inserted
    function render(v) {
      const body = v.D.getElementById('table-body-orders');
      rows.forEach((r, i) => {
        let tr = body.querySelector(`[data-row-id="${r.id}"]`);
        if (!tr) {
          body.insertAdjacentHTML('beforeend', rowHtml(r));
          tr = body.lastElementChild;
        } else {
          const badge = tr.querySelector('[data-col-key="Status"] span');
          if (badge.textContent.trim() !== r.status) badge.textContent = r.status + ' ';
        }
        if (body.children[i] !== tr) body.insertBefore(tr, body.children[i]);
      });
      Array.from(body.children).slice(rows.length).forEach(tr => tr.remove());
      v.D.getElementById('total').textContent = `Total: ${rows.length} records`;
      fit(v);
    }
    // our marker beside the frame, pointing at the row that changed (Iridium itself only pulses the dot)
    function mark(v, id) {
      const tr = v.D.querySelector(`[data-row-id="${id}"]`); if (!tr) return;
      const r = tr.getBoundingClientRect();
      Object.assign(v.mark.style, { top: r.top * v.scale + 'px', height: r.height * v.scale + 'px' });
      v.mark.classList.remove('on'); void v.mark.offsetWidth; v.mark.classList.add('on');
      clearTimeout(v.markT); v.markT = setTimeout(() => v.mark.classList.remove('on'), 1800);
    }
    function dot(v, { enabled, pending, pulse } = {}) {
      const b = v.D.getElementById('liveDot');
      if (enabled !== undefined) {
        b.dataset.liveEnabled = String(enabled);
        b.setAttribute('aria-pressed', String(enabled));
        b.setAttribute('aria-label', enabled ? 'Pause live table updates' : 'Resume live table updates');
      }
      if (pending !== undefined) b.dataset.livePending = String(pending);
      if (pulse) { b.dataset.livePulse = 'false'; void b.offsetWidth; b.dataset.livePulse = 'true'; setTimeout(() => { b.dataset.livePulse = 'false'; }, 900); }
    }
    function tip(v, text) {
      const t = v.D.getElementById('liveTip');
      t.hidden = !text;
      if (text) t.firstElementChild.textContent = text;
    }
    function state(v, text) { v.st.textContent = text; v.st.classList.toggle('paused', text !== 'live'); }
    function log(kind, k, html) {
      lines.insertAdjacentHTML('beforeend', `<li class="${kind}"><span class="k">${esc(k)}</span><span class="v">${html}</span></li>`);
      while (lines.children.length > 11) lines.firstElementChild.remove();
    }
    async function cursorTo(v, el) {
      const cur = v.D.getElementById('cursor'), r = el.getBoundingClientRect();
      cur.classList.add('show');
      cur.style.transform = `translate(${(r.left + r.width / 2).toFixed(1)}px, ${(r.top + r.height * .6).toFixed(1)}px)`;
      await sleep(700);
      cur.classList.remove('click'); void cur.offsetWidth; cur.classList.add('click');
      await sleep(220);
    }
    function cursorAway(v) {
      const cur = v.D.getElementById('cursor');
      cur.classList.remove('show');
      cur.style.transform = `translate(${v.D.documentElement.clientWidth * .55}px, ${v.D.documentElement.clientHeight * .9}px)`;
    }

    function refresh(v) {
      log('get', v.who, `${esc(GET)} <b>200</b>`);
      render(v);
      dot(v, { pulse: true });
      if (changed) mark(v, changed);
    }
    // what happens server side: change the data, then one UpdateByFEID
    async function broadcast(source, what, mutate) {
      log('ev', source, esc(what));
      await sleep(420);
      mutate();
      hot('push', true);
      log('go', 'go', esc('sse.GlobalBroker.UpdateByFEID("orders")'));
      await sleep(320);
      viewers.forEach(v => log('sse', '→ ' + v.who, esc(FRAME)));
      await sleep(260);
      for (const v of viewers) {
        if (v.paused) {
          dot(v, { pending: true });
          state(v, 'paused · update waiting');
          tip(v, TIP.waiting);
          log('note', v.who, 'paused, so the update waits');
        } else {
          refresh(v);
        }
        await sleep(140);
      }
      await sleep(500);
      hot('push', false);
    }
    const setStatus = (id, status) => { rows = rows.map(r => (r.id === id ? { ...r, status } : r)); changed = id; };
    const addRow = r => { rows = [r, ...rows]; changed = r.id; };

    function reset() {
      rows = START.map(r => ({ ...r })); changed = null;
      lines.innerHTML = '';
      log('idle', 'maya', 'listening for sync-orders');
      log('idle', 'sam', 'listening for sync-orders');
      viewers.forEach(v => { v.paused = false; render(v); dot(v, { enabled: true, pending: false }); tip(v, null); state(v, 'live'); cursorAway(v); });
    }
    function finalState() {
      rows = [{ id: 1043, name: 'Linus Torvalds', status: 'pending', total: '$310.00' }, ...START.map(r => ({ ...r }))];
      setStatus(1042, 'paid'); setStatus(1041, 'shipped'); changed = null;
      lines.innerHTML = '';
      log('ev', 'webhook', 'stripe · payment.succeeded · order 1042');
      log('go', 'go', esc('sse.GlobalBroker.UpdateByFEID("orders")'));
      viewers.forEach(v => log('sse', '→ ' + v.who, esc(FRAME)));
      viewers.forEach(v => { log('get', v.who, `${esc(GET)} <b>200</b>`); render(v); });
    }

    onVisible(demo, async still => {
      await ready;
      if (still) { finalState(); return; }
      const sam = viewers[1];
      for (;;) {
        reset();
        await sleep(1600);
        await broadcast('webhook', 'stripe · payment.succeeded · order 1042', () => setStatus(1042, 'paid'));
        await sleep(1700);
        await broadcast('job', 'orders.import · new order 1043', () => addRow({ id: 1043, name: 'Linus Torvalds', status: 'pending', total: '$310.00' }));
        await sleep(1900);
        // sam pauses live updates from the dot
        await cursorTo(sam, sam.D.getElementById('liveDot'));
        sam.paused = true; dot(sam, { enabled: false }); tip(sam, TIP.paused); state(sam, 'paused');
        log('note', 'sam', 'paused live updates');
        await sleep(1300);
        await broadcast('maya', 'marks order 1041 shipped', () => setStatus(1041, 'shipped'));
        await sleep(2300);
        // and resumes: the waiting update comes in
        await cursorTo(sam, sam.D.getElementById('liveDot'));
        sam.paused = false; tip(sam, null); dot(sam, { enabled: true, pending: false }); state(sam, 'live');
        log('note', 'sam', 'resumed');
        await sleep(260);
        refresh(sam);
        await sleep(500);
        cursorAway(sam);
        await sleep(3600);
      }
    });
    return { sync() { viewers.forEach(v => paintMock(v.D)); } };
  })();

  // 05: files → one binary → a server
  (() => {
    const stage = $('#stage'); if (!stage) return;
    const lines = $$('#term > div'), bin = $('#bin'), led = $('#led'), port = $('#port'), slots = $$('.srv-slot');
    const FILES = ['main.go', 'panel.go', 'users_table.go', 'go.mod', 'layout.templ', 'appointment_form.go', 'theme.css', 'table.templ', 'htmx.min.js', 'icons/', 'form.templ', 'alpine.min.js'];
    const NOT_NEEDED = ['node_modules/', 'package.json', 'vite.config.ts'];
    const chips = [...FILES.map(f => [f, false]), ...NOT_NEEDED.map(f => [f, true])].map(([f, js]) => {
      const e = document.createElement('div'); e.className = 'file' + (js ? ' js' : ''); e.textContent = f; e.setAttribute('aria-hidden', 'true'); stage.appendChild(e); return e;
    });
    function geometry() {
      const S = stage.getBoundingClientRect(), V = stage.querySelector('.server').getBoundingClientRect(), B = bin.getBoundingClientRect();
      return { S, V, B, side: V.left - S.left > S.width * .5 && V.top - S.top < S.height * .4 };
    }
    // lay chips out in the space beside (desktop) or above (phone) the server
    function scatter() {
      const { S, V, side } = geometry();
      const Wc = chips.map(e => e.offsetWidth), H = chips[0].offsetHeight, GAP = 10, PAD = 14;
      const availW = (side ? V.left - S.left - PAD : S.width) - PAD * 2;
      const availH = (side ? S.height : V.top - S.top - PAD) - PAD * 2;
      let cols = 3, cw = [];
      for (; cols >= 1; cols--) {
        cw = Array.from({ length: cols }, (_, c) => Math.max(...Wc.filter((_, i) => i % cols === c)));
        if (cols === 1 || cw.reduce((a, b) => a + b, 0) + GAP * (cols - 1) <= availW) break;
      }
      const rows = Math.ceil(chips.length / cols), step = Math.min(H + 14, availH / rows);
      const y0 = PAD + Math.max(0, (availH - rows * step) / 2);
      const xs = cw.map((_, c) => PAD + cw.slice(0, c).reduce((a, b) => a + b + GAP, 0));
      chips.forEach((e, i) => { e.style.left = xs[i % cols] + 'px'; e.style.top = y0 + ((i / cols) | 0) * step + 'px'; e.style.opacity = 1; e.style.transform = 'none'; });
    }
    function collapse(e) {
      const { S, B } = geometry();
      e.style.left = B.left + B.width / 2 - S.left - e.offsetWidth / 2 + 'px';
      e.style.top = B.top + B.height / 2 - S.top - e.offsetHeight / 2 + 'px';
      e.style.opacity = 0; e.style.transform = 'scale(.4)';
    }
    function final() { lines.forEach(l => l.classList.add('show')); chips.forEach(e => { e.style.opacity = 0; }); bin.classList.add('show', 'sent'); slots[0].classList.add('fill'); led.classList.add('on'); port.classList.add('on'); port.textContent = 'listening :3333'; }
    scatter();
    if (document.fonts) document.fonts.ready.then(scatter);
    onVisible($('#shipDemo'), async still => {
      if (still) { final(); return; }
      for (;;) {
        lines.forEach(l => l.classList.remove('show')); bin.className = 'bin';
        led.classList.remove('on'); port.classList.remove('on'); port.textContent = ':3333 —'; slots.forEach(s => s.classList.remove('fill'));
        scatter(); await sleep(900);
        lines[0].classList.add('show'); await sleep(500);
        chips.forEach(e => { if (e.classList.contains('js')) { e.style.opacity = 0; e.style.transform = 'translateY(-14px)'; } });
        lines[1].classList.add('show'); await sleep(700);
        chips.forEach((e, i) => { if (!e.classList.contains('js')) setTimeout(() => collapse(e), i * 45); });
        await sleep(900);
        bin.classList.add('show'); lines[2].classList.add('show'); await sleep(900);
        lines[3].classList.add('show'); await sleep(300);
        bin.classList.add('sent'); await sleep(850);
        slots[0].classList.add('fill'); lines[4].classList.add('show'); await sleep(600);
        lines[5].classList.add('show'); await sleep(500);
        led.classList.add('on'); port.classList.add('on'); port.textContent = 'listening :3333'; lines[6].classList.add('show');
        await sleep(3400);
      }
    });
  })();

  /* =====================================================================
     IDEAS — the "What you can build" cards turn over to show another idea.
     The six in the HTML join the deck once flipped away, so no idea shows twice at once.
     ===================================================================== */
  (() => {
    const grid = $('#ideas');
    if (!grid) return;
    const MORE = [
      ['ops', 'Runbooks as forms', 'Each step of an on-call procedure becomes an action with typed inputs, permission checks and a log of who ran it.'],
      ['ml', 'Dataset labelling', 'Review, tag and correct model outputs in a live table. A lighter Label Studio you deploy as one binary.'],
      ['debug', 'A debug panel inside your program', 'Mount a panel in a game server or long-running worker and browse its live state while it runs.'],
      ['appliances', 'Setup pages for devices', 'Routers, NAS boxes, 3D printers and radio gear. Cross-compile for ARM and ship the UI inside the firmware.'],
      ['retail', 'Kiosks and point of sale', 'A touchscreen till or check-in kiosk on a cheap mini PC, running offline from a local SQLite file.'],
      ['schema', 'Point it at a database', 'Read a Postgres or SQLite schema and generate the resources. Typed Go builders keep the output easy to review.'],
      ['self-hosting', 'A back office inside Caddy', 'Build a panel into Caddy with <code>xcaddy</code>, and your web server ships with its own admin.'],
      ['private', 'An admin only your tailnet can see', 'Join your Tailscale network with <code>tsnet</code> and the panel never touches the public internet.'],
      ['multiplayer', 'Shared live boards', 'Form state lives on the server, so a whole team can watch one incident board change as people edit it.'],
      ['portable', 'An internal tool in one file', 'Hand someone a WebAssembly build that opens in their browser. No hosting and nothing to install.'],
      ['games', 'Game server admin', 'Kick players, edit inventories and watch live stats for a game server written in Go.'],
      ['homelab', 'A homelab control room', 'Containers, backups and DNS records in one panel, served from the box under your desk.'],
      ['science', 'Lab instrument control', 'Stream readings over SSE and set run parameters with validated forms from any laptop in the lab.'],
      ['kubernetes', 'A UI for your operator', 'Your operator is already Go. Give its custom resources tables, forms and actions in the same binary.'],
      ['support', 'A support desk for your app', 'Look up users, refund orders and resend emails, with every action gated by policy and logged.'],
      ['iot', 'A device fleet dashboard', 'Devices check in, a live table shows who is online, and a bulk action pushes config to a hundred at once.'],
      ['finance', 'Reconciliation screens', 'Match bank lines to invoices with inline edits and bulk actions, on data that never leaves your server.'],
      ['publishing', 'A CMS for a static site', 'Edit content in Iridium, then let a Go build step publish it as plain HTML.'],
      ['education', 'Classroom tools', 'Grades and attendance in a laptop app a teacher can run without an IT department.'],
      ['config', 'Feature flags and settings', 'Toggle flags and edit limits, with every open copy updated over SSE the moment someone saves.'],
    ].map(([k, h, p]) => ({ k, h, p }));

    const cards = $$('.idea', grid).map(el => {
      const front = $('.face', el), back = $('.face.back', el);
      return { el, front, back, idea: { k: $('.bi', front).textContent, h: $('h3', front).textContent, p: $('p', front).innerHTML }, at: 0 };
    });
    const deck = MORE.slice();
    for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }

    // Fill the face that's turned away, then turn the card. Idea text is the static copy above.
    function flip(card) {
      const next = deck.shift();
      deck.push(card.idea);
      card.idea = next;
      const turned = card.el.classList.contains('flipped');
      const hidden = turned ? card.front : card.back, shown = turned ? card.back : card.front;
      hidden.innerHTML = `<div class="bi">${esc(next.k)}</div><h3>${esc(next.h)}</h3><p>${next.p}</p>`;
      hidden.removeAttribute('aria-hidden');
      shown.setAttribute('aria-hidden', 'true');
      card.el.classList.toggle('flipped', !turned);
      card.at = Date.now();
    }

    cards.forEach(card => $('.idea-flip', card.el).addEventListener('click', () => flip(card)));
    if (REDUCED) return; // nothing turns by itself; a click still swaps the idea

    let inView = false, paused = false, last = null;
    new IntersectionObserver(es => { inView = es[0].isIntersecting; }, { threshold: .25 }).observe(grid);
    grid.addEventListener('mouseenter', () => { paused = true; });
    grid.addEventListener('mouseleave', () => { paused = false; });
    grid.addEventListener('focusin', () => { paused = true; });
    grid.addEventListener('focusout', () => { paused = false; });
    setInterval(() => {
      if (!inView || paused || document.hidden) return;
      const now = Date.now();
      const pick = cards.filter(c => c !== last && now - c.at > 5000);
      if (!pick.length) return;
      last = pick[Math.floor(Math.random() * pick.length)];
      flip(last);
    }, 2600);
  })();

  document.addEventListener('iridium:theme', () => { Forge.syncMock(); Live.sync(); Try.sync(); });
  Forge.start();
})();
