# Product tours in Svelte

`followspot/svelte` is made for Svelte 5. There is no provider. You create the tour in a file of its own, and it is a store as well, so any component can start it or look at it.

## Install

```sh
npm install followspot
```

## The tour

```js
// tour.js
import { createTour } from "followspot/svelte";

export const tour = createTour({
  steps: [
    { target: "#create", title: "Start here", content: "Add your first shipment." },
    { target: "#reports", title: "Weekly report", content: "Sent every Monday." },
  ],
  remember: true,
});
```

## Start it

```svelte
<script>
  import { onMount } from "svelte";
  import "followspot/styles.css";
  import { tour } from "./tour.js";

  onMount(() => {
    tour.resume();
    return tour.destroy;
  });
</script>

<button onclick={tour.start}>{$tour.active ? "Tour running" : "Take the tour"}</button>
```

With `tour.play` instead of `tour.start`, a hand goes through the tour by itself and [clicks and types](https://followspot.omeryahyadiri.com/docs/#a-tour-that-plays-itself) on your real page.

## SvelteKit

Put the `onMount` in the root layout, so the tour stays there while pages change. Steps can then be on different pages:

```js
import { goto } from "$app/navigation";
import { createTour } from "followspot/svelte";

export const tour = createTour({
  steps: [
    { route: "/", target: "#orders", title: "Orders", content: "New ones land here." },
    { route: "/reports", target: "#weekly", title: "Weekly report", content: "Sent every Monday." },
  ],
  navigate: goto,
});
```

## For new users only

With `remember: true` and `tour.autoStart()` in `onMount` instead of `tour.resume()`, the tour opens by itself for people who have not seen it. After a reload both go on with the step that was open.

## What differs from React

The [guide](https://followspot.omeryahyadiri.com/docs/) shows React. `createTour` takes the [provider props](https://followspot.omeryahyadiri.com/docs/#provider-props) as options, except `autoStart`, which is a method here. The rest:

- The tour is also a store: `$tour.active`, `$tour.index`, `$tour.tour`, `$tour.isFirst`, `$tour.isLast` and `$tour.seen`.
- `title` and `content` are text or a component. Components do not get props or context.
- `card` is a component that gets `step`, `tour`, `index`, `total`, `isFirst` and `isLast`.
- Call `tour.showHints()` in `onMount` for the dots.
- To start a named tour: `tour.start(event, undefined, "billing")`.
- There is no checklist. `$tour.seen.billing === "done"` tells you what to tick.

## A card of your own

```svelte
<script>
  let { step, tour, index, total, isLast } = $props();
</script>

<h3>{step.title}</h3>
<p>{index + 1} / {total}</p>
<button onclick={tour.skip}>Enough</button>
<button onclick={tour.next}>{isLast ? "Finish" : "Go on"}</button>
```

Pass it as `card` to `createTour`. There is a working app in [examples/svelte](https://github.com/fraudenwp/followspot/tree/main/examples/svelte).
