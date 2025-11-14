<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref } from "vue";

const props = defineProps<{
  /** How far to offset the section on enter (e.g. 'translate-y-6', 'translate-x-6') */
  offsetClass?: string;
  /** Delay in ms before playing the animation (for staggering) */
  delay?: number;
}>();

const isVisible = ref(false);
const rootEl = ref<HTMLElement | null>(null);
let observer: IntersectionObserver | null = null;

onMounted(() => {
  if (!rootEl.value) return;

  observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            if (props.delay && props.delay > 0) {
              setTimeout(() => {
                isVisible.value = true;
              }, props.delay);
            } else {
              isVisible.value = true;
            }
            if (observer) {
              observer.disconnect();
              observer = null;
            }
          }
        });
      },
      {
        threshold: 0.3,
      }
  );

  observer.observe(rootEl.value);
});

onBeforeUnmount(() => {
  if (observer) {
    observer.disconnect();
    observer = null;
  }
});
</script>

<template>
  <section
      ref="rootEl"
      class="transition-all duration-700 ease-out will-change-transform will-change-opacity"
      :class="[
      isVisible
        ? 'opacity-100 translate-y-0 translate-x-0'
        : ['opacity-0', offsetClass || 'translate-y-6']
    ]"
  >
    <slot />
  </section>
</template>