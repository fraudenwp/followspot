<script setup>
import { TourChecklist, useTour } from "followspot/vue";

const { start, active } = useTour("welcome");
const { start: ask, seen } = useTour("custom");
</script>

<template>
  <button id="start" @click="start">{{ active ? "Tour running" : "Take the tour" }}</button>
  <button id="ask" @click="ask">Short tour{{ seen ? ` (${seen})` : "" }}</button>
  <TourChecklist title="Getting started" :items="[{ tour: 'welcome', label: 'Look around' }]" />
</template>
