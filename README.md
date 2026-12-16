# goiridium.dev

The Iridium landing page and plugin directory. It's a static site with no framework and no backend: `scripts/build.mjs` assembles plain HTML, CSS and JS into `dist/`.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Build, serve on http://localhost:8788 and rebuild when files change |
| `npm run build` | Write the site to `dist/` |
| `npm run preview` | Serve `dist/` exactly as built |
| `npm run fetch` | Re-scrape plugin data from GitHub (set `GITHUB_TOKEN` to avoid rate limits) |

Requires Node 22.6+ (the scraper is TypeScript run with Node's built-in type stripping). The build itself has no dependencies.

## Layout

```
site/pages/home.html     home page content
site/pages/ideas.html    /ideas: things to build with Iridium (unlisted)
site/blog/*.md           blog posts: front matter (title, date, author, description, draft) + Markdown
                         a post can embed a live sandbox page: <div class="sb-embed" data-path="/sandbox/…">
site/assets/             site.css, site.js (every page), home.js (demos), plugins.js (directory filters)
public/                  copied into dist/ as-is
  demo/                  mock Iridium panel used by the hero demo, styled with Iridium's real CSS
  generated/             scraped plugin images, avatars and READMEs (from npm run fetch)
data/plugins.json        plugin listings (edit this to add a plugin)
data/authors.json        plugin authors
data/previews/           optional plugin preview images
data/generated/          scraped plugin data (from npm run fetch; commit it)
scripts/                 build.mjs, serve.mjs, fetch-plugin-data.ts, og/ (social image source)
```

## Adding a plugin

1. Add an entry to `data/plugins.json`, and its author to `data/authors.json` if they're new.
2. Optionally add `previewImage` / `previewImageDark` files to `data/previews/`.
3. Run `npm run fetch`, then commit `data/generated/` and `public/generated/`.

The scraper pre-renders each README (highlighted, sanitized, relative links pointed at GitHub). If GitHub is unreachable it keeps the previous data rather than wiping it. Each plugin gets a static page at `/plugins/<authorId>/<id>`.

## Deploying to Cloudflare Pages

- Build command: `npm run build`
- Build output directory: `dist`
- Node version: read from `.nvmrc` (22)

Or build locally and upload: `npx wrangler pages deploy dist`.

Cloudflare serves clean URLs (`/plugins` is `dist/plugins.html`) and `dist/404.html` for unknown paths. `dist/_headers` sets security headers and long-lived caching for the fingerprinted files in `/assets/`.

## The demo panel

`public/demo/app.html` mirrors Iridium's templ markup and loads Iridium's compiled CSS from `public/demo/vendor/` (copied from `github.com/goiridium/iridium` v0.1.0-alpha.21, `static/assets/css/`; the hero label names that version). When Iridium's styling changes, copy the new `ir-theme.css` and `iridium.css` over the old ones.

## Social image and icons

`public/og-image.png` is rendered from `scripts/og/og.html`. The card embeds the demo panel (`public/demo/app.html`) in an iframe, so serve the repo root over http first (from `file://` the panel comes out blank):

```
python3 -m http.server 4317 --bind 127.0.0.1
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --hide-scrollbars --force-device-scale-factor=1 --virtual-time-budget=10000 --window-size=1200,630 --screenshot="$PWD/public/og-image.png" "http://127.0.0.1:4317/scripts/og/og.html"
```

`scripts/og/og-light.html` is the earlier light card, and `og-dark-a.html` / `og-dark-b.html` are dark drafts without the panel; `og-dark-c.html` is the teal card used before the black-and-white redesign.

`public/shipments-dark.webp` and `shipments-light.webp`, shown behind "Open the shipments table", are stills of the real table: `npm run build && node scripts/shipments-poster.mjs` retakes them (needs Playwright and `cwebp`).

`public/favicon.svg` is the source for `favicon-32.png` and `apple-touch-icon.png`.
