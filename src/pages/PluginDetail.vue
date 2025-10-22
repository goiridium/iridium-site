<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import { marked } from "marked";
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
      // Try with master branch if main doesn't exist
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
  return marked(readmeContent.value, {
    breaks: true,
    gfm: true,
  });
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
    <section class="border-b border-border bg-muted/30">
      <div class="container py-12">
        <div class="max-w-4xl mx-auto">
          <div class="grid lg:grid-cols-3 gap-8 mb-8">
            <!-- Plugin Info -->
            <div class="lg:col-span-2">
              <div class="flex items-center gap-4 mb-6">
                <img
                    v-if="plugin.author.avatar"
                    :src="plugin.author.avatar"
                    :alt="plugin.author.name"
                    class="w-16 h-16 rounded-full ring-2 ring-border"
                />
                <div>
                  <h1 class="text-3xl font-bold text-foreground">{{ plugin.name }}</h1>
                  <p class="text-muted-foreground text-lg">by {{ plugin.author.name }}</p>
                </div>
              </div>

              <p class="text-lg text-muted-foreground mb-6">{{ plugin.description }}</p>

              <div class="flex gap-2 flex-wrap mb-6">
                <span
                    v-for="tag in plugin.tags || []"
                    :key="tag"
                    class="px-3 py-1 rounded-full bg-primary/10 text-primary text-sm dark:bg-primary/20"
                >
                  {{ tag }}
                </span>
              </div>

              <div class="flex flex-wrap gap-4">
                <a
                    :href="githubUrl"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
                >
                  <svg class="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/>
                  </svg>
                  View on GitHub
                </a>

                <RouterLink
                    to="/plugins"
                    class="inline-flex items-center gap-2 px-4 py-2 border border-input bg-background hover:bg-accent hover:text-accent-foreground rounded-lg transition-colors"
                >
                  ← Back to Plugins
                </RouterLink>
              </div>
            </div>

            <!-- Author Info Sidebar -->
            <div class="lg:col-span-1">
              <Card class="bg-card border-border">
                <CardHeader>
                  <CardTitle class="text-foreground">About the Author</CardTitle>
                </CardHeader>
                <CardContent>
                  <div class="flex items-center gap-3 mb-4">
                    <img
                        v-if="plugin.author.avatar"
                        :src="plugin.author.avatar"
                        :alt="plugin.author.name"
                        class="w-12 h-12 rounded-full"
                    />
                    <div>
                      <h3 class="font-semibold text-foreground">{{ plugin.author.name }}</h3>
                    </div>
                  </div>

                  <p v-if="plugin.author.bio" class="text-muted-foreground text-sm mb-4">
                    {{ plugin.author.bio }}
                  </p>

                  <div v-if="socialLinks.length > 0" class="space-y-2">
                    <h4 class="text-sm font-medium text-foreground mb-2">Connect</h4>
                    <div class="flex flex-wrap gap-2">
                      <a
                          v-for="link in socialLinks"
                          :key="link.name"
                          :href="link.url"
                          target="_blank"
                          rel="noopener noreferrer"
                          class="inline-flex items-center gap-2 px-3 py-1.5 text-sm border border-input bg-background hover:bg-accent hover:text-accent-foreground rounded-lg transition-colors"
                      >
                        <!-- GitHub Icon -->
                        <svg v-if="link.icon === 'github'" class="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/>
                        </svg>

                        <!-- Website Icon -->
                        <svg v-else-if="link.icon === 'website'" class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                          <circle cx="12" cy="12" r="10"/>
                          <line x1="2" y1="12" x2="22" y2="12"/>
                          <path d="m6.93 6.93 10.14 10.14"/>
                          <path d="m6.93 17.07 10.14-10.14"/>
                        </svg>

                        <!-- Twitter Icon -->
                        <svg v-else-if="link.icon === 'twitter'" class="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M23.953 4.57a10 10 0 01-2.825.775 4.958 4.958 0 002.163-2.723c-.951.555-2.005.959-3.127 1.184a4.92 4.92 0 00-8.384 4.482C7.69 8.095 4.067 6.13 1.64 3.162a4.822 4.822 0 00-.666 2.475c0 1.71.87 3.213 2.188 4.096a4.904 4.904 0 01-2.228-.616v.06a4.923 4.923 0 003.946 4.827 4.996 4.996 0 01-2.212.085 4.936 4.936 0 004.604 3.417 9.867 9.867 0 01-6.102 2.105c-.39 0-.779-.023-1.17-.067a13.995 13.995 0 007.557 2.209c9.053 0 13.998-7.496 13.998-13.985 0-.21 0-.42-.015-.63A9.935 9.935 0 0024 4.59z"/>
                        </svg>

                        <!-- Bluesky Icon -->
                        <svg v-else-if="link.icon === 'bluesky'" class="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm3.5 6L12 10.5 8.5 8 12 5.5 15.5 8zM8.5 16L12 13.5 15.5 16 12 18.5 8.5 16z"/>
                        </svg>

                        <!-- LinkedIn Icon -->
                        <svg v-else-if="link.icon === 'linkedin'" class="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
                        </svg>

                        <!-- Dribbble Icon -->
                        <svg v-else-if="link.icon === 'dribbble'" class="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M12 0C5.374 0 0 5.374 0 12s5.374 12 12 12 12-5.374 12-12S18.626 0 12 0zm7.568 5.302c1.4 1.5 2.252 3.5 2.313 5.69-.971-.196-2.193-.422-3.41-.422-.3 0-.6.014-.899.036-.065-.15-.133-.3-.207-.447-.196-.39-.404-.773-.62-1.146 1.818-.744 2.904-1.336 2.904-1.336l.919-2.375zm-1.415 1.481s-.956.507-2.547 1.164c-.424-.776-.897-1.534-1.417-2.248 1.518-.631 2.775-.631 3.964.631zm-4.568-2.36c.567.755 1.073 1.568 1.518 2.407-1.064.292-2.237.292-3.49.344-.423 0-.853-.007-1.285-.019C10.331 4.747 11.58 3.423 13.585 3.423zm-1.704.168c-1.876.463-3.356 1.877-3.835 3.747.577.024 1.142.036 1.687.036 1.057 0 2.067-.048 3.016-.3-.097-.195-.199-.389-.307-.581-.31-.559-.646-1.086-1.014-1.58-.18-.24-.364-.468-.547-.322zm-4.016 4.351c-.024-.007-.048-.014-.072-.021.495-2.53 2.235-4.594 4.752-5.275-.36.48-.693.988-.987 1.518-.404.73-.754 1.482-1.057 2.25-.731.292-1.44.433-2.118.433-.519 0-1.018-.054-1.518-.905zm.072 1.413c.519.036 1.018.054 1.518.054.898 0 1.815-.119 2.719-.364.243.479.462.97.654 1.476-.96.502-1.776 1.241-2.347 2.118-.425-.695-.744-1.464-.926-2.284-.204-.36-.408-.668-.618-1zm3.677.364c-.119-.323-.252-.64-.396-.953-.036-.079-.072-.158-.108-.237 1.057-.119 2.139-.119 3.172.036-.239 1.018-.731 1.936-1.457 2.661-.425-.539-.814-1.086-1.211-1.507zm4.568 2.36c.567-.567.96-1.3 1.142-2.118.971.036 1.936.221 2.775.502-.507 2.118-2.067 3.835-4.4 4.4-.567-1.057-1.176-2.017-1.9-2.784.293-.323.579-.661.858-1.000zm2.347-3.677c-.731-.245-1.518-.364-2.313-.364-.119 0-.238.007-.357.014.119-.292.238-.598.357-.911.131-.245.262-.491.404-.731.897.567 1.636 1.364 1.909 1.992z"/>
                        </svg>

                        {{ link.name }}
                      </a>
                    </div>
                  </div>
                </CardContent>
              </Card>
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
      </div>
    </section>

    <!-- README Content -->
    <section class="container py-12">
      <div class="max-w-4xl mx-auto">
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
              README.md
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
                class="prose prose-gray dark:prose-invert prose-lg max-w-none p-8"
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
/* Enhanced prose styles for proper markdown rendering */
.prose {
  color: hsl(var(--foreground));
  line-height: 1.75;
}

.prose [class~="lead"] {
  color: hsl(var(--muted-foreground));
}

.prose a {
  color: hsl(var(--primary));
  text-decoration: underline;
  font-weight: 500;
}

.prose a:hover {
  color: hsl(var(--primary));
  opacity: 0.8;
}

.prose strong {
  color: hsl(var(--foreground));
  font-weight: 600;
}

.prose ol,
.prose ul {
  color: hsl(var(--foreground));
}

.prose ol > li,
.prose ul > li {
  position: relative;
}

.prose h1,
.prose h2,
.prose h3,
.prose h4,
.prose h5,
.prose h6 {
  color: hsl(var(--foreground));
  font-weight: 600;
}

.prose h1 {
  font-size: 2.25em;
  margin-top: 0;
  margin-bottom: 0.8888889em;
  line-height: 1.1111111;
}

.prose h2 {
  font-size: 1.875em;
  margin-top: 1.0666667em;
  margin-bottom: 0.8888889em;
  line-height: 1.3333333;
}

.prose h3 {
  font-size: 1.5em;
  margin-top: 1.6em;
  margin-bottom: 0.6666667em;
  line-height: 1.6;
}

.prose h4 {
  margin-top: 1.5em;
  margin-bottom: 0.5em;
  line-height: 1.5;
}

.prose img {
  margin-top: 2em;
  margin-bottom: 2em;
  border-radius: 0.5rem;
  border: 1px solid hsl(var(--border));
}

.prose blockquote {
  font-weight: 500;
  font-style: italic;
  color: hsl(var(--muted-foreground));
  border-left-width: 0.25rem;
  border-left-color: hsl(var(--border));
  quotes: "\201C""\201D""\2018""\2019";
  margin-top: 1.6em;
  margin-bottom: 1.6em;
  padding-left: 1em;
}

.prose code {
  color: hsl(var(--foreground));
  font-weight: 600;
  font-size: 0.875em;
  background-color: hsl(var(--muted));
  padding: 0.25rem 0.375rem;
  border-radius: 0.25rem;
}

.prose pre {
  color: hsl(var(--muted-foreground));
  background-color: hsl(var(--muted)) !important;
  overflow-x: auto;
  font-size: 0.875em;
  line-height: 1.7142857;
  margin-top: 1.7142857em;
  margin-bottom: 1.7142857em;
  border-radius: 0.5rem;
  padding: 1rem 1.5rem;
  border: 1px solid hsl(var(--border));
}

.prose pre code {
  background-color: transparent;
  border-width: 0;
  border-radius: 0;
  padding: 0;
  font-weight: 400;
  color: inherit;
  font-size: inherit;
  font-family: inherit;
  line-height: inherit;
}

.prose table {
  width: 100%;
  table-layout: auto;
  text-align: left;
  margin-top: 2em;
  margin-bottom: 2em;
  font-size: 0.875em;
  line-height: 1.7142857;
  border: 1px solid hsl(var(--border));
  border-radius: 0.5rem;
  overflow: hidden;
}

.prose thead {
  background-color: hsl(var(--muted));
  color: hsl(var(--foreground));
  font-weight: 600;
  border-bottom: 1px solid hsl(var(--border));
}

.prose thead th {
  vertical-align: bottom;
  padding: 0.75rem 1rem;
}

.prose tbody tr {
  border-bottom: 1px solid hsl(var(--border));
}

.prose tbody tr:last-child {
  border-bottom-width: 0;
}

.prose tbody td {
  vertical-align: top;
  padding: 0.75rem 1rem;
}

.prose hr {
  border-color: hsl(var(--border));
  border-top-width: 1px;
  margin-top: 3em;
  margin-bottom: 3em;
}
</style>