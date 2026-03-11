<script setup lang="ts">
import {
  Send,
  LayoutTemplate,
  DatabaseZap,
  Settings,
  TableCellsMerge,
  Paintbrush,
} from "lucide-vue-next";

interface BenefitsProps {
  icon: string;
  title: string;
  description: string;
}


const benefitList: BenefitsProps[] = [
  {
    icon: "layoutTemplate",
    title: "Define a Panel",
    description: "Create and customise a panel to house your app's pages and routes.",
  },
  {
    icon: "databaseZap",
    title: "Create a Resource",
    description: "Build a full CRUD interface over any data source.",
  },
  {
    icon: "tableCells",
    title: "Define Your Form & Table",
    description: "Statically-typed forms and tables for editing, creating, and listing data.",
  },
  {
    icon: "paintbrush",
    title: "Customise Your App",
    description: "Add filters, actions, custom pages, authentication, permissions, charts, and more.",
  },
  {
    icon: "send",
    title: "Deploy",
    description: "Compile to a single binary and ship. No additional build steps required.",
  },
];

const iconMap: Record<string, typeof Send | typeof LayoutTemplate | typeof DatabaseZap | typeof Settings> = {
  send: Send,
  tableCells: TableCellsMerge,
  layoutTemplate: LayoutTemplate,
  databaseZap: DatabaseZap,
  paintbrush: Paintbrush,
  settings: Settings,
};
</script>

<template>
  <section id="benefits" class="container py-16 sm:py-20">
    <div class="grid lg:grid-cols-2 gap-16 items-start">

      <!-- Left: copy -->
      <div class="lg:sticky lg:top-32">
        <p class="text-sm font-semibold text-primary tracking-widest uppercase mb-3">
          Workflow
        </p>
        <h2 class="text-3xl md:text-4xl font-bold tracking-tight mb-5">
          Build your next panel<br />in minutes
        </h2>
        <p class="text-muted-foreground text-lg leading-relaxed max-w-sm">
          Iridium gives you clean defaults so you can go from zero to a fully functional admin panel without touching a single HTML file.
        </p>

        <!-- Decorative line -->
        <div class="mt-10 w-16 h-1 rounded-full bg-gradient-to-r from-primary to-amber-400"></div>
      </div>

      <!-- Right: steps -->
      <div class="relative flex flex-col gap-0">
        <!-- Connecting line -->
        <div class="absolute left-[19px] top-6 bottom-6 w-px bg-gradient-to-b from-primary/40 via-primary/20 to-transparent pointer-events-none"></div>

        <div
          v-for="({ icon, title, description }, index) in benefitList"
          :key="title"
          class="relative flex gap-6 pb-10 last:pb-0"
        >
          <!-- Step indicator -->
          <div class="relative z-10 flex-shrink-0 flex items-center justify-center w-10 h-10 rounded-full border-2 border-primary/30 bg-background shadow-sm shadow-primary/10">
            <component :is="iconMap[icon]" class="size-4 text-primary" />
          </div>

          <!-- Content -->
          <div class="pt-1.5 group">
            <div class="flex items-center gap-3 mb-1.5">
              <span class="text-xs font-mono text-muted-foreground/50 font-bold">0{{ index + 1 }}</span>
              <h3 class="font-semibold text-base">{{ title }}</h3>
            </div>
            <p class="text-muted-foreground text-sm leading-relaxed">{{ description }}</p>
          </div>
        </div>
      </div>

    </div>
  </section>
</template>
