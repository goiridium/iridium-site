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

const GITHUB_SPONSORS_URL = "https://github.com/sponsors/asosick"; // Update with your GitHub username

interface sponsorsProps {
  icon: string;
  name: string;
}

const sponsors: sponsorsProps[] = [
  {
    icon: "crown",
    name: "Your Github here?",
  },
  {
    icon: "vegan",
    name: "Your Github here?",
  },
  {
    icon: "ghost",
    name: "Your Github here?",
  },
  {
    icon: "puzzle",
    name: "Your Github here?",
  },
  {
    icon: "squirrel",
    name: "Your Github here?",
  },
  {
    icon: "cookie",
    name: "Your Github here?",
  },
  {
    icon: "drama",
    name: "Your Github here?",
  },
];

const duplicatedSponsors = [...sponsors, ];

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
      class="mx-auto max-w-screen-xl w-full"
  >
    <h2 class="text-2xl  text-center mb-6 ">Our Individual Sponsors</h2>

    <div class="mx-auto">
      <Marquee
          :fade="true"
          direction="left"
          :reverse="false"
          :pauseOnHover="true"
          className="gap-12"
          innerClassName="gap-12"
      >
        <a
        v-for="({ icon, name }, index) in duplicatedSponsors"
        :key="`${name}-${index}`"
        :href="GITHUB_SPONSORS_URL"
        target="_blank"
        rel="noopener noreferrer"
        class="flex items-center whitespace-nowrap text-md font-medium hover:text-primary transition-colors cursor-pointer"
        >
        <component
            :is="iconMap[icon]"
            class="mr-2 w-4 h-4"
            stroke-width="2.5"
        />
        {{ name }}
        </a>
      </Marquee>
    </div>
  </section>
</template>