# Changelog

## Unreleased

- The docs have pages of their own for [Next.js](https://followspot.omeryahyadiri.com/docs/nextjs/), [Vue](https://followspot.omeryahyadiri.com/docs/vue/) and [Svelte](https://followspot.omeryahyadiri.com/docs/svelte/).

## 0.14.5

- While the light splits for `also`, and wherever lights overlap, they share one outline. Their rings used to cross each other for a few frames, with a flash in the first one.

## 0.14.4

- With `camera`, the light no longer lands beside its target on pages that do not scroll, in browsers whose scrollbars take up space.

## 0.14.3

- Pressing Next again while missing `optional` steps are skipped no longer starts the search over.
- Several missing `optional` steps in a row share one wait. Nine of them took five seconds before.
- The text of a step without a title no longer runs under the close button.

## 0.14.2

- The docs come with the package, in `node_modules/followspot/docs`.
- A [comparison](https://followspot.omeryahyadiri.com/docs/comparison/) with React Joyride, Shepherd.js, driver.js and Intro.js.
- The site can be read without JavaScript, and has an [llms.txt](https://followspot.omeryahyadiri.com/llms.txt) for coding agents.

## 0.14.1

- The hand no longer jumps towards the corner of the screen while it presses or drags.
- The site has moved to [followspot.omeryahyadiri.com](https://followspot.omeryahyadiri.com/).

## 0.14.0

- Tours can play themselves. `play()` starts a hand that presses your buttons, fills in your fields and drags your sliders. The first move of the mouse, key or touch gives the tour to the user, and `play()` hands it back.
- `act` says what the hand does on a step: `"click"`, `{ type: "Hello" }`, or a list of them. Steps with `advanceOn: "click"` need nothing extra.
- `camera` films the page: it zooms in on what is lit, flies to the next step and blurs what is behind. `camera: false` on a step keeps the page still.
- `playing` in the tour state, `useTour()` and the Svelte store.
- With reduced motion there is no camera, and `play()` is a normal start.

## 0.13.0

- `dim: false` leaves the page bright and usable during a step, a tour or all of them.
- `beside` puts the card next to another element than the one that is lit.
- `padding` can differ per side.
- Selectors reach into shadow roots with `>>>`, and the tour moves in with dialogs of web components.
- `onMissing` is also called when a target goes away during its step, with `lost: true`.
- Guides for moving from [React Joyride](https://fraudenwp.github.io/followspot/docs/from-joyride/) and [Shepherd.js](https://fraudenwp.github.io/followspot/docs/from-shepherd/).

## 0.12.0

- A menu or dialog that opens during a step is lit too. Before, the dark covered it and nothing in it could be clicked.
- `advanceOn` takes a condition: `{ event: "input", when: (e) => e.target.value.length > 2 }`.
- `require` keeps a step open until something is done, and can say what in the card.
- `focus: true` puts the cursor in the target. Someone who is already typing there is no longer interrupted when the tour starts.
- `nudge(message)` shakes the card. A click past the target does the same on steps that wait for the user.
- The light covers only the visible part of a target that is cut off by a scrolling box.
- The light is in the right place on pages that use CSS `zoom`.
- `autoStart` waits for steps that are loaded later.

## 0.11.0

- The page no longer scrolls for a target in a sticky header or sidebar that is already in view.
- `scroll: false` keeps the page where it is, and `scrollOffset` sets the space above and below a target. Per step, per tour or for all.
- `onMissing` tells which target did not appear, also when an `optional` step is left out.
- A tour can have settings of its own: `tours={{ billing: { steps, outside: "close" } }}`.
- `resume={false}` remembers the open step, but waits for the user to go on with it.
- `closable: false` works on a single step.
- `isFirst` and `isLast` for cards of your own and from `useTour()`.
- The dark theme also follows MUI, Mantine and Bootstrap.
- `--fs-font` sets the font.

## 0.10.0

- Svelte: `followspot/svelte` has a tour that is also a store. Text or components for the title, the content and the whole card.
- `destroy` can be called on a server.
- The documentation has moved to its own page, https://fraudenwp.github.io/followspot/docs/.

## 0.9.0

- `highlight(step)` lights a single thing with a card of its own, outside of any tour.
- Pages that read from right to left: the card is mirrored, and the arrow keys, the swipe and the motion follow.

## 0.8.0

- `followspot/devtools`: a panel that shows which steps have lost their target, jumps to any step, and makes a new one from a click on the page.
- A target that is not a valid selector no longer stops the tour. It is treated like one that is missing.

## 0.7.0

- Vue: `followspot/vue` has the same provider, `useTour` and checklist.
- React is an optional peer dependency now, so Vue projects do not get it installed.

## 0.6.0

- `choices`: buttons in the card that lead to different steps.
- `id`, `next` and `when` on steps, for tours that branch or leave things out.
- `goTo` and `start` take the `id` of a step.
- Back returns to the step the user came from, which after `goTo` is not always the one before it.
- The card can be swiped on touch screens.
- `autoPlay` moves on by itself until the user takes over.

## 0.5.0

- Dark theme, picked up from `.dark` or `data-theme="dark"`, or from the system with `data-fs-theme="auto"`.
- `motion`: `"smooth"`, `"snappy"`, `"bouncy"`, `"gentle"`, or your own `{ pace, bounce }`.
- `effect`: `"beam"` or `"pulse"`.
- `celebrate` throws confetti at the end of a tour.
- `width` for the card, per step or for all of them.

## 0.4.0

- `also` lights several elements in one step. The light splits and joins up again.
- `cursor` shows a pointer that demonstrates the click.
- `hints`: pulsing dots that open a single card.
- `TourChecklist`: a list of tours that ticks itself off.
- Targets inside modal dialogs and popovers work.
- The CSS variables now live on `:root`. Overrides on `.fs-root` still work for the tour itself, but not for hints and the checklist.

## 0.3.0

- `tours`: several tours by name, with `useTour(name)`.
- `remember`: finished tours stay away and a reload goes on with the open step. Uses the browser or your own store.
- `autoStart` and `basePath`.
- `onEnd` and `onStepChange` also get the name of the tour.

## 0.2.0

- `skip()`, a Skip button on the first step and a close button in the card.
- `onEnd` gets a `reason`. New `onStepChange`.
- Steps: `advanceOn`, `before`, `after`, `optional`, `interactive`, `align`, `padding`, `radius`, `wait`.
- `target` can be an element, a React ref or a function.
- Tour: `closable`, `outside`, `progress`, `keyboard`, `padding`, `radius`.
- Scrolls sideways as well.
- Tab stays between the card and the lit element.

## 0.1.0

First release.
