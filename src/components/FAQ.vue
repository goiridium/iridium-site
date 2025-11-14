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
      "Iridium's core dependencies are HTMX, Alpine.JS, Templ, & TailwindCSS. \n\nApexCharts.js and Flatpickr.js are dynamically loaded if you choose to use them. You do not have to use GORM at all, but it is a dependency right now. (We'll work on making it an optional include in the future).",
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
  <section
    id="faq"
    class="container md:w-[700px] py-24 sm:py-32"
  >
    <div class="text-center mb-8">
      <h2 class="text-lg text-primary text-center mb-2 tracking-wider">FAQS</h2>

      <h2 class="text-3xl md:text-4xl text-center font-bold">
        Common Questions
      </h2>
    </div>

    <Accordion
      type="single"
      collapsible
      class="AccordionRoot"
    >
      <AccordionItem
        v-for="{ question, answer, value } in FAQList"
        :key="value"
        :value="value"
      >
        <AccordionTrigger class="text-left"> {{ question }} </AccordionTrigger>

        <AccordionContent>{{ answer }}</AccordionContent>
      </AccordionItem>
    </Accordion>

    <h3 class="font-medium mt-4">
      Still have questions?
      <a
        href="https://github.com/iridiumgo/iridium/issues"
        class="underline"
        >Check our Github</a
      >
      or
      <a
        href="https://discord.gg/838688888"
        class="underline"
        >join our discord.</a>
    </h3>
  </section>
</template>
