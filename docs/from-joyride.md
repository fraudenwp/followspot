# Moving from React Joyride

The names below are from Joyride 3. Where version 2 used another one, it is in brackets.

## The provider

Joyride is a component you render next to the page and drive with `run` and `onEvent`. followspot is a provider around the page, and anything inside it can start the tour.

```tsx
// Before
import { Joyride, STATUS } from "react-joyride";

const [run, setRun] = useState(false);

<button onClick={() => setRun(true)}>Take the tour</button>
<Joyride
  continuous
  run={run}
  steps={steps}
  options={{ showProgress: true, buttons: ["back", "close", "primary", "skip"] }}
  onEvent={({ status }) => {
    if (status === STATUS.FINISHED || status === STATUS.SKIPPED) setRun(false);
  }}
/>
```

```tsx
// After
import { TourProvider, useTour } from "followspot";
import "followspot/styles.css";

function Help() {
  const { start } = useTour();
  return <button onClick={start}>Take the tour</button>;
}

<TourProvider steps={steps} onEnd={({ completed }) => track("tour", { completed })}>
  <Help />
  <App />
</TourProvider>
```

There is no `run` or `stepIndex` to keep in state. The provider knows which step is open, and `useTour()` gives you `active`, `index`, `next`, `prev`, `goTo` and `end`.

`title`, `content` and `target` stay as they are, so most steps can be copied over.

## Steps

| Joyride | followspot |
| --- | --- |
| `target: "body"`, `placement: "center"` | Leave out `target`. |
| `placement: "bottom-start"` | `side: "bottom"`, `align: "start"` |
| `spotlightTarget` | The other way round: `target` is what is lit, and `beside` is what the card goes next to. |
| `spotlightPadding`, `spotlightRadius` | `padding`, `radius`. By default the light follows the corners of the target. |
| `blockTargetInteraction` | `interactive: false` |
| `hideOverlay` (`disableOverlay`) | `dim: false`. The page can be used too. |
| `skipScroll` (`disableScrolling`) | `scroll: false` |
| `scrollOffset` | The same name. |
| `before`, `after` | The same names. `after` gets no arguments. |
| `targetWaitTimeout` | `wait` |
| `width` | The same name, as a number. |
| `isFixed` | Not needed. Fixed and sticky targets are noticed. |
| `skipBeacon` (`disableBeacon`) | Not needed. A tour has no beacons. For a dot that waits on the page, see [Hints](https://fraudenwp.github.io/followspot/docs/#hints). |

When a target is missing, Joyride goes on to the next step. followspot waits three seconds and then shows the card in the middle of the screen. Set `optional: true` on steps that should be left out instead.

## Props

| Joyride | followspot |
| --- | --- |
| `continuous` | Always on. |
| `run` | `start()` and `end()` from `useTour()`, or `autoStart`. |
| `stepIndex` | `goTo()`. To change something on the page before a step, use `before` on that step. |
| `initialStepIndex` | `start(element, index)` |
| `onEvent` (`callback`) | `onStepChange`, `onEnd` and `onMissing`. |
| `showProgress` | On by default. `progress` is `"dots"`, `"text"` or `"none"`. |
| `buttons` | Back, Next, Skip and the close button are there by default. `closable: false` takes away the last two. |
| `overlayClickAction` (`disableOverlayClose`) | `outside`: `"ignore"` (default), `"close"` or `"next"`. |
| `dismissKeyAction` (`disableCloseOnEsc`) | Escape ends the tour. `keyboard={false}` turns off all keys. |
| `locale` | `labels`: `{ next, back, done, skip, close }` |
| `styles`, `primaryColor`, `overlayColor` | [CSS variables](https://fraudenwp.github.io/followspot/docs/#styling) |
| `zIndex` | Not needed. The tour is in the browser's top layer. |
| `tooltipComponent` | `card`. It gets `step`, `next`, `prev`, `isLast` and so on, and you attach them to your own buttons. |

A `data` field is not needed. Put any extra fields on the step, and read them from `step` in your card.

## What you can delete

- The code that keeps `stepIndex` and moves the user to another route. Give the step a `route` and pass `navigate`, see [Tours across pages](https://fraudenwp.github.io/followspot/docs/#tours-across-pages).
- The `localStorage` flag that says the tour was seen. That is what `remember` is for.
- Timeouts that wait for a menu or a page to load. The light stays where it is until the target is there.
