<script setup lang="ts">
import { RouterLink } from "vue-router";
import { Button } from "@/components/ui/button";
import Navbar from "../components/Navbar.vue";
import Footer from "../components/Footer.vue";
import { PackageSearch } from "lucide-vue-next";
</script>

<template>
  <Navbar />
  <section class="flex flex-col items-center justify-center min-h-[70vh] text-center py-24">
    <PackageSearch class="w-24 h-24 text-orange-500 mb-6" />
    <h1 class="text-6xl font-bold mb-4">404</h1>
    <h2 class="text-2xl font-semibold mb-2">Page Not Found</h2>
    <p class="text-muted-foreground mb-6">
      The page you are looking for does not exist or has been moved.
    </p>
    <RouterLink to="/">
      <Button
          class="bg-gradient-to-r from-orange-500 to-red-500 text-white hover:from-orange-600 hover:to-red-600"
      >
        Go Home
      </Button>
    </RouterLink>
  </section>
  <Footer />
</template>
