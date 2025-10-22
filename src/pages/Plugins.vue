<script setup lang="ts">
import { ref, computed } from "vue";
import { RouterLink } from "vue-router";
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
  supportedVersions?: number[]; // Array of supported Iridium versions [1, 2, 3]
}

interface PluginWithAuthor extends Plugin {
  author: Author;
}

const search = ref("");
const selectedVersion = ref<number | null>(null);

const authors = ref<Author[]>(authorsData);
const plugins = ref<Plugin[]>(pluginsData);

// Combine plugins with their author data
const pluginsWithAuthors = computed<PluginWithAuthor[]>(() => {
  return plugins.value.map(plugin => {
    const author = authors.value.find(a => a.id === plugin.authorId);
    if (!author) {
      console.warn(`Author not found for plugin ${plugin.name}: ${plugin.authorId}`);
      return {
        ...plugin,
        author: {
          id: plugin.authorId,
          name: plugin.authorId,
          avatar: `https://github.com/${plugin.authorId}.png`
        }
      };
    }
    return {
      ...plugin,
      author
    };
  });
});

const featuredPlugins = computed(() => {
  return pluginsWithAuthors.value.filter(p => p.isFeatured);
});

const communityPlugins = computed(() => {
  return pluginsWithAuthors.value.filter(p => !p.isFeatured);
});

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase();
  let results = communityPlugins.value;

  // Filter by search query
  if (q) {
    results = results.filter((p) => {
      return (
          p.name.toLowerCase().includes(q) ||
          (p.author.name && p.author.name.toLowerCase().includes(q)) ||
          (p.description && p.description.toLowerCase().includes(q)) ||
          (p.tags && p.tags.join(" ").toLowerCase().includes(q))
      );
    });
  }

  // Filter by version
  if (selectedVersion.value !== null) {
    results = results.filter(p =>
        p.supportedVersions && p.supportedVersions.includes(selectedVersion.value!)
    );
  }

  return results;
});

const availableVersions = computed(() => {
  const versions = new Set<number>();
  pluginsWithAuthors.value.forEach(plugin => {
    if (plugin.supportedVersions) {
      plugin.supportedVersions.forEach(v => versions.add(v));
    }
  });
  return Array.from(versions).sort((a, b) => b - a);
});
</script>

<template>
  <Navbar />
  <section class="container py-12">
    <div class="max-w-6xl mx-auto">
      <div class="text-center mb-12">
        <h2 class="text-4xl font-bold mb-4">Plugin Directory</h2>
        <p class="text-muted-foreground text-lg">
          Discover community plugins for Iridium
        </p>
      </div>

      <!-- Featured Plugins -->
      <div v-if="featuredPlugins.length > 0" class="mb-16">
        <div class="flex items-center gap-2 mb-6">
          <svg class="w-6 h-6 text-yellow-500" fill="currentColor" viewBox="0 0 20 20">
            <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/>
          </svg>
          <h3 class="text-2xl font-bold">Featured Plugins</h3>
        </div>

        <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
          <RouterLink
              v-for="p in featuredPlugins"
              :key="p.id"
              :to="`/plugins/${p.slug}`"
              class="group block"
          >
            <Card class="h-full hover:shadow-lg dark:hover:shadow-2xl transition-all duration-300 group-hover:scale-[1.02] bg-card border-yellow-500/50">
              <div class="aspect-video w-full overflow-hidden rounded-t-lg bg-muted relative">
                <div class="absolute top-2 right-2 z-10">
                  <div class="bg-yellow-500 text-yellow-950 text-xs font-bold px-2 py-1 rounded-full flex items-center gap-1">
                    <svg class="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/>
                    </svg>
                    Featured
                  </div>
                </div>
                <img
                    v-if="p.previewImage"
                    :src="p.previewImage"
                    :alt="`${p.name} preview`"
                    class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div v-else class="w-full h-full flex items-center justify-center text-muted-foreground">
                  <div class="text-4xl opacity-50">📦</div>
                </div>
              </div>

              <CardHeader class="pb-2">
                <div class="flex items-start justify-between gap-2">
                  <CardTitle class="text-lg group-hover:text-primary transition-colors">
                    {{ p.name }}
                  </CardTitle>
                </div>

                <div class="flex items-center gap-2 text-sm text-muted-foreground">
                  <img
                      v-if="p.author.avatar"
                      :src="p.author.avatar"
                      :alt="p.author.name"
                      class="w-5 h-5 rounded-full"
                  />
                  <span>by {{ p.author.name }}</span>
                </div>
              </CardHeader>

              <CardContent>
                <p class="text-muted-foreground mb-4 line-clamp-2">{{ p.description }}</p>

                <div class="flex items-center gap-2 mb-3" v-if="p.supportedVersions && p.supportedVersions.length > 0">
                  <span class="text-xs text-muted-foreground">Supports:</span>
                  <div class="flex gap-1">
                    <span
                        v-for="version in p.supportedVersions"
                        :key="version"
                        class="text-xs px-2 py-0.5 rounded bg-blue-500/10 text-blue-600 dark:text-blue-400 font-medium"
                    >
                      v{{ version }}
                    </span>
                  </div>
                </div>

                <div class="flex gap-2 flex-wrap">
                  <span
                      v-for="tag in p.tags?.slice(0, 3) || []"
                      :key="tag"
                      class="text-xs px-2 py-1 rounded-full bg-primary/10 text-primary dark:bg-primary/20"
                  >
                    {{ tag }}
                  </span>
                  <span
                      v-if="p.tags && p.tags.length > 3"
                      class="text-xs px-2 py-1 rounded-full bg-muted text-muted-foreground"
                  >
                    +{{ p.tags.length - 3 }}
                  </span>
                </div>
              </CardContent>
            </Card>
          </RouterLink>
        </div>
      </div>

      <!-- Community Plugins Section -->
      <div>
        <h3 class="text-2xl font-bold mb-6">Community Plugins</h3>

        <div class="flex flex-col sm:flex-row gap-4 mb-8">
          <input
              v-model="search"
              type="search"
              placeholder="Search plugins by name, author, description or tag..."
              class="flex-1 px-4 py-3 border border-input bg-background text-foreground rounded-lg focus:outline-none focus:ring-2 focus:ring-ring focus:border-ring"
              aria-label="Search plugins"
          />

          <select
              v-model="selectedVersion"
              class="px-4 py-3 border border-input bg-background text-foreground rounded-lg focus:outline-none focus:ring-2 focus:ring-ring focus:border-ring min-w-[160px]"
              aria-label="Filter by version"
          >
            <option :value="null">All versions</option>
            <option v-for="version in availableVersions" :key="version" :value="version">
              Iridium v{{ version }}
            </option>
          </select>

          <button
              v-if="search || selectedVersion !== null"
              @click="search = ''; selectedVersion = null"
              class="px-6 py-3 border border-input bg-background hover:bg-accent hover:text-accent-foreground rounded-lg transition-colors"
              aria-label="Clear filters"
          >
            Clear
          </button>
        </div>

        <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          <RouterLink
              v-for="p in filtered"
              :key="p.id"
              :to="`/plugins/${p.slug}`"
              class="group block"
          >
            <Card class="h-full hover:shadow-lg dark:hover:shadow-2xl transition-all duration-300 group-hover:scale-[1.02] bg-card">
              <div class="aspect-video w-full overflow-hidden rounded-t-lg bg-muted">
                <img
                    v-if="p.previewImage"
                    :src="p.previewImage"
                    :alt="`${p.name} preview`"
                    class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div v-else class="w-full h-full flex items-center justify-center text-muted-foreground">
                  <div class="text-4xl opacity-50">📦</div>
                </div>
              </div>

              <CardHeader class="pb-2">
                <div class="flex items-start justify-between gap-2">
                  <CardTitle class="text-lg group-hover:text-primary transition-colors">
                    {{ p.name }}
                  </CardTitle>
                </div>

                <div class="flex items-center gap-2 text-sm text-muted-foreground">
                  <img
                      v-if="p.author.avatar"
                      :src="p.author.avatar"
                      :alt="p.author.name"
                      class="w-5 h-5 rounded-full"
                  />
                  <span>by {{ p.author.name }}</span>
                </div>
              </CardHeader>

              <CardContent>
                <p class="text-muted-foreground mb-4 line-clamp-2">{{ p.description }}</p>

                <div class="flex items-center gap-2 mb-3" v-if="p.supportedVersions && p.supportedVersions.length > 0">
                  <span class="text-xs text-muted-foreground">Supports:</span>
                  <div class="flex gap-1">
                    <span
                        v-for="version in p.supportedVersions"
                        :key="version"
                        class="text-xs px-2 py-0.5 rounded bg-blue-500/10 text-blue-600 dark:text-blue-400 font-medium"
                    >
                      v{{ version }}
                    </span>
                  </div>
                </div>

                <div class="flex gap-2 flex-wrap">
                  <span
                      v-for="tag in p.tags?.slice(0, 3) || []"
                      :key="tag"
                      class="text-xs px-2 py-1 rounded-full bg-primary/10 text-primary dark:bg-primary/20"
                  >
                    {{ tag }}
                  </span>
                  <span
                      v-if="p.tags && p.tags.length > 3"
                      class="text-xs px-2 py-1 rounded-full bg-muted text-muted-foreground"
                  >
                    +{{ p.tags.length - 3 }}
                  </span>
                </div>
              </CardContent>
            </Card>
          </RouterLink>
        </div>

        <div v-if="filtered.length === 0" class="mt-12 text-center">
          <div class="text-6xl mb-4 opacity-50">🔍</div>
          <h3 class="text-xl font-semibold mb-2">No plugins found</h3>
          <p class="text-muted-foreground">Try adjusting your search terms or filters.</p>
        </div>
      </div>
    </div>
  </section>
  <Footer />
</template>

<style scoped>
.line-clamp-2 {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>