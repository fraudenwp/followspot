import { mount, unmount, type Component } from "svelte";
import { live } from "./live.ts";
import { createTour as createCore, type Anchor, type Slot, type Tour, type TourOptions, type TourState } from "./tour.ts";

export type { Align, Choice, EndReason, Labels, Motion, Padding, Progress, Side, Store, Target, TourSetup, TourState, Trigger } from "./tour.ts";

export interface TourStep extends Anchor {
  title: string | Component;
  content: string | Component;
}

/** Props of a card of your own. */
export interface CardProps {
  step: TourStep;
  tour: SvelteTour;
  index: number;
  total: number;
  isFirst: boolean;
  isLast: boolean;
}

export interface SvelteTourOptions extends Omit<TourOptions<TourStep>, "custom" | "render"> {
  /** Draws the whole card, buttons included. */
  card?: Component<CardProps>;
}

/** A tour that is also a store: `$tour.active`, `$tour.index`, `$tour.seen`. */
export interface SvelteTour extends Omit<Tour<TourStep>, "start" | "play"> {
  /** Pass the click event or the element that opens the tour, so the light can grow out of it and return to it. */
  start(from?: Element | Event | null, at?: number | string, tour?: string): void;
  /** Like `start`, but a hand goes through the tour by itself, until the user moves the mouse, taps or presses a key. */
  play(from?: Element | Event | null, at?: number | string, tour?: string): void;
  subscribe(run: (state: TourState) => void): () => void;
}

export function createTour(options: SvelteTourOptions): SvelteTour {
  const readers = new Set<(state: TourState) => void>();

  function render({ title, body }: Slot, index: number, name: string, place: Pick<TourState, "isFirst" | "isLast">) {
    const steps = engine.tours[name] ?? [];
    const step = steps[index]!;
    const mounted: Record<string, unknown>[] = [];
    const fill = (target: HTMLElement, part: string | Component) => {
      if (typeof part === "string") target.textContent = part;
      else mounted.push(mount(part, { target }));
    };
    if (options.card) mounted.push(mount(options.card, { target: body, props: { step, tour, index, total: steps.length, ...place } }));
    else {
      if (title) fill(title, step.title);
      fill(body, step.content);
    }
    return () => mounted.forEach((m) => void unmount(m));
  }

  // Inherits from the given options, so getters in there stay live.
  const engine = createCore<TourStep>(Object.assign(Object.create(options) as SvelteTourOptions, {
    render,
    custom: !!options.card,
    onChange(state: TourState) {
      options.onChange?.(state);
      readers.forEach((run) => run(state));
    },
  }));

  const tour: SvelteTour = Object.assign(Object.create(engine) as Tour<TourStep>, {
    start(from?: Element | Event | null, at?: number | string, name?: string) {
      live.add(engine);
      engine.start(from && "currentTarget" in from ? (from.currentTarget as Element | null) : from, at, name);
    },
    play(from?: Element | Event | null, at?: number | string, name?: string) {
      live.add(engine);
      engine.play(from && "currentTarget" in from ? (from.currentTarget as Element | null) : from, at, name);
    },
    destroy() {
      live.delete(engine);
      engine.destroy();
    },
    subscribe(run: (state: TourState) => void) {
      readers.add(run);
      run(engine.state);
      return () => void readers.delete(run);
    },
  });
  // On a server this would only pile up.
  if (typeof document !== "undefined") live.add(engine);
  return tour;
}
