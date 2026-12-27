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

## Steps

| Field | |
| --- | --- |
| `title`, `content` | Text or JSX. |
| `target` | CSS selector, element, React ref, or a function that returns an element. Without one the card is centred. |
| `side`, `align` | `"bottom"`, `"top"`, `"right"` or `"left"`, and `"start"`, `"center"` or `"end"`. Another side is used if the card does not fit. |
| `padding`, `radius` | Shape of the light. By default 8px around the target, with the target's own corners. |
| `route` | Page the target is on. |
| `advanceOn` | DOM event on the target that moves the tour on. Hides the Next button. |
| `interactive` | `false` blocks clicks on the lit element. |
| `before`, `after` | See above. |
| `optional` | Skip the step if its target is missing. |
| `wait` | Milliseconds to wait for this target. |

## Provider props

| Prop | |
| --- | --- |
| `steps` | See above. |
| `navigate` | Called with a step's `route` when it is on another page. |
| `onEnd` | Gets `{ completed, index, reason }`. The reason is `"done"`, `"skip"`, `"close"`, `"escape"` or `"outside"`. A good place to remember that the user has seen the tour. |
| `onStepChange` | Gets `{ index, previous }`. |
| `closable` | `false` removes the close button, Skip and Escape. |
| `outside` | What a click on the dark area does: `"ignore"` (default), `"close"` or `"next"`. |
| `keyboard` | `false` turns off the arrow keys and Escape. |
| `progress` | `"dots"`, `"text"` or `"none"`. Dots by default, text above eight steps. |
| `labels` | `{ next, back, done, skip, close, progress }`. `progress` is a function: `(current, total) => string`. |
| `padding`, `radius` | Defaults for every step. |
| `wait` | Milliseconds to wait for a missing target. Default 3000. |
| `card` | Your own component for the whole card. Gets `step` and everything from `useTour()`. |

`useTour()` returns `start`, `next`, `prev`, `goTo`, `skip`, `end`, `active`, `index` and `total`. `start(element, index)` can begin at any step.

## Styling

Override the variables on `.fs-root`: `--fs-dim`, `--fs-bg`, `--fs-text`, `--fs-muted`, `--fs-accent`, `--fs-on-accent`, `--fs-radius`.

## Without React

`followspot/core` exports `createTour({ steps })` with the same options and plain text content.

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
