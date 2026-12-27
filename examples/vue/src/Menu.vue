<script setup>
import { TourChecklist, useTour } from "followspot/vue";

const { start, active, highlight } = useTour("welcome");
const { start: ask, seen } = useTour("custom");
</script>

<template>
  <button id="start" @click="start">{{ active ? "Tour running" : "Take the tour" }}</button>
  <button id="ask" @click="ask">Short tour{{ seen ? ` (${seen})` : "" }}</button>
  <button id="where" @click="highlight({ target: '#inbox', title: 'Right here', content: 'Your inbox' })">Where is my inbox?</button>
  <TourChecklist title="Getting started" :items="[{ tour: 'welcome', label: 'Look around' }]" />
</template>
