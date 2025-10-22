<script setup lang="ts">
import { useColorMode } from "@vueuse/core";
const mode = useColorMode();
import { Button } from "@/components/ui/button";
import { Moon, Sun } from "lucide-vue-next";

const toggleTheme = () => {
  // useColorMode returns a ref-like; update .value to persist and apply class to <html>
  mode.value = mode.value === "dark" ? "light" : "dark";
};
</script>

<template>
  <Button
    @click="toggleTheme"
    size="sm"
    variant="ghost"
    class="w-full justify-start"
  >
    <div
      v-if="mode === 'light'"
      class="flex gap-2"
    >
      <Moon class="size-5" />
      <span class="block lg:hidden"> Dark </span>
    </div>

    <div
      v-else-if="mode === 'dark'"
      class="flex gap-2"
    >
      <Sun class="size-5" />
      <span class="block lg:hidden">Light</span>
    </div>

    <span class="sr-only">Toggle theme</span>
  </Button>
</template>
