<script setup lang="ts">
import {
  Database,
  PackageCheck,
  AppWindow,
  SlidersHorizontal,
  Palette,
  Plug,
} from "lucide-vue-next";

interface FeaturesProps {
  icon: string;
  title: string;
  description: string;
  accent: string;
  wide?: boolean; // lg:col-span-2
  full?: boolean; // lg:col-span-3, horizontal layout
}

const featureList: FeaturesProps[] = [
  {
    icon: "packageCheck",
    title: "Reactive, Statically-Typed Forms",
    description:
      "Define type-aware forms using Go's generic system that seemlessly react to user input on the fly.",
    accent: "from-emerald-500/20 to-green-500/5",
  },
    {
    icon: "database",
    title: "Data Agnostic",
    description:
      "Power your forms and tables from in-memory arrays, your ORM of choice, an API, or any data-source you prefer. No ORM lock-in.",
    accent: "from-sky-500/20 to-blue-500/5",
  },
    {
    icon: "plug",
    title: "Plugin System",
    description:
      "Extend Iridium's functionality with community plugins or build your own. Share and discover on the plugin registry.",
    accent: "from-pink-500/20 to-rose-500/5",
  },
  {
    icon: "palette",
    title: "Shadcn Theme Support",
    description:
      "Drop-in any shadcn theme and change Iridium's look instantly.",
    accent: "from-orange-500/20 to-amber-500/5",
  },
  {
    icon: "appWindow",
    title: "Easy Deployments",
    description:
      "Iridium compiles to a single binary with all required files already embedded for you. No additional build steps required.",
    accent: "from-amber-500/20 to-orange-500/5",
  },
  {
    icon: "slidersHorizontal",
    title: "Deeply Customizable",
    description:
      "Override CSS, components, layouts, or the entire resolution layer to escape Iridium's defaults and build the app you need.",
    accent: "from-primary/20 to-orange-400/5",
  },
];

const iconMap: Record<
  string,
  | typeof Database
  | typeof PackageCheck
  | typeof AppWindow
  | typeof SlidersHorizontal
  | typeof Palette
  | typeof Plug
> = {
  database: Database,
  packageCheck: PackageCheck,
  appWindow: AppWindow,
  slidersHorizontal: SlidersHorizontal,
  palette: Palette,
  plug: Plug,
};
</script>

<template>
  <section id="features" class="container py-16 sm:py-20">
    <div class="text-center mb-16">
      <!-- <p class="text-sm font-semibold text-primary tracking-widest uppercase mb-3">Feature Highlights</p> -->
      <h2 class="text-3xl md:text-4xl font-bold tracking-tight">
        Feature Highlights
      </h2>
      <p class="text-muted-foreground mt-4 max-w-md mx-auto">
        Some of what we're most proud of
      </p>
    </div>

    <!-- Bento Grid -->
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      <div
        v-for="{ icon, title, description, accent, wide, full } in featureList"
        :key="title"
        :class="[
          'group relative flex rounded-2xl border border-border/60 overflow-hidden transition-all duration-300 hover:border-primary/30 hover:shadow-xl hover:shadow-primary/5 hover:-translate-y-0.5 bg-card',
          full ? 'lg:col-span-3 flex-row items-center gap-8' : 'flex-col',
          wide ? 'lg:col-span-2' : '',
        ]"
      >
        <!-- Inner accent gradient (top-right corner) -->
        <div
          :class="['absolute top-0 right-0 w-40 h-40 rounded-full blur-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none bg-gradient-to-br', accent]"
        ></div>

        <!-- Content -->
        <div :class="['relative z-10 p-6 gap-4', full ? 'flex flex-row items-center w-full' : 'flex flex-col']">
          <!-- Icon -->
          <div :class="['inline-flex items-center justify-center w-10 h-10 rounded-xl bg-primary/10 border border-primary/15 group-hover:bg-primary/15 group-hover:border-primary/30 transition-colors flex-shrink-0', full ? 'mr-2' : '']">
            <component :is="iconMap[icon]" class="size-5 text-primary" />
          </div>

          <!-- Text -->
          <div :class="full ? 'flex flex-row items-baseline gap-3 flex-wrap' : ''">
            <h3 class="font-semibold text-base mb-1.5">{{ title }}</h3>
            <p class="text-sm text-muted-foreground leading-relaxed">{{ description }}</p>
          </div>
        </div>

        <!-- Bottom gradient line on hover -->
        <div class="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-primary/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
      </div>
    </div>
  </section>
</template>
