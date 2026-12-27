import "followspot/styles.css";
import { createApp } from "vue";
import { createRouter, createWebHistory } from "vue-router";
import App from "./App.vue";

const routes = [
  { path: "/", component: () => import("./Inbox.vue") },
  { path: "/settings", component: () => import("./Settings.vue") },
];

createApp(App).use(createRouter({ history: createWebHistory(), routes })).mount("#root");

if (import.meta.env.DEV || location.search === "?devtools") {
  import("followspot/devtools").then(({ mountDevtools }) => mountDevtools());
}
