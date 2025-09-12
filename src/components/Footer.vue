<script setup lang="ts">
import { Anvil, ChevronsDown } from "lucide-vue-next";
import Separator from "./ui/separator/Separator.vue";
</script>

<template>
  <footer
    id="footer"
    class="container py-24 pb-16 sm:py-32 sm:pb-24"
  >
    <div class="p-10 bg-muted/50 dark:bg-card border rounded-2xl">
      <div
        class="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-x-12 gap-y-8"
      >
        <div class="col-span-full xl:col-span-2">
          <a
            href="/"
            class="flex font-bold items-center"
          >
            <Anvil
              class="bg-gradient-to-tr from-primary via-primary/70 to-primary rounded-lg w-9 h-9 mr-2 border text-white"
            />

            <h3 class="text-2xl">Iridium</h3>
          </a>
          <section className="mt-4">
              <h3 class="flex">
                &copy; 2025 - 
                <p className="text-primary transition-all ml-1 border-primary "
                >
                  August Sosick
                </p>
              </h3>
            </section>
        </div>

        <div class="flex flex-col gap-2 ">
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
  </footer>
</template>
