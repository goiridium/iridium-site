<script setup lang="ts">
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import {
  Send,
  LayoutTemplate,
  DatabaseZap,
  Settings,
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
    description:
      "Describe what pages & resources you want in your admin panel.",
  },
  {
    icon: "databaseZap",
    title: "Assign a resource",
    description:
      "Create a resource to provide a CRUD interface over your data (DB, api, arrays).",
  },
  {
    icon: "settings",
    title: "Customize your app",
    description:
      "Customize your tables with filters & actions, add in additional pages, user-authentication, charts, & more.",
  },
  {
    icon: "send",
    title: "Deploy",
    description:
      "Deploy Iridium as a single binary along with the rest of your application to web, or desktop. That's it!",
  },
];

const iconMap: Record<
  string,
  | typeof Send
  | typeof LayoutTemplate
  | typeof DatabaseZap
  | typeof Settings
> = {
  send: Send,
  layoutTemplate: LayoutTemplate,
  databaseZap: DatabaseZap,
  settings: Settings,
};
</script>

<template>
  <section
    id="benefits"
    class="container py-24 sm:py-32"
  >
    <div class="grid lg:grid-cols-2 place-items-center lg:gap-24">
      <div>
        <h2 class="text-lg text-primary mb-2 tracking-wider">Workflow</h2>

        <h2 class="text-3xl md:text-4xl font-bold mb-4">
          Getting Started
        </h2>
        <p class="text-xl text-muted-foreground mb-8">
          Iridium aims to provide a clean defaults to let you get an Admin Panel up and running in minutes.
        </p>
      </div>

      <div class="grid lg:grid-cols-2 gap-4 w-full">
        <Card
          v-for="({ icon, title, description }, index) in benefitList"
          :key="title"
          class="bg-muted/50 dark:bg-card hover:bg-background dark:hover:bg-background transition-all delay-75 group/number"
        >
          <CardHeader>
            <div class="flex justify-between">
              <component
                class="size-8 mb-6 text-primary"
                :is="iconMap[icon]"
              />

              <span
                class="text-5xl text-muted-foreground/15 font-medium transition-all delay-75 group-hover/number:text-muted-foreground/30"
                >0{{ index + 1 }}</span
              >
            </div>

            <CardTitle>{{ title }}</CardTitle>
          </CardHeader>

          <CardContent class="text-muted-foreground">
            {{ description }}
          </CardContent>
        </Card>
      </div>
    </div>
  </section>
</template>
