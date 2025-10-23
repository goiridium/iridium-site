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
const OUTPUT_DIR = './src/assets/generated';
const PREVIEWS_SRC = './data/previews';
const PREVIEWS_DEST = './src/assets/generated/plugins/previews';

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
    const headers = { 'Accept': 'application/vnd.github.v3+json' };
    if (GITHUB_TOKEN) headers['Authorization'] = `token ${GITHUB_TOKEN}`;

    const response = await fetchWithRetry(`https://api.github.com${endpoint}`, { headers });
    if (!response.ok) throw new Error(`GitHub API error: ${response.status}`);
    return response.json();
}

async function fetchReadme(repo) {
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

async function downloadImage(url, filepath) {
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

async function copyDirectory(src, dest) {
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
    } catch (error) {
        if (error.code === 'ENOENT') {
            console.warn(`Source directory ${src} not found, skipping...`);
            return false;
        }
        throw error;
    }
}

function createSlug(text) {
    return 'heading-' + text
        .toLowerCase()
        .trim()
        .replace(/[^\w\s-]/g, '')
        .replace(/[\s_-]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

function processMarkdown(markdown) {
    let html = marked.parse(markdown);

    // Add IDs to headings
    html = html.replace(
        /<h([1-6])([^>]*)>(.*?)<\/h\1>/gis,
        (_, level, attrs, content) => {
            if (attrs && /\bid\s*=/i.test(attrs)) {
                return `<h${level}${attrs}>${content}</h${level}>`;
            }
            const text = content.replace(/<[^>]+>/g, '').trim();
            const slug = createSlug(text);
            return `<h${level}${attrs} id="${slug}">${content}</h${level}>`;
        }
    );

    // Fix anchor links
    html = html.replace(
        /<a\s+([^>]*?)href="#([^"]+)"([^>]*)>/gi,
        (_, before, hash, after) => {
            const prefixedHash = hash.startsWith('heading-') ? hash : `heading-${hash}`;
            return `<a ${before}href="#${prefixedHash}"${after} class="hash-link">`;
        }
    );

    return html;
}

function validateUniqueness(plugins) {
    const seen = new Set();
    const userIds = new Set();
    const duplicates = [];

    for (const plugin of plugins) {
        const key = `${plugin.authorId}/${plugin.id}`;

        if (seen.has(key)) {
            duplicates.push(key);
        }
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
    console.log('📂 Loading data files...');
    const pluginsData = JSON.parse(await fs.readFile(`${DATA_DIR}/plugins.json`, 'utf-8'));
    const authorsData = JSON.parse(await fs.readFile(`${DATA_DIR}/authors.json`, 'utf-8'));

    // Validate uniqueness
    console.log('🔍 Validating data uniqueness...');
    const stats = validateUniqueness(pluginsData);
    console.log(`   ✓ ${stats.totalPlugins} plugins from ${stats.uniqueAuthors} authors validated\n`);

    // Create directory structure
    await fs.mkdir(`${OUTPUT_DIR}/plugins/readmes`, { recursive: true });
    await fs.mkdir(`${OUTPUT_DIR}/avatars`, { recursive: true });

    // Copy preview images
    console.log('🖼️  Copying preview images...');
    const previewsCopied = await copyDirectory(PREVIEWS_SRC, PREVIEWS_DEST);
    if (previewsCopied) {
        console.log('   ✓ Preview images copied\n');
    } else {
        console.log('   ⚠ No preview images found\n');
    }

    const enrichedPlugins = [];
    const enrichedAuthors = new Map();

    // Process authors
    console.log('👤 Processing authors...');
    for (const author of authorsData) {
        if (!author.github) {
            enrichedAuthors.set(author.id, author);
            continue;
        }

        try {
            console.log(`   Fetching ${author.github}...`);
            const profile = await fetchGitHubAPI(`/users/${author.github}`);

            // Download avatar
            let avatarPath = author.avatar;
            if (profile.avatar_url) {
                const filename = `${author.id}.png`;
                const filepath = `${OUTPUT_DIR}/avatars/${filename}`;

                const success = await downloadImage(profile.avatar_url, filepath);
                if (success) {
                    avatarPath = `/src/assets/generated/avatars/${filename}`;
                    console.log(`      ✓ Avatar downloaded`);
                }
            }

            enrichedAuthors.set(author.id, {
                ...author,
                avatar: avatarPath,
                bio: author.bio || profile.bio,
                name: author.name || profile.name || author.github
            });
        } catch (error) {
            console.error(`      ✗ Error: ${error.message}`);
            enrichedAuthors.set(author.id, author);
        }
    }
    console.log();

    // Process plugins
    console.log('🔌 Processing plugins...');
    for (const plugin of pluginsData) {
        console.log(`   ${plugin.authorId}/${plugin.id} - ${plugin.name}`);

        try {
            // Fetch repo data
            const repoData = await fetchGitHubAPI(`/repos/${plugin.githubRepo}`);

            // Fetch and process README
            const readme = await fetchReadme(plugin.githubRepo);
            let readmeUrl = null;

            if (readme) {
                const readmeHtml = processMarkdown(readme);
                const filename = `${plugin.authorId}-${plugin.id}.html`;
                const filepath = `${OUTPUT_DIR}/plugins/readmes/${filename}`;
                await fs.writeFile(filepath, readmeHtml);
                readmeUrl = `/src/assets/generated/plugins/readmes/${filename}`;
                console.log(`      ✓ README processed`);
            } else {
                console.log(`      ⚠ No README found`);
            }

            // Handle preview images - if specified, reference local file
            let previewImage = null;
            if (plugin.previewImage) {
                const filename = path.basename(plugin.previewImage);
                previewImage = `/generated/plugins/previews/${filename}`;
            }

            enrichedPlugins.push({
                ...plugin,
                previewImage,
                stars: repoData.stargazers_count,
                readmeUrl,
                updatedAt: new Date().toISOString()
            });

            console.log(`      ✓ Stars: ${repoData.stargazers_count}`);

            // Rate limiting
            await new Promise(resolve => setTimeout(resolve, 100));

        } catch (error) {
            console.error(`      ✗ Error: ${error.message}`);
            enrichedPlugins.push({
                ...plugin,
                stars: 0,
                readmeUrl: null,
                error: error.message
            });
        }
    }

    // Save processed data
    console.log('\n💾 Saving processed data...');
    await fs.writeFile(
        `${OUTPUT_DIR}/plugins.json`,
        JSON.stringify(enrichedPlugins, null, 2)
    );

    await fs.writeFile(
        `${OUTPUT_DIR}/authors.json`,
        JSON.stringify(Array.from(enrichedAuthors.values()), null, 2)
    );

    console.log('\n✅ Processing complete!');
    console.log(`   Plugins: ${enrichedPlugins.length}`);
    console.log(`   Authors: ${enrichedAuthors.size}`);
    console.log(`   READMEs: ${enrichedPlugins.filter(p => p.readmeUrl).length}`);
    console.log(`\n📁 Output structure:`);
    console.log(`   ${OUTPUT_DIR}/plugins.json`);
    console.log(`   ${OUTPUT_DIR}/authors.json`);
    console.log(`   ${OUTPUT_DIR}/plugins/readmes/`);
    console.log(`   ${OUTPUT_DIR}/plugins/previews/`);
    console.log(`   ${OUTPUT_DIR}/avatars/`);
}

processPlugins().catch(console.error);