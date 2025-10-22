<script setup lang="ts">
import { RouterLink } from "vue-router";
import { Button } from "@/components/ui/button";
import Navbar from "../components/Navbar.vue";
import Footer from "../components/Footer.vue";
import { Flame } from "lucide-vue-next";

const errorMessage = "Something went wrong. Please try again later.";
</script>

<template>
  <Navbar />
  <section class="flex flex-col items-center justify-center min-h-[70vh] text-center py-24">
    <Flame class="w-24 h-24 text-red-500 mb-6 animate-pulse" />
    <h1 class="text-6xl font-bold mb-4">Oops!</h1>
    <h2 class="text-2xl font-semibold mb-2">An Error Occurred</h2>
    <p class="text-muted-foreground mb-6">{{ errorMessage }}</p>
    <RouterLink to="/">
      <Button
          class="bg-gradient-to-r from-orange-500 to-red-500 text-white hover:from-orange-600 hover:to-red-600"
      >
        Return Home
      </Button>
    </RouterLink>
  </section>
  <Footer />
</template>
