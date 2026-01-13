<script setup lang="ts">
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import {
  TabletSmartphone,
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
}

const featureList: FeaturesProps[] = [
  {
    icon: "palette",
    title: "Shadcn Theme support",
    description:
        "Drop-in any shadcn theme and change Iridium's look instantly.",
  },
  {
    icon: "tabletSmartphone",
    title: "Mobile Friendly",
    description:
      "Adapts your application for mobile & desktop automatically.",
  },
  {
    icon: "plug",
    title: "Plugin System",
    description:
        "Create and share plugins to extend Iridium's functionality.",
  },
  {
    icon: "packageCheck",
    title: "Statically typed forms",
    description:
      "Define your forms using static typing to ensure type safety and clarity.",
  },
  {
    icon: "appWindow",
    title: "Desktop App Support",
    description:
      "Iridium is compatible with Wails, a phenomenal project that makes creating desktop apps with Go easy.",
  },
  {
    icon: "slidersHorizontal",
    title: "Customizable",
    description:
      "Override css styles, components & layouts, or even our end-to-end resolution layer to tailor Iridium to your needs.",
  },


];

const iconMap: Record<
  string,
  | typeof TabletSmartphone
  | typeof PackageCheck
  | typeof AppWindow
  | typeof SlidersHorizontal
  | typeof Palette
  | typeof Plug
> = {
  tabletSmartphone: TabletSmartphone,
  packageCheck: PackageCheck,
  appWindow: AppWindow,
  slidersHorizontal: SlidersHorizontal,
  palette: Palette,
  plug: Plug,
};
</script>

<template>
  <section
    id="features"
    class="container py-24 sm:py-32"
  >
    <h2 class="text-lg text-primary text-center mb-2 tracking-wider">
      Features
    </h2>

    <h2 class="text-3xl md:text-4xl text-center font-bold mb-4">
      What to expect
    </h2>

    <!-- <h3 class="md:w-1/2 mx-auto text-xl text-center text-muted-foreground mb-8">
    </h3> -->

    <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
      <div
        v-for="{ icon, title, description } in featureList"
        :key="title"
      >
        <Card class="h-full bg-background border-0 shadow-none">
          <CardHeader class="flex justify-center items-center">
            <div
              class="bg-primary/20 p-2 rounded-full ring-8 ring-primary/10 mb-4"
            >
              <component
                :is="iconMap[icon]"
                class="size-6 text-primary"
              />
            </div>

            <CardTitle>
              {{ title }}
            </CardTitle>
          </CardHeader>

          <CardContent class="text-muted-foreground text-center">
            {{ description }}
          </CardContent>
        </Card>
      </div>
    </div>
  </section>
</template>

<style lang="less" scoped></style>
