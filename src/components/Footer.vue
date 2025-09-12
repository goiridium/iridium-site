<script setup lang="ts">
import { Anvil } from "lucide-vue-next";
</script>
<template>
  <footer
    id="footer"
    class="container py-24 pb-16 sm:py-32 sm:pb-24"
  >
    <div class="p-6 bg-muted/50 dark:bg-card border rounded-2xl">
      <div
        class="flex flex-col md:flex-row justify-between items-start gap-10"
      >
        <div class="flex flex-col items-start">
          <a
            href="/"
            class="flex font-bold items-center"
          >
            <Anvil
              class="bg-gradient-to-tr from-primary via-primary/70 to-primary rounded-lg w-9 h-9 mr-2 border text-white p-1.5"
            />

            <h3 class="text-2xl">Iridium</h3>
          </a>
          <div class="mt-4 text-sm text-muted-foreground">
            &copy; 2025
            <a
              href="https://sosick.ca"
              target="_blank"
              class="text-primary transition-all ml-1"
            >
              August Sosick
            </a>
          </div>
        </div>

        <div class="flex flex-wrap gap-10 md:justify-end md:gap-20">
          <div class="flex flex-col gap-2">
            <h3 class="font-bold text-lg">Links</h3>
            <div>
              <a
                href="https://github.com/iridiumgo/iridium"
                class="opacity-60 hover:opacity-100"
              >
                Github
              </a>
            </div>
            <div>
              <a
                href="https://github.com/iridiumgo"
                class="opacity-60 hover:opacity-100"
              >
                Organization
              </a>
            </div>
          </div>

          <div class="flex flex-col gap-2">
            <h3 class="font-bold text-lg">Help</h3>
            <div>
              <a
                href="#"
                class="opacity-60 hover:opacity-100"
              >
                Contact Us
              </a>
            </div>

            <div>
              <a
                href="#"
                class="opacity-60 hover:opacity-100"
              >
                FAQ
              </a>
            </div>

            <div>
              <a
                href="#"
                class="opacity-60 hover:opacity-100"
              >
                Feedback
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  </footer>
</template>