<script lang="ts" setup>
import { ref } from "vue";

import { useColorMode } from "@vueuse/core";
const mode = useColorMode();

import {
  NavigationMenu,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
} from "@/components/ui/navigation-menu";
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

import { Anvil, Menu } from "lucide-vue-next";
import GithubIcon from "@/icons/GithubIcon.vue";
import ToggleTheme from "./ToggleTheme.vue";
import DiscordIcon from "@/icons/DiscordIcon.vue";

interface RouteProps {
  href: string;
  label: string;
}

const routeList: RouteProps[] = [
  { href: "/", label: "Home" },
  { href: "https://docs.iridiumgo.dev", label: "Docs" },
  { href: "https://demo.iridiumgo.dev/admin/login", label: "Demo" },
  { href: "/plugins", label: "Plugins" },
];

const isOpen = ref<boolean>(false);
</script>

<template>
  <header
    class="w-[92%] md:w-[75%] lg:w-[70%] lg:max-w-screen-xl top-5 mx-auto sticky z-40 flex justify-between items-center px-3 py-2 rounded-2xl border border-border/60 bg-background/80 backdrop-blur-xl shadow-lg shadow-black/5"
  >
    <!-- Logo -->
    <a href="/" class="flex items-center gap-2 font-bold text-base">
      <div class="relative flex items-center justify-center w-7 h-7 rounded-lg bg-gradient-to-br from-primary to-orange-800 shadow-md shadow-primary/30">
        <Anvil class="size-4 text-white" />
      </div>
      <span class="tracking-tight">Iridium</span>
    </a>

    <!-- Mobile menu -->
    <div class="flex items-center lg:hidden">
      <Sheet v-model:open="isOpen">
        <SheetTrigger as-child>
          <Button variant="ghost" size="sm" class="px-2" @click="isOpen = true">
            <Menu class="size-5" />
          </Button>
        </SheetTrigger>

        <SheetContent
          side="left"
          class="flex flex-col justify-between rounded-tr-2xl rounded-br-2xl bg-card border-border/60"
        >
          <div>
            <SheetHeader class="mb-6 ml-4">
              <SheetTitle class="flex items-center">
                <a href="/" class="flex items-center gap-2">
                  <div class="flex items-center justify-center w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-orange-800">
                    <Anvil class="size-4 text-white" />
                  </div>
                  <span class="font-bold text-lg">Iridium</span>
                </a>
              </SheetTitle>
            </SheetHeader>

            <div class="flex flex-col gap-1">
              <Button
                v-for="{ href, label } in routeList"
                :key="label"
                as-child
                variant="ghost"
                class="justify-start text-base font-medium"
              >
                <a @click="isOpen = false" :href="href">{{ label }}</a>
              </Button>
            </div>
          </div>

          <SheetFooter class="flex-col sm:flex-col justify-start items-start">
            <Separator class="mb-4" />
            <ToggleTheme />
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>

    <!-- Desktop nav -->
    <NavigationMenu class="hidden lg:block">
      <NavigationMenuList>
        <NavigationMenuItem>
          <NavigationMenuLink asChild>
            <Button
              v-for="{ href, label } in routeList"
              :key="label"
              as-child
              variant="ghost"
              class="text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              <a :href="href">{{ label }}</a>
            </Button>
          </NavigationMenuLink>
        </NavigationMenuItem>
      </NavigationMenuList>
    </NavigationMenu>

    <!-- Right actions -->
    <div class="hidden lg:flex items-center gap-1">
      <Button as-child size="sm" variant="ghost" class="px-2" aria-label="View on GitHub">
        <a href="https://github.com/iridiumgo/iridium" target="_blank" aria-label="View on GitHub">
          <GithubIcon class="size-4" />
        </a>
      </Button>
      <Button as-child size="sm" variant="ghost" class="px-2" aria-label="Join Discord">
        <a href="https://discord.gg/WpCQ3EVRwg" target="_blank" aria-label="Join Discord">
          <DiscordIcon class="size-4" />
        </a>
      </Button>
      <Separator orientation="vertical" class="h-5 mx-1" />
      <ToggleTheme />
    </div>
  </header>
</template>
