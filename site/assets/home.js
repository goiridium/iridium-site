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
  const TY = new Set(['ServeMux', 'Panel', 'Field', 'TableCell', 'Appointment', 'TableCellContext', 'FieldContext', 'Icon', 'UserTable', 'AppointmentForm', 'User', 'SwitchConcrete', 'Component', 'Attributes', 'OrderTable', 'Order', 'ShipmentTable', 'Shipment', 'TableBulkAction', 'TableRowAction', 'Invoice']);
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

  // Hold a demo box at the height of the tallest state it ever shows, so typing code in
  // and clearing it out never pushes the rest of the page around. Re-measured when the
  // width or the fonts change, since both move where lines wrap.
  function reserve(el, ...states) {
    if (!el) return;
    const measure = () => {
      const keep = el.innerHTML;
      el.style.minHeight = '';
      let h = 0;
      for (const s of states) { el.innerHTML = s; h = Math.max(h, el.offsetHeight); }
      el.innerHTML = keep;
      el.style.minHeight = h + 'px';
    };
    measure();
    let w = innerWidth;
    addEventListener('resize', () => { if (innerWidth !== w) { w = innerWidth; measure(); } });
    document.fonts?.ready.then(measure);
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
      ['    return panel.New(mux).'],
      ['        ID("admin").'],
      ['        Path("admin").', 'mount'],
      ['        PanelItems('],
      ['            users.Page(),', 'users'],
      ['            appointments.Page(),', 'appts'],
      ['            settings.Page(),', 'settings'],
      ['        ).'],
      ['        PanelMiddleware(middleware.Spa)'],
      ['}'],
    ];
    // the generator Iridium ships: it writes the typed helpers (Table, TextColumn, …) beside the file
    const gen = type => [`//go:generate go run github.com/goiridium/iridium/cmd/alias -group=resource -type=${type}`, 'gen'];
    const TABLE = [
      gen('User'),
      ['func GetUsersTable() *UserTable {'],
      ['    return Table(slicedriver.New(&users, nil)).'],
      ['        Columns('],
      ['            TextColumn("ID").Sortable(),', 'c0'],
      ['            TextColumn("Name").Searchable(),', 'c1'],
      ['            TextColumn("Email").Searchable(),', 'c2'],
      ['            IconColumn("Role").'],
      ['                IconFn(func(ctx TableCellContext) *icon.Icon {'],
      ['                    if ctx.Model.Role == "admin" {'],
      ['                        return icons.UserLock'],
      ['                    }'],
      ['                    return icons.User'],
      ['                }),', 'c3'],
      ['        ).'],
      ['        Filters('],
      ['            TabFilter("Role").Tabs(roles).Pinned(),', 'filter'],
      ['        )'],
      ['}'],
    ];
    const FORM = [
      gen('Appointment'),
      ['func GetAppointmentForm() *AppointmentForm {'],
      ['    return Form(slicedriver.New(&appointments, nil)).Schema(', 'form'],
      ['        FormInput("Title").Required(),', 'title'],
      ['        FormSwitch("HasTime").Label("Has time").Live(),', 'switch'],
      ['        FormTime("StartsAt").Label("Starts at").'],
      ['            VisibleFn(func(ctx FieldContext) bool {'],
      ['                v, _ := ctx.GetAs[bool]("HasTime")'],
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
    const GEN_OUT = { User: 'users_table_iridium.go', Appointment: 'appointment_form_iridium.go' };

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
    const term = $('#edTerm'), editor = code.parentElement;
    // the terminal sits over the bottom of the editor, so the code gets that much room to scroll past it
    function termShow(lines) {
      term.innerHTML = lines; term.hidden = !lines;
      editor.style.paddingBottom = lines ? term.offsetHeight + 16 + 'px' : '';
    }
    // keep the line being typed in view, scrolling the editor only, never the page
    function follow(ln) {
      const pad = parseFloat(getComputedStyle(editor).paddingBottom) || 0;
      const over = ln.getBoundingClientRect().bottom - (editor.getBoundingClientRect().bottom - pad);
      if (over > 0) editor.scrollTop += over;
    }
    async function runGen(type, c) {
      // shown at once and left on screen while the demo carries on, so it doesn't read as lag
      termShow(`<div><span class="p">$</span> go generate ./...</div><div class="o">Generated resource aliases for ${type} in ${GEN_OUT[type]}</div>`);
      // stacked layouts have no spare room under the code, so the output steps aside
      if (matchMedia('(max-width: 1180px)').matches) { await c.wait(700); termShow(''); }
    }
    const status = h => { $('#status').innerHTML = h; };
    function progress(p) { const b = $('.step.on .bar'); if (b) b.style.width = p * 100 + '%'; $('#prog').style.width = p * 100 + '%'; }
    const done = () => { status('✓ rendered'); progress(1); };
    function net(method, path, note) {
      const n = $('#net'), bad = /^4/.test(note || '');
      n.innerHTML = `<span class="m${bad ? ' bad' : ''}">${method}</span><span class="p">${esc(path)}</span><span${bad ? ' class="bad"' : ''}>${esc(note || '')}</span>`;
      n.classList.remove('ping'); void n.offsetWidth; n.classList.add('ping');
    }

    async function typeAll(lines, actions, c) {
      code.innerHTML = ''; gutter.innerHTML = ''; editor.scrollTop = 0;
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
        if (raw.startsWith('//go:generate')) ln.classList.add('wrap');
        gutter.lastElementChild.style.height = ln.offsetHeight + 'px';
        follow(ln);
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
      return `<li data-sidebar-item data-nav-url="${url}" data-key="${key}"><span class="ir-navigation-tooltip-wrapper"><a data-sidebar-link class="flex items-center" href="#">${W.irIcon(icon)}<span data-sidebar-label>${label}</span></a></span></li>`;
    }
    // modern sidebar: a rail ("mini") that opens over the content ("full" + overlay) while the pointer rests on it
    function setSide(mode) {
      const sb = F('#sidebar');
      F('#navHeader').toggleAttribute('data-mock-off', !mobile); // modern: no top bar on desktop
      if (mobile) { sb.dataset.sidebarState = mode === 'open' ? 'full' : 'hidden'; sb.removeAttribute('data-sidebar-overlay'); return; }
      sb.dataset.sidebarState = mode === 'open' ? 'full' : 'mini';
      sb.toggleAttribute('data-sidebar-overlay', mode === 'open');
      sb.toggleAttribute('data-sidebar-edge', mode === 'open');
    }
    function addNav(key, c) {
      F('#leftList').insertAdjacentHTML('beforeend', navLi(key));
      if (!c.instant) replay(F('#leftList').lastElementChild, 'mock-in');
    }
    const navLink = key => F(`#leftList li[data-key="${key}"] a`);
    function active(key) {
      FA('li[data-key] a').forEach(a => {
        if (a.closest('li').dataset.key === key) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      });
    }
    function view(id) { ['vHome', 'vUsers', 'vCreate'].forEach(v => F('#' + v).toggleAttribute('data-mock-off', v !== id)); }
    function buildShell() {
      F('#go404').hidden = true; F('#app').hidden = false;
      F('#leftList').innerHTML = ['users', 'appts', 'settings'].map(navLi).join('');
      setSide('rail');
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
      F('#roleTabs').setAttribute('data-mock-off', ''); F('#searchWrap').setAttribute('data-mock-off', '');
      selectTab(null);
      F('#Search').value = ''; F('#Search').removeAttribute('data-mock-focus');
      F('#searchClear').style.display = 'none';
      F('#total').textContent = 'Total: 5 records';
    }
    function addCol(i, c) {
      const col = COLS[i], head = F('#headRow'), th = D.createElement('th');
      th.className = 'ir-table-header-cell' + (col.sortable ? ' ir-table-header-cell-sortable' : '');
      th.dataset.colKey = col.label;
      th.innerHTML = col.sortable
        ? `<div class="ir-table-header-cell-inner"><div class="ir-table-header-sort-icon" data-sort-col="${col.label}" id="sortID">${col.label} <span class="ir-table-sort-indicator" data-sort="none" aria-hidden="true" id="sortIcon"><span class="ir-table-sort-indicator-both">${W.irIcon('ChevronsUpDown')}</span><span class="ir-table-sort-indicator-arrow">${W.irIcon('ChevronUp')}</span></span></div></div><span class="ir-table-col-divider"></span>`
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
    // Iridium swaps the rows in (hx-swap outerHTML) with no entry animation
    function filterRows(pred) {
      let n = 0;
      FA('#tbody .mock-in').forEach(e => e.classList.remove('mock-in'));
      FA('#tbody tr').forEach(tr => { const keep = pred(tr); tr.style.display = keep ? '' : 'none'; n += keep; });
      F('#total').textContent = `Total: ${n} records`; // Iridium's own string: "Total: %s records"
    }
    function sortRows(dir, c) {
      F('#sortIcon').dataset.sort = dir;
      const body = F('#tbody'), rows = FA('#tbody tr');
      const first = new Map(rows.map(r => [r, r.getBoundingClientRect().top]));
      rows.sort((a, b) => dir === 'asc' ? a.dataset.id - b.dataset.id : b.dataset.id - a.dataset.id).forEach(r => body.appendChild(r));
      if (c.instant) return;
      rows.forEach(r => { const d = first.get(r) - r.getBoundingClientRect().top; if (d) r.animate([{ transform: `translateY(${d}px)` }, { transform: 'translateY(0px)' }], { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)' }); });
    }

    // tab filter: the clicked tab is selected, and the active filter shows above the table
    function selectTab(key) {
      FA('#roleTabs [role=tab]').forEach(t => t.setAttribute('aria-selected', String(t.dataset.filterKey === key)));
      F('#activeFilters').toggleAttribute('data-mock-off', !key);
      if (key) F('#activeRole').textContent = F(`#roleTabs [data-filter-key="${key}"]`).textContent;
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
        cursorHide(); closePopover(); termShow('');
        F('#go404').hidden = false; F('#app').hidden = true;
        F('#leftList').innerHTML = '';
        setSide('rail'); view('vHome');
        route('admin');
        status('<i class="spin"></i>editing <b>panel.go</b>');
        await typeAll(PANEL, {
          mount: async () => { F('#go404').hidden = true; F('#app').hidden = false; flashContent(); net('GET', '/admin', '200'); },
          users: async c => addNav('users', c),
          appts: async c => addNav('appts', c),
          settings: async c => addNav('settings', c),
        }, c);
        done();
        if (c.instant) return;
        await c.wait(600);
        // the rail opens over the content while the pointer rests on it
        const link = navLink('users');
        if (mobile) {
          const btn = F('#navHeader .ir-nav-header-left button');
          await cursorTo(btn, c); await click(btn, c);
        } else {
          await cursorTo(link, c, .5);
        }
        setSide('open'); await c.wait(700);
        await cursorTo(navLink('users'), c, .3); await click(navLink('users'), c); active('users');
        net('GET', '/admin/users', '200 · hx-get → #content');
        await c.wait(250);
        setSide('rail'); cursorHide();
        await c.wait(300);
      },

      async table(c) {
        cursorHide(); closePopover(); termShow(''); buildShell(); active('users'); route('admin/users'); view('vUsers');
        tableReset(); net('GET', '/admin/users', '200');
        status('<i class="spin"></i>editing <b>users_table.go</b>');
        await typeAll(TABLE, {
          gen: async c => runGen('User', c),
          c0: async c => addCol(0, c),
          c1: async c => { addCol(1, c); show(F('#searchWrap'), c); },
          c2: async c => addCol(2, c),
          c3: async c => addCol(3, c),
          filter: async c => show(F('#roleTabs'), c),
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
        // the Role tab filter pinned in the toolbar
        const tab = F('#roleTabs [data-filter-key="admin"]');
        await cursorTo(tab, c, .5); await click(tab, c);
        selectTab('admin');
        net('GET', '/admin/users/table/data?filter[Role]=admin', '200'); filterRows(tr => tr.dataset.role === 'admin');
        await c.wait(1600);
        // clicking the selected tab again clears the filter
        await click(tab, c);
        selectTab(null);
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
        cursorHide(); closePopover(); termShow(''); buildShell(); active('appts'); route('admin/appointments'); view('vCreate');
        formReset(); net('GET', '/admin/appointments', '200');
        status('<i class="spin"></i>editing <b>appointment_form.go</b>');
        await typeAll(FORM, {
          gen: async c => runGen('Appointment', c),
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
        net('POST', `/admin/appointments/form/live?feid=${FEID}`, '200 · outerMorph');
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
        net('POST', `/admin/appointments/form/action?feid=${FEID}`, '422 · validation');
        F('#Title').setAttribute('aria-invalid', 'true'); F('#titleError').removeAttribute('data-mock-off'); flash(field('title'));
        await c.wait(1300);
        // 4. fill it in
        const ti = F('#Title');
        await cursorTo(ti, c, .2); await click(ti, c); ti.setAttribute('data-mock-focus', '');
        await typeInto(ti, 'Annual check-up', c, 55);
        ti.removeAttribute('data-mock-focus');
        await c.wait(300);
        // 5. submit: 200, then HX-Location reloads the page
        await cursorTo(btn, c, .4); await click(btn, c); spin.classList.add('htmx-request');
        await c.wait(650); spin.classList.remove('htmx-request');
        net('POST', `/admin/appointments/form/action?feid=${FEID}`, '200 · HX-Location');
        await c.wait(400);
        net('GET', '/admin/appointments', '200 · morph #content');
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
    const lines = ['IconFn(func(ctx *ctxdriver.TableCell[User]) *icon.Icon {', '    if ctx.Model.Role == "admin" {', '        return icons.UserLock', '    }', '    return icons.User', '})'];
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

  // Ir-05: user attributes are copied over Iridium's live defaults (core/field/attributes/live.go)
  (() => {
    const src = $('#atSrc'), out = $('#atOut'); if (!src) return;
    const BASE = ['FormInput("SKU").', '    Live(),'];
    const OVER = [['FormInput("SKU").'], ['    Live().'],
      ['    Attributes(templ.Attributes{', 'add'], ['        "hx-trigger":   "keyup[key==\'Enter\']",', 'add'],
      ['        "autocomplete": "off",', 'add'], ['    }),', 'add']];
    const HTML_DEF = [['<input name="SKU"'], ['  hx-post="/admin/products/form/live"'], ['  hx-trigger="input changed delay:500ms"'],
      ['  hx-target="closest form"'], ['  hx-swap="outerMorph">']];
    const HTML_OVER = [['<input name="SKU"'], ['  hx-post="/admin/products/form/live"'], ['  hx-trigger="input changed delay:500ms"', 'del'],
      ['  hx-trigger="keyup[key==\'Enter\']"', 'add'], ['  hx-target="closest form"'], ['  hx-swap="outerMorph"'], ['  autocomplete="off">', 'add']];
    const ln = (f, [t, c]) => `<span class="ln${c ? ' ' + c : ''}">${f(t)}</span>`;
    const SRC_BASE = BASE.map(t => ln(hl, [t])).join(''), SRC_OVER = OVER.map(r => ln(hl, r)).join('');
    const OUT_DEF = HTML_DEF.map(r => ln(hlHtml, r)).join(''), OUT_OVER = HTML_OVER.map(r => ln(hlHtml, r)).join('');
    const base = () => { src.innerHTML = SRC_BASE; out.innerHTML = OUT_DEF; };
    const over = () => { src.innerHTML = SRC_OVER; out.innerHTML = OUT_OVER; };
    reserve(src, SRC_BASE, SRC_OVER);
    reserve(out, OUT_DEF, OUT_OVER);
    onVisible($('#spAttr'), async still => {
      if (still) { over(); return; }
      for (;;) {
        base(); await sleep(1800);
        src.innerHTML = OVER.slice(0, 2).map(r => ln(hl, r)).join('');
        for (const r of OVER.slice(2)) { src.insertAdjacentHTML('beforeend', ln(hl, r)); await sleep(220); }
        await sleep(450);
        over(); await sleep(4200);
      }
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
    reserve(codeEl, SRC.map(l => `<span class="ln">${hl(l)}</span>`).join(''));
    reserve(st, 'views.FormSwitch → <b>iridium default</b>', 'views.FormSwitch → <b>ui.PillSwitch</b> · 4 switches on 3 pages');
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

  // 06 B: per-row attributes. RowAttributesFn's map is applied after Iridium's row
  // attributes (core/table/table_row.go), and a "class" replaces "ir-table-row".
  (() => {
    const codeEl = $('#rowCode'), out = $('#rowOut'); if (!codeEl) return;
    const rows = $$('.inv-r');
    const SRC = [
      'Table(getDriver()).',
      '    RowAttributesFn(overdueRow)',
      ' ',
      'func overdueRow(ctx *TableRowAction[Invoice]) templ.Attributes {',
      '    inv := ctx.Model',
      '    if !inv.Overdue() {',
      '        return nil',
      '    }',
      '    return templ.Attributes{',
      '        "class":      "ir-table-row bg-destructive/10",',
      '        "title":      "Overdue since " + inv.Due.Format("2 Jan"),',
      '        "hx-get":     "/admin/invoices/" + inv.Ref + "/remind",',
      '        "hx-trigger": "dblclick",',
      '        "hx-target":  "#content",',
      '    }',
      '}',
    ];
    const DEF = [['<tr class="ir-table-row"'], ['    data-row-id="1042">']];
    const OVER = [['<tr class="ir-table-row"', 'del'], ['<tr class="ir-table-row bg-destructive/10"', 'add'], ['    data-row-id="1042"'],
      ['    title="Overdue since 14 Nov"', 'add'], ['    hx-get="/admin/invoices/INV-1042/remind"', 'add'],
      ['    hx-trigger="dblclick"', 'add'], ['    hx-target="#content">', 'add']];
    const ln = ([t, c]) => `<span class="ln${c ? ' ' + c : ''}">${hlHtml(t)}</span>`;
    const paint = (rs, on) => { out.innerHTML = rs.map(ln).join(''); rows.forEach(r => r.classList.toggle('late', on && r.dataset.late === '1')); };
    const full = () => SRC.map(l => `<span class="ln">${hl(l)}</span>`).join('');
    reserve(codeEl, full());
    reserve(out, DEF.map(ln).join(''), OVER.map(ln).join(''));
    onVisible($('#rowDemo'), async still => {
      if (still) { codeEl.innerHTML = full(); paint(OVER, true); return; }
      for (;;) {
        codeEl.innerHTML = ''; paint(DEF, false);
        await sleep(1500);
        for (const l of SRC) { codeEl.insertAdjacentHTML('beforeend', `<span class="ln">${hl(l)}</span>`); await sleep(140); }
        await sleep(400);
        paint(OVER, false);
        for (const r of rows) { if (r.dataset.late === '1') { r.classList.add('late'); await sleep(260); } }
        await sleep(4500);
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
    // SLACK leaves room below the table, so a row of active filters appearing (or
    // going) fits without resizing the frame and shifting the page under the visitor.
    const SLACK = 72;
    let ro = null;
    function fit() {
      const D = frame.contentDocument, content = D && D.getElementById('content');
      if (!content) return;
      const apply = () => {
        const need = Math.ceil(content.getBoundingClientRect().bottom) + 4, cur = frame.offsetHeight;
        if (need <= cur && need >= cur - 2 * SLACK) return;
        frame.style.height = Math.max(480, need + SLACK) + 'px';
      };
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

  // 04: live tables, one UpdateByFEID call and every open copy refreshes over SSE
  const Live = (() => {
    const demo = $('#liveDemo'); if (!demo) return { sync() {} };
    const codeEl = $('#liveCode'), lines = $('#liveLines');
    const CODE = [
      ['func GetOrdersTable() *OrderTable {'],
      ['    return Table(gormdriver.New[Order]()).'],
      ['        ID("orders").'],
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
    const MAX_ROWS = 4; // START plus the order the job adds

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
      // size for the most rows the story ever shows, so the frame never grows or shrinks mid-loop
      const trs = v.D.querySelectorAll('#table-body-orders tr'), rh = trs.length ? trs[0].getBoundingClientRect().height : 0;
      const h = Math.ceil(v.D.querySelector('.mock-page').getBoundingClientRect().height + Math.max(0, MAX_ROWS - trs.length) * rh);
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

  document.addEventListener('iridium:theme', () => { Forge.syncMock(); Live.sync(); Try.sync(); });
  Forge.start();
})();
