# Product tours in Next.js

How to add a tour to an app that uses the App Router, with steps on more than one page.

## Install

```sh
npm install followspot
```

## A client component for the tour

The provider needs the router and the browser, so it goes in a file with `"use client"`. The pages inside it can stay server components.

```tsx
// app/tour.tsx
"use client";

import { TourProvider, useTour, type TourStep } from "followspot";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

const steps: TourStep[] = [
  { route: "/", target: "#orders", title: "Your orders", content: "New ones land here first." },
  { route: "/reports", target: "#weekly", title: "Weekly report", content: "The tour followed you to another page." },
];

function Help() {
  const { start } = useTour();
  return <button onClick={start}>Take the tour</button>;
}

export function Tour({ children }: { children: ReactNode }) {
  const router = useRouter();
  return (
    <TourProvider steps={steps} navigate={router.push}>
      <Help />
      {children}
    </TourProvider>
  );
}
```

## The root layout

The layout stays mounted while pages change, and the tour with it. The stylesheet is imported here too.

```tsx
// app/layout.tsx
import "followspot/styles.css";
import type { ReactNode } from "react";
import { Tour } from "./tour";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Tour>{children}</Tour>
      </body>
    </html>
  );
}
```

## Pages that load slowly

When a step is on another page, followspot calls `navigate` and waits for the target. A server component that takes a moment is fine: the light stays where it is, and moves once the element appears. After three seconds the step shows as a card in the middle of the screen. Set `wait` on a step to give it longer.

## With a basePath

If `next.config` has a `basePath`, tell the tour about it. Routes in your steps are then written without it, as in `Link`.

```tsx
<TourProvider steps={steps} navigate={router.push} basePath="/app">
```

## For new users only

```tsx
<TourProvider steps={steps} navigate={router.push} autoStart remember>
```

The tour opens by itself the first time, goes on after a reload, and stays away once it was finished or skipped. `remember` uses the browser's storage. To keep it with the user's account, pass [`load` and `save`](https://followspot.omeryahyadiri.com/docs/#showing-a-tour-once) and point them at a route handler.

## Devtools

A panel that marks the steps whose target is missing. It is only loaded in development.

```tsx
useEffect(() => {
  if (process.env.NODE_ENV === "development") {
    import("followspot/devtools").then(({ mountDevtools }) => mountDevtools());
  }
}, []);
```

## More

The [guide](https://followspot.omeryahyadiri.com/docs/) has everything else, such as [a tour that plays itself](https://followspot.omeryahyadiri.com/docs/#a-tour-that-plays-itself), [hints](https://followspot.omeryahyadiri.com/docs/#hints) and [styling](https://followspot.omeryahyadiri.com/docs/#styling). There is a working app in [examples/next](https://github.com/fraudenwp/followspot/tree/main/examples/next).
