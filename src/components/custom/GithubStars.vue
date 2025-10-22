<script setup lang="ts">
import { ref, onMounted } from "vue";
import GithubIcon from "@/icons/GithubIcon.vue";

const props = defineProps<{
  repo: string; // e.g. "iridiumgo/iridium"
  url: string;  // full GitHub URL
}>();

const stars = ref<number | null>(null);
const loading = ref(true);

async function fetchStars() {
  try {
    const res = await fetch(`https://api.github.com/repos/${props.repo}`);
    if (!res.ok) throw new Error("GitHub API error");
    const data = await res.json();
    stars.value = data.stargazers_count;
  } catch (err) {
    stars.value = null;
    console.error(err);
  } finally {
    loading.value = false;
  }
}

onMounted(fetchStars);
</script>

<template>
  <a
      :href="url"
      target="_blank"
      rel="noopener noreferrer"
      class="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
  >
    <!-- GitHub Icon -->

    <GithubIcon/>
    <!-- Button text -->
    <span>GitHub</span>

    <!-- Star count pill -->
    <span
        class="ml-2 inline-flex items-center gap-1 text-xs font-medium bg-background  text-muted-foreground px-2 py-0.5 rounded-md border border-border"
    >
      <svg class="w-3 h-3 text-yellow-500" viewBox="0 0 20 20" fill="currentColor">
        <path
            d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.959a1 1 0 00.95.69h4.162c.969 0 1.371 1.24.588 1.81l-3.37 2.449a1 1 0 00-.364 1.118l1.287 3.96c.3.921-.755 1.688-1.54 1.118l-3.37-2.449a1 1 0 00-1.176 0l-3.37 2.449c-.784.57-1.838-.197-1.539-1.118l1.287-3.96a1 1 0 00-.364-1.118L2.075 9.386c-.783-.57-.38-1.81.588-1.81h4.162a1 1 0 00.95-.69l1.274-3.959z"
        />
      </svg>
      <span>{{ loading ? "…" : stars !== null ? stars.toLocaleString() : "—" }}</span>
    </span>
  </a>
</template>
