# followspot

[![The camera flies over a lighting desk while a hand pulls a fader, types a cue, adds it to the list and presses GO. The page changes colour on the way, and the tour ends in confetti](.github/demo.gif)](https://followspot.omeryahyadiri.com/)

**[Try the demo](https://followspot.omeryahyadiri.com/)** or **[read the guide](https://followspot.omeryahyadiri.com/docs/)**

Product tours that play themselves. A camera flies through your real page while a hand clicks and types, and as soon as the user touches the mouse the tour is theirs. A followspot is the stage light that tracks a performer: one light travels from element to element, changes shape on the way, and scrolls the page with it.

For React 18 and up, Next.js, Vue 3, Svelte 5 and plain JavaScript. No runtime dependencies.

```
npm install followspot
pnpm add followspot
yarn add followspot
bun add followspot
```

This is an early version, so the API may still change before 1.0.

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

For [Vue](https://followspot.omeryahyadiri.com/docs/vue/) import from `followspot/vue`, for [Svelte](https://followspot.omeryahyadiri.com/docs/svelte/) from `followspot/svelte`, and [without a framework](https://followspot.omeryahyadiri.com/docs/#without-a-framework) from `followspot/core`.

## What it does

- [Plays itself](https://followspot.omeryahyadiri.com/docs/#a-tour-that-plays-itself): a hand presses your real buttons and fills in your real fields, until the user takes over.
- [Films the page](https://followspot.omeryahyadiri.com/docs/#camera): the camera zooms in on what is lit and flies to the next step.
- [Goes from page to page](https://followspot.omeryahyadiri.com/docs/#tours-across-pages) with your router, and waits for things that load late.
- [Lets the user do the step](https://followspot.omeryahyadiri.com/docs/#letting-the-user-do-it): a click on the real button moves the tour on, and a menu that opens gets lit too.
- [Asks a question](https://followspot.omeryahyadiri.com/docs/#different-paths) and takes a different path for each answer.
- [Remembers who has seen what](https://followspot.omeryahyadiri.com/docs/#showing-a-tour-once), in the browser or in your own database, and goes on after a reload.
- Has [hints](https://followspot.omeryahyadiri.com/docs/#hints), a [checklist](https://followspot.omeryahyadiri.com/docs/#checklist) and a [single highlight](https://followspot.omeryahyadiri.com/docs/#a-single-highlight) for when a tour is too much.
- Lights several things at once, comes down as a [beam, or ends in confetti](https://followspot.omeryahyadiri.com/docs/#motion-and-effects).
- Follows your [colours and dark theme](https://followspot.omeryahyadiri.com/docs/#styling), or draws a card you made yourself.
- Works with the keyboard, screen readers, reduced motion, touch and right-to-left pages.
- Can [leave the page bright](https://followspot.omeryahyadiri.com/docs/#without-the-dark) and usable, for tips that should not stop anyone.
- Comes with [devtools](https://followspot.omeryahyadiri.com/docs/#devtools) that find steps whose target is gone.

All options are in the [guide](https://followspot.omeryahyadiri.com/docs/). There are also pages on moving from [React Joyride](https://followspot.omeryahyadiri.com/docs/from-joyride/) and [Shepherd.js](https://followspot.omeryahyadiri.com/docs/from-shepherd/), and an honest [comparison](https://followspot.omeryahyadiri.com/docs/comparison/) with both of them, driver.js and Intro.js.

The docs also come with the package, in `node_modules/followspot/docs`, and there is an [llms.txt](https://followspot.omeryahyadiri.com/llms.txt) for coding agents.

## Development

```
pnpm install
pnpm dev
```

The playground runs the same tour with followspot, driver.js and modern-tour, so you can compare them on one page.

`pnpm test` runs the spring tests. For the browser tests run `pnpm exec playwright install` once, then `pnpm build:examples` and `pnpm test:e2e`.

The website is in `site`. Start it with `pnpm build` and `pnpm --filter site dev`.

The guides are written in `docs` and built into the website.

## License

MIT
