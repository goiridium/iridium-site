<script setup lang="ts">
import "@selemondev/vue3-marquee/dist/style.css";

import { LucideAntenna, LucideStar, LucideHeart } from "lucide-vue-next";

import { Card, CardHeader, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

import { ref } from 'vue';

interface sponsorsProps {
  icon: string;
  name: string;
  link: string;
}

const sponsors: sponsorsProps[] = [
  {
    icon: "bci",
    name: "Broadcast Controls Inc.",
    link: "http://www.broadcastcontrols.com/"
  },
];

const iconMap: Record<string, typeof LucideAntenna> = {
  antenna: LucideAntenna,
};

const failedLogos = ref<Record<string, boolean>>({});
function onLogoError(icon: string) {
  failedLogos.value = { ...failedLogos.value, [icon]: true };
}

const sponsorCtaUrl = 'https://github.com/sponsors/iridiumgo';
</script>

<template>
  <section id="sponsors" class="max-w-5xl mx-auto pb-24 sm:pb-32 px-4">
    <Card class="relative overflow-hidden border-2 shadow-xl">
      <!-- Gradient background accent -->
      <div class="absolute inset-0  from-primary/5 via-transparent to-primary/5 pointer-events-none"></div>

      <!-- Decorative corner elements -->
      <div class="absolute top-0 right-0 w-32 h-32 bg-primary/10 rounded-bl-full blur-3xl"></div>
      <div class="absolute bottom-0 left-0 w-32 h-32 bg-primary/10 rounded-tr-full blur-3xl"></div>

      <CardHeader class="relative text-center space-y-3 pb-8">
        <div class="flex items-center justify-center gap-2">
          <LucideStar class="size-5 text-primary " />
          <Badge variant="secondary" class="text-xs font-semibold px-3 py-1 bg-background/50 text-primary border border-primary/20">
            IRIDIUM TIER
          </Badge>
          <LucideStar class="size-5 text-primary " />
        </div>

        <h3 class="text-2xl md:text-3xl font-bold bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
          Our Iridium Tier Sponsors
        </h3>

        <p class="text-sm md:text-base text-muted-foreground max-w-2xl mx-auto leading-relaxed">
          These amazing organizations make Iridium possible. Their support drives innovation and keeps our lights on.
        </p>
      </CardHeader>

      <CardContent class="relative">
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div
              v-for="({ icon, name, link }) in sponsors"
              :key="name"
              class="group relative"
          >
            <a
                :href="link"
                target="_blank"
                class="block p-6 rounded-xl border-2 border-border bg-card hover:border-primary/50 hover:shadow-lg hover:shadow-primary/10 transition-all duration-300 hover:-translate-y-1"
            >
              <!-- Sponsor logo/icon container -->
              <div class="flex flex-col items-center gap-4 text-center">
                <div class="relative w-24 h-16 flex items-center justify-center">
                  <!-- Glow effect on hover -->
                  <div class="absolute inset-0 bg-primary/20 rounded-lg blur-xl opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>

                  <img
                      v-if="!failedLogos[icon]"
                      :src="`/sponsors/${icon}.png`"
                      :alt="name + ' logo'"
                      class="relative max-h-14 max-w-full object-contain group-hover:scale-110 transition-transform duration-300"
                      @error="onLogoError(icon)"
                  />

                  <component
                      v-else
                      :is="iconMap[icon]"
                      class="relative size-10 text-primary group-hover:scale-110 transition-transform duration-300"
                  />
                </div>

                <div class="space-y-1">
                  <div class="font-semibold text-base md:text-lg group-hover:text-primary transition-colors">
                    {{ name }}
                  </div>
                  <div class="text-xs text-muted-foreground flex items-center gap-1 justify-center">
                    <span>Visit website</span>
                    <svg class="size-3 group-hover:translate-x-0.5 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
                    </svg>
                  </div>
                </div>
              </div>
            </a>
          </div>
        </div>

        <!-- Empty state if more sponsors would go here -->
        <div v-if="sponsors.length < 3" class="mt-4 p-8 border-2 border-dashed border-border rounded-xl text-center">
          <LucideHeart class="size-8 mx-auto mb-3 text-muted-foreground/50" />
          <p class="text-sm text-muted-foreground mb-2">Your company could be here</p>
          <p class="text-xs text-muted-foreground/70">Join our Platinum sponsors and get premium visibility</p>
        </div>
      </CardContent>

      <CardFooter class="relative justify-center pt-8 pb-6">
        <Button
            as-child
            size="lg"
            class="min-w-[240px] shadow-lg hover:shadow-xl hover:shadow-primary/20 transition-all duration-300 group"
        >
          <a :href="sponsorCtaUrl" target="_blank" class="flex items-center gap-2">
            <LucideHeart class="size-4 group-hover:scale-110 transition-transform" />
            <span>Become a Sponsor</span>
            <svg class="size-4 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 7l5 5m0 0l-5 5m5-5H6" />
            </svg>
          </a>
        </Button>
      </CardFooter>
    </Card>
  </section>
</template>