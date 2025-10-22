<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import { marked } from "marked";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import Navbar from "../components/Navbar.vue";
import Footer from "../components/Footer.vue";

interface Plugin {
  id: string;
  slug: string;
  name: string;
  author: string;
  authorAvatar?: string;
  description: string;
  previewImage?: string;
  githubRepo: string;
  readmeUrl?: string;
  tags?: string[];
  createdAt?: string;
}

const route = useRoute();
const router = useRouter();

const plugin = ref<Plugin | null>(null);
const readmeContent = ref("");
const loading = ref(true);
const error = ref("");

// This would typically come from your GitHub-managed plugin data file
const plugins: Plugin[] = [
  {
    id: "p1",
    slug: "htmx-auth",
    name: "HTMX Auth Helper",
    author: "alice",
    authorAvatar: "https://github.com/alice.png",
    description: "Simple auth helpers for HTMX-driven flows with session management and middleware support.",
    previewImage: "https://via.placeholder.com/800x400/6366f1/white?text=HTMX+Auth+Helper",
    githubRepo: "asosick/filament-layout-manager",
    tags: ["auth", "htmx", "middleware"],
    createdAt: "2024-01-15"
  },
  {
    id: "p2",
    slug: "templ-forms",
    name: "Templ Form Helpers",
    author: "bob",
    authorAvatar: "https://github.com/bob.png",
    description: "Comprehensive form helpers and validations for Templ templates with built-in CSRF protection.",
    previewImage: "https://via.placeholder.com/800x400/059669/white?text=Templ+Form+Helpers",
    githubRepo: "bob/templ-forms",
    tags: ["templ", "forms", "validation"],
    createdAt: "2024-02-03"
  },
  {
    id: "p3",
    slug: "iridium-theme-dracula",
    name: "Dracula Theme for Iridium",
    author: "charlie",
    authorAvatar: "https://github.com/charlie.png",
    description: "A beautiful dark theme for Iridium admin UI inspired by the popular Dracula color scheme.",
    previewImage: "https://via.placeholder.com/800x400/282a36/f8f8f2?text=Dracula+Theme",
    githubRepo: "charlie/iridium-theme-dracula",
    tags: ["theme", "ui", "dark-mode"],
    createdAt: "2024-01-28"
  },
];

const githubUrl = computed(() => {
  return plugin.value ? `https://github.com/${plugin.value.githubRepo}` : "";
});

const readmeUrl = computed(() => {
  if (!plugin.value) return "";
  return plugin.value.readmeUrl ||
      `https://raw.githubusercontent.com/${plugin.value.githubRepo}/main/README.md`;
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
  const foundPlugin = plugins.find(p => p.slug === slug);

  if (!foundPlugin) {
    router.push('/plugins');
    return;
  }

  plugin.value = foundPlugin;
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
          <div class="flex items-start gap-6 mb-8">
            <div class="flex-1">
              <div class="flex items-center gap-3 mb-4">
                <img
                    v-if="plugin.authorAvatar"
                    :src="plugin.authorAvatar"
                    :alt="plugin.author"
                    class="w-12 h-12 rounded-full ring-2 ring-border"
                />
                <div>
                  <h1 class="text-3xl font-bold text-foreground">{{ plugin.name }}</h1>
                  <p class="text-muted-foreground">by {{ plugin.author }}</p>
                </div>
              </div>

              <p class="text-lg text-muted-foreground mb-6">{{ plugin.description }}</p>

              <div class="flex flex-wrap gap-4 mb-6">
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

              <div class="flex gap-2 flex-wrap">
                <span
                    v-for="tag in plugin.tags || []"
                    :key="tag"
                    class="px-3 py-1 rounded-full bg-primary/10 text-primary text-sm dark:bg-primary/20"
                >
                  {{ tag }}
                </span>
              </div>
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

          <CardContent class="p-6">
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
                class="prose prose-gray dark:prose-invert max-w-none"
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
/* Custom prose styles for markdown content with proper dark mode support */
.prose {
  color: hsl(var(--foreground));
  --tw-prose-body: hsl(var(--foreground));
  --tw-prose-headings: hsl(var(--foreground));
  --tw-prose-lead: hsl(var(--muted-foreground));
  --tw-prose-links: hsl(var(--primary));
  --tw-prose-bold: hsl(var(--foreground));
  --tw-prose-counters: hsl(var(--muted-foreground));
  --tw-prose-bullets: hsl(var(--muted-foreground));
  --tw-prose-hr: hsl(var(--border));
  --tw-prose-quotes: hsl(var(--foreground));
  --tw-prose-quote-borders: hsl(var(--border));
  --tw-prose-captions: hsl(var(--muted-foreground));
  --tw-prose-code: hsl(var(--foreground));
  --tw-prose-pre-code: hsl(var(--muted-foreground));
  --tw-prose-pre-bg: hsl(var(--muted));
  --tw-prose-th-borders: hsl(var(--border));
  --tw-prose-td-borders: hsl(var(--border));
}

.prose img {
  @apply rounded-lg border border-border;
}

.prose pre {
  @apply rounded-lg border border-border;
  background-color: hsl(var(--muted)) !important;
}

.prose code {
  @apply px-1.5 py-0.5 rounded text-sm;
  background-color: hsl(var(--muted));
  color: hsl(var(--foreground));
}

.prose pre code {
  @apply px-0 py-0;
  background-color: transparent;
}

.prose blockquote {
  border-left-color: hsl(var(--border));
  color: hsl(var(--muted-foreground));
}

.prose table {
  @apply border border-border;
}

.prose thead {
  background-color: hsl(var(--muted));
}

.prose th,
.prose td {
  border-color: hsl(var(--border));
}

.prose a {
  color: hsl(var(--primary));
}

.prose a:hover {
  color: hsl(var(--primary));
  opacity: 0.8;
}

.prose h1, .prose h2, .prose h3, .prose h4, .prose h5, .prose h6 {
  color: hsl(var(--foreground));
}
</style>