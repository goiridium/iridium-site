// Static site builder for goiridium.dev. No framework: pages are plain HTML assembled here.
//
//   site/pages/home.html      home page body
//   site/pages/ideas.html     /ideas body
//   site/pages/contact.html   /contact body
//   site/pages/playground.html /playground body (playground.js, playground-steps.js)
//   site/blog/<slug>.md       /blog/<slug> posts (front matter + Markdown), listed at /blog with an RSS feed
//   site/assets/*             css/js, fingerprinted into dist/assets/
//   public/*                  copied as-is (sponsor logos, demo panel, scraped plugin images)
//   data/generated/*.json     plugin + author data written by `npm run fetch`
//
// Output: dist/. Cloudflare Pages settings: build command `npm run build`, output directory `dist`.
// Pages serves dist/plugins.html at /plugins and dist/404.html for unknown paths.
import { promises as fs } from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'dist');

export const SITE = {
  url: 'https://goiridium.dev',
  title: 'Iridium — Admin panels in plain Go',
  description: 'Iridium is an htmx-powered admin panel framework for Go. Build typed, reactive back-offices and ship them on-prem as a single binary, with no runtime to install.',
  docs: 'https://docs.goiridium.dev',
  demo: 'https://demo.goiridium.dev/admin/login',
  github: 'https://github.com/goiridium/iridium',
  discussions: 'https://github.com/goiridium/iridium/discussions',
  issues: 'https://github.com/goiridium/iridium/issues',
  sponsor: 'https://github.com/sponsors/asosick',
  pluginGuide: 'https://docs.goiridium.dev/v1/docs/plugins/',
  install: 'go get github.com/goiridium/iridium',
  email: 'mail@goiridium.dev',
};

/* ---------------- helpers ---------------- */

const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const fmtDate = iso => (iso ? new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' }) : '');
const readJson = async (file, fallback) => { try { return JSON.parse(await fs.readFile(file, 'utf8')); } catch { return fallback; } };

async function copyDir(src, dest, skip = () => false) {
  let entries;
  try { entries = await fs.readdir(src, { withFileTypes: true }); } catch { return; }
  await fs.mkdir(dest, { recursive: true });
  for (const e of entries) {
    const from = path.join(src, e.name), to = path.join(dest, e.name);
    if (e.name === '.DS_Store' || skip(from)) continue;
    if (e.isDirectory()) await copyDir(from, to, skip);
    else await fs.copyFile(from, to);
  }
}

async function write(rel, content) {
  const file = path.join(OUT, rel);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, content);
}

// site/assets/name.ext -> dist/assets/name.<hash>.ext, so they can be cached forever
async function buildAssets() {
  const map = {};
  const dir = path.join(ROOT, 'site/assets');
  for (const name of await fs.readdir(dir)) {
    if (name.startsWith('.')) continue;
    const buf = await fs.readFile(path.join(dir, name));
    const hash = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 10);
    const ext = path.extname(name);
    const out = `${path.basename(name, ext)}.${hash}${ext}`;
    await write(`assets/${out}`, buf);
    map[name] = `/assets/${out}`;
  }
  return map;
}

/* ---------------- icons ---------------- */

const svg = (body, viewBox = '0 0 24 24', extra = '') => `<svg viewBox="${viewBox}" aria-hidden="true" focusable="false"${extra}>${body}</svg>`;
const ICON = {
  theme: svg('<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/>', '0 0 24 24', ' class="ic"'),
  bars: svg('<path d="M4 7h16M4 12h16M4 17h16"/>', '0 0 24 24', ' class="ic bars"'),
  x: svg('<path d="M6 6l12 12M18 6 6 18"/>', '0 0 24 24', ' class="ic x"'),
  search: svg('<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>', '0 0 24 24', ' class="ic"'),
  github: svg('<path fill="currentColor" d="M256 32C132.3 32 32 134.9 32 261.7c0 101.5 64.2 187.5 153.2 217.9a17.56 17.56 0 003.8.4c8.3 0 11.5-6.1 11.5-11.4 0-5.5-.2-19.9-.3-39.1a102.4 102.4 0 01-22.6 2.7c-43.1 0-52.9-33.5-52.9-33.5-10.2-26.5-24.9-33.6-24.9-33.6-19.5-13.7-.1-14.1 1.4-14.1h.1c22.5 2 34.3 23.8 34.3 23.8 11.2 19.6 26.2 25.1 39.6 25.1a63 63 0 0025.6-6c2-14.8 7.8-24.9 14.2-30.7-49.7-5.8-102-25.5-102-113.5 0-25.1 8.7-45.6 23-61.6-2.3-5.8-10-29.2 2.2-60.8a18.64 18.64 0 015-.5c8.1 0 26.4 3.1 56.6 24.1a208.21 208.21 0 01112.2 0c30.2-21 48.5-24.1 56.6-24.1a18.64 18.64 0 015 .5c12.2 31.6 4.5 55 2.2 60.8 14.3 16.1 23 36.6 23 61.6 0 88.2-52.4 107.6-102.3 113.3 8 7.1 15.2 21.1 15.2 42.5 0 30.7-.3 55.5-.3 63 0 5.4 3.1 11.5 11.4 11.5a19.35 19.35 0 004-.4C415.9 449.2 480 363.1 480 261.7 480 134.9 379.7 32 256 32z"/>', '0 0 512 512', ' width="16" height="16"'),
  website: svg('<g fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></g>'),
  twitter: svg('<path fill="currentColor" d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z"/>'),
  bluesky: svg('<path fill="currentColor" d="M12 10.8c-1.087-2.114-4.046-6.053-6.798-7.995C2.566.944 1.561 1.266.902 1.565.139 1.908 0 3.08 0 3.768c0 .69.378 5.65.624 6.479.815 2.736 3.713 3.66 6.383 3.364-3.912.58-7.387 2.005-2.83 7.078 5.013 5.19 6.87-1.113 7.823-4.308.953 3.195 2.05 9.271 7.733 4.308 4.267-4.308 1.172-6.498-2.74-7.078 2.67.297 5.568-.628 6.383-3.364.246-.828.624-5.79.624-6.478 0-.69-.139-1.861-.902-2.206-.659-.298-1.664-.62-4.3 1.24C16.046 4.748 13.087 8.687 12 10.8z"/>'),
  linkedin: svg('<path fill="currentColor" d="M444.17 32H70.28C49.85 32 32 46.7 32 66.89v374.72C32 461.91 49.85 480 70.28 480h373.78c20.54 0 35.94-18.21 35.94-38.39V66.89C480.12 46.7 464.6 32 444.17 32zm-273.3 373.43h-64.18V205.88h64.18zM141 175.54h-.46c-20.54 0-33.84-15.29-33.84-34.43 0-19.49 13.65-34.42 34.65-34.42s33.85 14.82 34.31 34.42c-.01 19.14-13.31 34.43-34.66 34.43zm264.43 229.89h-64.18V296.32c0-26.14-9.34-44-32.56-44-17.74 0-28.24 12-32.91 23.69-1.75 4.2-2.22 9.92-2.22 15.76v113.66h-64.18V205.88h64.18v27.77c9.34-13.3 23.93-32.44 57.88-32.44 42.13 0 74 27.77 74 87.64z"/>', '0 0 512 512'),
  dribbble: svg('<path fill="currentColor" d="M12 24C5.385 24 0 18.615 0 12S5.385 0 12 0s12 5.385 12 12-5.385 12-12 12zm10.12-10.358c-.35-.11-3.17-.953-6.384-.438 1.34 3.684 1.887 6.684 1.992 7.308 2.3-1.555 3.936-4.02 4.395-6.87zm-6.115 7.808c-.153-.9-.75-4.032-2.19-7.77l-.066.02c-5.79 2.015-7.86 6.025-8.04 6.4 1.73 1.358 3.92 2.166 6.29 2.166 1.42 0 2.77-.29 4-.814zm-11.62-2.58c.232-.4 3.045-5.055 8.332-6.765.135-.045.27-.084.405-.12-.26-.585-.54-1.167-.832-1.74C7.17 11.775 2.206 11.71 1.756 11.7l-.004.312c0 2.633.998 5.037 2.634 6.855zm-2.42-8.955c.46.008 4.683.026 9.477-1.248-1.698-3.018-3.53-5.558-3.8-5.928-2.868 1.35-5.01 3.99-5.676 7.17zM9.6 2.052c.282.38 2.145 2.914 3.822 6 3.645-1.365 5.19-3.44 5.373-3.702-1.81-1.61-4.19-2.586-6.795-2.586-.825 0-1.63.1-2.4.285zm10.335 3.483c-.218.29-1.935 2.493-5.724 4.04.24.49.47.985.68 1.486.08.18.15.36.22.53 3.41-.43 6.8.26 7.14.33-.02-2.42-.88-4.64-2.31-6.38z"/>'),
};

/* ---------------- layout ---------------- */

// The visitor's own choice (the toggle), else their system's light or dark setting, else dark.
const THEME_INIT = "(function(){var d=document.documentElement,t=null;try{t=localStorage.getItem('ir-theme')}catch(e){}if(t!=='light'&&t!=='dark')t=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';d.setAttribute('data-theme',t);if(!matchMedia('(prefers-reduced-motion: reduce)').matches)d.classList.add('js')})();";

function head({ title, description, urlPath, type = 'website', noindex = false, feed = false }, assets) {
  const url = SITE.url + (urlPath === '/' ? '/' : urlPath);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${url}">`}
${feed ? `<link rel="alternate" type="application/rss+xml" title="Iridium blog" href="${SITE.url}/blog/feed.xml">\n` : ''}<meta name="theme-color" media="(prefers-color-scheme: light)" content="#fff">
<meta name="theme-color" media="not all and (prefers-color-scheme: light)" content="#080808">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta property="og:type" content="${type}">
<meta property="og:site_name" content="Iridium">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE.url}/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${SITE.url}/og-image.png">
<script>${THEME_INIT}</script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400..700&amp;family=Geist+Mono:wght@400..700&amp;display=swap">
<link rel="stylesheet" href="${assets['site.css']}">
</head>`;
}

function nav(active, stars) {
  const items = [
    { label: 'Docs', href: SITE.docs },
    { label: 'Demo', href: SITE.demo, newTab: true },
    { label: 'Plugins', href: '/plugins', key: 'plugins' },
    { label: 'Blog', href: '/blog', key: 'blog' },
    { label: 'Sponsors', href: '/#sponsors' },
    { label: 'Contact', href: '/contact', key: 'contact' },
  ];
  const link = i => `<a href="${i.href}"${i.key && i.key === active ? ' aria-current="page"' : ''}${i.newTab ? ' target="_blank" rel="noopener"' : ''}>${i.label}</a>`;
  return `<a class="skip" href="#main">Skip to content</a>
<header class="topbar">
  <div class="wrap">
    <nav class="site" aria-label="Main">
      <a class="logo" href="/" aria-label="Iridium home"><span class="logo-mark" aria-hidden="true">Ir</span><span>Iridium</span></a>
      <div class="nav-links">${items.map(link).join('')}</div>
      <div class="nav-r">
        ${githubButton(stars, 'nav-gh', 'GitHub')}
        <button class="icon-btn" type="button" data-theme-toggle aria-label="Toggle light and dark theme">${ICON.theme}</button>
        <a class="nav-cta" href="${SITE.docs}">Get started</a>
        <button class="icon-btn menu-btn" type="button" data-menu-btn aria-expanded="false" aria-controls="mobile-menu" aria-label="Menu">${ICON.bars}${ICON.x}</button>
      </div>
    </nav>
  </div>
  <div class="mobile-menu" id="mobile-menu">${items.map(link).join('')}<a class="btn primary" href="${SITE.docs}">Get started →</a></div>
</header>`;
}

function footer() {
  return `<footer class="site-foot">
  <div class="wrap foot-in">
    <div class="foot-brand">
      <div class="el-tile" aria-hidden="true"><span class="z">77</span><span class="sym">Ir</span><span class="nm">Iridium</span><span class="cfg">[Xe] 4f¹⁴ 5d⁷ 6s²</span></div>
      <p>Admin panels in plain Go.<br><a href="mailto:${SITE.email}">${SITE.email}</a></p>
    </div>
    <div class="foot-cols">
      <div><h2>Product</h2><a href="${SITE.docs}">Docs</a><a href="${SITE.demo}" target="_blank" rel="noopener">Live demo</a><a href="/plugins">Plugins</a><a href="/blog">Blog</a></div>
      <div><h2>Community</h2><a href="${SITE.github}">GitHub</a><a href="${SITE.discussions}">Discussions</a><a href="${SITE.sponsor}">Sponsor</a><a href="/contact">Contact</a></div>
    </div>
  </div>
  <div class="wrap foot-base"><span>© ${new Date().getUTCFullYear()} <a href="https://sosick.ca">August Sosick</a> · Iridium is MIT licensed</span><span>Built in Toronto <span role="img" aria-label="Canada">🇨🇦</span> · goiridium.dev</span></div>
</footer>`;
}

function layout(meta, body, assets, scripts = []) {
  return `${head(meta, assets)}
<body>
${nav(meta.active, assets.stars)}
<main id="main">
${body}
</main>
${footer()}
<script src="${assets['site.js']}" defer></script>
${scripts.map(s => `<script src="${assets[s]}" defer></script>`).join('\n')}
</body>
</html>
`;
}

// The repository link with its star count. The count is the one committed by `npm run fetch`; site.js refreshes it.
const githubButton = (stars, cls, label) => `<a class="${cls}" href="${SITE.github}" target="_blank" rel="noopener">${ICON.github}<span class="gh-label">${label}</span><span class="gh-stars"><span class="star" aria-hidden="true">★</span><span data-gh-stars>${Number(stars).toLocaleString('en-US')}</span><span class="sr-only"> stars</span></span></a>`;
const installButton = () => `<button class="install" type="button" data-copy="${esc(SITE.install)}"><span class="p">$</span><span class="cmd">${esc(SITE.install)}</span><span class="cp">copy</span></button>`;

/* ---------------- plugins ---------------- */

function symbolFor(name) {
  const word = name.replace(/^iridium\s+/i, '').split(/[\s_-]+/).find(Boolean) || name;
  return word[0].toUpperCase() + (word[1] || '').toLowerCase();
}

function preview(p, index, alt = '') {
  const light = p.previewImage || p.previewImageDark;
  const dark = p.previewImageDark || p.previewImage;
  if (light && light === dark) return `<img src="${esc(light)}" alt="${esc(alt)}" loading="lazy">`;
  if (light) return `<img class="only-light" src="${esc(light)}" alt="${esc(alt)}" loading="lazy"><img class="only-dark" src="${esc(dark)}" alt="${esc(alt)}" loading="lazy">`;
  return `<div class="pv-fallback" aria-hidden="true"><div class="tile"><span class="z">${String(index + 1).padStart(2, '0')}</span><span class="sym">${esc(symbolFor(p.name))}</span><span class="nm">${esc(p.id)}</span></div></div>`;
}

// numbered releases read "v1"; pre-releases are named as they are ("alpha")
const verName = v => (/^\d/.test(String(v)) ? `v${v}` : String(v));
const versionLabel = p => (p.supportedVersions?.length ? `Iridium ${p.supportedVersions.map(verName).join(', ')}` : '');

function card(p, index) {
  const search = [p.name, p.description, p.author.name, p.authorId, ...(p.tags || [])].join(' ').toLowerCase();
  return `<article class="pcard" data-search="${esc(search)}" data-tags="${esc((p.tags || []).join(','))}" data-versions="${esc((p.supportedVersions || []).join(','))}">
  <div class="pv">${p.isFeatured ? '<span class="feat">featured</span>' : ''}${preview(p, index)}</div>
  <div class="pb">
    <h2><a href="/plugins/${esc(p.authorId)}/${esc(p.id)}">${esc(p.name)}</a></h2>
    <div class="by"><img src="${esc(p.author.avatar)}" alt="" width="20" height="20" loading="lazy">${esc(p.author.name)}</div>
    <p class="d">${esc(p.description)}</p>
    ${p.tags?.length ? `<div class="chips-sm">${p.tags.map(t => `<span class="chip-sm">${esc(t)}</span>`).join('')}</div>` : ''}
    <div class="pmeta">${versionLabel(p) ? `<span class="v">${esc(versionLabel(p))}</span>` : ''}<span>★ ${Number(p.stars) || 0}</span>${p.license ? `<span>${esc(p.license)}</span>` : ''}${p.pushedAt ? `<span>updated ${esc(fmtDate(p.pushedAt))}</span>` : ''}</div>
  </div>
</article>`;
}

// First-party plugins are the ones published under the Iridium author, not personal ones.
const isOfficial = p => p.authorId === 'iridium';

function directory(list) {
  const tagCounts = new Map();
  list.forEach(p => (p.tags || []).forEach(t => tagCounts.set(t, (tagCounts.get(t) || 0) + 1)));
  const tags = [...tagCounts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const versions = [...new Set(list.flatMap(p => p.supportedVersions || []))].sort((a, b) => String(b).localeCompare(String(a), undefined, { numeric: true }));
  const n = list.length;
  const official = list.filter(isOfficial);
  const community = list.filter(p => !isOfficial(p));
  const groups = [
    { key: 'official', title: 'Official', note: 'Maintained by Iridium.', list: official },
    { key: 'community', title: 'Community', note: 'Built and maintained by developers.', list: community },
  ].filter(g => g.list.length);
  return `<header class="page-hero compact">
  <div class="wrap">
    <div>
      <div class="eyebrow">Plugin directory <span class="sep">/</span> ${n} plugin${n === 1 ? '' : 's'}</div>
      <h1 class="page-title">Plugins</h1>
      <p class="lede">Fields, pages, widgets and drivers built for Iridium. Plugins are plain Go modules: <b>go get one and drop it into your panel.</b></p>
    </div>
    <div class="ctas"><a class="btn primary" href="${SITE.pluginGuide}">Write a plugin →</a><a class="btn" href="${SITE.discussions}">Share yours in Discussions</a></div>
  </div>
</header>
<div class="wrap">
  <div class="filters" data-enhance hidden>
    <label class="p-search">${ICON.search}<span class="sr-only">Search plugins</span><input id="q" type="search" placeholder="Search plugins  ( / )" autocomplete="off" spellcheck="false"></label>
    <label><span class="sr-only">Iridium version</span><select class="p-select" id="ver"><option value="all">All versions</option>${versions.map(v => `<option value="${esc(v)}">Iridium ${esc(verName(v))}</option>`).join('')}</select></label>
  </div>
  <div class="tagbar" data-enhance hidden><span class="lbl">Tags</span>${tags.map(([t, c]) => `<button type="button" class="tag-btn" data-tag="${esc(t)}" aria-pressed="false">${esc(t)}<span class="n">${c}</span></button>`).join('')}<button type="button" class="clear-btn" id="clear" hidden>clear filters</button></div>
  <p class="result-n" id="result-n" aria-live="polite">${n} plugin${n === 1 ? '' : 's'}</p>
${groups.map(g => `  <section class="pgroup" data-group="${g.key}" aria-labelledby="pg-${g.key}">
    <div class="pgroup-head"><h2 id="pg-${g.key}">${g.title}</h2><span class="pgroup-n" data-group-n>${g.list.length}</span><p>${g.note}</p></div>
    <div class="pgrid">
${g.list.map(p => card(p, list.indexOf(p))).join('\n')}
    </div>
  </section>`).join('\n')}
  <div class="empty" id="empty" hidden><h2>No plugins match</h2><p>Try another search or <button type="button" data-clear>clear the filters</button>, or <a href="${SITE.pluginGuide}">write the plugin you're looking for</a>.</p></div>
  <button class="btn more-btn" type="button" id="more" hidden>Show more</button>
  <section class="submit-band" aria-labelledby="submit-h">
    <div><h2 id="submit-h">Built a plugin?</h2><p>Any Go module that adds fields, pages, widgets or drivers to Iridium can be listed here. Follow the plugin guide, then share the repository in GitHub Discussions and we'll add it to the directory.</p></div>
    <div class="ctas"><a class="btn primary" href="${SITE.pluginGuide}">Plugin guide</a><a class="btn" href="${SITE.discussions}">Discussions</a></div>
  </section>
</div>`;
}

function authorLinks(a) {
  const links = [];
  if (a.website) links.push(['Website', a.website, ICON.website]);
  if (a.github) links.push(['GitHub', `https://github.com/${a.github}`, ICON.github]);
  if (a.twitter) links.push(['X / Twitter', `https://x.com/${a.twitter}`, ICON.twitter]);
  if (a.bluesky) links.push(['Bluesky', `https://bsky.app/profile/${a.bluesky}`, ICON.bluesky]);
  if (a.linkedin) links.push(['LinkedIn', `https://linkedin.com/in/${a.linkedin}`, ICON.linkedin]);
  if (a.dribbble) links.push(['Dribbble', `https://dribbble.com/${a.dribbble}`, ICON.dribbble]);
  return links.map(([label, href, icon]) => `<a href="${esc(href)}" target="_blank" rel="noopener">${icon}${esc(label)}</a>`).join('');
}

async function detail(p, index) {
  let readme = null;
  if (p.readmeUrl) readme = await fs.readFile(path.join(ROOT, 'public', p.readmeUrl), 'utf8').catch(() => null);
  const repo = `https://github.com/${p.githubRepo}`;
  const stars = Number(p.stars) || 0;
  const fact = (k, v) => `<div class="fr"><dt>${k}</dt><dd>${v}</dd></div>`;
  const links = authorLinks(p.author);
  const hasShot = p.previewImage || p.previewImageDark;
  return `<header class="page-hero">
  <div class="wrap">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="/plugins">Plugins</a><span aria-hidden="true">/</span><span>${esc(p.author.name)}</span><span aria-hidden="true">/</span><span aria-current="page">${esc(p.name)}</span></nav>
    <div class="detail-head">
      <div>
        <h1 class="page-title">${esc(p.name)}</h1>
        <p class="lede">${esc(p.description)}</p>
        <div class="detail-meta"><span class="by"><img src="${esc(p.author.avatar)}" alt="" width="22" height="22">by ${esc(p.author.name)}</span>${versionLabel(p) ? `<span>${esc(versionLabel(p))}</span>` : ''}${p.license ? `<span>${esc(p.license)}</span>` : ''}${p.pushedAt ? `<span>updated ${esc(fmtDate(p.pushedAt))}</span>` : ''}</div>
        ${p.tags?.length ? `<div class="detail-tags">${p.tags.map(t => `<a class="chip-sm" href="/plugins?tags=${encodeURIComponent(t)}">${esc(t)}</a>`).join('')}</div>` : ''}
      </div>
      <div><a class="btn primary gh-btn" href="${repo}" target="_blank" rel="noopener">${ICON.github}View on GitHub<span class="stars">★ ${stars}</span></a></div>
    </div>
  </div>
</header>
<div class="wrap detail-grid">
  <article>
    ${hasShot ? `<div class="shot">${preview(p, index, `${p.name} screenshot`)}</div>` : ''}
    <div class="panel">
      <div class="panel-h"><span>README.md</span><a href="${repo}#readme" target="_blank" rel="noopener">GitHub ↗</a></div>
      ${readme ? `<div class="readme markdown-body">${readme}</div>` : `<p class="readme-empty">This plugin doesn't have a README yet. <a href="${repo}">See the repository on GitHub</a>.</p>`}
    </div>
  </article>
  <aside class="side" aria-label="About this plugin">
    <div class="panel">
      <div class="author"><img src="${esc(p.author.avatar)}" alt="" width="72" height="72"><div class="nm">${esc(p.author.name)}</div>${p.author.bio ? `<p>${esc(p.author.bio)}</p>` : ''}</div>
      ${links ? `<div class="links">${links}</div>` : ''}
    </div>
    <div class="panel">
      <div class="panel-h"><span>Details</span></div>
      <dl class="facts">
        ${fact('Repository', `<a href="${repo}" target="_blank" rel="noopener">${esc(p.githubRepo)}</a>`)}
        ${fact('Stars', String(stars))}
        ${p.license ? fact('License', esc(p.license)) : ''}
        ${p.pushedAt ? fact('Last push', esc(fmtDate(p.pushedAt))) : ''}
        ${versionLabel(p) ? fact('Supports', esc(versionLabel(p))) : ''}
        ${p.createdAt ? fact('Listed', esc(fmtDate(p.createdAt))) : ''}
      </dl>
    </div>
  </aside>
</div>`;
}

/* ---------------- blog ---------------- */

// site/blog/<slug>.md: a front-matter block (title, date, description, author, draft), then Markdown.
// Code blocks are highlighted here, at build time, so the browser doesn't need highlight.js.
async function loadPosts() {
  const dir = path.join(ROOT, 'site/blog');
  let files = [];
  try { files = (await fs.readdir(dir)).filter(f => f.endsWith('.md')); } catch { return []; }
  if (!files.length) return [];
  const { Marked } = await import('marked');
  const { default: hljs } = await import('highlight.js');
  const slugify = s => s.toLowerCase().replace(/<[^>]+>/g, '').replace(/&[a-z#0-9]+;/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const marked = new Marked({
    renderer: {
      code({ text, lang }) {
        const language = (lang || '').split(/\s/)[0];
        const known = language && hljs.getLanguage(language);
        const html = known ? hljs.highlight(text, { language, ignoreIllegals: true }).value : esc(text);
        return `<pre><code class="hljs${language ? ` language-${esc(language)}` : ''}">${html}</code></pre>\n`;
      },
      link({ href, title, tokens }) {
        // Links to the live demo open in a new tab; everything else renders as usual.
        if (!/^https:\/\/demo\.goiridium\.dev(\/|$)/.test(href)) return false;
        const inner = this.parser.parseInline(tokens);
        return `<a href="${esc(href)}"${title ? ` title="${esc(title)}"` : ''} target="_blank" rel="noopener">${inner}</a>`;
      },
      heading({ tokens, depth }) {
        const inner = this.parser.parseInline(tokens);
        return `<h${depth} id="${slugify(inner)}">${inner}</h${depth}>\n`;
      },
    },
  });
  const posts = [];
  for (const file of files) {
    const src = await fs.readFile(path.join(dir, file), 'utf8');
    const m = src.match(/^---\n([\s\S]*?)\n---\n/);
    const meta = {};
    if (m) for (const line of m[1].split('\n')) {
      const i = line.indexOf(':');
      if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^"(.*)"$/, '$1');
    }
    if (!meta.title || !meta.date) throw new Error(`site/blog/${file}: front matter needs a title and a date`);
    if (meta.draft === 'true') continue;
    posts.push({ ...meta, slug: path.basename(file, '.md'), html: marked.parse(m ? src.slice(m[0].length) : src) });
  }
  return posts.sort((a, b) => b.date.localeCompare(a.date));
}

function blogIndex(posts) {
  return `<header class="page-hero">
  <div class="wrap">
    <div class="eyebrow">Blog <span class="sep">/</span> <a href="/blog/feed.xml">RSS</a></div>
    <h1 class="page-title">Blog</h1>
    <p class="lede">Announcements and write-ups about Iridium.</p>
  </div>
</header>
<div class="wrap">
  <ol class="post-list">
${posts.map(p => `    <li><article>
      <time datetime="${esc(p.date)}">${esc(fmtDate(p.date))}</time>
      <h2><a href="/blog/${esc(p.slug)}">${esc(p.title)}</a></h2>
      ${p.description ? `<p>${esc(p.description)}</p>` : ''}
    </article></li>`).join('\n')}
  </ol>
</div>`;
}

function blogPost(p) {
  return `<header class="page-hero post-hero">
  <div class="wrap post-wrap">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="/blog">Blog</a><span aria-hidden="true">/</span><span aria-current="page">${esc(p.title)}</span></nav>
    <h1 class="post-title">${esc(p.title)}</h1>
    <div class="post-meta"><time datetime="${esc(p.date)}">${esc(fmtDate(p.date))}</time>${p.author ? `<span>${esc(p.author)}</span>` : ''}</div>
  </div>
</header>
<div class="wrap post-wrap">
  <article class="post markdown-body">
${p.html}
  </article>
  <p class="post-back"><a href="/blog">← All posts</a></p>
</div>`;
}

function rss(posts) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>Iridium blog</title>
  <link>${SITE.url}/blog</link>
  <atom:link href="${SITE.url}/blog/feed.xml" rel="self" type="application/rss+xml"/>
  <description>Announcements and write-ups about Iridium.</description>
  <language>en</language>
${posts.map(p => `  <item>
    <title>${esc(p.title)}</title>
    <link>${SITE.url}/blog/${esc(p.slug)}</link>
    <guid>${SITE.url}/blog/${esc(p.slug)}</guid>
    <pubDate>${new Date(p.date + 'T12:00:00Z').toUTCString()}</pubDate>
    ${p.description ? `<description>${esc(p.description)}</description>` : ''}
  </item>`).join('\n')}
</channel>
</rss>
`;
}

function notFound() {
  return `<div class="nf">
  <div class="wrap nf-in">
    <div class="nf-tile" aria-hidden="true"><span class="z">404</span><span class="sym">Nf</span><span class="nm">Not found</span><span class="cfg" id="nf-path">GET /</span></div>
    <div>
      <div class="eyebrow">Error 404</div>
      <h1>This page doesn't exist.</h1>
      <p>It may have moved, or the link might be wrong. Plugin pages live under <code>/plugins</code>.</p>
      <div class="ctas"><a class="btn primary" href="/">Go home</a><a class="btn" href="/plugins">Browse plugins</a><a class="btn" href="${SITE.docs}">Read the docs</a></div>
    </div>
  </div>
</div>
<script>document.getElementById('nf-path').textContent = 'GET ' + location.pathname;</script>`;
}

/* ---------------- build ---------------- */

export async function build({ quiet = false } = {}) {
  const started = Date.now();
  await fs.rm(OUT, { recursive: true, force: true });
  // READMEs are inlined into the plugin pages, so the raw fragments aren't published
  await copyDir(path.join(ROOT, 'public'), OUT, from => from.includes(`${path.sep}generated${path.sep}plugins${path.sep}readmes`));
  const assets = await buildAssets();
  assets.stars = (await readJson(path.join(ROOT, 'data/generated/repo.json'), {})).stars ?? 0;

  const authors = await readJson(path.join(ROOT, 'data/generated/authors.json'), []);
  const plugins = (await readJson(path.join(ROOT, 'data/generated/plugins.json'), []))
    .map(p => {
      const a = authors.find(x => x.id === p.authorId) || { id: p.authorId, name: p.authorId, github: p.authorId };
      return { ...p, author: { ...a, avatar: a.avatar || `https://github.com/${a.github || a.id}.png?size=80` } };
    })
    .sort((a, b) => (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0) || (b.stars || 0) - (a.stars || 0) || a.name.localeCompare(b.name));

  const homeBody = (await fs.readFile(path.join(ROOT, 'site/pages/home.html'), 'utf8')).replaceAll('{{install}}', installButton())
    .replaceAll('{{github}}', githubButton(assets.stars, 'btn btn-gh', 'GitHub'));

  await write('plugins.html', layout({
    title: 'Plugins — Iridium',
    description: 'Community plugins for Iridium, the Go admin panel framework: fields, pages, widgets and drivers you can go get.',
    urlPath: '/plugins', active: 'plugins',
  }, directory(plugins), assets, ['plugins.js']));

  const pluginCta = `<a class="btn primary" href="${SITE.pluginGuide}">Write a plugin →</a><a class="btn" href="${SITE.discussions}">Share yours in Discussions</a>`;
  const ideasBody = (await fs.readFile(path.join(ROOT, 'site/pages/ideas.html'), 'utf8')).replaceAll('{{plugin-cta}}', pluginCta);
  await write('ideas.html', layout({
    title: 'Ideas — Iridium',
    description: 'Things you could build with Iridium beyond admin panels: CLI GUIs, offline apps, machine control screens, agent approval queues and more, all in Go.',
    urlPath: '/ideas', active: 'ideas', noindex: true, // unlisted: no links, not in sitemap
  }, ideasBody, assets));

  // /playground: the live form editor (unlisted while it's being tried out)
  const playgroundBody = (await fs.readFile(path.join(ROOT, 'site/pages/playground.html'), 'utf8')).replaceAll('{{playground.css}}', assets['playground.css']);
  await write('playground.html', layout({
    title: 'Playground — Iridium',
    description: 'Write an Iridium form in Go and watch it render, live in your browser.',
    urlPath: '/playground', active: 'playground', noindex: true,
  }, playgroundBody, assets, ['playground-steps.js', 'playground.js']));

  // Home page: home.html with the playground's recorded build in place of the
  // hero's animated code; the visitor can make it live (playground.js, replay mode).
  const pgBlock = playgroundBody.slice(playgroundBody.indexOf('<!-- pg:start'), playgroundBody.indexOf('<!-- pg:end -->'));
  const heroFrom = homeBody.indexOf('    <!-- The live demo'), heroTo = homeBody.indexOf('</p>', homeBody.indexOf('class="forge-note')) + 4;
  if (heroFrom < 0 || heroTo < 4 || !pgBlock) throw new Error('home: playground markers not found');
  const homePg = `<link rel="stylesheet" href="${assets['playground.css']}">\n` + homeBody.slice(0, heroFrom)
    + `<div class="pg-host" data-pg-mode="replay">${pgBlock}</div>` + homeBody.slice(heroTo);
  await write('index.html', layout({ title: SITE.title, description: SITE.description, urlPath: '/', active: 'home' }, homePg, assets, ['home.js', 'playground-steps.js', 'playground.js']));

  const contactBody = (await fs.readFile(path.join(ROOT, 'site/pages/contact.html'), 'utf8'))
    .replaceAll('{{email}}', SITE.email).replaceAll('{{discussions}}', SITE.discussions).replaceAll('{{issues}}', SITE.issues);
  await write('contact.html', layout({
    title: 'Contact — Iridium',
    description: 'Get in touch about Iridium by email, GitHub Discussions or GitHub Issues.',
    urlPath: '/contact', active: 'contact',
  }, contactBody, assets));

  for (const [i, p] of plugins.entries()) {
    await write(`plugins/${p.authorId}/${p.id}.html`, layout({
      title: `${p.name} — Iridium plugins`,
      description: `${p.description} An Iridium plugin by ${p.author.name}.`,
      urlPath: `/plugins/${p.authorId}/${p.id}`, active: 'plugins', type: 'article',
    }, await detail(p, i), assets));
  }

  const posts = await loadPosts();
  await write('blog.html', layout({
    title: 'Blog — Iridium',
    description: 'Announcements and write-ups about Iridium, the Go admin panel framework.',
    urlPath: '/blog', active: 'blog', feed: true,
  }, blogIndex(posts), assets));
  for (const p of posts) {
    await write(`blog/${p.slug}.html`, layout({
      title: `${p.title} — Iridium`,
      description: p.description || SITE.description,
      urlPath: `/blog/${p.slug}`, active: 'blog', type: 'article', feed: true,
    }, blogPost(p), assets, p.html.includes('class="sb-embed"') ? ['sandbox-embed.js'] : []));
  }
  await write('blog/feed.xml', rss(posts));

  await write('404.html', layout({ title: 'Page not found — Iridium', description: SITE.description, urlPath: '/404', noindex: true }, notFound(), assets));

  const urls = ['/', '/plugins', '/blog', '/contact', ...posts.map(p => `/blog/${p.slug}`), ...plugins.map(p => `/plugins/${p.authorId}/${p.id}`)];
  await write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url><loc>${SITE.url}${u}</loc></url>`).join('\n')}
</urlset>
`);
  await write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE.url}/sitemap.xml\n`);
  // canonical URLs have no trailing slash
  await write('_redirects', `/plugins/ /plugins 301\n/ideas/ /ideas 301\n/contact/ /contact 301\n/blog/ /blog 301\n/blog/:slug/ /blog/:slug 301\n/plugins/:author/:id/ /plugins/:author/:id 301\n/home-playground / 301\n`);
  await write('_headers', `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: SAMEORIGIN

/assets/*
  Cache-Control: public, max-age=31536000, immutable

/sandbox/rt/iridium.*
  Cache-Control: public, max-age=31536000, immutable
`);

  if (!quiet) console.log(`✓ built ${4 + plugins.length} pages in ${Date.now() - started}ms → dist/`);
  return { pages: 4 + plugins.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  build().catch(error => { console.error(error); process.exit(1); });
}
