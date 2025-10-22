<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import { marked } from "marked";
import hljs from 'highlight.js';
import 'highlight.js/styles/github-dark.css'; // Import highlight.js theme
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import Navbar from "../components/Navbar.vue";
import Footer from "../components/Footer.vue";
import authorsData from "../../data/authors.json";
import pluginsData from "../../data/plugins.json";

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
  slug: string;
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

// Configure marked with highlight.js
marked.setOptions({
  highlight: function(code, lang) {
    if (lang && hljs.getLanguage(lang)) {
      try {
        return hljs.highlight(code, { language: lang }).value;
      } catch (err) {
        console.error('Highlight error:', err);
      }
    }
    return hljs.highlightAuto(code).value;
  },
  breaks: true,
  gfm: true,
});

const githubUrl = computed(() => {
  return plugin.value ? `https://github.com/${plugin.value.githubRepo}` : "";
});

const readmeUrl = computed(() => {
  if (!plugin.value) return "";
  return plugin.value.readmeUrl ||
      `https://raw.githubusercontent.com/${plugin.value.githubRepo}/main/README.md`;
});

const socialLinks = computed(() => {
  if (!plugin.value?.author) return [];

  const author = plugin.value.author;
  const links = [];

  if (author.website) {
    links.push({
      name: 'Website',
      url: author.website,
      icon: 'website'
    });
  }

  if (author.github) {
    links.push({
      name: 'GitHub',
      url: `https://github.com/${author.github}`,
      icon: 'github'
    });
  }

  if (author.twitter) {
    links.push({
      name: 'Twitter',
      url: `https://twitter.com/${author.twitter}`,
      icon: 'twitter'
    });
  }

  if (author.bluesky) {
    links.push({
      name: 'Bluesky',
      url: `https://bsky.app/profile/${author.bluesky}`,
      icon: 'bluesky'
    });
  }

  if (author.linkedin) {
    links.push({
      name: 'LinkedIn',
      url: `https://linkedin.com/in/${author.linkedin}`,
      icon: 'linkedin'
    });
  }

  if (author.dribbble) {
    links.push({
      name: 'Dribbble',
      url: `https://dribbble.com/${author.dribbble}`,
      icon: 'dribbble'
    });
  }

  return links;
});

async function fetchReadme() {
  if (!plugin.value) return;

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

const renderedMarkdown = computed(() => {
  if (!readmeContent.value) return "";
  return marked(readmeContent.value);
});

onMounted(() => {
  const slug = route.params.slug as string;
  const foundPlugin = plugins.value.find(p => p.slug === slug);

  if (!foundPlugin) {
    router.push('/plugins');
    return;
  }

  const author = authors.value.find(a => a.id === foundPlugin.authorId);
  if (!author) {
    console.warn(`Author not found: ${foundPlugin.authorId}`);
    router.push('/plugins');
    return;
  }

  plugin.value = {
    ...foundPlugin,
    author
  };

  fetchReadme();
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
            <div class="col-span-4">
              <div class="flex flex-wrap items-center gap-4">
                <RouterLink
                    to="/plugins"
                    class="inline-flex items-center gap-2 px-4 py-2 border border-input bg-background hover:bg-accent hover:text-accent-foreground rounded-lg transition-colors"
                >
                  ← Back
                </RouterLink>

                <a
                    :href="githubUrl"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors ml-auto"
                >
                  <svg class="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/>
                  </svg>

                </a>
              </div>
            </div>
            <div class="lg:col-span-3">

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
                    Iridium v{{ version }}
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
                <CardHeader class="pb-3">
                  <CardTitle class="text-sm font-medium text-muted-foreground">About Author</CardTitle>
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
                      <svg v-if="link.icon === 'github'" class="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/>
                      </svg>

                      <!-- Website Icon -->
                      <svg v-else-if="link.icon === 'website'" class="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <circle cx="12" cy="12" r="10"/>
                        <line x1="2" y1="12" x2="22" y2="12"/>
                        <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
                      </svg>

                      <!-- Twitter Icon -->
                      <svg v-else-if="link.icon === 'twitter'" class="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M23.953 4.57a10 10 0 01-2.825.775 4.958 4.958 0 002.163-2.723c-.951.555-2.005.959-3.127 1.184a4.92 4.92 0 00-8.384 4.482C7.69 8.095 4.067 6.13 1.64 3.162a4.822 4.822 0 00-.666 2.475c0 1.71.87 3.213 2.188 4.096a4.904 4.904 0 01-2.228-.616v.06a4.923 4.923 0 003.946 4.827 4.996 4.996 0 01-2.212.085 4.936 4.936 0 004.604 3.417 9.867 9.867 0 01-6.102 2.105c-.39 0-.779-.023-1.17-.067a13.995 13.995 0 007.557 2.209c9.053 0 13.998-7.496 13.998-13.985 0-.21 0-.42-.015-.63A9.935 9.935 0 0024 4.59z"/>
                      </svg>

                      <!-- Bluesky Icon -->
                      <svg v-else-if="link.icon === 'bluesky'" class="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M12 10.8c-1.087-2.114-4.046-6.053-6.798-7.995C2.566.944 1.561 1.266.902 1.565.139 1.908 0 3.08 0 3.768c0 .69.378 5.65.624 6.479.815 2.736 3.713 3.66 6.383 3.364.136-.02.275-.039.415-.056-.138.022-.276.04-.415.056-3.912.58-7.387 2.005-2.83 7.078 5.013 5.19 6.87-1.113 7.823-4.308.953 3.195 2.05 9.271 7.733 4.308 4.267-4.308 1.172-6.498-2.74-7.078a8.741 8.741 0 01-.415-.056c.14.017.279.036.415.056 2.67.297 5.568-.628 6.383-3.364.246-.828.624-5.79.624-6.478 0-.69-.139-1.861-.902-2.206-.659-.298-1.664-.62-4.3 1.24C16.046 4.748 13.087 8.687 12 10.8z"/>
                      </svg>

                      <!-- LinkedIn Icon -->
                      <svg v-else-if="link.icon === 'linkedin'" class="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
                      </svg>

                      <!-- Dribbble Icon -->
                      <svg v-else-if="link.icon === 'dribbble'" class="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M12 24C5.385 24 0 18.615 0 12S5.385 0 12 0s12 5.385 12 12-5.385 12-12 12zm10.12-10.358c-.35-.11-3.17-.953-6.384-.438 1.34 3.684 1.887 6.684 1.992 7.308 2.3-1.555 3.936-4.02 4.395-6.87zm-6.115 7.808c-.153-.9-.75-4.032-2.19-7.77l-.066.02c-5.79 2.015-7.86 6.025-8.04 6.4 1.73 1.358 3.92 2.166 6.29 2.166 1.42 0 2.77-.29 4-.814zm-11.62-2.58c.232-.4 3.045-5.055 8.332-6.765.135-.045.27-.084.405-.12-.26-.585-.54-1.167-.832-1.74C7.17 11.775 2.206 11.71 1.756 11.7l-.004.312c0 2.633.998 5.037 2.634 6.855zm-2.42-8.955c.46.008 4.683.026 9.477-1.248-1.698-3.018-3.53-5.558-3.8-5.928-2.868 1.35-5.01 3.99-5.676 7.17zM9.6 2.052c.282.38 2.145 2.914 3.822 6 3.645-1.365 5.19-3.44 5.373-3.702-1.81-1.61-4.19-2.586-6.795-2.586-.825 0-1.63.1-2.4.285zm10.335 3.483c-.218.29-1.935 2.493-5.724 4.04.24.49.47.985.68 1.486.08.18.15.36.22.53 3.41-.43 6.8.26 7.14.33-.02-2.42-.88-4.64-2.31-6.38z"/>
                      </svg>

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

.markdown-body li {
}

.markdown-body li > p {
  margin-top: 16px;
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
  padding: 16px;
  overflow: auto;
  font-size: 85%;
  line-height: 1.45;
  background-color: hsl(var(--muted));
  border-radius: 6px;
  border: 1px solid hsl(var(--border));
}

.markdown-body pre code {
  display: inline;
  padding: 0;
  margin: 0;
  overflow: visible;
  line-height: inherit;
  word-wrap: normal;
  background-color: transparent;
  border: 0;
  font-size: 100%;
}

.markdown-body pre code .hljs {
  background: transparent;
  padding: 0;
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

/* Syntax highlighting adjustments for dark mode */
.hljs {
  background: hsl(var(--muted)) !important;
  color: hsl(var(--foreground)) !important;
}

.hljs-comment,
.hljs-quote {
  color: hsl(var(--muted-foreground));
  font-style: italic;
}

.hljs-keyword,
.hljs-selector-tag,
.hljs-subst {
  color: #f97583;
  font-weight: normal;
}

.hljs-number,
.hljs-literal,
.hljs-variable,
.hljs-template-variable,
.hljs-tag .hljs-attr {
  color: #79b8ff;
}

.hljs-string,
.hljs-doctag {
  color: #9ecbff;
}

.hljs-title,
.hljs-section,
.hljs-selector-id {
  color: #b392f0;
  font-weight: bold;
}

.hljs-type,
.hljs-class .hljs-title {
  color: #ffab70;
}

.hljs-tag,
.hljs-name,
.hljs-attribute {
  color: #85e89d;
  font-weight: normal;
}

.hljs-regexp,
.hljs-link {
  color: #f97583;
}

.hljs-symbol,
.hljs-bullet {
  color: #f97583;
}

.hljs-built_in,
.hljs-builtin-name {
  color: #79b8ff;
}

.hljs-meta {
  color: #6a737d;
}

.hljs-deletion {
  background-color: #ffeef0;
}

.hljs-addition {
  background-color: #f0fff4;
}

.hljs-emphasis {
  font-style: italic;
}

.hljs-strong {
  font-weight: bold;
}
</style>