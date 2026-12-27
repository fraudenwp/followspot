import assert from "node:assert/strict";
import { test } from "node:test";
import { createTour } from "./svelte.ts";

test("a tour can be made, read and thrown away on a server", () => {
  const tour = createTour({ steps: [{ title: "a", content: "b" }], hints: {}, remember: true });
  let active: boolean | undefined;
  const stop = tour.subscribe((state) => (active = state.active));
  assert.equal(active, false);
  stop();
  tour.destroy();
});
