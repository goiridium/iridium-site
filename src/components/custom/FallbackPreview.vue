<script setup lang="ts">
// No JS needed for now
</script>

<template>
  <div class="plugin-preview-fallback w-full h-full flex items-center justify-center rounded-lg">
    <span class="text-4xl">📦</span>
  </div>
</template>

<style scoped>
.plugin-preview-fallback {
  /* Gradient fallback for default plugin previews */
  background: linear-gradient(135deg, hsl(24.6 95% 53.1%), hsl(32 90% 60%));
  background-blend-mode: multiply;
  @apply shadow-inner;
}
.dark .plugin-preview-fallback {
  background: linear-gradient(135deg, hsl(20.5 90% 48.2%), hsl(12 6.5% 20%));
}
</style>
