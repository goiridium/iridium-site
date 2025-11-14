<script setup lang="ts">
import Navbar from "../components/Navbar.vue";
import Hero from "../components/Hero.vue";
import Features from "../components/Features.vue";
import FAQ from "../components/FAQ.vue";
import Footer from "../components/Footer.vue";
import Benefits from "../components/Benefits.vue";
import Sponsors from "@/components/Sponsors.vue";
import Community from "@/components/Community.vue";
import IndividualSponsors from "@/components/IndividualSponsors.vue";
import FadeInSection from "@/components/FadeInSection.vue";
</script>

<template>
  <div class="relative overflow-hidden bg-background text-foreground">
    <!-- Soft gradient glow in the background -->


    <Navbar />

    <!-- Hero: slight upward offset -->
    <FadeInSection offsetClass="translate-y-8">
      <Hero />
    </FadeInSection>

    <!-- Subtle separator -->
    <div class="mx-auto my-12 h-px max-w-5xl bg-border/60"></div>

    <!-- Benefits: slide from left -->
    <FadeInSection offsetClass="translate-x-8">
      <Benefits />
    </FadeInSection>

    <!-- Features: slide from right, slight delay -->
    <FadeInSection offsetClass="-translate-x-8" :delay="100">
      <Features />
    </FadeInSection>

    <!-- Sponsors -->
    <FadeInSection offsetClass="translate-y-8">
      <Sponsors />
    </FadeInSection>

    <!-- Individual Sponsors -->
    <FadeInSection offsetClass="translate-y-8" :delay="80">
      <IndividualSponsors />
    </FadeInSection>

    <!-- Community -->
    <FadeInSection offsetClass="-translate-y-6">
      <Community />
    </FadeInSection>

    <!-- FAQ with a bit more delay to feel “secondary” -->
    <FadeInSection offsetClass="translate-y-6" :delay="120">
      <FAQ />
    </FadeInSection>

    <!-- Footer (no animation so it’s always immediately visible at bottom) -->
    <Footer />
  </div>
</template>