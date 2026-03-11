<script setup lang="ts">
import { Button } from "@/components/ui/button";
import DiscordIcon from "@/icons/DiscordIcon.vue";
import { ArrowRight } from "lucide-vue-next";
</script>

<template>
  <section id="community" class="container py-24 sm:py-32">
    <div class="relative overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/10 via-amber-500/5 to-orange-500/10 px-8 py-16 text-center">
      <!-- Dot grid inside card -->
      <div class="absolute inset-0 hero-dots opacity-30 pointer-events-none rounded-3xl"></div>

      <div class="relative z-10 flex flex-col items-center gap-6 max-w-xl mx-auto">
        <!-- Discord icon -->
        <div class="flex items-center justify-center w-16 h-16 rounded-2xl bg-background/80 border border-border/60 backdrop-blur-sm shadow-lg">
          <DiscordIcon class="w-8 h-8" />
        </div>

        <div>
          <h2 class="text-3xl md:text-4xl font-bold tracking-tight mb-3">
            Join our
            <span class="text-transparent bg-gradient-to-r from-primary to-amber-400 bg-clip-text">
              community
            </span>
          </h2>
          <p class="text-muted-foreground text-lg leading-relaxed">
            Discuss projects, share ideas, get help, and follow Iridium's development in our Discord server.
          </p>
        </div>

        <Button as-child size="lg" class="font-semibold h-12 px-8 shadow-lg shadow-primary/25 group/arrow">
          <a href="https://discord.gg/WpCQ3EVRwg" target="_blank" class="flex items-center">
            Join Discord
            <ArrowRight class="size-4 ml-2 group-hover/arrow:translate-x-1 transition-transform" />
          </a>
        </Button>
      </div>
    </div>
  </section>
</template>
