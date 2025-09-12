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
    question: "Is Iridium free to use?",
    answer: "Yes! It is MIT licensed, now and forever.",
    value: "item-1",
  },
  {
    question:
      "Why does this project exist?",
    answer: "Many reasons. Chief among them I needed a compiled language (for performance & code obfuscation) for a project but wanted a similar dev experience I had using FilamentPHP in Laravel. That doesn't exist. So I started working on Iridium.",
    value: "item-2",
  },
  {
    question: 
      "What dependencies does Iridium use?",
    answer:
      "Iridium's core dependencies are HTMX, Alpine.JS, Templ, & TailwindCSS (mostly to enable shadcn theme integration). Optional dependencies are GORM & Chart.JS, to power DB integration & charts. As of right now GORM is required, but with some additional work, it will be optional.",
    value: "item-3",
  },
  {
    question:
      "Is this just another go framework?",
    answer:
      "Iridium tries hard not to be a golang framework. We don't force you to use our logger, don't handle your DB migrations, allow you to decide if you want to use GORM or another ORM (or none at all), and don't own your router. You do need buy in for HTMX, Alpine, & Templ when working inside Iridium however.",
    value: "item-4",
  },
  {
    question:
      "Can I contribute?",
    answer: "Yes! We are in the early stages of development and would love help with features, bug fixes, documentation, translations, and more. Check out our GitHub repo to get started.",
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
        href="#"
        class="text-muted-foreground"
      >
        <a
          href="#"
          class="underline"
          >Contact us</a
        >
      </a>
    </h3>
  </section>
</template>
