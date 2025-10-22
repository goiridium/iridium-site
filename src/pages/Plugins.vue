<script setup lang="ts">
import { ref, computed } from "vue";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";

interface Plugin {
  id: string;
  name: string;
  author: string;
  description: string;
  homepage?: string;
  tags?: string[];
}

const search = ref("");
const plugins = ref<Plugin[]>([
  {
    id: "p1",
    name: "htmx-auth",
    author: "alice",
    description: "Simple auth helpers for HTMX-driven flows.",
    homepage: "https://example.com/htmx-auth",
    tags: ["auth", "htmx"],
  },
  {
    id: "p2",
    name: "templ-forms",
    author: "bob",
    description: "Form helpers and validations for Templ templates.",
    tags: ["templ", "forms"],
  },
  {
    id: "p3",
    name: "iridium-theme-dracula",
    author: "you",
    description: "A Dracula theme for Iridium admin UI.",
    homepage: "https://github.com/you/iridium-theme-dracula",
    tags: ["theme", "ui"],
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
    <div class="max-w-4xl mx-auto">
      <h2 class="text-3xl font-bold mb-2">Plugins</h2>
      <p class="text-muted-foreground mb-6">Browse and search community plugins for Iridium.</p>

      <div class="flex gap-4 mb-6">
        <input
            v-model="search"
            type="search"
            placeholder="Search plugins by name, author, description or tag..."
            class="flex-1 input px-4 py-2 border rounded-lg"
            aria-label="Search plugins"
        />
        <button
            v-if="search"
            @click="search = ''"
            class="btn border rounded-lg px-3 py-2"
            aria-label="Clear search"
        >
          Clear
        </button>
      </div>

      <div class="grid sm:grid-cols-2 gap-4">
        <Card v-for="p in filtered" :key="p.id" class="bg-muted/50 dark:bg-card">
          <CardHeader>
            <div class="flex items-center justify-between">
              <CardTitle class="text-lg">{{ p.name }}</CardTitle>
              <div class="text-sm text-muted-foreground">by {{ p.author }}</div>
            </div>
          </CardHeader>

          <CardContent class="text-muted-foreground">
            <p class="mb-3">{{ p.description }}</p>

            <div class="flex items-center justify-between">
              <div class="flex gap-2 flex-wrap">
                <span
                    v-for="tag in p.tags || []"
                    :key="tag"
                    class="text-xs px-2 py-1 rounded bg-muted/30 text-muted-foreground"
                >
                  {{ tag }}
                </span>
              </div>

              <div>
                <a
                    v-if="p.homepage"
                    :href="p.homepage"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="text-primary hover:underline"
                >
                  View
                </a>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div v-if="filtered.length === 0" class="mt-8 text-center text-muted-foreground">
        No plugins found. Try a different search term.
      </div>
    </div>
  </section>
  <Footer />
</template>