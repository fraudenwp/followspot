import { driver } from "driver.js";
import "driver.js/dist/driver.css";
import "../src/styles.css";
import { mountDevtools, selectorFor } from "../src/devtools.ts";
import { createTour } from "../src/tour.ts";
import { startModern } from "./modern.tsx";
import { steps } from "./steps.ts";

document.querySelector("#list")!.innerHTML = Array.from(
  { length: 24 },
  (_, i) => `<div id="row-${i}"><span>HB-${4210 + i}</span><span>${["Rotterdam", "Izmir", "Valencia", "Gdansk"][i % 4]}</span></div>`,
).join("");

const tour = createTour({ steps });
Object.assign(window, { tour, createTour, mountDevtools, selectorFor });

const run: Record<string, (from: Element) => void> = {
  followspot: (from) => tour.start(from),
  driver: () =>
    driver({
      showProgress: true,
      steps: steps.map((s) => ({ element: s.target, popover: { title: s.title, description: s.content } })),
    }).drive(),
  modern: startModern,
};

document.querySelectorAll<HTMLElement>("[data-lib]").forEach((b) => (b.onclick = () => run[b.dataset.lib!]!(b)));
document.querySelector<HTMLInputElement>("#slow")!.onchange = (e) => {
  tour.speed = (e.target as HTMLInputElement).checked ? 0.2 : 1;
};
