<script setup lang="ts">
import { ref, onMounted, computed, nextTick, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { marked } from "marked";
import hljs from 'highlight.js';
import 'highlight.js/styles/github-dark.css';
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import Navbar from "../components/Navbar.vue";
import Footer from "../components/Footer.vue";
import authorsData from "../../data/authors.json";
import pluginsData from "../../data/plugins.json";
import GithubStars from "@/components/custom/GithubStars.vue";
import DribbleIcon from "@/icons/DribbleIcon.vue";
import BlueSkyIcon from "@/icons/BlueSkyIcon.vue";
import WebsiteIcon from "@/icons/WebsiteIcon.vue";
import GithubIcon from "@/icons/GithubIcon.vue";
import LinkedInIcon from "@/icons/LinkedInIcon.vue";
import TwitterIcon from "@/icons/TwitterIcon.vue";

interface Author {
  id: string;
  name: string;
  avatar?: string;
  bio?: string;
  website?: string;
  github?: string;
  twitter?: string;
  bluesky?: string;
  linkedin?: string;
  dribbble?: string;
}

interface Plugin {
  id: string;
  name: string;
  authorId: string;
  description: string;
  previewImage?: string;
  githubRepo: string;
  readmeUrl?: string;
  tags?: string[];
  createdAt?: string;
  isFeatured?: boolean;
  supportedVersions?: number[];
}

interface PluginWithAuthor extends Plugin {
  author: Author;
}

const route = useRoute();
const router = useRouter();

const plugin = ref<PluginWithAuthor | null>(null);
const readmeContent = ref("");
const loading = ref(true);
const error = ref("");

const authors = ref<Author[]>(authorsData);
const plugins = ref<Plugin[]>(pluginsData);

const githubUrl = computed(() =>
    plugin.value ? `https://github.com/${plugin.value.githubRepo}` : ""
);

const readmeUrl = computed(() => {
  if (!plugin.value) return "";
  return plugin.value.readmeUrl ||
      `https://raw.githubusercontent.com/${plugin.value.githubRepo}/main/README.md`;
});

const socialLinks = computed(() => {
  if (!plugin.value?.author) return [];

  const author = plugin.value.author;
  const links = [];

  if (author.website) links.push({ name: 'Website', url: author.website, icon: 'website' });
  if (author.github) links.push({ name: 'GitHub', url: `https://github.com/${author.github}`, icon: 'github' });
  if (author.twitter) links.push({ name: 'Twitter', url: `https://twitter.com/${author.twitter}`, icon: 'twitter' });
  if (author.bluesky) links.push({ name: 'Bluesky', url: `https://bsky.app/profile/${author.bluesky}`, icon: 'bluesky' });
  if (author.linkedin) links.push({ name: 'LinkedIn', url: `https://linkedin.com/in/${author.linkedin}`, icon: 'linkedin' });
  if (author.dribbble) links.push({ name: 'Dribbble', url: `https://dribbble.com/${author.dribbble}`, icon: 'dribbble' });

  return links;
});

async function fetchReadme() {
  if (!plugin.value) {
    loading.value = false;
    return;
  }

  try {
    loading.value = true;
    error.value = "";

    const response = await fetch(readmeUrl.value);
    if (!response.ok) {
      const masterUrl = `https://raw.githubusercontent.com/${plugin.value.githubRepo}/master/README.md`;
      const masterResponse = await fetch(masterUrl);
      if (!masterResponse.ok) {
        throw new Error(`Failed to fetch README: ${response.status}`);
      }
      readmeContent.value = await masterResponse.text();
    } else {
      readmeContent.value = await response.text();
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : "Failed to load README";
    console.error("Error fetching README:", err);
  } finally {
    loading.value = false;
  }
}

function createSlug(text: string): string {
  return 'heading-' + text
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');
}

const renderedMarkdown = computed(() => {
  if (!readmeContent.value) return "";

  try {
    let html = marked.parse(readmeContent.value, {
      async: false,
      breaks: true,
      gfm: true,
    }) as string;

    // Add IDs to all headings for anchor navigation
    html = html.replace(
        /<h([1-6])([^>]*)>(.*?)<\/h\1>/gis,
        (_, level, attrs, content) => {
          // Skip if heading already has an ID
          if (attrs && /\bid\s*=/i.test(attrs)) {
            return `<h${level}${attrs}>${content}</h${level}>`;
          }

          const text = content.replace(/<[^>]+>/g, '').trim();
          const slug = createSlug(text);

          return `<h${level}${attrs} id="${slug}">${content}</h${level}>`;
        }
    );

    // Update anchor links to match heading IDs
    html = html.replace(
        /<a\s+([^>]*?)href="#([^"]+)"([^>]*)>/gi,
        (_, before, hash, after) => {
          const prefixedHash = hash.startsWith('heading-') ? hash : `heading-${hash}`;
          return `<a ${before}href="#${prefixedHash}"${after} class="hash-link text-primary hover:underline font-medium">`;
        }
    );

    return html;
  } catch (err) {
    console.error('Markdown parsing error:', err);
    return '';
  }
});

function scrollToHash(hash: string) {
  nextTick(() => {
    setTimeout(() => {
      const id = hash.startsWith('#') ? hash.substring(1) : hash;
      const el = document.getElementById(id);

      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 200);
  });
}

watch(() => route.hash, (hash) => {
  if (hash) scrollToHash(hash);
});

function setupHashLinks() {
  nextTick(() => {
    const container = document.querySelector('.markdown-body');
    if (!container) return;

    const links = container.querySelectorAll('a.hash-link[href^="#"]');

    links.forEach(link => {
      if (!(link as any)._hasHandler) {
        link.addEventListener('click', e => {
          e.preventDefault();
          const href = link.getAttribute('href');
          if (href) {
            scrollToHash(href);
            window.history.pushState(null, '', href);
          }
        });
        (link as any)._hasHandler = true;
      }
    });
  });
}

onMounted(() => {
  const userId = route.params.user_id as string;
  const pluginId = route.params.plugin_id as string;

  // Find the plugin by id AND authorId
  const foundPlugin = plugins.value.find(
      p => p.id === pluginId && p.authorId === userId
  );

  if (!foundPlugin) {
    console.warn(`Plugin not found: ${pluginId} for author ${userId}`);
    router.push('/plugins');
    return;
  }

  const author = authors.value.find(a => a.id === userId);
  if (!author) {
    console.warn(`Author not found: ${userId}`);
    router.push('/plugins');
    return;
  }

  plugin.value = { ...foundPlugin, author };

  // Fetch README
  fetchReadme().then(() => {
    nextTick(() => {
      hljs.highlightAll();
      setupHashLinks();

      // Scroll to hash if present in URL
      if (route.hash) scrollToHash(route.hash);
    });
  });
});

</script>


<template>
  <Navbar />

  <div v-if="plugin" class="min-h-screen bg-background">
    <!-- Hero Section -->
    <section class="border-b border-border">
      <div class="container py-12">
        <div class="max-w-5xl mx-auto">
          <div class="grid lg:grid-cols-4 gap-8">
            <!-- Main Content (3/4 width) -->

            <div class="lg:col-span-3">
              <div class="flex flex-wrap items-center gap-4">
                <RouterLink
                    to="/plugins"
                    class="inline-flex items-center gap-2  py-2  bg-background underline underline-offset-4 hover:text-accent-foreground rounded-lg transition-colors"
                >
                  ← Back
                </RouterLink>

                <GithubStars :repo="plugin.githubRepo"
                             :url="githubUrl"
                             class="ml-auto" />
              </div>
              <div class="flex items-start justify-between mb-6">
                <div class="flex-1">
                  <div class="flex items-center gap-3 mb-2">
                    <h1 class="text-3xl font-bold text-foreground">{{ plugin.name }}</h1>
                    <div v-if="plugin.isFeatured" class="bg-yellow-500 text-yellow-950 text-xs font-bold px-2 py-1 rounded-full flex items-center gap-1">
                      <svg class="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                        <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/>
                      </svg>
                      Featured
                    </div>
                  </div>
                  <p class="text-muted-foreground">by {{ plugin.author.name }}</p>
                </div>
              </div>

              <p class="text-lg text-foreground mb-6">{{ plugin.description }}</p>

              <div class="flex gap-2 flex-wrap mb-6">
                <span
                    v-for="tag in plugin.tags || []"
                    :key="tag"
                    class="px-3 py-1 rounded-full bg-primary/10 text-primary text-sm dark:bg-primary/20"
                >
                  {{ tag }}
                </span>
              </div>

              <div v-if="plugin.supportedVersions && plugin.supportedVersions.length > 0" class="flex items-center gap-2 mb-6">
                <span class="text-sm font-medium text-foreground">Compatible with:</span>
                <div class="flex gap-2">
                  <span
                      v-for="version in plugin.supportedVersions"
                      :key="version"
                      class="text-sm px-3 py-1 rounded bg-blue-500/10 text-blue-600 dark:text-blue-400 font-medium"
                  >
                    V{{ version }}
                  </span>
                </div>
              </div>

              <!-- Preview Image -->
              <div v-if="plugin.previewImage" class="aspect-video w-full overflow-hidden rounded-lg bg-muted border border-border">
                <img
                    :src="plugin.previewImage"
                    :alt="`${plugin.name} preview`"
                    class="w-full h-full object-cover"
                />
              </div>
            </div>

            <!-- Author Sidebar (1/4 width) -->
            <div class="lg:col-span-1">
              <Card class="bg-card border-border sticky top-4">
                <CardHeader class="pb-2">
                  <!--                  <CardTitle class="text-sm font-medium text-muted-foreground">About Author</CardTitle>-->
                </CardHeader>
                <CardContent class="space-y-4">
                  <div class="flex flex-col items-center text-center">
                    <img
                        v-if="plugin.author.avatar"
                        :src="plugin.author.avatar"
                        :alt="plugin.author.name"
                        class="w-20 h-20 rounded-full mb-3"
                    />
                    <h3 class="font-semibold text-foreground">{{ plugin.author.name }}</h3>
                  </div>

                  <p v-if="plugin.author.bio" class="text-muted-foreground text-sm text-center">
                    {{ plugin.author.bio }}
                  </p>

                  <div v-if="socialLinks.length > 0" class="space-y-2 pt-2">
                    <a
                        v-for="link in socialLinks"
                        :key="link.name"
                        :href="link.url"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="flex items-center gap-2 px-3 py-2 text-sm border border-input bg-background hover:bg-accent hover:text-accent-foreground rounded-lg transition-colors w-full"
                    >
                      <!-- GitHub Icon -->
                      <template v-if="link.icon === 'github'">
                        <GithubIcon/>
                      </template>

                      <!-- Website Icon -->
                      <template v-if="link.icon === 'website'">
                        <WebsiteIcon/>
                      </template>

                      <!-- Twitter Icon -->
                      <template v-if="link.icon === 'twitter'">
                        <TwitterIcon/>
                      </template>

                      <!-- Bluesky Icon -->
                      <template v-if="link.icon === 'bluesky'">
                        <BlueSkyIcon/>
                      </template>

                      <!-- LinkedIn Icon -->
                      <template v-if="link.icon === 'linkedin'">
                        <LinkedInIcon/>
                      </template>

                      <!-- Dribbble Icon -->
                      <template v-if="link.icon === 'dribbble'">
                        <DribbleIcon/>
                      </template>

                      <span class="truncate">{{ link.name }}</span>
                    </a>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- README Content -->
    <section class="container py-12">
      <div class="max-w-5xl mx-auto">
        <Card class="bg-card border-border">
          <CardHeader class="border-b border-border">
            <CardTitle class="flex items-center gap-2 text-foreground">
              <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                <polyline points="14,2 14,8 20,8"/>
                <line x1="16" y1="13" x2="8" y2="13"/>
                <line x1="16" y1="17" x2="8" y2="17"/>
                <polyline points="10,9 9,9 8,9"/>
              </svg>
              Documentation
            </CardTitle>
          </CardHeader>

          <CardContent class="p-0">
            <div v-if="loading" class="text-center py-12">
              <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
              <p class="text-muted-foreground">Loading documentation...</p>
            </div>

            <div v-else-if="error" class="text-center py-12">
              <div class="text-4xl mb-4 opacity-50">📄</div>
              <h3 class="text-lg font-semibold mb-2 text-foreground">Could not load README</h3>
              <p class="text-muted-foreground mb-4">{{ error }}</p>
              <a
                  :href="githubUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="inline-flex items-center gap-2 text-primary hover:underline"
              >
                View on GitHub instead
                <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
                  <polyline points="15,3 21,3 21,9"/>
                  <line x1="10" y1="14" x2="21" y2="3"/>
                </svg>
              </a>
            </div>

            <div
                v-else-if="renderedMarkdown"
                class="markdown-body p-8"
                v-html="renderedMarkdown"
            ></div>

            <div v-else class="text-center py-12">
              <div class="text-4xl mb-4 opacity-50">📝</div>
              <h3 class="text-lg font-semibold mb-2 text-foreground">No documentation available</h3>
              <p class="text-muted-foreground">This plugin doesn't have a README file.</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </section>
  </div>

  <Footer />
</template>
<style>
/* GitHub Light Theme Tokens
  (from github.css)
*/
.hljs-doctag,
.hljs-keyword,
.hljs-meta .hljs-keyword,
.hljs-template-tag,
.hljs-template-variable,
.hljs-type,
.hljs-variable.language_ {
  color: #d73a49
}
.hljs-title,
.hljs-title.class_,
.hljs-title.class_.inherited__,
.hljs-title.function_ {
  color: #6f42c1
}
.hljs-attr,
.hljs-attribute,
.hljs-literal,
.hljs-meta,
.hljs-number,
.hljs-operator,
.hljs-variable,
.hljs-selector-attr,
.hljs-selector-class,
.hljs-selector-id {
  color: #005cc5
}
.hljs-regexp,
.hljs-string,
.hljs-meta .hljs-string {
  color: #032f62
}
.hljs-built_in,
.hljs-symbol {
  color: #e36209
}
.hljs-comment,
.hljs-code,
.hljs-formula {
  color: #6a737d
}
.hljs-name,
.hljs-quote,
.hljs-selector-tag,
.hljs-selector-pseudo {
  color: #22863a
}
.hljs-subst {
  color: #24292e
}
.hljs-section {
  color: #005cc5;
  font-weight: bold
}
.hljs-bullet {
  color: #735c0f
}
.hljs-emphasis {
  color: #24292e;
  font-style: italic
}
.hljs-strong {
  color: #24292e;
  font-weight: bold
}
.hljs-addition {
  color: #22863a;
  background-color: #f0fff4
}
.hljs-deletion {
  color: #b31d28;
  background-color: #ffeef0
}

/* GitHub Dark Theme Tokens (prefixed with .dark)
  (from github-dark.css)
*/
.dark .hljs-doctag,
.dark .hljs-keyword,
.dark .hljs-meta .hljs-keyword,
.dark .hljs-template-tag,
.dark .hljs-template-variable,
.dark .hljs-type,
.dark .hljs-variable.language_ {
  color: #ff7b72
}
.dark .hljs-title,
.dark .hljs-title.class_,
.dark .hljs-title.class_.inherited__,
.dark .hljs-title.function_ {
  color: #d2a8ff
}
.dark .hljs-attr,
.dark .hljs-attribute,
.dark .hljs-literal,
.dark .hljs-meta,
.dark .hljs-number,
.dark .hljs-operator,
.dark .dark .hljs-variable,
.dark .hljs-selector-attr,
.dark .hljs-selector-class,
.dark .hljs-selector-id {
  color: #79c0ff
}
.dark .hljs-regexp,
.dark .hljs-string,
.dark .hljs-meta .hljs-string {
  color: #a5d6ff
}
.dark .hljs-built_in,
.dark .hljs-symbol {
  color: #ffa657
}
.dark .hljs-comment,
.dark .hljs-code,
.dark .hljs-formula {
  color: #8b949e
}
.dark .hljs-name,
.dark .hljs-quote,
.dark .hljs-selector-tag,
.dark .hljs-selector-pseudo {
  color: #7ee787
}
.dark .hljs-subst {
  color: #c9d1d9
}
.dark .hljs-section {
  color: #1f6feb;
  font-weight: bold
}
.dark .hljs-bullet {
  color: #f2cc60
}
.dark .hljs-emphasis {
  color: #c9d1d9;
  font-style: italic
}
.dark .hljs-strong {
  color: #c9d1d9;
  font-weight: bold
}
.dark .hljs-addition {
  color: #aff5b4;
  background-color: #033a16
}
.dark .hljs-deletion {
  color: #ffdcd7;
  background-color: #67060c
}


/* Override highlight.js styles for better integration */
.hljs {
  display: block; /* Added from theme file */
  padding: 1rem !important;
  border-radius: 0.5rem !important;
  font-size: 0.875rem !important;
  line-height: 1.5 !important;
}

/* GitHub-style markdown rendering with proper dark mode support */
.markdown-body {
  color: hsl(var(--foreground));
  font-size: 16px;
  line-height: 1.6;
  word-wrap: break-word;
}

.markdown-body > *:first-child {
  margin-top: 0 !important;
}

.markdown-body > *:last-child {
  margin-bottom: 0 !important;
}

.markdown-body a {
  color: hsl(var(--primary));
  text-decoration: none;
  font-weight: 500;
}

.markdown-body a:hover {
  text-decoration: underline;
}

.markdown-body .hash-link {
  color: hsl(var(--primary));
  text-decoration: none;
  font-weight: 500;
}

.markdown-body .hash-link:hover {
  text-decoration: underline;
}

.markdown-body p,
.markdown-body blockquote,
.markdown-body ul,
.markdown-body ol,
.markdown-body dl,
.markdown-body table,
.markdown-body pre {
  margin-top: 0;
  margin-bottom: 16px;
}

.markdown-body h1,
.markdown-body h2,
.markdown-body h3,
.markdown-body h4,
.markdown-body h5,
.markdown-body h6 {
  margin-top: 24px;
  margin-bottom: 16px;
  font-weight: 600;
  line-height: 1.25;
  color: hsl(var(--foreground));
  scroll-margin-top: 80px; /* For smooth hash navigation */
}

.markdown-body h1 {
  font-size: 2em;
  border-bottom: 1px solid hsl(var(--border));
  padding-bottom: 0.3em;
}

.markdown-body h2 {
  font-size: 1.5em;
  border-bottom: 1px solid hsl(var(--border));
  padding-bottom: 0.3em;
}

.markdown-body h3 {
  font-size: 1.25em;
}

.markdown-body h4 {
  font-size: 1em;
}

.markdown-body h5 {
  font-size: 0.875em;
}

.markdown-body h6 {
  font-size: 0.85em;
  color: hsl(var(--muted-foreground));
}

.markdown-body ul,
.markdown-body ol {
  padding-left: 2em;
}

.markdown-body ul ul,
.markdown-body ul ol,
.markdown-body ol ol,
.markdown-body ol ul {
  margin-top: 0;
  margin-bottom: 0;
}

.markdown-body li + li {
  margin-top: 0.25em;
}

.markdown-body blockquote {
  padding: 0 1em;
  color: hsl(var(--muted-foreground));
  border-left: 0.25em solid hsl(var(--border));
}

.markdown-body blockquote > :first-child {
  margin-top: 0;
}

.markdown-body blockquote > :last-child {
  margin-bottom: 0;
}

.markdown-body code {
  padding: 0.2em 0.4em;
  margin: 0;
  font-size: 85%;
  background-color: hsl(var(--muted));
  border-radius: 6px;
  font-family: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace;
}

.markdown-body pre {
  padding: 3px;
  overflow: auto;
  font-size: 85%;
  line-height: 1.45;
  background-color: hsl(var(--muted));
  border-radius: 6px;
  border: 1px solid hsl(var(--border));
}



.markdown-body table {
  border-spacing: 0;
  border-collapse: collapse;
  display: block;
  width: max-content;
  max-width: 100%;
  overflow: auto;
}

.markdown-body table th,
.markdown-body table td {
  padding: 6px 13px;
  border: 1px solid hsl(var(--border));
}

.markdown-body table th {
  font-weight: 600;
  background-color: hsl(var(--muted));
}

.markdown-body table tr {
  background-color: transparent;
  border-top: 1px solid hsl(var(--border));
}

.markdown-body table tr:nth-child(2n) {
  background-color: hsl(var(--muted) / 0.5);
}

.markdown-body img {
  max-width: 100%;
  box-sizing: content-box;
  border-radius: 6px;
  border: 1px solid hsl(var(--border));
  margin: 16px 0;
}

.markdown-body hr {
  height: 0.25em;
  padding: 0;
  margin: 24px 0;
  background-color: hsl(var(--border));
  border: 0;
}
</style>