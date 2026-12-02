// Shared behaviour for every page: theme toggle, mobile menu, copy buttons, scroll reveals.
(() => {
  'use strict';
  const html = document.documentElement;
  const store = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } };

  // theme: dark by default, <html data-theme="light"> when the visitor picks light
  document.querySelectorAll('[data-theme-toggle]').forEach(btn => btn.addEventListener('click', () => {
    const next = html.dataset.theme === 'light' ? 'dark' : 'light';
    html.dataset.theme = next;
    store('ir-theme', next);
    document.dispatchEvent(new CustomEvent('iridium:theme', { detail: next }));
  }));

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
