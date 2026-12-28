# Guide

How to set followspot up, and everything it can do. The [demo](https://followspot.omeryahyadiri.com/) shows most of it running. If you use another library now, see [moving from React Joyride](https://followspot.omeryahyadiri.com/docs/from-joyride/) or [from Shepherd.js](https://followspot.omeryahyadiri.com/docs/from-shepherd/). Still choosing? Here is [how it compares](https://followspot.omeryahyadiri.com/docs/comparison/).

## Getting started

```sh
npm install followspot
pnpm add followspot
yarn add followspot
bun add followspot
```

```tsx
import { TourProvider, useTour } from "followspot";
import "followspot/styles.css";

const steps = [
  { target: "#create", title: "Start here", content: "Add your first shipment." },
  { target: "#reports", title: "Weekly reports", content: <>Sent every <b>Monday</b>.</> },
];

function Help() {
  const { start } = useTour();
  return <button onClick={start}>Take the tour</button>;
}

export function App() {
  return (
    <TourProvider steps={steps}>
      <Help />
    </TourProvider>
  );
}
```

With `onClick={start}` the tour grows out of the button and returns to it at the end. Arrow keys move between steps, Escape closes, and on a phone the card can be swiped.

## Vue

The guide shows React, and everything in it works the same way from `followspot/vue`. It needs Vue 3.3 or newer.

```vue
<script setup>
import { TourProvider } from "followspot/vue";
import "followspot/styles.css";
import { useRouter } from "vue-router";
import Help from "./Help.vue";

const router = useRouter();
const steps = [
  { target: "#create", title: "Start here", content: "Add your first shipment." },
  { route: "/reports", target: "#weekly", title: "Weekly report", content: "Sent every Monday." },
];
</script>

<template>
  <TourProvider :steps="steps" :navigate="router.push" remember @end="(result) => console.log(result.reason)">
    <Help />
    <RouterView />
  </TourProvider>
</template>
```

```vue
<script setup>
import { useTour } from "followspot/vue";

const { start, active } = useTour();
</script>

<template>
  <button @click="start">Take the tour</button>
</template>
```

What differs from React:

- `active`, `index`, `total`, `isFirst`, `isLast`, `tour` and `seen` are refs.
- `title` and `content` are text or a render function: `content: () => h("b", "Monday")`.
- For a card of your own use the `card` slot: `<template #card="{ step, next, prev }">`.
- `onEnd`, `onStepChange` and `onMissing` are also available as `@end`, `@step-change` and `@missing`.

There is a working app in [examples/vue](https://github.com/fraudenwp/followspot/tree/main/examples/vue).

## Svelte

The same tours from `followspot/svelte`, for Svelte 5. There is no provider. Create the tour in a file of its own and import it where you need it.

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

`createTour` takes the [provider props](#provider-props) as options, except `autoStart`, which is a method here. What differs from React:

- The tour is also a store: `$tour.active`, `$tour.index`, `$tour.tour`, `$tour.isFirst`, `$tour.isLast` and `$tour.seen`.
- `title` and `content` are text or a component. Components do not get props or context.
- `card` is a component that gets `step`, `tour`, `index`, `total`, `isFirst` and `isLast`.
- In `onMount` call `tour.resume()` to go on after a reload, `tour.autoStart()` to do that and start new users as well, and `tour.showHints()` for the dots.
- To start a named tour: `tour.start(event, undefined, "billing")`.
- There is no checklist. `$tour.seen.billing === "done"` tells you what to tick.

In SvelteKit put the `onMount` in the root layout and pass `navigate: goto`. There is a working app in [examples/svelte](https://github.com/fraudenwp/followspot/tree/main/examples/svelte).

## Without a framework

`followspot/core` exports `createTour({ steps })` with the same options and plain text content. Call `tour.autoStart()` or `tour.resume()` when the page loads, and `tour.showHints()` for the dots.

## Tours across pages

Give each step a `route` and pass your router. Keep the provider in a layout that stays mounted.

```tsx
"use client";

const steps = [
  { route: "/", target: "#orders", title: "Orders", content: "New ones land here." },
  { route: "/reports", target: "#weekly", title: "Reports", content: "Sent every Monday." },
];

const router = useRouter();
<TourProvider steps={steps} navigate={router.push}>{children}</TourProvider>
```

For React Router, pass the function from `useNavigate`. Working apps are in [examples/next](https://github.com/fraudenwp/followspot/tree/main/examples/next) and [examples/vite](https://github.com/fraudenwp/followspot/tree/main/examples/vite).

If a target is not on the page yet, the light stays where it is and moves once the element appears. After three seconds (`wait`) the step shows as a centred card instead.

## Letting the user do it

A step can wait for a real click instead of the Next button, and can prepare the page first.

```tsx
const steps = [
  { target: "#menu-button", title: "Open the menu", content: "Go on, click it.", advanceOn: "click" },
  {
    target: "#export",
    title: "Export",
    content: "CSV or PDF.",
    before: () => setMenuOpen(true),
    after: () => setMenuOpen(false),
  },
  { target: "#admin", title: "Admin", content: "Only some people see this.", optional: true },
];
```

A click past the target shakes the card of a step like that, so the user sees that something is expected.

For typing, one letter is rarely enough. Give `advanceOn` a condition, and put the cursor in the field with `focus`:

```tsx
{
  target: "#company",
  title: "Name your company",
  content: "It is shown on every invoice.",
  focus: true,
  advanceOn: { event: "input", when: (e) => e.target.value.length > 2 },
}
```

To keep the Next button but not let people past an empty form, use `require`. The step stays until it returns `true`, and a string is shown in the card:

```tsx
{
  target: "#company",
  title: "Name your company",
  content: "It is shown on every invoice.",
  require: () => form.company !== "" || "Fill in a name first",
}
```

Add `closable: false` if closing the tour should not be a way out either. For anything else that has to happen first, call `next()` from your own code when it did, and `nudge("Almost there")` to shake the card with a message.

A menu, list or dialog that opens during a step is lit as well, so it can be used. This goes by `role` and `aria-controls`, which most component libraries set. For one that has neither, list its selector in `also`. It does not have to be on the page yet.

`before` may return a promise, and the light stays put until it resolves. `after` runs whenever the step is left: forwards, backwards or because the tour closed.

A step whose target is gone is easy to overlook, so let the provider tell you:

```tsx
<TourProvider steps={steps} onMissing={({ tour, index, target }) => report(`${tour} ${index}: ${target}`)}>
```

It is also called when a target goes away while its step is open. `lost` is `true` then.

## Without the dark

`dim: false` leaves the page as it is. The target gets a ring in your accent colour, and everything on the page can be clicked, scrolled and typed in. Good for a tip that should not stop anyone.

```tsx
{ target: "#filters", title: "New filters", content: "Try one, the list follows.", dim: false }
```

It works on a step, a tour or the provider. When only some steps have it, the dark fades in and out between them.

## Different paths

Ask a question, and go on with the steps that fit the answer.

```tsx
const steps = [
  {
    target: "#home",
    title: "What do you do?",
    content: "So we show you the right things.",
    choices: [
      { label: "I send parcels", to: "send" },
      { label: "I receive them", to: "receive" },
    ],
  },
  { id: "send", target: "#create", title: "New shipment", content: "Start here.", next: "end" },
  { id: "receive", target: "#inbox", title: "Incoming", content: "Arrivals show up here." },
  { target: "#team", title: "Your team", content: "Invite someone.", when: () => user.isAdmin },
  { id: "end", title: "That's it", content: "The Help button brings this back." },
];
```

`next` can also be a function, which is asked when the user moves on, or `false` to finish the tour there. Back returns to the step the user came from. When a tour branches, the card shows no progress unless you set `progress`.

## More than one tour

Give them names. `useTour(name)` controls that tour, and `useTour()` follows whichever is running.

```tsx
const tours = {
  welcome: [{ target: "#create", title: "Start here", content: "Add your first shipment." }],
  billing: [{ target: "#invoices", title: "Invoices", content: "One per month." }],
};

<TourProvider tours={tours} autoStart="welcome" remember>

const { start, seen } = useTour("billing");
```

If another tour is open, the light travels straight on to the new one.

A tour can have settings of its own. They win over the ones on the provider.

```tsx
const tours = {
  welcome: [{ target: "#create", title: "Start here", content: "Add your first shipment." }],
  billing: {
    steps: [{ target: "#invoices", title: "Invoices", content: "One per month." }],
    outside: "close",
    padding: 2,
  },
};
```

This works for `closable`, `dim`, `outside`, `keyboard`, `progress`, `padding`, `radius`, `width`, `wait`, `scroll`, `scrollOffset`, `motion`, `effect`, `autoPlay`, `camera` and `celebrate`.

## Showing a tour once

With `remember`, a finished or skipped tour does not start by itself again, and a reload goes on with the step that was open. That includes full page loads, so it also works on sites without client side routing.

`remember` uses the browser's storage. Pass a string to choose the key, for example one per user. To keep it in your own database, pass an object:

```tsx
<TourProvider
  tours={tours}
  autoStart
  remember={{
    load: () => fetch("/api/tours").then((r) => r.json()),
    save: (progress) => fetch("/api/tours", { method: "PUT", body: JSON.stringify(progress) }),
  }}
>
```

`load` returns what `save` was last given, or nothing for a new user. If it fails, no tour starts by itself and nothing is saved.

With `resume={false}` a tour that was left half way does not open by itself. The step is still remembered, and `start` goes on with it. Closing the tour keeps the step too, while finishing or skipping it begins again from the top.

To show a changed tour to everyone again, give it a new name.

## A single highlight

For pointing at something once, such as after a search or from a help page.

```tsx
const { highlight } = useTour();

highlight({ target: "#export", title: "It moved here", content: "Export is part of the menu now." });
```

It takes everything a step takes. Calling it again sends the light on to the next thing. A highlight is not remembered, `onEnd` reports it as `"highlight"`, and a tour that is open gets closed.

## Hints

For things that do not need a tour. A dot pulses on the corner of the target, and opens a single card with the light growing out of it. Once closed, the dot is gone.

```tsx
const hints = {
  export: { target: "#export", title: "New: PDF export", content: "Next to CSV." },
};

<TourProvider steps={steps} hints={hints} remember>
```

Hints share their names with tours, so `useTour("export")` works for them too.

## Checklist

Lists tours and ticks off the ones that were finished. Each row starts its tour.

```tsx
<TourChecklist
  title="Getting started"
  items={[
    { tour: "welcome", label: "Look around" },
    { tour: "billing", label: "Find your invoices" },
  ]}
/>
```

Pass `done` on an item to decide for yourself when it is ticked.

## Motion and effects

```tsx
<TourProvider steps={steps} motion="bouncy" effect="beam" celebrate>
```

`motion` is `"smooth"` (default), `"snappy"`, `"bouncy"` or `"gentle"`. For something in between pass `{ pace: 1.3, bounce: 0.1 }`. A `pace` of 2 is twice as fast, and `bounce` is added to the normal amount.

`effect="beam"` draws the light coming down from above the page. `--fs-beam` is its colour. `effect="pulse"` sends rings out from the target. `celebrate` throws confetti when a tour is finished, not when it is skipped.

On pages with `dir="rtl"` everything is mirrored, including the arrow keys and the swipe.

With reduced motion turned on in the system, the light jumps straight to its target and there are no rings or confetti.

## Camera

```tsx
<TourProvider steps={steps} camera>
```

The page zooms in on what is lit, flies to the next step and is out of focus around the light. It is your real page the whole time, so everything in it still works. A step with `camera: false` shows the whole page.

Menus and native `<dialog>` elements are shown at their normal size. On very full pages, and on devices that cannot keep up, the camera leaves out the tilt and then the blur.

## A tour that plays itself

`play` starts a tour like `start` does, but a hand goes through it by itself. It really clicks and types. As soon as the user moves the mouse, taps or presses a key, the hand is gone and the tour goes on from there as usual.

```tsx
const steps = [
  { target: "#new", title: "One button", content: "Everything starts here.", advanceOn: "click" },
  { target: "#city", title: "Where to?", content: "Type a city.", advanceOn: "change", act: { type: "Lisbon" } },
  { target: "#way", title: "Pick a way", content: "The price follows.", advanceOn: "click", act: { on: "[data-way=sea]" } },
  { target: "#list", title: "There it is", content: "On the list a moment later." },
];

const { play, playing } = useTour();
<button onClick={play}>Show me</button>
```

`act` is what the hand does on a step: `"click"`, `{ type }` to type into the target or pull a slider to that value, `{ on }` for something else to press or type into, or a list of these. Steps with `advanceOn: "click"` are clicked without it. On all others the hand waits until the card can be read, and presses Next.

Since the clicks are real, so is what they do. Play it on demo data, or leave out the step that sends the invoice. A browser does not open file pickers or its own date pickers for a click like this.

`playing` is true while the hand is there. Calling `play` again during the tour brings it back. With reduced motion turned on in the system, `play` is the same as `start` and there is no camera.

## Styling

Override the variables on `:root`: `--fs-dim`, `--fs-bg`, `--fs-text`, `--fs-muted`, `--fs-accent`, `--fs-on-accent`, `--fs-radius`, `--fs-font`. `--fs-hint-z` is the `z-index` of the dots, 40 by default.

The dark theme turns on inside `.dark`, `data-theme="dark"` or `data-fs-theme="dark"`, and with the dark modes of MUI, Mantine and Bootstrap. To follow the system instead, put `data-fs-theme="auto"` on `<html>`. Your own variables win over both themes.

## Devtools

A panel for while you are writing a tour. It lists the steps and marks the ones whose target is missing or hidden, opens any of them with a click, and slows the motion down. "Pick an element" turns a click on the page into a step with a selector that finds only that element.

```ts
if (import.meta.env.DEV) {
  import("followspot/devtools").then(({ mountDevtools }) => mountDevtools());
}
```

In Next.js put it in a `useEffect` and check `process.env.NODE_ENV === "development"`. Without a framework, pass the tour: `mountDevtools(tour)`.

## Steps

| Field | |
| --- | --- |
| `title`, `content` | Text or JSX. |
| `target` | CSS selector, element, React ref, or a function that returns an element. Without one the card is centred. `"my-menu >>> button"` looks inside the shadow root of `my-menu`. |
| `also` | More targets to light in the same step. The light splits to reach them and joins up again afterwards. |
| `beside` | The card goes next to this instead of `target`, for when it would cover something the user needs to see. |
| `side`, `align` | `"bottom"`, `"top"`, `"right"` or `"left"`, and `"start"`, `"center"` or `"end"`. Another side is used if the card does not fit. |
| `padding`, `radius` | Shape of the light. By default 8px around the target, with the target's own corners. `padding` can differ per side: `{ top: 20, left: 0 }`. |
| `width` | Width of the card in pixels, for example to fit a picture. Default 328. |
| `route` | Page the target is on. |
| `id` | Name to reach the step by, from `next`, `choices`, `goTo` or `start`. |
| `next` | Id or index of the step to go to after this one, `false` to finish, or a function that returns one of these. |
| `when` | Function. The step is left out while it returns `false`. |
| `choices` | Buttons instead of Next, as `{ label, to, onChoose }`. Without `to` the tour moves on as usual. |
| `advanceOn` | DOM event on the target that moves the tour on, or `{ event, when }` to look at the event first. Hides the Next button. |
| `require` | Function. The tour does not go on unless it returns `true`. A string is shown in the card. |
| `focus` | `true` puts the cursor in the target, or in the first field inside it. |
| `cursor` | `true` shows a pointer that goes to the target and clicks it, as a demonstration. Goes well with `advanceOn`. |
| `act` | What the hand does on this step. See [A tour that plays itself](#a-tour-that-plays-itself). |
| `camera` | `false` shows the whole page during this step, in a tour with `camera`. |
| `interactive` | `false` blocks clicks on the lit element. |
| `dim` | `false` keeps the page bright and usable. See [Without the dark](#without-the-dark). |
| `before`, `after` | See [Letting the user do it](#letting-the-user-do-it). |
| `optional` | Skip the step if its target is missing. Several in a row share one wait. |
| `scroll` | `false` leaves the page where it is, even if the target is out of view. |
| `scrollOffset` | Space to keep above and below the target when scrolling to it. Default 96. |
| `closable` | `false` takes away the close button, Skip and Escape while this step is open. |
| `wait` | Milliseconds to wait for this target. Default 500 for an optional step. |

## Provider props

| Prop | |
| --- | --- |
| `steps` | The steps of a single tour. |
| `tours` | Several tours by name, as steps or as `{ steps, ...settings }`. |
| `hints` | Single steps by name, shown as dots. |
| `autoStart` | `true` for the first tour, or a name. Waits until the tour has steps and the user is on the page of the first one. |
| `remember` | `true`, a storage key, or `{ load, save }`. |
| `resume` | `false` lets a tour that was left half way wait for `start`. |
| `navigate` | Called with a step's `route` when it is on another page. |
| `basePath` | Part of the address that your routes leave out, such as `basePath` in Next.js. |
| `onEnd` | Gets `{ tour, completed, index, reason }`. The reason is `"done"`, `"skip"`, `"close"`, `"escape"` or `"outside"`. Calling `start` in here moves on to another tour. |
| `onStepChange` | Gets `{ tour, index, previous }`. |
| `onMissing` | Gets `{ tour, index, target, lost }` when a target did not appear in time, also for `optional` steps, or when it went away during its step. |
| `closable` | `false` removes the close button, Skip and Escape. |
| `outside` | What a click on the dark area does: `"ignore"` (default), `"close"` or `"next"`. |
| `keyboard` | `false` turns off the arrow keys and Escape. |
| `progress` | `"dots"`, `"text"` or `"none"`. Dots by default, text above eight steps. |
| `labels` | `{ next, back, done, skip, close, progress, hint, ticked, open }`. `progress` is a function: `(current, total) => string`. The last three are for screen readers. |
| `motion`, `effect`, `celebrate` | See [Motion and effects](#motion-and-effects). |
| `camera` | Zooms in on what is lit. See [Camera](#camera). |
| `autoPlay` | Milliseconds per step. Moves on by itself, waits while the mouse is on the card, and stops for good once the user presses a key or touches the card. The last step stays open. |
| `dim`, `padding`, `radius`, `width`, `scroll`, `scrollOffset` | Defaults for every step. |
| `wait` | Milliseconds to wait for a missing target. Default 3000. |
| `card` | Your own component for the whole card. Gets `step` and everything from `useTour()`. |

## useTour

`useTour()` returns `start`, `play`, `next`, `prev`, `goTo`, `nudge`, `skip`, `end`, `forget`, `highlight`, `active`, `tour`, `index`, `total`, `isFirst`, `isLast`, `playing` and `seen`. `start(element, step)` can begin at any step, by index or `id`. `seen` is how the tour ended, and stays `"done"` once it was finished. `forget` clears it.
