<script setup lang="ts">
import { ref, computed } from "vue";
import { RouterLink } from "vue-router";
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

const search = ref("");
const plugins = ref<Plugin[]>([
  {
    id: "p1",
    slug: "htmx-auth",
    name: "HTMX Auth Helper",
    author: "alice",
    authorAvatar: "https://github.com/alice.png",
    description: "Simple auth helpers for HTMX-driven flows with session management and middleware support.",
    previewImage: "https://via.placeholder.com/400x200/6366f1/white?text=HTMX+Auth",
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
    previewImage: "https://via.placeholder.com/400x200/059669/white?text=Templ+Forms",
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
    previewImage: "https://via.placeholder.com/400x200/282a36/f8f8f2?text=Dracula+Theme",
    githubRepo: "charlie/iridium-theme-dracula",
    tags: ["theme", "ui", "dark-mode"],
    createdAt: "2024-01-28"
  },
]);

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase();
  if (!q) return plugins.value;
  return plugins.value.filter((p) => {
    return (
        p.name.toLowerCase().includes(q) ||
        (p.author && p.author.toLowerCase().includes(q)) ||
        (p.description && p.description.toLowerCase().includes(q)) ||
        (p.tags && p.tags.join(" ").toLowerCase().includes(q))
    );
  });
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

      <div class="flex gap-4 mb-8">
        <input
            v-model="search"
            type="search"
            placeholder="Search plugins by name, author, description or tag..."
            class="flex-1 px-4 py-3 border border-input bg-background text-foreground rounded-lg focus:outline-none focus:ring-2 focus:ring-ring focus:border-ring"
            aria-label="Search plugins"
        />
        <button
            v-if="search"
            @click="search = ''"
            class="px-6 py-3 border border-input bg-background hover:bg-accent hover:text-accent-foreground rounded-lg transition-colors"
            aria-label="Clear search"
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
                    v-if="p.authorAvatar"
                    :src="p.authorAvatar"
                    :alt="p.author"
                    class="w-5 h-5 rounded-full"
                />
                <span>by {{ p.author }}</span>
                <span v-if="p.createdAt">• {{ new Date(p.createdAt).toLocaleDateString() }}</span>
              </div>
            </CardHeader>

            <CardContent>
              <p class="text-muted-foreground mb-4 line-clamp-2">{{ p.description }}</p>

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
        <p class="text-muted-foreground">Try adjusting your search terms or browse all plugins.</p>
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