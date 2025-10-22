<script setup lang="ts">
import { ref, computed, watch } from "vue";
import { RouterLink } from "vue-router";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Search, Tag, X } from 'lucide-vue-next'; // Added icons for UI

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

// --- Filter & Pagination State ---
const search = ref("");
const selectedVersion = ref<string>('all'); // 'all' or string number like "1"
const selectedTags = ref<string[]>([]);
const currentPage = ref(1);
const pluginsPerPage = ref(9); // 3x3 grid

// --- Data ---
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

// --- Computed Properties ---

const featuredPlugins = computed(() => {
  return pluginsWithAuthors.value.filter(p => p.isFeatured);
});

const communityPlugins = computed(() => {
  return pluginsWithAuthors.value.filter(p => !p.isFeatured);
});

// Get all unique tags for filtering
const allTags = computed(() => {
  const tags = new Set<string>();
  plugins.value.forEach(plugin => {
    if (plugin.tags) {
      plugin.tags.forEach(tag => tags.add(tag));
    }
  });
  return Array.from(tags).sort();
});

// Get all unique versions for filtering
const allVersions = computed(() => {
  const versions = new Set<number>();
  plugins.value.forEach(plugin => {
    if (plugin.supportedVersions) {
      plugin.supportedVersions.forEach(v => versions.add(v));
    }
  });
  return Array.from(versions).sort((a, b) => b - a);
});

// Main filtering logic
const filtered = computed(() => {
  const q = search.value.trim().toLowerCase();
  let results = communityPlugins.value;

  // 1. Filter by search query (name, author, description)
  if (q) {
    results = results.filter((p) => {
      return (
          p.name.toLowerCase().includes(q) ||
          p.author.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
      );
    });
  }

  // 2. Filter by version
  if (selectedVersion.value !== 'all') {
    const versionNum = parseInt(selectedVersion.value, 10);
    results = results.filter(p =>
        p.supportedVersions && p.supportedVersions.includes(versionNum)
    );
  }

  // 3. Filter by selected tags (must have ALL selected tags)
  if (selectedTags.value.length > 0) {
    results = results.filter(p =>
        p.tags && selectedTags.value.every(tag => p.tags!.includes(tag))
    );
  }

  return results;
});

// --- Pagination ---
const totalPages = computed(() => {
  return Math.ceil(filtered.value.length / pluginsPerPage.value);
});

const paginatedPlugins = computed(() => {
  const start = (currentPage.value - 1) * pluginsPerPage.value;
  const end = start + pluginsPerPage.value;
  return filtered.value.slice(start, end);
});

// --- Methods ---

// Reset to page 1 when any filter changes
watch([search, selectedVersion, selectedTags], () => {
  currentPage.value = 1;
});

const nextPage = () => {
  if (currentPage.value < totalPages.value) {
    currentPage.value++;
    window.scrollTo({ top: 0, behavior: 'smooth' }); // Scroll to top
  }
};
const prevPage = () => {
  if (currentPage.value > 1) {
    currentPage.value--;
    window.scrollTo({ top: 0, behavior: 'smooth' }); // Scroll to top
  }
};

// Toggle a tag in the selectedTags array
const toggleTag = (tag: string) => {
  const index = selectedTags.value.indexOf(tag);
  if (index > -1) {
    selectedTags.value.splice(index, 1);
  } else {
    selectedTags.value.push(tag);
  }
};

// Clear all active filters
const clearFilters = () => {
  search.value = "";
  selectedVersion.value = 'all';
  selectedTags.value = [];
};

// Check if any filters are active
const filtersActive = computed(() => {
  return search.value !== "" || selectedVersion.value !== 'all' || selectedTags.value.length > 0;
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

      <div>
        <h3 class="text-2xl font-bold mb-6">Community Plugins</h3>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div class="relative col-span-1 md:col-span-2">
            <Search class="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
            <Input
                v-model="search"
                type="search"
                placeholder="Search plugins by name, author, or description..."
                class="pl-10 h-11"
                aria-label="Search plugins"
            />
          </div>

          <Select v-model="selectedVersion">
            <SelectTrigger class="h-11" aria-label="Filter by version">
              <SelectValue placeholder="All versions" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All versions</SelectItem>
              <SelectItem
                  v-for="version in allVersions"
                  :key="version"
                  :value="String(version)"
              >
                Iridium v{{ version }}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div class="mb-8">
          <div class="flex items-center gap-2 mb-3">
            <Tag class="w-4 h-4 text-muted-foreground" />
            <h4 class="text-sm font-medium text-muted-foreground">Filter by tag</h4>
          </div>
          <div class="flex flex-wrap gap-2">
            <Badge
                v-for="tag in allTags"
                :key="tag"
                @click="toggleTag(tag)"
                :variant="selectedTags.includes(tag) ? 'default' : 'outline'"
                class="cursor-pointer transition-all hover:scale-105"
            >
              {{ tag }}
            </Badge>
            <Button
                v-if="filtersActive"
                @click="clearFilters"
                variant="ghost"
                size="sm"
                class="h-auto text-muted-foreground hover:bg-transparent hover:text-destructive"
            >
              <X class="w-4 h-4 mr-1" />
              Clear all
            </Button>
          </div>
        </div>

        <div class="min-h-[500px]"> <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          <RouterLink
              v-for="p in paginatedPlugins"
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
            <div class="text-6xl mb-4 opacity-50">?️</div>
            <h3 class="text-xl font-semibold mb-2">No plugins found</h3>
            <p class="text-muted-foreground">Try adjusting your search terms or filters.</p>
          </div>
        </div>

        <div v-if="totalPages > 1" class="flex items-center justify-center gap-4 mt-12">
          <Button
              @click="prevPage"
              :disabled="currentPage === 1"
              variant="outline"
          >
            Previous
          </Button>
          <span class="text-sm text-muted-foreground">
            Page {{ currentPage }} of {{ totalPages }}
          </span>
          <Button
              @click="nextPage"
              :disabled="currentPage === totalPages"
              variant="outline"
          >
            Next
          </Button>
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