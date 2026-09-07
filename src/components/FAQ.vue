<script setup lang="ts">
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

interface FAQProps {
  question: string;
  answer: string;
  value: string;
}

const FAQList: FAQProps[] = [
  {
    question: "Is Iridium  MIT licensed?",
    answer: "Yes! That will never change.",
    value: "item-1",
  },
  {
    question:
      "Who is Iridium for?",
    answer: "Iridium is designed for developers & teams who need to build admin panels quickly and efficiently, and who would prefer to keep their entire app's stack just in Go!",
    value: "item-2",
  },
  {
    question: 
      "What dependencies does Iridium use?",
    answer:
      "Iridium's core dependencies are HTMX, Alpine.JS, Templ, & TailwindCSS. \n\nApexCharts.js, Flatpickr.js, and FilePond are dynamically loaded if you choose to use them. You do not have to use GORM at all, but it is a dependency right now. (We'll work on making it an optional include in the future).",
    value: "item-3",
  },
  {
    question:
      "Is Iridium a framework?",
    answer:
      "Iridium is a UI framework for building admin panels in Go. It's not a full batteries-included framework that handles your entire stack however. We just take care of your UI; and you take care of everything else.",
    value: "item-4",
  },
  {
    question:
      "Can I contribute?",
    answer: "Yes! We are in the early stages of development and would love help with features, bug fixes, documentation, translations, and more. Check out our docs contributing page for more info!",
    value: "item-5",
  },
];
</script>

<template>
  <section id="faq" class="container max-w-2xl py-24 sm:py-32">
    <div class="text-center mb-12">
      <p class="text-sm font-semibold text-primary tracking-widest uppercase mb-3">FAQ</p>
      <h2 class="text-3xl md:text-4xl font-bold tracking-tight">Common questions</h2>
    </div>

    <Accordion type="single" collapsible>
      <AccordionItem
        v-for="{ question, answer, value } in FAQList"
        :key="value"
        :value="value"
        class="border-border/50"
      >
        <AccordionTrigger class="text-left font-medium hover:text-primary transition-colors">
          {{ question }}
        </AccordionTrigger>
        <AccordionContent class="text-muted-foreground leading-relaxed">
          {{ answer }}
        </AccordionContent>
      </AccordionItem>
    </Accordion>

    <p class="text-sm text-muted-foreground mt-8">
      Still have questions?
      <a href="https://github.com/goiridium/iridium/issues" class="text-primary hover:underline transition-colors">Open an issue on GitHub</a>
      or
      <a href="https://discord.gg/WpCQ3EVRwg" class="text-primary hover:underline transition-colors">join our Discord.</a>
    </p>
  </section>
</template>
