<script setup lang="ts">
import Navbar from "../components/Navbar.vue";
import Hero from "../components/Hero.vue";
import Features from "../components/Features.vue";
import FAQ from "../components/FAQ.vue";
import Footer from "../components/Footer.vue";
import Benefits from "../components/Benefits.vue";
import Sponsors from "@/components/Sponsors.vue";
import Community from "@/components/Community.vue";
import Contact from "@/components/Contact.vue";
import IndividualSponsors from "@/components/IndividualSponsors.vue";
</script>

<template>
  <Navbar />
  <Hero />
  <Benefits />
  <Features />
  <Sponsors/>
  <IndividualSponsors/>
  <Community/>
  <FAQ />
  <Footer />
</template>