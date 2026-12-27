import "followspot/styles.css";
import { mount } from "svelte";
import App from "./App.svelte";

mount(App, { target: document.getElementById("root") });

if (import.meta.env.DEV || location.search === "?devtools") {
  import("followspot/devtools").then(({ mountDevtools }) => mountDevtools());
}
