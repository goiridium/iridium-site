// Shared behaviour for every page: theme toggle, mobile menu, copy buttons, scroll reveals.
(() => {
  'use strict';
  const html = document.documentElement;
  const store = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } };

  // theme: the page starts on the visitor's choice, else their system's setting, else dark (THEME_INIT in build.mjs)
  const setTheme = next => {
    html.dataset.theme = next;
    document.dispatchEvent(new CustomEvent('iridium:theme', { detail: next }));
  };
  document.querySelectorAll('[data-theme-toggle]').forEach(btn => btn.addEventListener('click', () => {
    const next = html.dataset.theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    store('ir-theme', next);
  }));
  // follow the system while the visitor hasn't chosen
  matchMedia('(prefers-color-scheme: light)').addEventListener('change', e => {
    let chosen = null;
    try { chosen = localStorage.getItem('ir-theme'); } catch (err) { /* private mode */ }
    if (chosen !== 'light' && chosen !== 'dark') setTheme(e.matches ? 'light' : 'dark');
  });

  // mobile menu
  const menuBtn = document.querySelector('[data-menu-btn]');
  const menu = document.getElementById('mobile-menu');
  if (menuBtn && menu) {
    const set = open => { menuBtn.setAttribute('aria-expanded', String(open)); menu.classList.toggle('open', open); };
    menuBtn.addEventListener('click', () => set(menuBtn.getAttribute('aria-expanded') !== 'true'));
    menu.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
    matchMedia('(min-width: 861px)').addEventListener('change', e => { if (e.matches) set(false); });
  }

  // GitHub star count: the page ships with the last committed count, refreshed here at most once an hour
  const starEls = document.querySelectorAll('[data-gh-stars]');
  if (starEls.length) {
    const show = n => starEls.forEach(el => { el.textContent = n.toLocaleString('en-US'); });
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem('ir-stars')); } catch (e) { /* private mode */ }
    const known = saved && Number.isInteger(saved.n);
    if (known) show(saved.n);
    if (!known || !(Date.now() - saved.at < 36e5)) {
      fetch('https://api.github.com/repos/goiridium/iridium')
        .then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then(repo => {
          if (!Number.isInteger(repo.stargazers_count)) return;
          show(repo.stargazers_count);
          store('ir-stars', JSON.stringify({ n: repo.stargazers_count, at: Date.now() }));
        })
        .catch(() => { /* offline or rate limited: keep the count already shown */ });
    }
  }

  // copy-to-clipboard buttons
  document.querySelectorAll('[data-copy]').forEach(btn => btn.addEventListener('click', () => {
    const label = btn.querySelector('.cp');
    const show = t => { if (!label) return; label.textContent = t; setTimeout(() => { label.textContent = 'copy'; }, 1600); };
    const done = navigator.clipboard ? navigator.clipboard.writeText(btn.dataset.copy) : Promise.reject(new Error('no clipboard'));
    done.then(() => show('copied ✓'), () => show('select it'));
  }));

  // scroll reveals (skipped when the visitor prefers reduced motion)
  const reveals = Array.from(document.querySelectorAll('.reveal'));
  if (reveals.length && html.classList.contains('js') && 'IntersectionObserver' in window) {
    reveals.forEach(el => { if (el.getBoundingClientRect().top < innerHeight) el.classList.add('in'); });
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { threshold: .12 });
    reveals.forEach(el => { if (!el.classList.contains('in')) io.observe(el); });
    html.classList.add('reveal-on');
  }
})();
