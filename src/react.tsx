"use client";

import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
  type ComponentType, type ReactNode, type SyntheticEvent,
} from "react";
import { createPortal } from "react-dom";
import { live } from "./live.ts";
import { createTour, listOf, type Anchor, type EndReason, type Labels, type Slot, type Tour, type TourOptions, type TourState } from "./tour.ts";

export type { Align, Choice, EndReason, Labels, Motion, Padding, Progress, Side, Store, Target, TourSetup, Trigger } from "./tour.ts";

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
  /** No step comes before the open one. */
  isFirst: boolean;
  /** The tour ends after the open step. False if its `next` is a function, since that is only asked on the way out. */
  isLast: boolean;
  /** A hand goes through the tour by itself, see `play`. */
  playing: boolean;
  /** How the tour ended, undefined if it did not run yet. Stays "done" once it was finished. */
  seen: EndReason | undefined;
  /** Pass the trigger, or use it directly as `onClick={start}`, to open the tour from that element. */
  start: (from?: Element | SyntheticEvent | null, at?: number | string) => void;
  /** Like `start`, but a hand goes through the tour by itself, until the user moves the mouse, taps or presses a key. */
  play: (from?: Element | SyntheticEvent | null, at?: number | string) => void;
  next: () => void;
  /** Back to the step the user came from. */
  prev: () => void;
  /** Takes an index or the id of a step. */
  goTo: (to: number | string) => void;
  /** Shakes the card, with a line of text in it if you pass one. For telling the user that something is still to be done. */
  nudge: (message?: string) => void;
  /** Closes the tour and reports "skip" as the reason. */
  skip: () => void;
  end: () => void;
  /** Makes the tour count as not seen. */
  forget: () => void;
  /** Lights a single thing with a card of its own, without it being part of a tour. Closes a tour that is open. */
  highlight: (step: TourStep, from?: Element | null) => void;
}

export interface CardProps extends TourControls {
  step: TourStep;
}

type Passed =
  | "steps" | "tours" | "hints" | "remember" | "resume" | "navigate" | "basePath" | "wait" | "onEnd" | "onStepChange" | "onMissing" | "speed"
  | "closable" | "dim" | "outside" | "progress" | "keyboard" | "padding" | "radius" | "width" | "scroll" | "scrollOffset" | "motion"
  | "effect" | "celebrate" | "autoPlay" | "camera";

export interface TourProviderProps extends Pick<TourOptions<TourStep>, Passed> {
  /** Starts a tour by itself, by name or `true` for the first one. Not again once it was seen, if `remember` is set. */
  autoStart?: boolean | string;
  labels?: Labels;
  /** Draws the whole card, buttons included. */
  card?: ComponentType<CardProps>;
  children?: ReactNode;
}

interface Shared {
  engine: Tour<TourStep>;
  state: TourState;
  labels: Labels | undefined;
  stepsOf: (tour: string) => TourStep[];
}

const TourContext = createContext<Shared | null>(null);

function useControls({ engine, state, stepsOf }: Shared, name?: string): TourControls {
  const tour = name ?? state.tour;
  const mine = tour === state.tour;
  const active = mine && state.active;
  const index = mine ? state.index : -1;
  const isFirst = mine && state.isFirst;
  const isLast = mine && state.isLast;
  const playing = mine && state.playing;
  const total = stepsOf(tour).length;
  const seen = state.seen[tour];
  const start = useCallback<TourControls["start"]>(
    (from, at) => engine.start(from && "currentTarget" in from ? (from.currentTarget as Element) : from, at, name),
    [engine, name],
  );
  const play = useCallback<TourControls["play"]>(
    (from, at) => engine.play(from && "currentTarget" in from ? (from.currentTarget as Element) : from, at, name),
    [engine, name],
  );
  const forget = useCallback(() => engine.forget(tour), [engine, tour]);
  return useMemo(() => {
    const { next, prev, goTo, nudge, skip, end, highlight } = engine;
    return { active, tour, index, total, isFirst, isLast, playing, seen, start, play, next, prev, goTo, nudge, skip, end, forget, highlight };
  }, [engine, active, tour, index, total, isFirst, isLast, playing, seen, start, play, forget]);
}

/** Without a name the controls follow whichever tour runs, and `start` opens the first one. */
export function useTour(name?: string): TourControls {
  return useControls(useShared("useTour"), name);
}

function useShared(who: string): Shared {
  const shared = useContext(TourContext);
  if (!shared) throw new Error(`${who} needs a <TourProvider> above it.`);
  return shared;
}

export interface ChecklistItem {
  /** Tour that the row starts. Finishing it ticks the row. */
  tour: string;
  label: ReactNode;
  /** Decide for yourself whether the row is ticked. */
  done?: boolean;
}

export interface TourChecklistProps {
  items: ChecklistItem[];
  title?: ReactNode;
  className?: string;
}

/** A list of tours that ticks itself off. The light grows out of the row and comes back to it. */
export function TourChecklist({ items, title, className }: TourChecklistProps) {
  const { engine, state, labels } = useShared("TourChecklist");
  const isDone = (item: ChecklistItem) => item.done ?? state.seen[item.tour] === "done";
  const count = items.filter(isDone).length;
  return (
    <section className={className ? `fs-list ${className}` : "fs-list"}>
      <header>
        <span>{title}</span>
        <small>{labels?.progress?.(count, items.length) ?? `${count} of ${items.length}`}</small>
      </header>
      <div className="fs-bar" aria-hidden="true"><i style={{ width: `${(count / (items.length || 1)) * 100}%` }} /></div>
      <ul>
        {items.map((item) => (
          <li key={item.tour}>
            <button type="button" className={isDone(item) ? "done" : undefined} onClick={(e) => engine.start(e.currentTarget, undefined, item.tour)}>
              <svg viewBox="0 0 22 22" role="img" aria-label={isDone(item) ? (labels?.ticked ?? "Done:") : (labels?.open ?? "To do:")}>
                <circle cx="11" cy="11" r="9" /><path d="M6.8 11.4l2.9 2.9 5.6-6.2" />
              </svg>
              <span>{item.label}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function TourProvider(props: TourProviderProps) {
  const { steps, tours, hints, labels, autoStart, remember, card: Card, children } = props;
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });

  // More than one while old content is still fading out.
  const [slots, setSlots] = useState<{ key: number; tour: string; index: number; slot: Slot; place: Pick<TourState, "isFirst" | "isLast"> }[]>([]);
  const keys = useRef(0);

  const [engine] = useState(() =>
    createTour<TourStep>({
      get steps() { return latest.current.steps; },
      get tours() { return latest.current.tours; },
      get hints() { return latest.current.hints; },
      get remember() { return latest.current.remember; },
      get resume() { return latest.current.resume; },
      get basePath() { return latest.current.basePath; },
      get wait() { return latest.current.wait; },
      get labels() { return latest.current.labels; },
      get navigate() { return latest.current.navigate; },
      get custom() { return !!latest.current.card; },
      get closable() { return latest.current.closable; },
      get dim() { return latest.current.dim; },
      get outside() { return latest.current.outside; },
      get progress() { return latest.current.progress; },
      get keyboard() { return latest.current.keyboard; },
      get padding() { return latest.current.padding; },
      get radius() { return latest.current.radius; },
      get width() { return latest.current.width; },
      get scroll() { return latest.current.scroll; },
      get scrollOffset() { return latest.current.scrollOffset; },
      get motion() { return latest.current.motion; },
      get effect() { return latest.current.effect; },
      get autoPlay() { return latest.current.autoPlay; },
      get camera() { return latest.current.camera; },
      get celebrate() { return latest.current.celebrate; },
      onStepChange: (change) => latest.current.onStepChange?.(change),
      onEnd: (result) => latest.current.onEnd?.(result),
      onMissing: (miss) => latest.current.onMissing?.(miss),
      onChange: (next) => setState(next),
      render(slot, index, tour, place) {
        const key = keys.current++;
        setSlots((all) => [...all, { key, tour, index, slot, place }]);
        return () => setSlots((all) => all.filter((s) => s.key !== key));
      },
    }),
  );
  const [state, setState] = useState<TourState>(() => engine.state);
  useEffect(() => {
    live.add(engine);
    return () => {
      live.delete(engine);
      engine.destroy();
    };
  }, [engine]);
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

  const hinted = !!hints;
  useEffect(() => {
    if (!hinted) return;
    engine.showHints();
    return () => engine.hideHints();
  }, [engine, hinted, memory]);

  const shared = useMemo<Shared>(
    () => ({ engine, state, labels, stepsOf: (tour) => (tour === "default" && steps) || listOf(tours?.[tour]) || (hints?.[tour] ? [hints[tour]] : (engine.tours[tour] ?? [])) }),
    [engine, state, labels, steps, tours, hints],
  );
  const controls = useControls(shared);

  return (
    <TourContext.Provider value={shared}>
      {children}
      {slots.map(({ key, tour, index, slot, place }) => {
        const step = shared.stepsOf(tour)[index];
        if (!step) return null;
        if (Card) return createPortal(<Card {...controls} {...place} index={index} step={step} />, slot.body, `${key}`);
        return [
          slot.title && createPortal(step.title, slot.title, `${key}t`),
          createPortal(step.content, slot.body, `${key}b`),
        ];
      })}
    </TourContext.Provider>
  );
}
