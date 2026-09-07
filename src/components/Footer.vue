<script setup lang="ts">
import { Anvil } from "lucide-vue-next";
</script>

<template>
  <footer id="footer" class="border-t border-border/50 bg-muted/20">
    <div class="container py-12 pb-8">
      <div class="flex flex-col md:flex-row justify-between items-start gap-10">

        <!-- Brand -->
        <div class="flex flex-col gap-3">
          <a href="/" class="flex items-center gap-2 font-bold">
            <div class="flex items-center justify-center w-7 h-7 rounded-lg bg-gradient-to-br from-primary to-orange-800 shadow-sm shadow-primary/30">
              <Anvil class="size-4 text-white" />
            </div>
            <span class="text-base tracking-tight">Iridium</span>
          </a>
          <p class="text-sm text-muted-foreground max-w-[180px] leading-relaxed">
            HTMX-powered admin panels for Go.
          </p>
          <div class="text-xs text-muted-foreground">
            &copy; 2026
            <a href="https://sosick.ca" target="_blank" class="text-primary hover:underline ml-1 transition-colors">
              August Sosick
            </a>
          </div>
          <a href="mailto:mail@goiridium.dev" class="text-xs text-muted-foreground hover:text-primary transition-colors">
            mail@goiridium.dev
          </a>
        </div>

        <!-- Links -->
        <div class="flex flex-wrap gap-10 md:gap-16">
          <div class="flex flex-col gap-3">
            <h3 class="text-sm font-semibold">External</h3>
            <a href="https://github.com/goiridium/iridium" target="_blank" class="text-sm text-muted-foreground hover:text-foreground transition-colors">
              GitHub
            </a>
            <a href="https://discord.gg/WpCQ3EVRwg" target="_blank" class="text-sm text-muted-foreground hover:text-foreground transition-colors">
              Discord
            </a>
            <a href="https://github.com/goiridium" target="_blank" class="text-sm text-muted-foreground hover:text-foreground transition-colors">
              Organization
            </a>
          </div>

          <div class="flex flex-col gap-3">
            <h3 class="text-sm font-semibold">Resources</h3>
            <a href="https://docs.goiridium.dev" class="text-sm text-muted-foreground hover:text-foreground transition-colors">
              Docs
            </a>
            <a href="https://demo.goiridium.dev" class="text-sm text-muted-foreground hover:text-foreground transition-colors">
              Demo
            </a>
            <a href="https://goiridium.dev/plugins" class="text-sm text-muted-foreground hover:text-foreground transition-colors">
              Plugins
            </a>
          </div>
        </div>
      </div>

      <!-- Bottom bar -->
      <div class="mt-10 pt-6 border-t border-border/40 flex items-center justify-between">
        <p class="text-xs text-muted-foreground/60">MIT Licensed.</p>
        <div class="h-1 w-16 rounded-full bg-gradient-to-r from-primary/40 to-amber-400/40"></div>
      </div>
    </div>
  </footer>
</template>