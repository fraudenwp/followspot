# Compared with other libraries

followspot next to React Joyride, Shepherd.js, driver.js and Intro.js. I wrote followspot, so read this with that in mind. The facts come from the published packages, checked in December 2026. If something is out of date, [open an issue](https://github.com/fraudenwp/followspot/issues).

## In short

- Pick **followspot** if the tour should look like part of the product, or should show the app by itself.
- Pick **driver.js** if you want something small, free and proven for any framework.
- Pick **React Joyride** if you only use React and want a library that has been around for ten years.
- Pick **Shepherd.js** or **Intro.js** if you know them and their licence is fine for you. Both need a paid licence for most commercial products.

## Licence, size and age

| | followspot | React Joyride | Shepherd.js | driver.js | Intro.js |
| --- | --- | --- | --- | --- | --- |
| Version | 0.14 | 3.2.0 | 16.0.0 | 1.14.0 | 8.8.0 |
| Licence | MIT | MIT | AGPL-3.0 or paid | MIT | AGPL-3.0 or paid |
| First on npm | 2026 | 2015 | 2018 | 2018 | 2014 |
| Made for | React, Vue, Svelte, plain JavaScript | React | Plain JavaScript, with wrappers | Plain JavaScript | Plain JavaScript |
| Dependencies | 0 | 10 | 0 | 0 | 0 |
| JavaScript, gzipped | 19 KB | 27 KB | 11 KB | 15 KB | 28 KB |

The size is the main entry, bundled and minified with esbuild, without React and without the CSS. followspot loads another 3 KB when a tour plays itself.

## Features

"Your code" means that it can be done, but there is no option for it.

| | followspot | React Joyride | Shepherd.js | driver.js | Intro.js |
| --- | --- | --- | --- | --- | --- |
| Plays itself, with real clicks and typing | Yes | No | No | No | No |
| Camera that zooms and flies between steps | Yes | No | No | No | No |
| Goes on when the user does the step | `advanceOn` | Your code | `advanceOn` | `advanceOn` | Your code |
| Waits for an element that loads late | `wait` | `targetWaitTimeout` | `waitForElement` | `waitForElement` | Your code |
| Steps on other pages | `route` | Your code | Your code | Your code | Your code |
| Remembers who has seen it | `remember` | Your code | Your code | Your code | With a cookie |
| Hints | Yes | A beacon per step | No | Yes | Yes |
| Checklist | Yes | No | No | Yes | No |

## When followspot is the wrong choice

- **You need a stable API.** followspot is new and still below 1.0, so an update can change names. The others have been used in production for years.
- **You need answers from other people.** The older libraries have years of questions and examples to search through. followspot has its guide.
- **Every kilobyte counts.** Shepherd.js and driver.js are smaller.
- **You want no motion at all.** Moving well is most of what followspot is for.
- **You want to build tours without code.** None of these five does that. Look at a hosted product instead.

## Moving over

There are guides with every option side by side for [React Joyride](https://followspot.omeryahyadiri.com/docs/from-joyride/) and [Shepherd.js](https://followspot.omeryahyadiri.com/docs/from-shepherd/). To see how followspot moves, open the [demo](https://followspot.omeryahyadiri.com/).
