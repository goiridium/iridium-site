// Build-time plugin scraper. The site has no backend, so everything the plugin
// pages need is fetched here and committed/deployed as static files:
//   data/plugins.json + data/authors.json   (hand-maintained source of truth)
//     -> data/generated/{plugins,authors}.json        (read by scripts/build.mjs)
//     -> public/generated/plugins/readmes/*.html       (pre-rendered READMEs, inlined at build)
//     -> public/generated/plugins/images/<plugin>/*    (images the READMEs show from their own repo)
//     -> public/generated/plugins/previews/*           (preview images)
//     -> public/generated/avatars/*                    (author avatars)
//
// Run with: npm run fetch   (set GITHUB_TOKEN to avoid API rate limits)
// A failed fetch never wipes good data: the previous scrape's README, stars and
// avatar are kept, so a flaky network can't break the deployed pages.
import { promises as fs } from 'fs';
import path from 'path';
import { Marked } from 'marked';
import hljs from 'highlight.js';

const GITHUB_TOKEN = process.env.GITHUB_TOKEN;
const DATA_DIR = './data';
const ASSETS_OUTPUT_DIR = './data/generated';
const PUBLIC_OUTPUT_DIR = './public/generated';
const READMES_DIR = `${PUBLIC_OUTPUT_DIR}/plugins/readmes`;
const IMAGES_DIR = `${PUBLIC_OUTPUT_DIR}/plugins/images`;
const PREVIEWS_SRC = `${DATA_DIR}/previews`;
const PREVIEWS_DEST = `${PUBLIC_OUTPUT_DIR}/plugins/previews`;
const AVATARS_DIR = `${PUBLIC_OUTPUT_DIR}/avatars`;

async function fetchWithRetry(url: string, options: RequestInit = {}, retries = 3): Promise<Response> {
    let lastError: unknown = null;
    for (let i = 0; i < retries; i++) {
        try {
            const response = await fetch(url, options);
            if (response.status === 403 && response.headers.get('x-ratelimit-remaining') === '0') {
                console.warn('   ⏳ GitHub rate limit hit, waiting 60s (set GITHUB_TOKEN to avoid this)...');
                await new Promise(resolve => setTimeout(resolve, 60000));
                continue;
            }
            return response;
        } catch (error) {
            lastError = error;
            await new Promise(resolve => setTimeout(resolve, 1000 * (i + 1)));
        }
    }
    throw lastError instanceof Error ? lastError : new Error(`Request failed: ${url}`);
}

async function fetchGitHubAPI(endpoint: string): Promise<any> {
    const headers: Record<string, string> = { 'Accept': 'application/vnd.github+json' };
    if (GITHUB_TOKEN) headers['Authorization'] = `Bearer ${GITHUB_TOKEN}`;
    const response = await fetchWithRetry(`https://api.github.com${endpoint}`, { headers });
    if (!response.ok) throw new Error(`GitHub API ${endpoint}: ${response.status}`);
    return response.json();
}

async function fetchReadme(repo: string, branches: string[]): Promise<{ text: string; branch: string } | null> {
    for (const branch of branches) {
        for (const name of ['README.md', 'readme.md', 'Readme.md']) {
            try {
                // the token also lets us read READMEs of private repos
                const headers: Record<string, string> = GITHUB_TOKEN ? { 'Authorization': `Bearer ${GITHUB_TOKEN}` } : {};
                const response = await fetchWithRetry(`https://raw.githubusercontent.com/${repo}/${branch}/${name}`, { headers });
                if (response.ok) return { text: await response.text(), branch };
            } catch {
                // try the next candidate
            }
        }
    }
    return null;
}

async function downloadImage(url: string, filepath: string, headers: Record<string, string> = {}): Promise<boolean> {
    try {
        const response = await fetchWithRetry(url, { headers });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        await fs.writeFile(filepath, Buffer.from(await response.arrayBuffer()));
        return true;
    } catch (error) {
        console.error(`      ✗ Could not download ${url}: ${(error as Error).message}`);
        return false;
    }
}

async function exists(file: string): Promise<boolean> {
    try { await fs.access(file); return true; } catch { return false; }
}

async function readJson<T>(file: string, fallback: T): Promise<T> {
    try { return JSON.parse(await fs.readFile(file, 'utf-8')) as T; } catch { return fallback; }
}

/* ---------------- markdown -> safe, highlighted HTML ---------------- */

function createSlug(text: string): string {
    return 'heading-' + text
        .toLowerCase()
        .trim()
        .replace(/[^\w\s-]/g, '')
        .replace(/[\s_-]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

function escapeHtml(s: string): string {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Code is highlighted here, at build time, so the browser doesn't need highlight.js.
const md = new Marked({
    gfm: true,
    breaks: false,
    renderer: {
        code({ text, lang }) {
            const language = (lang || '').trim().split(/\s+/)[0];
            const known = language && hljs.getLanguage(language);
            const html = known ? hljs.highlight(text, { language, ignoreIllegals: true }).value : escapeHtml(text);
            return `<pre><code class="hljs${language ? ` language-${escapeHtml(language)}` : ''}">${html}</code></pre>\n`;
        },
    },
});

// READMEs are third-party content rendered with v-html, so strip anything executable.
function sanitize(html: string): string {
    return html
        .replace(/<(script|style|iframe|object|embed|form|textarea|select|button|link|meta|base)\b[\s\S]*?<\/\1\s*>/gi, '')
        .replace(/<(script|style|iframe|object|embed|form|textarea|select|button|link|meta|base)\b[^>]*\/?>/gi, '')
        .replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
        .replace(/\s(href|src|xlink:href)\s*=\s*(["'])\s*(javascript|vbscript|data):[^"']*\2/gi, ' $1="#"');
}

// Relative links and images in a README point into the repo, not at goiridium.dev.
function absolutize(html: string, repo: string, branch: string): string {
    const isRelative = (url: string) => !/^([a-z][a-z0-9+.-]*:|\/\/|#)/i.test(url);
    const clean = (url: string) => url.replace(/^\.\//, '').replace(/^\//, '');
    return html
        .replace(/(<img\b[^>]*\ssrc=)(["'])([^"']+)\2/gi, (m, pre, q, url) =>
            isRelative(url) ? `${pre}${q}https://raw.githubusercontent.com/${repo}/${branch}/${clean(url)}${q}` : m)
        .replace(/(<a\b[^>]*\shref=)(["'])([^"']+)\2/gi, (m, pre, q, url) =>
            isRelative(url) ? `${pre}${q}https://github.com/${repo}/blob/${branch}/${clean(url)}${q}` : m);
}

function processMarkdown(markdown: string, repo: string, branch: string): string {
    let html = md.parse(markdown) as string;

    // the plugin page already shows the name as its title
    html = html.replace(/^\s*<h1\b[^>]*>[\s\S]*?<\/h1>\s*/i, '');

    // stable heading ids so in-page anchors work
    html = html.replace(/<h([1-6])([^>]*)>([\s\S]*?)<\/h\1>/gi, (_, level, attrs, content) => {
        if (attrs && /\bid\s*=/i.test(attrs)) return `<h${level}${attrs}>${content}</h${level}>`;
        const slug = createSlug(content.replace(/<[^>]+>/g, '').trim());
        return `<h${level}${attrs} id="${slug}">${content}</h${level}>`;
    });
    html = html.replace(/<a\s+([^>]*?)href="#([^"]+)"([^>]*)>/gi, (_, before, hash, after) => {
        const prefixed = hash.startsWith('heading-') ? hash : `heading-${hash}`;
        return `<a ${before}href="#${prefixed}"${after} class="hash-link">`;
    });

    html = absolutize(sanitize(html), repo, branch);
    // external links open in a new tab
    html = html.replace(/<a\s+((?:(?!target=)[^>])*?href="https?:\/\/[^"]+"(?:(?!target=)[^>])*)>/gi, '<a $1 target="_blank" rel="noopener noreferrer">');
    return html;
}

// Images a README shows from its own repo are served from goiridium.dev: raw.githubusercontent.com
// only serves a private repo's files with a token, and the site shouldn't hotlink GitHub anyway.
// An image that can't be downloaded keeps the copy from the previous scrape, if there is one.
async function localizeImages(html: string, repo: string, branch: string, dir: string): Promise<{ html: string; files: Set<string> }> {
    const prefix = `https://raw.githubusercontent.com/${repo}/${branch}/`;
    const headers: Record<string, string> = GITHUB_TOKEN ? { 'Authorization': `Bearer ${GITHUB_TOKEN}` } : {};
    const local = new Map<string, string>();
    for (const [, url] of html.matchAll(/<img\b[^>]*\ssrc="([^"]+)"/gi)) {
        if (!url.startsWith(prefix) || local.has(url)) continue;
        const name = url.slice(prefix.length).split(/[?#]/)[0].replace(/[^\w.-]+/g, '-');
        if (!/\.(png|jpe?g|gif|webp|svg|avif)$/i.test(name)) continue;
        const file = path.join(IMAGES_DIR, dir, name);
        await fs.mkdir(path.dirname(file), { recursive: true });
        if (await downloadImage(url, file, headers) || await exists(file)) local.set(url, `/generated/plugins/images/${dir}/${name}`);
    }
    const out = html.replace(/(<img\b[^>]*\ssrc=")([^"]+)"/gi, (m, pre, url) => local.has(url) ? `${pre}${local.get(url)}"` : m);
    return { html: out, files: new Set([...local.values()].map(u => path.basename(u))) };
}

/* ---------------- main ---------------- */

function validateUniqueness(plugins: any[]) {
    const seen = new Set<string>();
    const authors = new Set<string>();
    const duplicates: string[] = [];
    for (const plugin of plugins) {
        const key = `${plugin.authorId}/${plugin.id}`;
        if (seen.has(key)) duplicates.push(key);
        seen.add(key);
        authors.add(plugin.authorId);
    }
    if (duplicates.length > 0) throw new Error(`Duplicate user_id/plugin_id combinations found: ${duplicates.join(', ')}`);
    return { totalPlugins: plugins.length, uniqueAuthors: authors.size };
}

async function syncPreviews(plugins: any[]) {
    const wanted = new Set<string>();
    for (const p of plugins) for (const key of ['previewImage', 'previewImageDark']) if (p[key]) wanted.add(path.basename(p[key]));
    await fs.mkdir(PREVIEWS_DEST, { recursive: true });
    for (const name of await fs.readdir(PREVIEWS_DEST)) if (!wanted.has(name)) await fs.rm(path.join(PREVIEWS_DEST, name));
    for (const name of wanted) {
        const src = path.join(PREVIEWS_SRC, name);
        if (await exists(src)) await fs.copyFile(src, path.join(PREVIEWS_DEST, name));
        else console.warn(`   ⚠ preview ${name} not found in ${PREVIEWS_SRC}`);
    }
    return wanted.size;
}

async function processAuthors(authorsData: any[]) {
    const out = [];
    console.log('👤 Authors');
    for (const author of authorsData) {
        const filename = `${author.id}.png`;
        const filepath = `${AVATARS_DIR}/${filename}`;
        let avatar = author.avatar || ((await exists(filepath)) ? `/generated/avatars/${filename}` : undefined);
        let { name, bio } = author;
        if (author.github) {
            try {
                const profile = await fetchGitHubAPI(`/users/${author.github}`);
                if (profile.avatar_url && await downloadImage(`${profile.avatar_url}&s=160`, filepath)) avatar = `/generated/avatars/${filename}`;
                name = name || profile.name || author.github;
                bio = bio || profile.bio || undefined;
                console.log(`   ✓ ${author.id}`);
            } catch (error) {
                console.warn(`   ⚠ ${author.id}: ${(error as Error).message} (keeping previous data)`);
            }
        }
        out.push({ ...author, name: name || author.github || author.id, bio, avatar });
    }
    return out;
}

async function processPlugins() {
    console.log('🚀 Scraping plugin data\n');
    const pluginsData: any[] = await readJson(`${DATA_DIR}/plugins.json`, []);
    const authorsData: any[] = await readJson(`${DATA_DIR}/authors.json`, []);
    const previous: any[] = await readJson(`${ASSETS_OUTPUT_DIR}/plugins.json`, []);
    const stats = validateUniqueness(pluginsData);
    console.log(`   ${stats.totalPlugins} plugins from ${stats.uniqueAuthors} authors\n`);

    await fs.mkdir(ASSETS_OUTPUT_DIR, { recursive: true });
    await fs.mkdir(READMES_DIR, { recursive: true });
    await fs.mkdir(AVATARS_DIR, { recursive: true });
    await fs.mkdir(IMAGES_DIR, { recursive: true });

    console.log(`🖼️  ${await syncPreviews(pluginsData)} preview images synced\n`);
    const authors = await processAuthors(authorsData);

    // Iridium's own star count, shown in the site header
    try {
        const repo = await fetchGitHubAPI('/repos/goiridium/iridium');
        await fs.writeFile(`${ASSETS_OUTPUT_DIR}/repo.json`, JSON.stringify({ stars: repo.stargazers_count }, null, 2) + '\n');
    } catch (error) {
        console.warn(`   ⚠ goiridium/iridium: ${(error as Error).message} (keeping previous star count)`);
    }

    console.log('\n🔌 Plugins');
    const plugins = [];
    const keepReadmes = new Set<string>();
    const keepImageDirs = new Set<string>();
    for (const plugin of pluginsData) {
        const filename = `${plugin.authorId}-${plugin.id}.html`;
        const imageDir = `${plugin.authorId}-${plugin.id}`;
        keepImageDirs.add(imageDir);
        const readmeFile = `${READMES_DIR}/${filename}`;
        const before = previous.find(p => p.authorId === plugin.authorId && p.id === plugin.id) || {};
        const entry: any = {
            ...plugin,
            previewImage: plugin.previewImage ? `/generated/plugins/previews/${path.basename(plugin.previewImage)}` : null,
            previewImageDark: plugin.previewImageDark ? `/generated/plugins/previews/${path.basename(plugin.previewImageDark)}` : null,
            stars: before.stars ?? 0,
            license: before.license ?? null,
            pushedAt: before.pushedAt ?? null,
            readmeUrl: (await exists(readmeFile)) ? `/generated/plugins/readmes/${filename}` : null,
        };
        try {
            const repo = await fetchGitHubAPI(`/repos/${plugin.githubRepo}`);
            entry.stars = repo.stargazers_count ?? 0;
            entry.license = repo.license?.spdx_id && repo.license.spdx_id !== 'NOASSERTION' ? repo.license.spdx_id : null;
            entry.pushedAt = repo.pushed_at ?? null;
            const branches = [repo.default_branch, 'main', 'master'].filter((b, i, a) => b && a.indexOf(b) === i);
            const readme = await fetchReadme(plugin.githubRepo, branches);
            if (readme) {
                const imagePath = path.join(IMAGES_DIR, imageDir);
                const { html, files } = await localizeImages(processMarkdown(readme.text, plugin.githubRepo, readme.branch), plugin.githubRepo, readme.branch, imageDir);
                if (files.size === 0) await fs.rm(imagePath, { recursive: true, force: true });
                else for (const name of await fs.readdir(imagePath)) if (!files.has(name)) await fs.rm(path.join(imagePath, name));
                await fs.writeFile(readmeFile, html);
                entry.readmeUrl = `/generated/plugins/readmes/${filename}`;
            }
            console.log(`   ✓ ${plugin.authorId}/${plugin.id} (${entry.stars}★${readme ? ', README' : ', no README'})`);
        } catch (error) {
            console.warn(`   ⚠ ${plugin.authorId}/${plugin.id}: ${(error as Error).message} (keeping previous data)`);
        }
        if (entry.readmeUrl) keepReadmes.add(filename);
        plugins.push(entry);
        await new Promise(resolve => setTimeout(resolve, 100));
    }

    // drop READMEs for plugins that were removed from data/plugins.json
    for (const name of await fs.readdir(READMES_DIR)) if (!keepReadmes.has(name)) await fs.rm(path.join(READMES_DIR, name));
    for (const name of await fs.readdir(IMAGES_DIR)) if (!keepImageDirs.has(name)) await fs.rm(path.join(IMAGES_DIR, name), { recursive: true });

    await fs.writeFile(`${ASSETS_OUTPUT_DIR}/plugins.json`, JSON.stringify(plugins, null, 2) + '\n');
    await fs.writeFile(`${ASSETS_OUTPUT_DIR}/authors.json`, JSON.stringify(authors, null, 2) + '\n');
    console.log('\n✅ Done');
}

processPlugins().catch(error => {
    console.error(error);
    process.exit(1);
});
