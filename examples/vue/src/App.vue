<script setup>
import { TourProvider } from "followspot/vue";
import { h, ref } from "vue";
import { useRouter } from "vue-router";
import Menu from "./Menu.vue";

const router = useRouter();
const result = ref("");
const count = ref(0);
const ownCard = location.search === "?card";
const tours = {
  welcome: [
    { route: "/", target: "#inbox", title: "Inbox", content: "Messages from every channel." },
    {
      route: "/settings",
      target: "#hours",
      title: "Working hours",
      content: () => h("button", { id: "count", onClick: () => count.value++ }, `Clicked ${count.value}`),
    },
  ],
  custom: [{ route: "/", target: "#inbox", title: "Just the inbox", content: "A shorter one." }],
};
</script>

<template>
  <TourProvider :tours="tours" remember :navigate="router.push" @end="(r) => (result = `${r.tour} ${r.reason}`)">
    <Menu />
    <output id="result">{{ result }}</output>
    <RouterView />
    <template v-if="ownCard" #card="{ step, isLast, next, skip }">
      <div style="padding: 20px">
        <h3>{{ step.title }}</h3>
        <button @click="skip">Enough</button> <button @click="next">{{ isLast ? "Finish" : "Go on" }}</button>
      </div>
    </template>
  </TourProvider>
</template>
