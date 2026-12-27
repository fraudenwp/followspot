# followspot

Product tours that move well. A followspot is the stage light that tracks a performer, and that is what this does: one light travels from element to element, changes shape on the way, and scrolls the page with it.

Early prototype. Not on npm yet, and the API will change.

```ts
import { createTour } from "./src/tour.ts";
import "./src/styles.css";

const tour = createTour({
  steps: [
    { target: "#create", title: "Start here", content: "Add your first shipment." },
    { target: "#reports", title: "Weekly reports", content: "Sent every Monday." },
  ],
});

button.onclick = () => tour.start(button);
```

Passing the button to `start` makes the tour grow out of it and return to it at the end. Arrow keys move between steps, Escape closes.

If a target is not on the page yet, the light stays where it is and moves once the element appears. After three seconds (`wait` in the options) the step shows as a centred card instead.

## Running it

```
pnpm install
pnpm dev
```

The playground runs the same tour with followspot, driver.js and modern-tour, so you can compare them on one page.

`pnpm test` runs the spring tests. `pnpm test:e2e` checks the motion in Chromium, Firefox and WebKit, plus two phone sizes. It needs `pnpm exec playwright install` once.

## Still to do

- React component and hook, with Next.js support
- Tours across pages
- Checks on real phones

## License

MIT
