<script setup lang="ts">
import { Marquee } from "@selemondev/vue3-marquee";
import "@selemondev/vue3-marquee/dist/style.css";

import {
  Crown,
  Vegan,
  Ghost,
  Puzzle,
  Squirrel,
  Cookie,
  Drama,
} from "lucide-vue-next";

interface sponsorsProps {
  icon: string;
  name: string;
}

const sponsors: sponsorsProps[] = [
  {
    icon: "crown",
    name: "Your name here?",
  },
  {
    icon: "vegan",
    name: "Your name here?",
  },
  {
    icon: "ghost",
    name: "Your name here?",
  },
  {
    icon: "puzzle",
    name: "Your name here?",
  },
  {
    icon: "squirrel",
    name: "Your name here?",
  },
  {
    icon: "cookie",
    name: "Your name here?",
  },
  {
    icon: "drama",
    name: "Your name here?",
  },
];

const iconMap: Record<
    string,
    | typeof Crown
    | typeof Vegan
    | typeof Ghost
    | typeof Puzzle
    | typeof Squirrel
    | typeof Cookie
    | typeof Drama
> = {
  crown: Crown,
  vegan: Vegan,
  ghost: Ghost,
  puzzle: Puzzle,
  squirrel: Squirrel,
  cookie: Cookie,
  drama: Drama,
};
</script>

<template>
  <section
      id="sponsors"
      class=" mx-auto pt-10"
  >
    <h2 class="text-lg md:text-xl text-center mb-6">Our Individual Sponsors</h2>

    <div class="mx-auto">
      <Marquee
          class="gap-[3rem]"
          :pauseOnHover="true"
          :fade="true"
          innerClassName="gap-[3rem]"
      >
        <div
            v-for="{ icon, name } in sponsors"
            :key="name"
        >
          <div class="flex items-center text-sm md:text-sm font-medium">
            <component
                :is="iconMap[icon]"
                class="mr-2"
                stroke-width="3"
            />
            {{ name }}
          </div>
        </div>
      </Marquee>
    </div>
  </section>
</template>