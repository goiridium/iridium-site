<script setup lang="ts">
// import { Marquee } from "@selemondev/vue3-marquee";
import "@selemondev/vue3-marquee/dist/style.css";

import {
  LucideAntenna,
} from "lucide-vue-next";

interface sponsorsProps {
  icon: string;
  name: string;
  link: string;
}

const sponsors: sponsorsProps[] = [
  {
    icon: "antenna",
    name: "Broadcast Controls Inc.",
    link: "http://www.broadcastcontrols.com/"
  },

];

const iconMap: Record<
  string,
  | typeof LucideAntenna
> = {
  antenna: LucideAntenna,
};
</script>

<template>
  <section
    id="sponsors"
    class="max-w-[75%] mx-auto pb-24 sm:pb-32"
  >
    <h2 class="text-lg md:text-xl text-center mb-6">Our Platinum Sponsors</h2>

    <div class="mx-auto flex justify-center items-center gap-4">
<!--      <Marquee-->
<!--        class="gap-[3rem]"-->
<!--        :pauseOnHover="true"-->
<!--        :fade="true"-->
<!--        innerClassName="gap-[3rem]"-->
<!--      >-->
        <div
          v-for="{ icon, name } in sponsors"
          :key="name"
        >
          <div class="flex items-center text-xl md:text-2xl font-medium">
<!--            <component-->
<!--              :is="iconMap[icon]"-->
<!--              class="mr-2"-->
<!--              stroke-width="3"-->
<!--            />-->
            <img src="/public/sponsors/bci.png" alt="Broadcast Controls Logo" class="w-16 h-8 pr-2" />
            {{ name }}
          </div>
        </div>
<!--      </Marquee>-->
    </div>
  </section>
</template>
