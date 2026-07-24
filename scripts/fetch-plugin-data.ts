import { promises as fs } from 'fs';
import path from 'path';
import { marked } from 'marked';
import hljs from 'highlight.js';

// Configure marked for GitHub-flavored markdown
marked.setOptions({
    highlight: function(code, lang) {
        if (lang && hljs.getLanguage(lang)) {
            return hljs.highlight(code, { language: lang }).value;
        }
        return hljs.highlightAuto(code).value;
    },
    breaks: true,
    gfm: true
});

const GITHUB_TOKEN = process.env.GITHUB_TOKEN;
const DATA_DIR = './data';

// JSON output directory
const ASSETS_OUTPUT_DIR = './src/assets/generated';

// Public output directory for HTML/readmes, images, avatars
const PUBLIC_OUTPUT_DIR = './public/generated';

const PREVIEWS_SRC = './data/previews';
const PREVIEWS_DEST = `${PUBLIC_OUTPUT_DIR}/plugins/previews`;

async function fetchWithRetry(url, options = {}, retries = 3) {
    for (let i = 0; i < retries; i++) {
        try {
            const response = await fetch(url, options);
            if (!response.ok && response.status === 403) {
                console.warn(`Rate limit hit, waiting...`);
                await new Promise(resolve => setTimeout(resolve, 60000));
                continue;
            }
            return response;
        } catch (error) {
            if (i === retries - 1) throw error;
            await new Promise(resolve => setTimeout(resolve, 1000 * (i + 1)));
        }
    }
}

async function fetchGitHubAPI(endpoint) {
    const headers: Record<string, string> = { 'Accept': 'application/vnd.github.v3+json' };
    if (GITHUB_TOKEN) headers['Authorization'] = `token ${GITHUB_TOKEN}`;

    const response = await fetchWithRetry(`https://api.github.com${endpoint}`, { headers });
    if (!response.ok) throw new Error(`GitHub API error: ${response.status}`);
    return response.json();
}

async function fetchReadme(repo: string) {
    const urls = [
        `https://raw.githubusercontent.com/${repo}/main/README.md`,
        `https://raw.githubusercontent.com/${repo}/master/README.md`
    ];

    for (const url of urls) {
        try {
            const response = await fetchWithRetry(url);
            if (response.ok) return await response.text();
        } catch (error) {
            continue;
        }
    }
    return null;
}

async function downloadImage(url: string, filepath: string) {
    try {
        const response = await fetchWithRetry(url);
        if (!response.ok) throw new Error(`Failed to download: ${response.status}`);

        const buffer = await response.arrayBuffer();
        await fs.writeFile(filepath, Buffer.from(buffer));
        return true;
    } catch (error) {
        console.error(`Error downloading image from ${url}:`, error.message);
        return false;
    }
}

async function copyDirectory(src: string, dest: string) {
    try {
        await fs.mkdir(dest, { recursive: true });
        const entries = await fs.readdir(src, { withFileTypes: true });

        for (const entry of entries) {
            const srcPath = path.join(src, entry.name);
            const destPath = path.join(dest, entry.name);

            if (entry.isDirectory()) {
                await copyDirectory(srcPath, destPath);
            } else {
                await fs.copyFile(srcPath, destPath);
            }
        }
        return true;
    } catch (error: any) {
        if (error.code === 'ENOENT') {
            console.warn(`Source directory ${src} not found, skipping...`);
            return false;
        }
        throw error;
    }
}

function createSlug(text: string) {
    return 'heading-' + text
        .toLowerCase()
        .trim()
        .replace(/[^\w\s-]/g, '')
        .replace(/[\s_-]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

function processMarkdown(markdown: string) {
    let html = marked.parse(markdown);

    html = html.replace(
        /<h([1-6])([^>]*)>(.*?)<\/h\1>/gis,
        (_, level, attrs, content) => {
            if (attrs && /\bid\s*=/i.test(attrs)) return `<h${level}${attrs}>${content}</h${level}>`;
            const text = content.replace(/<[^>]+>/g, '').trim();
            const slug = createSlug(text);
            return `<h${level}${attrs} id="${slug}">${content}</h${level}>`;
        }
    );

    html = html.replace(
        /<a\s+([^>]*?)href="#([^"]+)"([^>]*)>/gi,
        (_, before, hash, after) => {
            const prefixedHash = hash.startsWith('heading-') ? hash : `heading-${hash}`;
            return `<a ${before}href="#${prefixedHash}"${after} class="hash-link">`;
        }
    );

    html = html.replace(/<br\s*\/?>/gi, " ");

    return html;
}

function validateUniqueness(plugins: any[]) {
    const seen = new Set();
    const userIds = new Set();
    const duplicates: string[] = [];

    for (const plugin of plugins) {
        const key = `${plugin.authorId}/${plugin.id}`;
        if (seen.has(key)) duplicates.push(key);
        seen.add(key);
        userIds.add(plugin.authorId);
    }

    if (duplicates.length > 0) {
        throw new Error(`Duplicate user_id/plugin_id combinations found: ${duplicates.join(', ')}`);
    }

    return { totalPlugins: plugins.length, uniqueAuthors: userIds.size };
}

async function processPlugins() {
    console.log('🚀 Starting plugin data processing...\n');

    // Load source data
    const pluginsData = JSON.parse(await fs.readFile(`${DATA_DIR}/plugins.json`, 'utf-8'));
    const authorsData = JSON.parse(await fs.readFile(`${DATA_DIR}/authors.json`, 'utf-8'));

    const stats = validateUniqueness(pluginsData);
    console.log(`   ✓ ${stats.totalPlugins} plugins from ${stats.uniqueAuthors} authors validated\n`);

    // Ensure directories exist
    await fs.mkdir(`${ASSETS_OUTPUT_DIR}/plugins`, { recursive: true });
    await fs.mkdir(`${PUBLIC_OUTPUT_DIR}/plugins/readmes`, { recursive: true });
    await fs.mkdir(`${PUBLIC_OUTPUT_DIR}/avatars`, { recursive: true });

    // Copy preview images
    console.log('🖼️  Copying preview images...');
    const previewsCopied = await copyDirectory(PREVIEWS_SRC, PREVIEWS_DEST);
    if (previewsCopied) console.log('   ✓ Preview images copied\n');
    else console.log('   ⚠ No preview images found\n');

    const enrichedAuthors = new Map();
    console.log('👤 Processing authors...');
    for (const author of authorsData) {
        if (!author.github) {
            enrichedAuthors.set(author.id, author);
            continue;
        }

        try {
            const profile = await fetchGitHubAPI(`/users/${author.github}`);
            let avatarPath = author.avatar;

            if (profile.avatar_url) {
                const filename = `${author.id}.png`;
                const filepath = `${PUBLIC_OUTPUT_DIR}/avatars/${filename}`;
                const success = await downloadImage(profile.avatar_url, filepath);
                if (success) {
                    avatarPath = `/generated/avatars/${filename}`;
                }
            }

            enrichedAuthors.set(author.id, {
                ...author,
                avatar: avatarPath,
                bio: author.bio || profile.bio,
                name: author.name || profile.name || author.github
            });
        } catch (error) {
            console.error(`      ✗ Error: ${(error as Error).message}`);
            enrichedAuthors.set(author.id, author);
        }
    }

    const enrichedPlugins = [];
    console.log('🔌 Processing plugins...');
    for (const plugin of pluginsData) {
        console.log(`   ${plugin.authorId}/${plugin.id} - ${plugin.name}`);
        try {
            const repoData = await fetchGitHubAPI(`/repos/${plugin.githubRepo}`);
            const readme = await fetchReadme(plugin.githubRepo);
            let readmeUrl = null;

            if (readme) {
                const readmeHtml = processMarkdown(readme);
                const filename = `${plugin.authorId}-${plugin.id}.html`;
                const filepath = `${PUBLIC_OUTPUT_DIR}/plugins/readmes/${filename}`;
                await fs.writeFile(filepath, readmeHtml);
                readmeUrl = `/generated/plugins/readmes/${filename}`;
            }

            let previewImage = null;
            if (plugin.previewImage) {
                const filename = path.basename(plugin.previewImage);
                previewImage = `/generated/plugins/previews/${filename}`;
            }

            let previewImageDark = null;
            if (plugin.previewImageDark) {
                const filename = path.basename(plugin.previewImageDark);
                previewImageDark = `/generated/plugins/previews/${filename}`;
            }

            enrichedPlugins.push({
                ...plugin,
                previewImage,
                previewImageDark,
                stars: repoData.stargazers_count,
                readmeUrl,
                updatedAt: new Date().toISOString()
            });

            await new Promise(resolve => setTimeout(resolve, 100));
        } catch (error) {
            console.error(`      ✗ Error: ${(error as Error).message}`);
            enrichedPlugins.push({
                ...plugin,
                stars: 0,
                readmeUrl: null,
                error: (error as Error).message
        });
        }
    }

    console.log('\n💾 Saving processed JSON...');
    await fs.writeFile(
        `${ASSETS_OUTPUT_DIR}/plugins.json`,
        JSON.stringify(enrichedPlugins, null, 2)
    );

    await fs.writeFile(
        `${ASSETS_OUTPUT_DIR}/authors.json`,
        JSON.stringify(Array.from(enrichedAuthors.values()), null, 2)
    );

    console.log('\n✅ Processing complete!');
}

processPlugins().catch(console.error);
