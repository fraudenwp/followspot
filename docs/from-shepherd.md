# Moving from Shepherd.js

The names below are from Shepherd 16.

## The licence

Shepherd is under the AGPL, and a company that uses it in a product needs [a commercial licence](https://docs.shepherdjs.dev/guides/license/). followspot is MIT, for any kind of project.

## A tour

In Shepherd every step brings its own buttons. Here the card has them already, along with the arrow keys, progress dots and a close button.

```js
// Before
import Shepherd from "shepherd.js";
import "shepherd.js/dist/css/shepherd.css";

const tour = new Shepherd.Tour({
  useModalOverlay: true,
  defaultStepOptions: { cancelIcon: { enabled: true }, scrollTo: true },
});

tour.addStep({
  id: "create",
  title: "Start here",
  text: "Add your first shipment.",
  attachTo: { element: "#create", on: "bottom" },
  buttons: [
    { text: "Back", action: "back", secondary: true },
    { text: "Next", action: "next" },
  ],
});

tour.start();
```

```js
// After
import { createTour } from "followspot/core";
import "followspot/styles.css";

const tour = createTour({
  steps: [{ id: "create", target: "#create", side: "bottom", title: "Start here", content: "Add your first shipment." }],
});

tour.start();
```

Pass the button that was clicked, `tour.start(button)`, and the light grows out of it. In [React](https://fraudenwp.github.io/followspot/docs/#getting-started), [Vue](https://fraudenwp.github.io/followspot/docs/#vue) and [Svelte](https://fraudenwp.github.io/followspot/docs/#svelte) the text can be a component.

`title` and `content` are plain text in `followspot/core`, while Shepherd reads them as HTML. For links, pictures or bold text pass a `render` function, or use one of the framework versions.

## Steps

| Shepherd | followspot |
| --- | --- |
| `text` | `content` |
| `attachTo: { element, on: "bottom-start" }` | `target`, `side: "bottom"`, `align: "start"` |
| `advanceOn: { selector, event }` | `advanceOn: "click"`. It listens on the target, and can have a condition: `{ event, when }`. |
| `beforeShowPromise` | `before` |
| `when: { hide }` | `after` |
| `showOn` | `when` |
| `extraHighlights` | `also` |
| `canClickTarget: false` | `interactive: false` |
| `modalOverlayOpeningPadding`, `modalOverlayOpeningRadius` | `padding`, `radius`. By default the light follows the corners of the target. |
| `scrollTo` | On by default. `scroll: false` turns it off. |
| `waitForElement` | `wait`. Three seconds by default. |
| `skipMissingElement` | `optional: true` |
| `buttons` with an `action` of their own | `choices: [{ label, to, onChoose }]` |
| A button that is `disabled` until something is done | `require`, a function that returns `true` or a message |
| `cancelIcon` | On by default. `closable: false` takes it away. |
| `classes`, `arrow` | [CSS variables](https://fraudenwp.github.io/followspot/docs/#styling). There is no arrow, since the light shows what the card is about. |

## The tour itself

| Shepherd | followspot |
| --- | --- |
| `useModalOverlay` | On by default. `dim: false` leaves the page bright and usable. |
| `exitOnEsc`, `keyboardNavigation` | `keyboard` |
| `tour.next()`, `tour.back()` | `tour.next()`, `tour.prev()` |
| `tour.show("id")` | `tour.goTo("id")` |
| `tour.cancel()`, `tour.complete()` | `tour.end()`, `tour.skip()`. The tour counts as completed when the user gets to the end. |
| `tour.isActive()`, `tour.getCurrentStep()` | `tour.state.active`, `tour.state.index` |
| `tour.on("complete")`, `tour.on("cancel")` | `onEnd: ({ completed, reason }) => …` |
| `tour.on("show")` | `onStepChange: ({ index, previous }) => …` |
| `tour.addStep()` later on | Give `steps` as a getter: `get steps() { return list; }` |
| `confirmCancel` | Not there. |

## What you can delete

- Buttons, unless they do something special.
- Code that shows a tour only once. Use `remember: true` and `tour.autoStart()`.
- Code that goes on with the tour on the next page. Give the steps a `route`, see [Tours across pages](https://fraudenwp.github.io/followspot/docs/#tours-across-pages).
