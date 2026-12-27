"use client";

import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
  type ComponentType, type ReactNode, type SyntheticEvent,
} from "react";
import { createPortal } from "react-dom";
import { createTour, type Anchor, type EndReason, type Labels, type Slot, type Tour, type TourOptions, type TourState } from "./tour.ts";

export type { Align, EndReason, Labels, Progress, Side, Store, Target } from "./tour.ts";

export interface TourStep extends Anchor {
  title: ReactNode;
  content: ReactNode;
}

export interface TourControls {
  active: boolean;
  /** Name of the tour these controls are for. */
  tour: string;
  /** Index of the step in the card, -1 while nothing is shown. */
  index: number;
  total: number;
  /** How the tour ended, undefined if it did not run yet. Stays "done" once it was finished. */
  seen: EndReason | undefined;
  /** Pass the trigger, or use it directly as `onClick={start}`, to open the tour from that element. */
  start: (from?: Element | SyntheticEvent | null, index?: number) => void;
  next: () => void;
  prev: () => void;
  goTo: (index: number) => void;
  /** Closes the tour and reports "skip" as the reason. */
  skip: () => void;
  end: () => void;
  /** Makes the tour count as not seen. */
  forget: () => void;
}

export interface CardProps extends TourControls {
  step: TourStep;
}

type Passed =
  | "steps" | "tours" | "remember" | "navigate" | "basePath" | "wait" | "onEnd" | "onStepChange" | "speed"
  | "closable" | "outside" | "progress" | "keyboard" | "padding" | "radius";

export interface TourProviderProps extends Pick<TourOptions<TourStep>, Passed> {
  /** Starts a tour by itself, by name or `true` for the first one. Not again once it was seen, if `remember` is set. */
  autoStart?: boolean | string;
  labels?: Labels;
  /** Draws the whole card, buttons included. */
  card?: ComponentType<CardProps>;
  children?: ReactNode;
}

interface Shared {
  engine: Tour;
  state: TourState;
  stepsOf: (tour: string) => TourStep[];
}

const TourContext = createContext<Shared | null>(null);

function useControls({ engine, state, stepsOf }: Shared, name?: string): TourControls {
  const tour = name ?? state.tour;
  const mine = tour === state.tour;
  const active = mine && state.active;
  const index = mine ? state.index : -1;
  const total = stepsOf(tour).length;
  const seen = state.seen[tour];
  const start = useCallback<TourControls["start"]>(
    (from, at) => engine.start(from && "currentTarget" in from ? (from.currentTarget as Element) : from, at, name),
    [engine, name],
  );
  const forget = useCallback(() => engine.forget(tour), [engine, tour]);
  return useMemo(() => {
    const { next, prev, goTo, skip, end } = engine;
    return { active, tour, index, total, seen, start, next, prev, goTo, skip, end, forget };
  }, [engine, active, tour, index, total, seen, start, forget]);
}

/** Without a name the controls follow whichever tour runs, and `start` opens the first one. */
export function useTour(name?: string): TourControls {
  const shared = useContext(TourContext);
  if (!shared) throw new Error("useTour needs a <TourProvider> above it.");
  return useControls(shared, name);
}

export function TourProvider(props: TourProviderProps) {
  const { steps, tours, autoStart, remember, card: Card, children } = props;
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });

  // More than one while old content is still fading out.
  const [slots, setSlots] = useState<{ key: number; tour: string; index: number; slot: Slot }[]>([]);
  const keys = useRef(0);

  const [engine] = useState(() =>
    createTour<TourStep>({
      get steps() { return latest.current.steps; },
      get tours() { return latest.current.tours; },
      get remember() { return latest.current.remember; },
      get basePath() { return latest.current.basePath; },
      get wait() { return latest.current.wait; },
      get labels() { return latest.current.labels; },
      get navigate() { return latest.current.navigate; },
      get custom() { return !!latest.current.card; },
      get closable() { return latest.current.closable; },
      get outside() { return latest.current.outside; },
      get progress() { return latest.current.progress; },
      get keyboard() { return latest.current.keyboard; },
      get padding() { return latest.current.padding; },
      get radius() { return latest.current.radius; },
      onStepChange: (change) => latest.current.onStepChange?.(change),
      onEnd: (result) => latest.current.onEnd?.(result),
      onChange: (next) => setState(next),
      render(slot, index, tour) {
        const key = keys.current++;
        setSlots((all) => [...all, { key, tour, index, slot }]);
        return () => setSlots((all) => all.filter((s) => s.key !== key));
      },
    }),
  );
  const [state, setState] = useState<TourState>(() => engine.state);
  useEffect(() => () => engine.destroy(), [engine]);
  useEffect(() => {
    engine.speed = props.speed ?? 1;
  }, [engine, props.speed]);

  // A new key means another user, so what was seen has to be read again.
  const memory = typeof remember === "object" ? "custom" : remember;
  useEffect(() => {
    if (!autoStart && !memory) return;
    // The timeout keeps StrictMode's double run from starting twice.
    const timer = setTimeout(() => (autoStart ? engine.autoStart(autoStart === true ? undefined : autoStart) : engine.resume()));
    return () => clearTimeout(timer);
  }, [engine, autoStart, memory]);

  const shared = useMemo<Shared>(
    () => ({ engine, state, stepsOf: (tour) => (tour === "default" && steps) || tours?.[tour] || [] }),
    [engine, state, steps, tours],
  );
  const controls = useControls(shared);

  return (
    <TourContext.Provider value={shared}>
      {children}
      {slots.map(({ key, tour, index, slot }) => {
        const step = shared.stepsOf(tour)[index];
        if (!step) return null;
        if (Card) return createPortal(<Card {...controls} index={index} step={step} />, slot.body, `${key}`);
        return [
          slot.title && createPortal(step.title, slot.title, `${key}t`),
          createPortal(step.content, slot.body, `${key}b`),
        ];
      })}
    </TourContext.Provider>
  );
}
