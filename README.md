# followspot

[![A light moves from a headline to a round button, a fader and a list row while the page scrolls](.github/demo.gif)](https://fraudenwp.github.io/followspot/)

**[Try the demo](https://fraudenwp.github.io/followspot/)**

Product tours that move well. A followspot is the stage light that tracks a performer, and that is what this does: one light travels from element to element, changes shape on the way, and scrolls the page with it.

For React 18 and up, including Next.js and Vite. No runtime dependencies.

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

With `onClick={start}` the tour grows out of the button and returns to it at the end. Arrow keys move between steps, Escape closes.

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

For React Router, pass the function from `useNavigate`. Working apps are in `examples/next` and `examples/vite`.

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

`before` may return a promise, and the light stays put until it resolves. `after` runs whenever the step is left: forwards, backwards or because the tour closed.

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

To show a changed tour to everyone again, give it a new name.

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

With reduced motion turned on in the system, the light jumps straight to its target and there are no rings or confetti.

## Steps

| Field | |
| --- | --- |
| `title`, `content` | Text or JSX. |
| `target` | CSS selector, element, React ref, or a function that returns an element. Without one the card is centred. |
| `also` | More targets to light in the same step. The light splits to reach them and joins up again afterwards. |
| `side`, `align` | `"bottom"`, `"top"`, `"right"` or `"left"`, and `"start"`, `"center"` or `"end"`. Another side is used if the card does not fit. |
| `padding`, `radius` | Shape of the light. By default 8px around the target, with the target's own corners. |
| `width` | Width of the card in pixels, for example to fit a picture. Default 328. |
| `route` | Page the target is on. |
| `advanceOn` | DOM event on the target that moves the tour on. Hides the Next button. |
| `cursor` | `true` shows a pointer that goes to the target and clicks it, as a demonstration. Goes well with `advanceOn`. |
| `interactive` | `false` blocks clicks on the lit element. |
| `before`, `after` | See above. |
| `optional` | Skip the step if its target is missing. |
| `wait` | Milliseconds to wait for this target. Default 500 for an optional step. |

## Provider props

| Prop | |
| --- | --- |
| `steps` | The steps of a single tour. |
| `tours` | Several tours by name. |
| `hints` | Single steps by name, shown as dots. |
| `autoStart` | `true` for the first tour, or a name. Waits until the user is on the page of the first step. |
| `remember` | `true`, a storage key, or `{ load, save }`. |
| `navigate` | Called with a step's `route` when it is on another page. |
| `basePath` | Part of the address that your routes leave out, such as `basePath` in Next.js. |
| `onEnd` | Gets `{ tour, completed, index, reason }`. The reason is `"done"`, `"skip"`, `"close"`, `"escape"` or `"outside"`. Calling `start` in here moves on to another tour. |
| `onStepChange` | Gets `{ tour, index, previous }`. |
| `closable` | `false` removes the close button, Skip and Escape. |
| `outside` | What a click on the dark area does: `"ignore"` (default), `"close"` or `"next"`. |
| `keyboard` | `false` turns off the arrow keys and Escape. |
| `progress` | `"dots"`, `"text"` or `"none"`. Dots by default, text above eight steps. |
| `labels` | `{ next, back, done, skip, close, progress, hint, ticked, open }`. `progress` is a function: `(current, total) => string`. The last three are for screen readers. |
| `motion`, `effect`, `celebrate` | See [Motion and effects](#motion-and-effects). |
| `padding`, `radius`, `width` | Defaults for every step. |
| `wait` | Milliseconds to wait for a missing target. Default 3000. |
| `card` | Your own component for the whole card. Gets `step` and everything from `useTour()`. |

`useTour()` returns `start`, `next`, `prev`, `goTo`, `skip`, `end`, `forget`, `active`, `tour`, `index`, `total` and `seen`. `start(element, index)` can begin at any step. `seen` is how the tour ended, and stays `"done"` once it was finished. `forget` clears it.

## Styling

Override the variables on `:root`: `--fs-dim`, `--fs-bg`, `--fs-text`, `--fs-muted`, `--fs-accent`, `--fs-on-accent`, `--fs-radius`. `--fs-hint-z` is the `z-index` of the dots, 40 by default.

The dark theme turns on inside `.dark`, `data-theme="dark"` or `data-fs-theme="dark"`. To follow the system instead, put `data-fs-theme="auto"` on `<html>`. Your own variables win over both themes.

## Without React

`followspot/core` exports `createTour({ steps })` with the same options and plain text content. Call `tour.autoStart()` or `tour.resume()` when the page loads, and `tour.showHints()` for the dots.

## Development

```
pnpm install
pnpm dev
```

The playground runs the same tour with followspot, driver.js and modern-tour, so you can compare them on one page.

`pnpm test` runs the spring tests. For the browser tests run `pnpm exec playwright install` once, then `pnpm build:examples` and `pnpm test:e2e`.

The website is in `site`. Start it with `pnpm build` and `pnpm --filter site dev`.

## License

MIT
