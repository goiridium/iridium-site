<script setup lang="ts">
import "@selemondev/vue3-marquee/dist/style.css";

import { LucideAntenna, LucideStar, LucideHeart } from "lucide-vue-next";

import { Card, CardHeader, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

import { ref } from 'vue';
import IndividualSponsors from "@/components/IndividualSponsors.vue";

interface sponsorsProps {
  icon: string;
  name: string;
  link: string;
}

const companySponsors: sponsorsProps[] = [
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
    <Card class="bg-background relative overflow-hidden border-2 shadow-xl">
      <div class="absolute inset-0  from-primary/10 via-transparent to-primary/10 pointer-events-none"></div>

      <div class="absolute top-0 right-0 w-32 h-32 bg-primary/10 rounded-bl-full blur-3xl"></div>
      <div class="absolute bottom-0 left-0 w-32 h-32 bg-primary/10 rounded-tr-full blur-3xl"></div>

      <CardHeader class="relative text-center space-y-3 pb-8">
        <div class="flex items-center justify-center gap-2">
          <Badge variant="secondary" class="text-xs font-semibold px-3 py-1 bg-background/50 text-primary border border-primary/20">
            TOP TIER
          </Badge>
        </div>
        <h3 class="text-2xl md:text-3xl font-bold bg-gradient-to-r from-[#D247BF] to-primary bg-clip-text text-transparent">
          Our Sponsors
        </h3>

        <p class="text-sm md:text-base text-muted-foreground max-w-2xl mx-auto leading-relaxed">
          These amazing organizations make Iridium possible. We would not be where we are today without their continued support.
        </p>
      </CardHeader>

      <CardContent class="relative">
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div
              v-for="({ icon, name, link }) in companySponsors"
              :key="name"
              class="group relative"
          >
            <a
                :href="link"
                target="_blank"
                class="block p-6 rounded-xl border-2 border-border bg-card hover:border-primary/50 hover:shadow-lg hover:shadow-primary/10 transition-all duration-300 hover:-translate-y-1"
            >
              <div class="flex flex-col items-center gap-4 text-center">
                <div class="relative w-24 h-16 flex items-center justify-center">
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

      </CardContent>

      <CardFooter class="relative justify-center pt-8 pb-6">
        <Button
            as-child
            size="lg"
            class="min-w-[240px] shadow-lg hover:shadow-xl hover:shadow-primary/20 transition-all duration-300 group"
        >
          <a :href="sponsorCtaUrl" target="_blank" class="flex items-center gap-2">
            <LucideHeart class="size-4 group-hover:scale-110 transition-transform" />
            <span>Sponsor Iridium</span>
            <svg class="size-4 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 7l5 5m0 0l-5 5m5-5H6" />
            </svg>
          </a>
        </Button>
      </CardFooter>
    </Card>

  <!--    Individual Sponsors-->
<!--    <IndividualSponsors />-->
  </section>
</template>