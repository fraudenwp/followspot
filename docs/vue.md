# Product tours in Vue

followspot has its own Vue package entry, `followspot/vue`, with a `TourProvider` component and a `useTour` composable. It needs Vue 3.3 or newer and brings no other dependencies.

## Install

```sh
npm install followspot
```

## The provider

Put it around your app, above the router view, so it stays mounted while pages change.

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

A step with a `route` opens that page first. The light waits until the target is there.

## A button that starts it

```vue
<script setup>
import { useTour } from "followspot/vue";

const { start, active } = useTour();
</script>

<template>
  <button @click="start">Take the tour</button>
</template>
```

Import `Help.vue` anywhere inside the provider. With `play` instead of `start`, a hand goes through the tour by itself and [clicks and types](https://followspot.omeryahyadiri.com/docs/#a-tour-that-plays-itself) on your real page.

## What differs from React

The [guide](https://followspot.omeryahyadiri.com/docs/) shows React, and everything in it works the same way from `followspot/vue`, except for this:

- `active`, `index`, `total`, `isFirst`, `isLast`, `tour` and `seen` are refs.
- `title` and `content` are text or a render function: `content: () => h("b", "Monday")`.
- For a card of your own use the `card` slot: `<template #card="{ step, next, prev }">`.
- `onEnd`, `onStepChange` and `onMissing` are also available as `@end`, `@step-change` and `@missing`.

## A card of your own

```vue
<TourProvider :steps="steps">
  <Help />
  <template #card="{ step, isLast, next, skip }">
    <h3>{{ step.title }}</h3>
    <p>{{ step.content }}</p>
    <button @click="skip">Enough</button>
    <button @click="next">{{ isLast ? "Finish" : "Go on" }}</button>
  </template>
</TourProvider>
```

## A checklist

```vue
<script setup>
import { TourChecklist } from "followspot/vue";
</script>

<template>
  <TourChecklist title="Getting started" :items="[{ tour: 'welcome', label: 'Look around' }]" />
</template>
```

This one starts a tour named `welcome`, from the [`tours`](https://followspot.omeryahyadiri.com/docs/#more-than-one-tour) of the provider, and ticks it off once it was finished.

There is a working app in [examples/vue](https://github.com/fraudenwp/followspot/tree/main/examples/vue).
