// Plugin directory filters. Cards are rendered at build time; this only hides and shows
// them, and keeps the filters in the URL (?q=&v=&tags=) so a filtered view can be shared.
(() => {
  'use strict';
  const groups = Array.from(document.querySelectorAll('.pgroup')).map(el => ({
    el, key: el.dataset.group, n: el.querySelector('[data-group-n]'), cards: Array.from(el.querySelectorAll('.pcard')),
  }));
  if (!groups.length) return;
  const cards = groups.flatMap(g => g.cards);
  const q = document.getElementById('q');
  const ver = document.getElementById('ver');
  const tagBtns = Array.from(document.querySelectorAll('[data-tag]'));
  const clear = document.getElementById('clear');
  const count = document.getElementById('result-n');
  const empty = document.getElementById('empty');
  const more = document.getElementById('more');
  const PAGE = 12;
  let limit = PAGE;
  const selected = new Set();

  // the controls only make sense with JS, so they ship hidden
  document.querySelectorAll('[data-enhance]').forEach(el => { el.hidden = false; });

  const params = new URLSearchParams(location.search);
  q.value = params.get('q') || '';
  if (params.get('v') && Array.from(ver.options).some(o => o.value === params.get('v'))) ver.value = params.get('v');
  (params.get('tags') || '').split(',').filter(Boolean).forEach(t => { if (tagBtns.some(b => b.dataset.tag === t)) selected.add(t); });

  function apply(keepUrl) {
    const term = q.value.trim().toLowerCase();
    const v = ver.value;
    const match = c =>
      (!term || c.dataset.search.includes(term)) &&
      (v === 'all' || c.dataset.versions.split(',').includes(v)) &&
      Array.from(selected).every(t => c.dataset.tags.split(',').includes(t));
    let total = 0;
    let overflow = false;
    groups.forEach(g => {
      const matches = g.cards.filter(match);
      g.cards.forEach(c => { c.hidden = true; });
      // official plugins always show in full; "Show more" pages the community list
      const cap = g.key === 'official' ? Infinity : limit;
      matches.forEach((c, i) => { c.hidden = i >= cap; });
      if (matches.length > cap) overflow = true;
      g.el.hidden = matches.length === 0;
      g.n.textContent = matches.length;
      total += matches.length;
    });
    more.hidden = !overflow;
    empty.hidden = total > 0;
    count.textContent = `${total} plugin${total === 1 ? '' : 's'}`;
    const active = Boolean(term || v !== 'all' || selected.size);
    clear.hidden = !active;
    tagBtns.forEach(b => b.setAttribute('aria-pressed', String(selected.has(b.dataset.tag))));
    if (!keepUrl) {
      const p = new URLSearchParams();
      if (term) p.set('q', term);
      if (v !== 'all') p.set('v', v);
      if (selected.size) p.set('tags', Array.from(selected).join(','));
      history.replaceState(null, '', p.toString() ? `?${p}` : location.pathname);
    }
  }

  const reset = () => { limit = PAGE; apply(); };
  q.addEventListener('input', reset);
  ver.addEventListener('change', reset);
  tagBtns.forEach(b => b.addEventListener('click', () => {
    if (selected.has(b.dataset.tag)) selected.delete(b.dataset.tag); else selected.add(b.dataset.tag);
    reset();
  }));
  const clearAll = () => { q.value = ''; ver.value = 'all'; selected.clear(); reset(); q.focus(); };
  clear.addEventListener('click', clearAll);
  document.querySelectorAll('[data-clear]').forEach(b => b.addEventListener('click', clearAll));
  more.addEventListener('click', () => { limit += PAGE; apply(true); });
  document.addEventListener('keydown', e => {
    if (e.key === '/' && document.activeElement !== q && !/input|textarea|select/i.test(document.activeElement.tagName)) { e.preventDefault(); q.focus(); }
  });
  apply(true);
})();
