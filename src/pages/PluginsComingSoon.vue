<script setup lang="ts">
import Navbar from "@/components/Navbar.vue";
import Footer from "@/components/Footer.vue";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Puzzle, Users, Star, ArrowRight } from "lucide-vue-next";
import GithubIcon from "@/icons/GithubIcon.vue";
</script>

<template>
  <Navbar />

  <section class="container py-28 sm:py-36">
    <div class="max-w-2xl mx-auto text-center">

      <!-- Status pill -->
      <Badge
        variant="outline"
        class="mb-8 text-sm px-4 py-1.5 border-primary/40 text-primary font-medium tracking-wide"
      >
        Coming after alpha launch
      </Badge>

      <!-- Icon -->
      <div class="flex items-center justify-center w-20 h-20 rounded-2xl bg-primary/10 border border-primary/20 mx-auto mb-8">
        <Puzzle class="w-10 h-10 text-primary" />
      </div>

      <!-- Heading -->
      <h1 class="text-4xl sm:text-5xl font-bold tracking-tight mb-5">
        Plugin Directory
      </h1>

      <!-- Description -->
      <p class="text-lg text-muted-foreground leading-relaxed mb-3">
        The Iridium plugin directory will be a place to discover,
        share, and contribute plugins built by the community..
      </p>
      <p class="text-muted-foreground leading-relaxed mb-14">
        Whether it's custom form components, table extensions, custom drivers, or anything else,
        your plugin will have a home here for other users to discover.
      </p>

      <!-- Feature preview cards -->
      <div class="grid sm:grid-cols-3 gap-4 mb-14 text-left">
        <div class="rounded-xl border border-border/60 bg-card p-5">
          <Star class="w-5 h-5 text-primary mb-3" />
          <p class="font-semibold mb-1">Featured plugins</p>
          <p class="text-sm text-muted-foreground">First-party and community-favourite plugins, curated and highlighted.</p>
        </div>
        <div class="rounded-xl border border-border/60 bg-card p-5">
          <Users class="w-5 h-5 text-primary mb-3" />
          <p class="font-semibold mb-1">Community built</p>
          <p class="text-sm text-muted-foreground">Browse and search plugins submitted by the Iridium community.</p>
        </div>
        <div class="rounded-xl border border-border/60 bg-card p-5">
          <Puzzle class="w-5 h-5 text-primary mb-3" />
          <p class="font-semibold mb-1">Easy to publish</p>
          <p class="text-sm text-muted-foreground">Built a plugin? Submit it to the directory and get it in front of users.</p>
        </div>
      </div>

      <!-- CTAs -->
      <div class="flex flex-col sm:flex-row items-center justify-center gap-3">
        <Button as-child class="font-semibold h-11 px-6 shadow-sm shadow-primary/20 group/arrow">
          <a href="https://discord.gg/WpCQ3EVRwg" target="_blank" class="flex items-center">
            Join the community
            <ArrowRight class="size-4 ml-2 group-hover/arrow:translate-x-1 transition-transform" />
          </a>
        </Button>
        <Button as-child variant="outline" class="font-semibold h-11 px-6">
          <a href="https://github.com/iridium-oss/iridium" target="_blank" class="flex items-center gap-2">
            <GithubIcon class="size-4" />
            Star on GitHub
          </a>
        </Button>
      </div>

    </div>
  </section>

  <Footer />
</template>
