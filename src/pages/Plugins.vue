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
// Added more icons and swapped for the orange theme
import {
  Search,
  X,
  ArrowRight,
  PackageSearch,
  Star,
  Users,
  ListTree,
  Wrench,
  Flame,
} from 'lucide-vue-next';

import Navbar from "../components/Navbar.vue";
import Footer from "../components/Footer.vue";
import authorsData from "../assets/generated/authors.json";
import pluginsData from "../assets/generated/plugins.json";
import {Author, Plugin, PluginWithAuthor} from "@/interfaces.ts";
import FallbackPreview from "@/components/custom/FallbackPreview.vue";
import { useColorMode } from "@vueuse/core";

const mode = useColorMode();

// --- Filter & Pagination State ---
const search = ref("");
const selectedVersion = ref<string>('all'); // 'all' or string number like "1"
const selectedTags = ref<string[]>([]);
const currentPage = ref(1);
const pluginsPerPage = ref(9); // 3x3 grid

// --- Data ---
const authors = ref<Author[]>(authorsData);
const plugins = ref<Plugin[]>(pluginsData);

const pluginLink = (plugin: PluginWithAuthor) => {
  return `/plugins/${plugin.author.id}/${plugin.id}`;
};

const previewImage = (plugin: Plugin) => {
  return mode.value === "dark"
    ? plugin.previewImageDark || plugin.previewImage || undefined
    : plugin.previewImage || undefined;
};


// Combine plugins with their author data
const pluginsWithAuthors = computed((): PluginWithAuthor[] => {
  return plugins.value.map((plugin): PluginWithAuthor => {
    const author = authors.value.find(a => a.id === plugin.authorId);
    if (!author) {
      console.warn(`Author not found for plugin ${plugin.name}: ${plugin.authorId}`);
      return {
        ...plugin,
        author: {
          id: plugin.authorId,
          name: plugin.authorId,
          // fallback to GitHub avatar using the id when we don't have an author entry
          avatar: `https://github.com/${plugin.authorId}.png`
        }
      } as PluginWithAuthor;
    }

    // Ensure we always have an avatar: prefer stored avatar, else fall back to GitHub handle if present
    const avatarUrl = author.avatar || `https://github.com/${author.github || author.id}.png`;

    return {
      ...plugin,
      author: {
        ...author,
        avatar: avatarUrl,
      }
    } as PluginWithAuthor;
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
const filterableTags = ["forms", "tables", "charts", "notifications", "auth", "dark-mode", "database", "middleware", "themes", "widgets"]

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
  }
};
const prevPage = () => {
  if (currentPage.value > 1) {
    currentPage.value--;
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
  <section class="relative container py-12 overflow-hidden">
    <!-- Animated soft gradient glow in the background -->
    <div
        class="pointer-events-none absolute inset-x-0 -top-40 h-[600px] -z-10 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-orange-200/60 via-transparent to-transparent dark:from-orange-900/40 dark:via-transparent bg-orb-animate"
        aria-hidden="true"
    />

    <div class="max-w-6xl mx-auto">
      <FadeInSection offsetClass="translate-y-6">
        <div
            class="flex flex-col md:flex-row justify-between md:items-center text-center md:text-left mb-8"
        >
          <div>
            <h2
                class="text-4xl font-bold mb-2 tracking-tight animate-title-pop"
            >
              Plugin Directory
            </h2>
            <p class="text-muted-foreground text-lg">
              Discover community plugins for Iridium
            </p>
          </div>
          <div class="mt-6 md:mt-0 md:ml-6 flex-shrink-0">
            <a
                href="https://docs.goiridium.dev/v1/plugins"
                target="_blank"
                rel="noopener noreferrer"
            >
              <Button
                  size="lg"
                  class="group relative inline-flex h-12 items-center justify-center overflow-hidden rounded-md px-6 font-medium text-white transition-all duration-300 hover:scale-105 focus:ring-4 focus:ring-orange-500/50 bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 hover:shadow-lg dark:shadow-orange-500/30 dark:hover:shadow-orange-400/40"
              >
                <span
                    class="absolute inset-0 bg-gradient-to-r from-white/10 via-transparent to-white/10 opacity-0 group-hover:opacity-100 transition-opacity duration-500"
                />
                <Wrench
                    class="relative w-5 h-5 mr-2 transition-transform duration-300 group-hover:rotate-12 group-hover:-translate-y-0.5"
                />
                <span class="relative">Create your own plugin</span>
                <ArrowRight
                    class="relative w-5 h-5 ml-2 transition-transform duration-300 group-hover:translate-x-1"
                />
              </Button>
            </a>
          </div>
        </div>
      </FadeInSection>

      <FadeInSection offsetClass="translate-y-6" :delay="80">
        <div v-if="featuredPlugins.length > 0" class="mb-16">
          <div class="flex items-center gap-2 mb-6">
            <Star
                class="w-6 h-6 text-orange-500 animate-pulse-slow drop-shadow-sm"
                fill="currentColor"
            />
            <h3 class="text-2xl font-bold">First-Party Plugins</h3>
          </div>

          <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
            <!-- Featured Plugins -->
            <RouterLink
                v-for="p in featuredPlugins"
                :key="p.id"
                :to="pluginLink(p)"
                class="group block"
            >
              <Card
                  class="h-full card-animated hover:shadow-lg dark:hover:shadow-2xl transition-all duration-300 group-hover:scale-[1.02] bg-card border border-orange-500/50 hover:border-orange-500"
              >
                <div
                    class="aspect-video w-full overflow-hidden rounded-t-lg bg-muted relative"
                >
                  <div class="absolute top-2 right-2 z-10">
                    <div
                        class="bg-yellow-500 text-orange-950 text-xs font-bold px-2 py-1 rounded-full flex items-center gap-1 shadow-sm badge-pop"
                    >
                      <Star class="w-3 h-3" fill="currentColor" />
                      Featured
                    </div>
                  </div>
                  <img
                      v-if="previewImage(p)"
                      :src="previewImage(p)"
                      :alt="`${p.name} preview`"
                      class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div
                      v-else
                      class="w-full h-full flex items-center justify-center text-muted-foreground"
                  >
                    <FallbackPreview />
                  </div>
                  <div
                      class="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-gradient-to-t from-black/40 via-transparent to-transparent"
                  />
                </div>

                <CardHeader class="pb-2">
                  <div class="flex items-start justify-between gap-2">
                    <CardTitle
                        class="text-lg group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors"
                    >
                      {{ p.name }}
                    </CardTitle>
                  </div>

                  <div
                      class="flex items-center gap-2 text-sm text-muted-foreground"
                  >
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
                  <p class="text-muted-foreground mb-4 line-clamp-2">
                    {{ p.description }}
                  </p>

                  <div
                      class="flex items-center gap-2 mb-3"
                      v-if="
                      p.supportedVersions && p.supportedVersions.length > 0
                    "
                  >
                    <span class="text-xs text-muted-foreground">
                      Supports:
                    </span>
                    <div class="flex gap-1">
                      <span
                          v-for="version in p.supportedVersions"
                          :key="version"
                          class="text-xs px-2 py-0.5 rounded bg-orange-500/10 text-orange-600 dark:text-orange-400 font-medium"
                      >
                        v{{ version }}
                      </span>
                    </div>
                  </div>

                  <div class="flex gap-2 flex-wrap">
                    <span
                        v-for="tag in p.tags?.slice(0, 3) || []"
                        :key="tag"
                        class="text-xs px-2 py-1 rounded-full bg-orange-100 text-orange-700 dark:bg-orange-900/70 dark:text-orange-300"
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
      </FadeInSection>

      <FadeInSection offsetClass="translate-y-6" :delay="120">
        <div>
          <div class="flex items-center gap-2 mb-6">
            <Users class="w-6 h-6 text-orange-500" />
            <h3 class="text-2xl font-bold">Community Plugins</h3>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div class="relative col-span-1 md:col-span-2">
              <Search
                  class="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground"
              />
              <Input
                  v-model="search"
                  type="search"
                  placeholder="Search plugins by name, author, or description..."
                  class="pl-10 h-11 focus:ring-orange-500 focus:border-orange-500 transition-all"
                  aria-label="Search plugins"
              />
            </div>

            <div class="relative">
              <ListTree
                  class="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground"
              />
              <Select v-model="selectedVersion">
                <SelectTrigger
                    class="h-11 pl-10 focus:ring-orange-500 focus:border-orange-500"
                    aria-label="Filter by version"
                >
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
          </div>

          <div class="mb-8">
            <div class="flex items-center gap-2 mb-3">
              <Flame class="w-4 h-4 text-muted-foreground" />
              <h4 class="text-sm font-medium text-muted-foreground">
                Filter by tag
              </h4>
            </div>
            <div class="flex flex-wrap gap-2">
              <Badge
                  v-for="tag in filterableTags"
                  :key="tag"
                  @click="toggleTag(tag)"
                  :variant="selectedTags.includes(tag) ? 'default' : 'outline'"
                  class="cursor-pointer transition-all hover:scale-105"
                  :class="{
                  'bg-orange-600 hover:bg-orange-700 text-white dark:bg-orange-500 dark:hover:bg-orange-600':
                    selectedTags.includes(tag),
                  'border-orange-500/50 text-orange-600 hover:bg-orange-50 dark:text-orange-400 dark:hover:bg-orange-900/50':
                    !selectedTags.includes(tag),
                }"
              >
                {{ tag }}
              </Badge>
              <Button
                  v-if="filtersActive"
                  @click="clearFilters"
                  variant="ghost"
                  size="sm"
                  class="h-auto text-muted-foreground hover:bg-transparent hover:text-red-500 transition-colors"
              >
                <X class="w-4 h-4 mr-1" />
                Clear all
              </Button>
            </div>
          </div>

          <div class="min-h-[500px]">
            <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              <RouterLink
                  v-for="p in paginatedPlugins"
                  :key="p.id"
                  :to="pluginLink(p)"
                  class="group block"
              >
                <Card
                    class="h-full card-animated hover:shadow-lg dark:hover:shadow-2xl transition-all duration-300 group-hover:scale-[1.02] bg-card border group-hover:border-orange-500/50"
                >
                  <div
                      class="aspect-video w-full overflow-hidden rounded-t-lg bg-muted relative"
                  >
                    <img
                        v-if="previewImage(p)"
                        :src="previewImage(p)"
                        :alt="`${p.name} preview`"
                        class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div
                        v-else
                        class="w-full h-full flex items-center justify-center text-muted-foreground"
                    >
                      <FallbackPreview />
                    </div>
                    <div
                        class="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-gradient-to-t from-black/30 via-transparent to-transparent"
                    />
                  </div>

                  <CardHeader class="pb-2">
                    <div class="flex items-start justify-between gap-2">
                      <CardTitle
                          class="text-lg group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors"
                      >
                        {{ p.name }}
                      </CardTitle>
                    </div>

                    <div
                        class="flex items-center gap-2 text-sm text-muted-foreground"
                    >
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
                    <p class="text-muted-foreground mb-4 line-clamp-2">
                      {{ p.description }}
                    </p>

                    <div
                        class="flex items-center gap-2 mb-3"
                        v-if="
                        p.supportedVersions && p.supportedVersions.length > 0
                      "
                    >
                      <span class="text-xs text-muted-foreground">
                        Supports:
                      </span>
                      <div class="flex gap-1">
                        <span
                            v-for="version in p.supportedVersions"
                            :key="version"
                            class="text-xs px-2 py-0.5 rounded bg-orange-500/10 text-orange-600 dark:text-orange-400 font-medium"
                        >
                          v{{ version }}
                        </span>
                      </div>
                    </div>

                    <div class="flex gap-2 flex-wrap">
                      <span
                          v-for="tag in p.tags?.slice(0, 3) || []"
                          :key="tag"
                          class="text-xs px-2 py-1 rounded-full bg-orange-100 text-orange-700 dark:bg-orange-900/70 dark:text-orange-300"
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
              <div class="text-6xl mb-4">
                <PackageSearch
                    class="w-20 h-20 inline-block text-muted-foreground animate-no-results"
                />
              </div>
              <h3 class="text-xl font-semibold mb-2">No plugins found</h3>
              <p class="text-muted-foreground">
                Try adjusting your search terms or filters.
              </p>
              <a
                  href="https://docs.goiridium.dev/v1/plugins"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="underline inline-block mt-2 hover:text-orange-500 transition-colors"
              >
                Or create your own
              </a>
            </div>
          </div>

          <div
              v-if="totalPages > 1"
              class="flex items-center justify-center gap-4 mt-12"
          >
            <Button
                @click="prevPage"
                :disabled="currentPage === 1"
                variant="outline"
                class="hover:bg-orange-100 dark:hover:bg-orange-900/50 hover:border-orange-400 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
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
                class="hover:bg-orange-100 dark:hover:bg-orange-900/50 hover:border-orange-400 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
            >
              Next
            </Button>
          </div>
        </div>
      </FadeInSection>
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

/* Soft slow movement for the background orb */
@keyframes orb-float {
  0% {
    transform: translate3d(-10px, 0, 0) scale(1);
  }
  50% {
    transform: translate3d(10px, 10px, 0) scale(1.05);
  }
  100% {
    transform: translate3d(-10px, 0, 0) scale(1);
  }
}
.bg-orb-animate {
  animation: orb-float 18s ease-in-out infinite;
}

/* Slight pop-in for the title */
@keyframes title-pop {
  0% {
    opacity: 0;
    transform: translateY(12px) scale(0.97);
  }
  100% {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}
.animate-title-pop {
  animation: title-pop 0.6s ease-out both;
}

/* Slow pulse for icon accents */
@keyframes pulse-slow {
  0%,
  100% {
    transform: scale(1);
    opacity: 0.9;
  }
  50% {
    transform: scale(1.08);
    opacity: 1;
  }
}
.animate-pulse-slow {
  animation: pulse-slow 2.8s ease-in-out infinite;
}

/* Featured badge pop-in */
@keyframes badge-pop {
  0% {
    transform: scale(0.9) translateY(4px);
    opacity: 0;
  }
  100% {
    transform: scale(1) translateY(0);
    opacity: 1;
  }
}
.badge-pop {
  animation: badge-pop 0.4s ease-out both;
}

/* Subtle tilt + lift on hover for cards */
.card-animated {
  transform-origin: center;
  transition: transform 0.25s ease, box-shadow 0.25s ease,
  border-color 0.25s ease;
}
.card-animated:hover {
  transform: translateY(-4px) translateZ(0) scale(1.01);
}

/* No results icon wiggle / pulse */
@keyframes no-results {
  0%,
  100% {
    transform: translateY(0) scale(1);
  }
  50% {
    transform: translateY(-4px) scale(1.05);
  }
}
.animate-no-results {
  animation: no-results 1.8s ease-in-out infinite;
}
</style>
