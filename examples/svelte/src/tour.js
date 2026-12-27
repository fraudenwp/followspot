import { createTour } from "followspot/svelte";
import Card from "./Card.svelte";
import Counter from "./Counter.svelte";

export const tour = createTour({
  tours: {
    welcome: [
      { target: "#inbox", title: "Inbox", content: "Messages from every channel." },
      { target: "#hours", title: "Working hours", content: Counter },
    ],
  },
  remember: true,
  card: location.search === "?card" ? Card : undefined,
});
