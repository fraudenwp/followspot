"use client";

import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
  type ComponentType, type ReactNode, type SyntheticEvent,
} from "react";
import { createPortal } from "react-dom";
import { createTour, type Anchor, type Labels, type Slot, type TourOptions, type TourState } from "./tour.ts";

export type { Align, EndReason, Labels, Side, Target } from "./tour.ts";

export interface TourStep extends Anchor {
  title: ReactNode;
  content: ReactNode;
}

export interface TourControls extends TourState {
  total: number;
  /** Pass the trigger, or use it directly as `onClick={start}`, to open the tour from that element. */
  start: (from?: Element | SyntheticEvent | null, index?: number) => void;
  next: () => void;
  prev: () => void;
  goTo: (index: number) => void;
  /** Closes the tour and reports "skip" as the reason. */
  skip: () => void;
  end: () => void;
}

export interface CardProps extends TourControls {
  step: TourStep;
}

type Passed =
  | "navigate" | "wait" | "onEnd" | "onStepChange" | "speed" | "closable" | "outside" | "progress" | "keyboard" | "padding" | "radius";

export interface TourProviderProps extends Pick<TourOptions<TourStep>, Passed> {
  steps: TourStep[];
  labels?: Labels;
  /** Draws the whole card, buttons included. */
  card?: ComponentType<CardProps>;
  children?: ReactNode;
}

const TourContext = createContext<TourControls | null>(null);

export function useTour(): TourControls {
  const tour = useContext(TourContext);
  if (!tour) throw new Error("useTour needs a <TourProvider> above it.");
  return tour;
}

export function TourProvider(props: TourProviderProps) {
  const { steps, card: Card, children } = props;
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });

  const [state, setState] = useState<TourState>({ active: false, index: -1 });
  // More than one while old content is still fading out.
  const [slots, setSlots] = useState<{ key: number; index: number; slot: Slot }[]>([]);
  const keys = useRef(0);

  const [tour] = useState(() =>
    createTour<TourStep>({
      get steps() { return latest.current.steps; },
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
      onChange: setState,
      render(slot, index) {
        const key = keys.current++;
        setSlots((all) => [...all, { key, index, slot }]);
        return () => setSlots((all) => all.filter((s) => s.key !== key));
      },
    }),
  );
  useEffect(() => () => tour.destroy(), [tour]);
  useEffect(() => {
    tour.speed = props.speed ?? 1;
  }, [tour, props.speed]);

  const start = useCallback<TourControls["start"]>(
    (from, index) => tour.start(from && "currentTarget" in from ? (from.currentTarget as Element) : from, index),
    [tour],
  );
  const { next, prev, goTo, skip, end } = tour;
  const total = steps.length;
  const controls = useMemo(() => ({ ...state, total, start, next, prev, goTo, skip, end }), [state, total, start, next, prev, goTo, skip, end]);

  return (
    <TourContext.Provider value={controls}>
      {children}
      {slots.map(({ key, index, slot }) => {
        const step = steps[index];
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
