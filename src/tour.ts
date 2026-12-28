import { createHints } from "./hints.ts";
import { burst } from "./burst.ts";
import { createCamera } from "./camera.ts";
import type { Act, createHand } from "./hand.ts";
import { browserStore, type Progress, type Store } from "./progress.ts";
import { Spring, type SpringConfig } from "./spring.ts";

export type { Progress, Store };

export type Side = "bottom" | "top" | "right" | "left";
/** Which edges of the card and the light line up. "start" is left or top. */
export type Align = "start" | "center" | "end";
/** Pixels on every side, or on some of them. Sides that are left out get the usual 8. */
export type Padding = number | { top?: number; right?: number; bottom?: number; left?: number };
/** A CSS selector, an element, a function that finds one, or a React ref. `>>>` in a selector goes into a shadow root. */
export type Target = string | Element | (() => Element | null | undefined) | { readonly current: Element | null };
export type EndReason = "done" | "skip" | "close" | "escape" | "outside";

/** An answer in the card. Picking it moves on to `to`, or to the next step. */
export interface Choice {
  label: string;
  /** Id or index of the step to go to. */
  to?: string | number;
  onChoose?: () => void;
}

/** A DOM event that moves the tour on. With `when` it only counts if that returns true. */
export interface Trigger {
  event: string;
  when?: (event: Event & { readonly target: any }) => boolean;
}

/** Where a step points and how it behaves. What the card says is up to the renderer. */
export interface Anchor {
  /** Name to reach this step by, from `next`, `choices` or `goTo`. */
  id?: string;
  /** Where the tour goes after this step, by id or index. `false` finishes it. A function is asked when it is time to move on. */
  next?: string | number | false | (() => string | number | false | undefined);
  /** The step is left out while this returns false. */
  when?: () => boolean;
  /** Buttons in the card to pick from, instead of Next. */
  choices?: Choice[];
  /** Leave out for a centred card with no light. */
  target?: Target;
  /**
   * More elements to light in the same step. The light splits to reach them and closes up again after.
   * They may turn up later. Menus and dialogs that open during the step are lit without being listed, if they have a role.
   */
  also?: Target[];
  /** The card goes next to this instead of the lit element. */
  beside?: Target;
  side?: Side;
  align?: Align;
  /** Path of the page the target lives on, as the address bar shows it. Needs `navigate`. */
  route?: string;
  /** Space between the target and the edge of the light. Default 8. */
  padding?: Padding;
  /** Corner radius of the light. Follows the target's own corners by default. */
  radius?: number;
  /** Width of the card, for example to fit a picture. Default 328. */
  width?: number;
  /** Set to false to block clicks on the lit element. */
  interactive?: boolean;
  /** Set to false to keep the page bright and usable. The target gets a ring in your accent colour. */
  dim?: boolean;
  /** DOM event on the target that moves the tour on, such as "click". Replaces the Next button. */
  advanceOn?: string | Trigger;
  /** Asked before the tour goes on. Unless it returns true the step stays and the card shakes, and a string is shown in the card. */
  require?: () => boolean | string;
  /** Puts the cursor in the target, or in the first field inside it. */
  focus?: boolean;
  /** Shows a pointer that goes to the target and clicks it, again and again. For show only, nothing is pressed. */
  cursor?: boolean;
  /**
   * What `play` does on this step: "click" presses the target, `{ type: "Lisbon" }` types into it, and `on` picks something
   * else to press or type into. With `advanceOn: "click"` the target is pressed anyway.
   */
  act?: "click" | Act | Act[];
  /** Set to false to show the whole page during this step, in a tour with `camera`. */
  camera?: boolean;
  /** Runs before the target is looked up, for example to open a menu. A promise is waited for. */
  before?: () => unknown;
  /** Runs when the step is left in any way, to undo what `before` did. */
  after?: () => void;
  /** Skip the step when its target is not there, instead of showing a centred card. */
  optional?: boolean;
  /** Milliseconds to wait for this target. Defaults to the tour's `wait`, or 500 for an optional step. */
  wait?: number;
  /** Set to false to leave the page where it is, even if the target is out of view. */
  scroll?: boolean;
  /** Space to keep above and below the target when scrolling to it, in pixels. Default 96. */
  scrollOffset?: number;
  /** Set to false to take away the close button, Skip and Escape while this step is open. */
  closable?: boolean;
}

export interface Step extends Anchor {
  title: string;
  content: string;
}

export interface TourState {
  active: boolean;
  /** Name of the running tour, or of the last one that ran. */
  tour: string;
  /** Index of the step in the card, -1 while nothing is shown. */
  index: number;
  /** No step comes before the open one. */
  isFirst: boolean;
  /** The tour ends after the open step. False if its `next` is a function, since that is only asked on the way out. */
  isLast: boolean;
  /** A hand goes through the tour by itself, see `play`. */
  playing: boolean;
  /** How each tour ended, by name. Stays "done" once a tour was finished. */
  seen: Record<string, EndReason>;
}

/** x and y are the centre, in viewport pixels. */
interface Box { x: number; y: number; w: number; h: number; r: number }
type Axis = "x" | "y";
type Light = Record<keyof Box, Spring>;

/** `pace` 2 is twice as fast. `bounce` is added to the usual bounce, from -0.2 to 0.5. */
export interface Motion { pace?: number; bounce?: number }
const MOTIONS = {
  smooth: { pace: 1, bounce: 0 },
  snappy: { pace: 1.6, bounce: -0.06 },
  bouncy: { pace: 1.05, bounce: 0.2 },
  gentle: { pace: 0.7, bounce: -0.1 },
} satisfies Record<string, Motion>;

/** An extra light. Without an element of its own it stays inside the main one. */
interface Beam {
  target: Target | null;
  el: Element | null;
  light: Light;
  box: Box;
  /** Like `box`, with the parts that a scroller cuts off. */
  rect: Box;
  /** Follows a menu that the user opened. */
  popup?: boolean;
}

/** One stay at a step, from the request to go there until it is left. */
interface Visit {
  tour: string;
  i: number;
  dir: number;
  phase: "route" | "before" | "target";
  until: number;
  /** The step that was asked for. Another one than `i` once optional steps were left out on the way. */
  asked: number;
  /** Since when the page has had time to show the target. Zero if that starts with the look for it. */
  since: number;
  /** Path when the visit began. Empty turns redirect detection off. */
  from: string;
  /** `before` ran, so `after` is owed. */
  began: boolean;
  work?: Promise<unknown>;
}

const KEYS = ["x", "y", "w", "h", "r"] as const;
const AXES = ["x", "y"] as const;
const PAD = 8;
const GAP = 16;
const EDGE = 16;
const CARD_WIDTH = 328;
const MAX_DOTS = 8;
/** Name of the tour given as `steps`. */
const DEFAULT = "default";
/** Name that `highlight` runs under. */
const SOLO = "highlight";
const FOCUSABLE = "a[href], button, input, select, textarea, summary, [contenteditable], [tabindex]";
const FIELD = "input, textarea, select, [contenteditable]";
const POPUP = "[role=menu], [role=listbox], [role=dialog], [role=tree], [role=grid]";
/** The app places these with what it measures on the screen, so the camera stays away from them. */
const PLACED = "[role=menu], [role=listbox], [aria-haspopup]:not([aria-haspopup=false], [aria-haspopup=dialog])";
const OVERLAY = "[role=menu], [role=listbox], [role=dialog], [role=alertdialog]";
const CARD: SpringConfig = { response: 0.62, bounce: 0.14 };
const SIZE: SpringConfig = { response: 0.5, bounce: 0.18 };
const FADE: SpringConfig = { response: 0.5, bounce: 0 };
const SPRING_EASE =
  "linear(0, 0.009, 0.035 2.1%, 0.141, 0.281 6.7%, 0.723 12.9%, 0.938 16.7%, 1.017, 1.077, 1.121, 1.149 24.3%, 1.159, 1.163, 1.161, 1.154 29.9%, 1.129 32.8%, 1.051 39.6%, 1.017 43.1%, 0.991, 0.977 51%, 0.974 53.8%, 0.975 57.1%, 0.997 69.8%, 1.003 76.9%, 1.004 83.8%, 1)";

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export interface Labels {
  next?: string;
  back?: string;
  done?: string;
  skip?: string;
  /** Read out for the close button. */
  close?: string;
  /** Text progress. Default "2 of 6". */
  progress?: (current: number, total: number) => string;
  /** Read out for a hint's dot. The title of the hint by default, if that is plain text. */
  hint?: string;
  /** Read out in front of a checklist row. */
  ticked?: string;
  open?: string;
}

/** Empty elements inside the card, to be filled by the renderer. `body` is all of it in custom mode. */
export interface Slot {
  title: HTMLElement | null;
  body: HTMLElement;
}

/** A tour with settings of its own. They win over the ones for all tours. */
export interface TourSetup<S extends Anchor = Step> extends Pick<TourOptions<S>,
  | "closable" | "outside" | "progress" | "keyboard" | "padding" | "radius" | "width" | "wait" | "dim"
  | "scroll" | "scrollOffset" | "motion" | "effect" | "autoPlay" | "celebrate" | "camera"> {
  steps: S[];
}

export interface TourOptions<S extends Anchor = Step> {
  /** The only tour, or the one that runs when no name is given. Its name is "default". */
  steps?: S[];
  /** More tours, by name. Either the steps, or `{ steps, ...settings }`. */
  tours?: Record<string, S[] | TourSetup<S>>;
  /** Single steps, by name, that wait behind a pulsing dot on their target. See `showHints`. */
  hints?: Record<string, S>;
  /**
   * Keeps finished tours and the open step across page loads. `true` uses the browser's storage,
   * a string does the same under that key, and an object brings your own storage.
   */
  remember?: boolean | string | Store;
  /** Set to false so that a tour that was left half way waits for `start`, which then goes on with the same step. */
  resume?: boolean;
  /** Client side navigation, such as `router.push`. */
  navigate?: (route: string) => void;
  /** Prefix that the address bar shows but routes leave out, such as Next's `basePath`. */
  basePath?: string;
  labels?: Labels;
  onChange?: (state: TourState) => void;
  /** Runs each time another step is shown. `previous` is -1 for the first one. */
  onStepChange?: (change: { tour: string; index: number; previous: number }) => void;
  /** Runs once when the tour closes. `completed` is false if the user left early. */
  onEnd?: (result: { tour: string; completed: boolean; index: number; reason: EndReason }) => void;
  /**
   * Runs when the target of a step did not appear in time, also for `optional` steps, which are left out then.
   * `lost` is true if it was there and went away while its step was open.
   */
  onMissing?: (miss: { tour: string; index: number; target: Target | undefined; lost: boolean }) => void;
  /** Fills the card. The returned function runs when that content has left. */
  render?: (slot: Slot, index: number, tour: string, place: Pick<TourState, "isFirst" | "isLast">) => () => void;
  /** Leave out the built-in title, dots and buttons. `render` draws the whole card. */
  custom?: boolean;
  /** Milliseconds to wait for a target that is not on the page yet. Default 3000. */
  wait?: number;
  /** Set to false to take away the close button, Skip and Escape. `skip()` and `end()` still work. */
  closable?: boolean;
  /** What a click on the dark area does. Default "ignore". */
  outside?: "close" | "next" | "ignore";
  /** Default is dots, or text when there are more than eight steps. */
  progress?: "dots" | "text" | "none";
  /** Set to false to ignore the arrow keys and Escape. */
  keyboard?: boolean;
  /** Defaults for every step. */
  dim?: boolean;
  padding?: Padding;
  radius?: number;
  width?: number;
  scroll?: boolean;
  scrollOffset?: number;
  /** How the light and the card move. Default "smooth". */
  motion?: keyof typeof MOTIONS | Motion;
  /** "beam" draws the light coming down from above the page, "pulse" sends rings out from what is lit. */
  effect?: "none" | "beam" | "pulse";
  /** Moves on by itself after this many milliseconds, until the user takes over. The last step stays. */
  autoPlay?: number;
  /** Throws confetti when a tour is finished. */
  celebrate?: boolean;
  /** Films the page: it zooms in on what is lit, flies from step to step and is out of focus around the light. */
  camera?: boolean;
  /** Playback rate, for debugging the motion. */
  speed?: number;
}

export interface Tour<S extends Anchor = Step> {
  /**
   * Pass the element that opens the tour, so the light can grow out of it and return to it.
   * Without `at` it begins at the first step, or with `resume: false` at the one that was open last.
   */
  start(from?: Element | null, at?: number | string, tour?: string): void;
  /**
   * Like `start`, but a hand goes through the tour by itself. It really clicks and types, see `act`, and leaves as soon as
   * the user moves the mouse, taps or presses a key. The tour stays open then. During a tour it goes on from the open step.
   */
  play(from?: Element | null, at?: number | string, tour?: string): void;
  /** Lights a single thing with a card of its own, without it being part of a tour. Closes a tour that is open. */
  highlight(step: S, from?: Element | null): void;
  /** Starts a tour unless it was seen before. Waits until it has steps and the user is on the page of the first one. */
  autoStart(tour?: string): void;
  /** Goes on with the step that was open when the page was left. Needs `remember`. */
  resume(): void;
  /** Puts a dot on the target of every hint that was not seen yet, until `hideHints`. */
  showHints(): void;
  hideHints(): void;
  /** Makes one tour, or all of them, count as not seen. */
  forget(tour?: string): void;
  readonly state: TourState;
  /** Steps of every tour and hint, by name. */
  readonly tours: Record<string, S[]>;
  next(): void;
  /** Back to the step the user came from. */
  prev(): void;
  /** Takes an index or the id of a step. */
  goTo(to: number | string): void;
  /** Shakes the card, with a line of text in it if you pass one. For telling the user that something is still to be done. */
  nudge(message?: string): void;
  /** Closes the tour and reports "skip" as the reason. */
  skip(): void;
  end(): void;
  /** Removes everything at once, without the closing motion. */
  destroy(): void;
  speed: number;
}

export const isReady = (node: Element) => node.isConnected && node.getClientRects().length > 0;
/** Menus are often kept in the page and only made see-through. */
const isOpen = (node: Element) => isReady(node) && node.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) !== false;
/** For a selector, the first visible match, so a hidden mobile or desktop twin does not win. */
export function find(target: Target): Element | null {
  if (typeof target === "string") {
    try {
      let found: Element[] = [];
      let roots: ParentNode[] = [document];
      for (const part of target.split(">>>")) {
        found = roots.flatMap((root) => [...root.querySelectorAll(part)]);
        roots = found.flatMap((n) => n.shadowRoot ?? []);
      }
      return found.find(isReady) ?? null;
    } catch {
      return null; // Not a valid selector. Ends up in the same warning as one that matches nothing.
    }
  }
  const node = typeof target === "function" ? target() : "nodeType" in target ? target : target.current;
  return node && isReady(node) ? node : null;
}

/** The parent as the page is drawn, so out of a shadow root and into the slot. */
const parentOf = (n: Element): Element | null => n.assignedSlot ?? n.parentElement ?? (n.getRootNode() as Partial<ShadowRoot>).host ?? null;
function within(node: Element | null, box: Element | null): boolean {
  while (node && node !== box) node = parentOf(node);
  return !!node && !!box;
}
/** The open dialog or popover around it, which the browser draws above the page. */
function layerOf(node: Element | null): Element | null {
  while (node && !node.matches("dialog:modal, [popover]:popover-open")) node = parentOf(node);
  return node;
}
/** The element itself, or the one in the document whose shadow root it is in. */
export function outer(node: Element): Element {
  const { host } = node.getRootNode() as Partial<ShadowRoot>;
  return host ? outer(host) : node;
}
function focused(): Element | null {
  let active = document.activeElement;
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
  return active;
}
function sidesOf(pad: Padding = PAD) {
  const { top = PAD, right = PAD, bottom = PAD, left = PAD } = typeof pad === "number" ? { top: pad, right: pad, bottom: pad, left: pad } : pad;
  return { x: [left, right], y: [top, bottom] } as Record<Axis, [number, number]>;
}

/** CSS zoom on the page would scale our pixels as well, so this takes it back for one of our own elements. */
export function unzoom(node: HTMLElement) {
  node.style.zoom = "";
  const back = node.offsetWidth / node.getBoundingClientRect().width;
  if (Math.abs(back - 1) > 0.01 && back < Infinity) node.style.zoom = `${back}`;
}

const offset = (s: Element, a: Axis) => (a === "x" ? s.scrollLeft : s.scrollTop);
const scrollTo = (s: Element, a: Axis, v: number) => s.scrollTo({ [a === "x" ? "left" : "top"]: v, behavior: "instant" });

const newLight = (): Light => ({ x: new Spring(), y: new Spring(), w: new Spring(), h: new Spring(), r: new Spring() });

function union(boxes: Box[]): Box {
  const [l, t] = [Math.min(...boxes.map((b) => b.x - b.w / 2)), Math.min(...boxes.map((b) => b.y - b.h / 2))];
  const [r, b] = [Math.max(...boxes.map((b) => b.x + b.w / 2)), Math.max(...boxes.map((b) => b.y + b.h / 2))];
  return { x: (l + r) / 2, y: (t + b) / 2, w: r - l, h: b - t, r: 0 };
}

/** The steps of an entry in `tours`. */
export const listOf = <S extends Anchor>(tour?: S[] | TourSetup<S>) => (Array.isArray(tour) ? tour : tour?.steps);

let ids = 0;
const path = (url: string) => new URL(url, location.href).pathname.replace(/\/$/, "");

const renderText = (slot: Slot, step: Step) => {
  if (slot.title) slot.title.textContent = step.title;
  slot.body.textContent = step.content;
  return () => {};
};

/** Options are read when needed, so getters can feed in fresh values. */
export function createTour(options: TourOptions): Tour;
/** Steps can have any shape as long as `render` knows what to do with them. */
export function createTour<S extends Anchor>(options: TourOptions<S> & Required<Pick<TourOptions, "render">>): Tour<S>;
export function createTour<S extends Anchor>(options: TourOptions<S>): Tour<S> {
  let speed = options.speed ?? 1;
  /** Settings of a single tour come first. */
  function setting<K extends Exclude<keyof TourSetup, "steps">>(key: K): TourOptions[K] {
    const own = name === DEFAULT && options.steps ? undefined : options.tours?.[name];
    return ((own && !Array.isArray(own) ? own[key] : undefined) ?? options[key]) as TourOptions[K];
  }
  const patience = (step?: Anchor) => step?.wait ?? (step?.optional ? 500 : (setting("wait") ?? 3000));
  let solo: S | null = null;
  const stepsOf = (tour: string): S[] => (tour === SOLO && solo && [solo]) || (tour === DEFAULT && options.steps) || listOf(options.tours?.[tour]) || (options.hints?.[tour] ? [options.hints[tour]] : []);
  const first = () => (options.steps ? DEFAULT : (Object.keys(options.tours ?? {})[0] ?? DEFAULT));
  const home = (route: string) => path((options.basePath ?? "") + route);
  /** Routes can end up on another path (base path, locale, redirect). Remembers where. */
  const landed = new Map<string, string>();
  // Every light spring holds the distance to the live target, not a screen position.
  // The light therefore sticks to the target while the page scrolls, and since our own
  // scrolling uses the same spring, both read as one motion.
  const light = newLight();
  let beams: Beam[] = [];
  const card = { x: new Spring(), y: new Spring(), w: new Spring(), h: new Spring() };
  /** How far the tour as a whole has faded in, and how dark it makes the page. */
  const dim = new Spring();
  const dark = new Spring();
  const shown = new Spring();
  const scrolls: Record<Axis, Map<Element, { pos: Spring; to: number }>> = { x: new Map(), y: new Map() };
  /** Scrollers whose snapping is off while we move them, with the inline style to put back. */
  const snaps = new Map<Element, string>();

  let name = first();
  const steps = () => stepsOf(name);
  let index = 0;
  /** For each step, the one the user came from. Differs from the one before it after a branch or a skipped step. */
  const cameFrom = new Map<number, number>();
  let playing = false;
  let played = 0;
  /** The tour is over after the current step. */
  let final = false;
  /** How far a finger has pulled the card sideways. */
  let pull: number | null = null;
  /** Step whose text is in the card, -1 before the first one appears. */
  let showing = -1;
  /** Another tour took over and the card still shows a step of the old one. */
  let fresh = false;
  /** The step on its way in, or the current one while its lost target is looked up again. */
  let pending: Visit | null = null;
  let visit: Visit | null = null;
  let unhook = () => {};
  let el: Element | null = null;
  let shape: { pad: ReturnType<typeof sidesOf>; radius?: number } = { pad: sidesOf() };
  let chain: Record<Axis, Element[]> = { x: [], y: [] };
  /** The scrollers around everything that was lit. */
  const chains = new WeakMap<Element, typeof chain>();
  /** Menus that were open before the step began, so they are not part of it. */
  let ignored: Element[] = [];
  let frames = 0;
  /** The step waits for its own event, so nothing else may move on. */
  let gated = false;
  let camera: ReturnType<typeof createCamera> | null = null;
  let hand: ReturnType<typeof createHand> | null = null;
  /** What the card goes next to, if that is not the lit element, and where it was. */
  let near: { el: Element | null; box: Box | null } = { el: null, box: null };
  let origin: Element | null = null;
  let closing = false;
  let raf = 0;
  let last = 0;
  let move: SpringConfig = { response: 0.55, bounce: 0 };
  let seen: { box: Box; rect: Box; scroll: Record<Axis, number> } | null = null;
  let spot: { x: number; y: number; side: Side | null } | null = null;
  let absorbCard = false;
  let cardHeight = 0;
  let ui: ReturnType<typeof mount> | null = null;
  let returnFocus: Element | null = null;
  let progress: Progress = { seen: {} };
  let store: Store | null = null;
  let loaded: { key: unknown; done: Promise<boolean> } | null = null;
  /** Counts up to call off an automatic start that is still waiting. */
  let turn = 0;
  let hints: ReturnType<typeof createHints> | null = null;

  function state(): TourState {
    const active = !!ui && !closing && showing >= 0;
    const index = active && !fresh ? showing : -1;
    return { active, tour: name, index, isFirst: index >= 0 && isFirst(index), isLast: index >= 0 && isLast(index), playing: !!hand, seen: progress.seen };
  }
  const emit = () => options.onChange?.(state());

  /** Reads what was remembered, once per key. False if that failed or nothing is to be remembered. */
  function ready(): Promise<boolean> {
    const { remember } = options;
    if (!remember) return Promise.resolve(false);
    const key = typeof remember === "object" ? DEFAULT : remember;
    if (loaded && loaded.key === key) return loaded.done;
    if (loaded) progress = { seen: {} };
    const from = (store = typeof remember === "object" ? remember : browserStore(remember === true ? "followspot" : remember));
    const load = async () => {
      try {
        const got = await from.load();
        if (store !== from) return false;
        progress = { seen: { ...got?.seen, ...progress.seen }, at: progress.at ?? got?.at };
        emit();
        return true;
      } catch (e) {
        console.error(e);
        return false;
      }
    };
    loaded = { key, done: load() };
    return loaded.done;
  }

  function keep(change: Partial<Progress>) {
    if (name === SOLO && "at" in change) return;
    progress = { ...progress, ...change };
    // After a failed load we do not know what is there, so better not write over it.
    ready().then((ok) => ok && store?.save(progress)).catch(console.error);
  }

  const isOff = (step?: Anchor) => !!step?.when && !step.when();
  function indexOf(to: number | string, tour = name): number {
    if (typeof to === "number") return to;
    const i = stepsOf(tour).findIndex((s) => s.id === to);
    if (i < 0) console.warn(`[followspot] There is no step with the id "${to}".`);
    return i;
  }
  /** Index after step `i`, or the number of steps if the tour ends there. */
  function after(i: number): number {
    const { next } = steps()[i] ?? {};
    const to = typeof next === "function" ? next() : next;
    return to === false ? steps().length : to === undefined ? i + 1 : indexOf(to);
  }
  const before = (i: number) => cameFrom.get(i) ?? i - 1;
  /** Next step after one that is left out. Only ever further on, so it cannot go round in circles. */
  const past = (i: number, dir: number) => (dir < 0 ? before(i) : Math.max(after(i), i + 1));
  /** Whether the tour is over after step `i`, as far as can be told beforehand. */
  function isLast(i: number): boolean {
    if (typeof steps()[i]?.next === "function") return false;
    let to = after(i);
    while (to >= 0 && to < steps().length && isOff(steps()[to])) to = past(to, 1);
    return to >= steps().length;
  }
  function isFirst(i: number): boolean {
    let to = before(i);
    while (to >= 0 && isOff(steps()[to])) to = before(to);
    return to < 0;
  }

  const closable = () => (steps()[index]?.closable ?? setting("closable")) !== false;

  const dimmed = () => (steps()[index]?.dim ?? setting("dim")) !== false;

  const cardWidth = () => Math.min(steps()[index]?.width ?? setting("width") ?? CARD_WIDTH, innerWidth - EDGE * 2);
  function tune({ response, bounce }: SpringConfig): SpringConfig {
    const motion = setting("motion") ?? "smooth";
    const m: Motion = typeof motion === "string" ? MOTIONS[motion] : motion;
    return { response: response / Math.max(0.1, m.pace ?? 1), bounce: clamp(bounce + (m.bounce ?? 0), 0, 0.7) };
  }
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  const shapeOf = (step?: Anchor) => ({ pad: sidesOf(step?.padding ?? setting("padding")), radius: step?.radius ?? setting("radius") });

  /** What a light on the whole element covers. */
  function rectOf(node: Element | null): Box {
    if (!node) return { x: innerWidth / 2, y: innerHeight / 2, w: 0, h: 0, r: 0 };
    camera?.lift();
    const b = node.getBoundingClientRect();
    const { x: [left, right], y: [top, bottom] } = shape.pad;
    const w = b.width + left + right;
    const h = b.height + top + bottom;
    const css = getComputedStyle(node).borderTopLeftRadius;
    const own = css.endsWith("%") ? (parseFloat(css) / 100) * Math.min(b.width, b.height) : parseFloat(css) || 0;
    const r = Math.min(shape.radius ?? own + Math.min(left, right, top, bottom), w / 2, h / 2);
    return { x: b.left - left + w / 2, y: b.top - top + h / 2, w, h, r };
  }

  /**
   * The part of it that no scroller cuts off. While the tour scrolls, that is the part which is going to be
   * visible in the end, so that the light does not shrink and grow on its way.
   */
  function boxOf(node: Element | null): Box {
    const box = rectOf(node);
    const around = node && chains.get(node);
    if (!around) return box;
    for (const [a, size] of [["x", "w"], ["y", "h"]] as const) {
      let [near, far] = shape.pad[a];
      let [lo, hi] = [box[a] - box[size] / 2 + near, box[a] + box[size] / 2 - far];
      let [moved, cut] = [0, false];
      for (const s of around[a]) {
        const rest = offset(s, a) - (scrolls[a].get(s)?.to ?? offset(s, a));
        lo += rest;
        hi += rest;
        moved += rest;
        const [start, end] = portOf(s, a);
        if (s === document.scrollingElement || (lo >= start && hi <= end)) continue;
        cut = true;
        lo = clamp(lo, start, end);
        hi = clamp(hi, start, end);
      }
      if (!cut) continue;
      [near, far] = [Math.min(near, hi - lo), Math.min(far, hi - lo)];
      box[a] = (lo - near + hi + far) / 2 - moved;
      box[size] = hi - lo + near + far;
    }
    box.r = Math.min(box.r, box.w / 2, box.h / 2);
    return box;
  }

  /** The camera shows the page as it is. */
  const wide = () => closing || showing < 0 || !el || !setting("camera") || steps()[index]?.camera === false
    || !!layerOf(el) || !!el.closest(PLACED) || beams.some((b) => b.popup);
  /** Where a box is on the screen. The camera does not reach what is drawn above the page. */
  const see = (b: Box) => (camera && !layerOf(el) ? camera.see(b) : b);

  /** Box of the current target. A target that left the page keeps its last known box. */
  const currentBox = () => (el && !isReady(el) && seen ? seen.box : boxOf(el));

  /** Where a scroller shows its content, in viewport pixels. */
  function portOf(s: Element, a: Axis): [number, number] {
    if (s === document.scrollingElement) return [0, a === "x" ? innerWidth : innerHeight];
    camera?.lift();
    const b = s.getBoundingClientRect();
    return a === "x" ? [b.left, b.right] : [b.top, b.bottom];
  }

  /** Whether `node` is in full view inside a sticky box that holds its place, so that scrolling would not move it. */
  function isHeld(node: Element, box: Element, css: CSSStyleDeclaration, a: Axis): boolean {
    if (css.position !== "sticky") return false;
    const root = document.scrollingElement!;
    let s = parentOf(box);
    while (s && s !== document.body && s !== root && /visible|clip/.test(getComputedStyle(s).overflowY)) s = parentOf(s);
    const [start, end] = portOf(!s || s === document.body ? root : s, a);
    const [near, far] = a === "x" ? (["left", "right"] as const) : (["top", "bottom"] as const);
    const [b, n] = [box.getBoundingClientRect(), node.getBoundingClientRect()];
    const stuck = Math.abs(b[near] - start - parseFloat(css[near])) < 1 || Math.abs(end - b[far] - parseFloat(css[far])) < 1;
    return stuck && n[near] >= start - 1 && n[far] <= end + 1;
  }

  /** Ancestors that scroll along the axis, inner to outer. Ends at an ancestor that scrolling does not move. */
  function scrollChain(node: Element | null, a: Axis): Element[] {
    if (!node) return [];
    const out: Element[] = [];
    const root = document.scrollingElement!;
    // An absolute element takes no part in the scrolling of a box that it is not positioned in.
    let loose = false;
    for (let n: Element | null = node; n && n !== root && n !== document.body; n = parentOf(n)) {
      const css = getComputedStyle(n);
      if (css.position !== "static" || css.transform !== "none") loose = false;
      const more = a === "x" ? n.scrollWidth > n.clientWidth : n.scrollHeight > n.clientHeight;
      if (n !== node && !loose && more && /auto|scroll/.test(a === "x" ? css.overflowX : css.overflowY)) out.push(n);
      if (css.position === "fixed" || isHeld(node, n, css, a)) return out;
      if (css.position === "absolute") loose = true;
    }
    // Pages often hide sideways overflow on purpose. Scrolling there would reveal it.
    const cut = a === "x" && [root, document.body].some((n) => /hidden|clip/.test(getComputedStyle(n).overflowX));
    return cut ? out : [...out, root];
  }

  const scrollSpeed = (a: Axis) => chain[a].reduce((v, s) => v - (scrolls[a].get(s)?.pos.velocity ?? 0), 0);
  const scrollSum = () => {
    const sum = (a: Axis) => chain[a].reduce((v, s) => v + offset(s, a), 0);
    return { x: sum("x"), y: sum("y") };
  };
  /** How far the target still has to travel because of our own scrolling. */
  const scrollRest = (a: Axis, around = chain) => around[a].reduce((v, s) => v - ((scrolls[a].get(s)?.to ?? offset(s, a)) - offset(s, a)), 0);

  /** Where the browser would really stop, given scroll snapping. Snapping stays off until we arrive. */
  function snapped(s: Element, a: Axis, to: number): number {
    const { style } = s as HTMLElement;
    const own = snaps.get(s) ?? style.scrollSnapType;
    const pos = offset(s, a);
    style.scrollSnapType = own;
    if (getComputedStyle(s).scrollSnapType === "none") return to;
    scrollTo(s, a, to);
    const end = offset(s, a);
    snaps.set(s, own);
    style.scrollSnapType = "none";
    scrollTo(s, a, pos);
    return end;
  }

  function restoreSnap() {
    for (const [s, own] of snaps) {
      if (AXES.some((a) => scrolls[a].has(s))) continue;
      (s as HTMLElement).style.scrollSnapType = own;
      snaps.delete(s);
    }
  }

  function planScroll(step?: Anchor): number {
    const space = step?.scrollOffset ?? setting("scrollOffset");
    const one = rectOf(el);
    const all = union([one, ...beams.flatMap((b) => (b.el ? [rectOf(b.el)] : []))]);
    // Bring everything that is lit into view, if there is room for it.
    const box = all.w <= innerWidth && all.h + (space ?? 96) * 2 <= innerHeight ? all : one;
    const root = document.scrollingElement;
    let far = 0;
    for (const a of AXES) {
      const size = a === "x" ? box.w : box.h;
      let shift = 0;
      for (const s of chain[a]) {
        const [start, end] = portOf(s, a);
        const margin = a === "x" ? 20 : (space ?? (s === root ? 96 : 20));
        // Sideways, only a target that is really cut off is worth moving things for.
        const slack = a === "x" ? shape.pad.x.map((p) => -p - 1) as [number, number] : [margin, margin];
        const rtl = a === "x" && getComputedStyle(s).direction === "rtl";
        const range = a === "x" ? s.scrollWidth - s.clientWidth : s.scrollHeight - s.clientHeight;
        const pos = offset(s, a);
        const running = scrolls[a].get(s);
        let to = running?.to ?? pos;
        const at = box[a] - size / 2 + shift - (to - pos);
        if (at < start + slack[0]! || at + size > end - slack[1]!) {
          const room = end - start;
          const fits = size + margin * 2 <= room;
          const wanted = fits ? start + (room - size) * (a === "x" ? 0.5 : 0.42) : rtl ? end - margin - size : start + margin;
          to = snapped(s, a, clamp(to + at - wanted, rtl ? -range : 0, rtl ? 0 : range));
          if (running) running.to = to;
          else if (Math.abs(to - pos) > 1) scrolls[a].set(s, { pos: new Spring(pos), to });
        }
        shift -= to - pos;
        far = Math.max(far, Math.abs(to - pos));
      }
    }
    restoreSnap();
    return far;
  }

  function stopScrolling() {
    const lights = [{ light, box: currentBox }, ...beams.map((b) => ({ light: b.light, box: () => boxOf(b.el ?? el) }))];
    const were = scrolls.x.size + scrolls.y.size && lights.map((l) => l.box());
    for (const a of AXES) {
      if (!scrolls[a].size) continue;
      light[a].velocity += scrollSpeed(a);
      scrolls[a].clear();
      absorbCard = true;
    }
    restoreSnap();
    // Other parts can be visible here than where the scrolling would have ended.
    if (were) lights.forEach((l, n) => {
      const now = l.box();
      for (const k of KEYS) l.light[k].value += were[n]![k] - now[k];
    });
  }

  /** Re-anchors the light to another element without moving it or losing its speed. */
  function anchor(next: Element | null, step?: Anchor) {
    let now = currentBox();
    if (camera && !layerOf(el) && layerOf(next)) {
      // The light leaves the page, so from here on it counts where it is on the screen.
      const at = { ...now };
      for (const k of KEYS) at[k] += light[k].value;
      const on = camera.see(at);
      now = { ...now };
      for (const k of KEYS) now[k] += on[k] - at[k];
    }
    const also = (next && step?.also) || [];
    while (beams.length < also.length) split(now);
    const oldSpeed = { x: scrollSpeed("x"), y: scrollSpeed("y") };
    el = next;
    shape = shapeOf(step);
    chain = chainOf(next);
    near = { el: null, box: null };
    beams.forEach((b, n) => {
      b.popup = false;
      b.target = also[n] ?? null;
      b.el = b.target ? find(b.target) : null;
    });
    const far = closing || (step?.scroll ?? setting("scroll")) === false ? 0 : planScroll(step);
    const box = boxOf(el);
    for (const k of KEYS) light[k].value += now[k] - box[k];
    beams.forEach((b) => aim(b, b.el));
    for (const l of [light, ...beams.map((b) => b.light)]) {
      for (const a of AXES) l[a].velocity += oldSpeed[a] - scrollSpeed(a);
    }
    const travel = Math.max(far, Math.hypot(light.x.value, light.y.value));
    move = tune({ response: 0.5 + Math.min(0.35, travel / 5000), bounce: 0.14 });
    // The page scrolls on the same spring, and a page that overshoots feels broken.
    if (far) move.bounce = 0;
    seen = { box, rect: rectOf(el), scroll: scrollSum() };
    absorbCard = true;
    if (calm()) {
      for (const l of [light, ...beams.map((b) => b.light)]) for (const k of KEYS) Object.assign(l[k], { value: 0, velocity: 0 });
      for (const a of AXES) for (const s of scrolls[a].values()) s.pos.value = s.to;
    }
  }

  function chainOf(node: Element | null) {
    const around = { x: scrollChain(node, "x"), y: scrollChain(node, "y") };
    if (node) chains.set(node, around);
    return around;
  }

  /** A new light that splits off from the main one. */
  function split(box: Box): Beam {
    const twin = newLight();
    for (const k of KEYS) Object.assign(twin[k], light[k]);
    const beam: Beam = { target: null, el: null, light: twin, box, rect: box };
    beams.push(beam);
    return beam;
  }

  /** Points a beam at another element without moving it. */
  function aim(b: Beam, next: Element | null) {
    b.el = next;
    if (next) chainOf(next);
    const box = boxOf(next ?? el);
    for (const k of KEYS) b.light[k].value += b.box[k] - box[k];
    b.box = box;
    b.rect = rectOf(next ?? el);
  }

  /** Menus, lists and dialogs that are open on top of the page, or that belong to what is lit. Found the way screen readers do. */
  function popups(): Element[] {
    if (!el || (visit && steps()[visit.i]?.interactive === false)) return [];
    const lit = [el, ...beams.flatMap((b) => (b.el && !b.popup ? [b.el] : []))];
    const own = lit.length;
    // Grows on the way, since a menu can open another one.
    for (const node of lit) {
      for (const n of [node, ...node.querySelectorAll('[aria-expanded="true"]')]) {
        const id = n.getAttribute("aria-expanded") === "true" && n.getAttribute("aria-controls")?.split(" ")[0];
        const box = id && (n.getRootNode() as Document).getElementById(id);
        // Some libraries point at a wrapper as large as the screen.
        const menu = box && (box.matches(POPUP) ? box : (box.querySelector(POPUP) ?? box));
        if (menu && isOpen(menu) && !lit.some((l) => l.contains(menu))) lit.push(menu);
      }
    }
    // Many libraries add theirs to the end of the page without saying what it belongs to.
    for (const n of document.querySelectorAll(OVERLAY)) {
      const apart = [...document.body.children].find((c) => c.contains(n));
      if (isOpen(n) && apart && !apart.contains(outer(el)) && !n.closest(".fs-root") && !lit.some((l) => l.contains(n))) lit.push(n);
    }
    return lit.slice(own);
  }

  /** Lights the menus that opened since the step began, so that they can be seen and used. */
  function followPopups() {
    const open = popups();
    ignored = ignored.filter((n) => open.includes(n));
    for (const b of beams) if (b.popup && !open.includes(b.target as Element)) b.target = null;
    for (const n of open) {
      if (!ignored.includes(n) && !beams.some((b) => b.target === n)) Object.assign(split(currentBox()), { target: n, popup: true });
    }
  }

  /**
   * A layout change moves the target without any scrolling: spring over it, don't jump.
   * Sticky targets move in the content but not on screen, so both have to change.
   */
  function absorb(l: Light, from: Box, to: Box, scrolled: Record<Axis, number>) {
    for (const k of KEYS) {
      const onScreen = to[k] - from[k];
      const inContent = k === "x" || k === "y" ? onScreen + scrolled[k] : onScreen;
      const jump = Math.abs(onScreen) < Math.abs(inContent) ? onScreen : inContent;
      if (Math.abs(jump) <= 2) continue;
      l[k].value -= jump;
      absorbCard = true;
    }
  }

  /** Moves a light along and returns what it covers now. */
  function shine(l: Light, box: Box, dt: number): Box {
    l.x.step(0, dt, move);
    l.y.step(0, dt, move);
    for (const k of ["w", "h", "r"] as const) l[k].step(0, dt, tune(SIZE));
    const hole = { ...box };
    for (const k of KEYS) hole[k] += l[k].value;
    // Fast travel stretches the light along its path, like a real beam being swung.
    // Only the light's own speed counts, so it stays put when the user scrolls.
    const vx = calm() ? 0 : l.x.velocity + scrollSpeed("x");
    const vy = calm() ? 0 : l.y.velocity + scrollSpeed("y");
    const sx = Math.min(Math.abs(vx) * 0.03, 56);
    const sy = Math.min(Math.abs(vy) * 0.03, 56);
    hole.x -= (Math.sign(vx) * sx) / 2;
    hole.y -= (Math.sign(vy) * sy) / 2;
    hole.w = Math.max(0, hole.w + sx - sy * 0.12);
    hole.h = Math.max(0, hole.h + sy - sx * 0.12);
    hole.r = clamp(hole.r, 0, Math.min(hole.w, hole.h) / 2);
    return hole;
  }

  /** Box of the element that the step wants the card next to. */
  function besideBox(): Box | null {
    const target = !closing && steps()[index]?.beside;
    if (!target) return null;
    if (!near.el || !isReady(near.el)) {
      near.el = find(target);
      if (near.el) chainOf(near.el);
    }
    if (!near.el) return (near.box = null);
    const box = boxOf(near.el);
    // A big step is a change of the layout, which the card should not jump along with.
    if (near.box && Math.hypot(box.x - near.box.x, box.y - near.box.y) > 40) absorbCard = true;
    return (near.box = box);
  }

  function place(box: Box, fallback = box): { x: number; y: number; side: Side | null } {
    const w = cardWidth();
    const h = cardHeight;
    const mid = { x: innerWidth / 2, y: innerHeight / 2, side: null };
    if (!el && !near.box) return mid;
    const room: Record<Side, number> = {
      bottom: innerHeight - (box.y + box.h / 2) - h,
      top: box.y - box.h / 2 - h,
      right: innerWidth - (box.x + box.w / 2) - w,
      left: box.x - box.w / 2 - w,
    };
    const step = steps()[index];
    const order = [spot?.side, step?.side, "bottom", "top", "right", "left"] as const;
    const side = order.find((s) => s && room[s] >= GAP + EDGE);
    if (!side && fallback !== box) return place(fallback);
    if (!side) return { ...mid, y: innerHeight - h / 2 - EDGE };
    const out = { bottom: [0, 1], top: [0, -1], right: [1, 0], left: [-1, 0] }[side] as [number, number];
    const line = { start: -1, center: 0, end: 1 }[step?.align ?? "center"];
    return {
      side,
      x: clamp(box.x + out[0] * (box.w / 2 + GAP + w / 2) + (out[1] && line) * (box.w - w) / 2, EDGE + w / 2, innerWidth - EDGE - w / 2),
      y: clamp(box.y + out[1] * (box.h / 2 + GAP + h / 2) + (out[0] && line) * (box.h - h) / 2, EDGE + h / 2, innerHeight - EDGE - h / 2),
    };
  }

  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const dt = clamp((now - last) / 1000, 0.001, 1 / 15) * speed;
    last = now;
    if (!ui) return;

    // Frameworks replace nodes on re-render, so a lost target is looked up again.
    if (visit && !pending && !closing && el && !isReady(el)) {
      pending = Object.assign(visit, { phase: "target" as const, until: now + patience(), from: "" });
    }
    advance();
    if (!ui) return;

    for (const a of AXES) {
      for (const [s, m] of scrolls[a]) {
        m.pos.step(m.to, dt, move);
        const done = Math.abs(m.pos.value - m.to) < 0.3 && Math.abs(m.pos.velocity) < 5;
        scrollTo(s, a, done ? m.to : m.pos.value);
        if (done) scrolls[a].delete(s);
      }
    }
    restoreSnap();
    camera?.lift();

    if (!closing && !pending && dimmed() && frames++ % 6 === 0) followPopups();
    const box = currentBox();
    const rect = el && !isReady(el) && seen ? seen.rect : rectOf(el);
    const scroll = scrollSum();
    const scrolled = seen ? { x: scroll.x - seen.scroll.x, y: scroll.y - seen.scroll.y } : { x: 0, y: 0 };
    if (seen) absorb(light, seen.rect, rect, scrolled);
    seen = { box, rect, scroll };

    dim.step(closing ? 0 : 1, dt, FADE);
    dark.step(dimmed() ? 1 : 0, dt, FADE);
    shown.step(closing || showing < 0 ? 0 : 1, dt, closing ? FADE : tune(SIZE));

    const hole = shine(light, box, dt);
    // A beam on its way back is done once it sits inside the main light.
    beams = beams.filter((b) => b.target || KEYS.some((k) => Math.abs(b.light[k].value - light[k].value) > 1));
    const holes = beams.map((b) => {
      const node = b.target ? (b.el && isReady(b.el) ? b.el : find(b.target)) : null;
      if (node !== b.el) aim(b, node);
      const whole = b.el ? rectOf(b.el) : rect;
      absorb(b.light, b.rect, whole, scrolled);
      b.rect = whole;
      b.box = b.el ? boxOf(b.el) : box;
      return shine(b.light, b.box, dt);
    });

    // The card goes where the target will be once the camera has arrived.
    const ends = (b: Box, c = chain): Box => ({ ...b, x: b.x + scrollRest("x", c), y: b.y + scrollRest("y", c) });
    const shot = camera?.frame(ends(wide() ? boxOf(null) : box), { w: cardWidth(), h: cardHeight });
    const film = (b: Box) => (camera && shot ? camera.through(shot, b) : b);
    if (camera && shot) camera.step(shot, dt, { x: scrollSpeed("x"), y: scrollSpeed("y") });

    const beside = besideBox();
    const around = (beside && chains.get(near.el!)) || chain;
    const at = closing
      ? { x: el ? see(box).x : (spot?.x ?? 0), y: el ? see(box).y : (spot?.y ?? 0), side: null }
      : place(...([beside ?? union([box, ...beams.flatMap((b) => (b.el ? [b.box] : []))]), beside ?? box].map((b) => film(ends(b, around))) as [Box, Box]));
    if (spot && (absorbCard || at.side !== spot.side)) {
      card.x.value += spot.x - at.x;
      card.y.value += spot.y - at.y;
      if (calm()) card.x.value = card.y.value = 0;
    }
    absorbCard = false;
    spot = at;
    if (pull === null) card.x.step(0, dt, tune(CARD));
    else card.x.value = pull;
    card.y.step(0, dt, tune(CARD));
    card.w.step(cardWidth(), dt, tune(SIZE));
    card.h.step(cardHeight, dt, tune(SIZE));

    if (playing && !pending && !closing && showing >= 0 && pull === null && !final && !gated && !steps()[index]?.require && ui.idle()) {
      played += dt * 1000;
      if (played >= setting("autoPlay")!) goTo(after(index));
      if (!ui) return;
    }

    ui.draw(see(hole), holes.map(see), dim.value, dim.value * dark.value, { x: at.x + card.x.value, y: at.y + card.y.value, w: card.w.value, h: card.h.value }, shown.value);
    camera?.shoot();
    if (closing && dim.value < 0.004 && shown.value < 0.004 && (!camera || camera.landed())) teardown();
  }

  function onRoute(route: string | undefined): boolean {
    if (!route || !options.navigate) return true;
    const here = path("");
    if (here === home(route) || here === landed.get(route)) return true;
    if (!pending?.from || pending.from === here) return false;
    landed.set(route, here);
    return true;
  }

  /** Runs what the step wants done when it is left. Waits for its `before` to finish first. */
  function leave(v: Visit | null) {
    if (!v?.began) return;
    v.began = false;
    const undo = () => {
      try {
        stepsOf(v.tour)[v.i]?.after?.();
      } catch (e) {
        console.error(e);
      }
    };
    if (v.work) v.work.then(undo);
    else undo();
  }

  /**
   * `from` is the path the app itself is already leaving, so `navigate` is not needed.
   * `missed` is the visit to an optional step that was left out, if this one follows from it.
   */
  function goTo(i: number, dir = Math.sign(i - index) || 1, from?: string, missed?: Visit): void {
    if (!ui || closing || i < 0) return;
    if (i >= steps().length) return end("done");
    const step = steps()[i]!;
    if (isOff(step)) {
      const to = past(i, dir);
      return to < 0 ? undefined : goTo(to, dir, undefined, missed);
    }
    // Asked for again while optional steps are being left out: it is already past them.
    if (!missed && pending && pending !== visit && pending.asked === i) return;
    if (pending ? pending.i === i : visit?.i === i && (el || !step.target)) return;
    const old = [pending, visit];
    const next: Visit = { tour: name, i, dir, phase: "route", until: performance.now() + patience(), asked: missed?.asked ?? i, since: missed?.since ?? performance.now(), from: from ?? path(""), began: false };
    pending = next;
    keep({ at: { tour: name, index: i } });
    old.forEach(leave);
    if (pending !== next) return;
    if (from === undefined && !onRoute(step.route)) {
      next.since = 0;
      options.navigate!(step.route!);
    }
    advance();
    if (pending === next) ui?.busy(true);
  }

  /** Whether the step in the card lets the user go on. If not, the card says so. */
  function met(): boolean {
    const ok = showing === index && !fresh ? steps()[index]?.require?.() : true;
    if (ok !== false && typeof ok !== "string") return true;
    ui?.nudge(ok || undefined);
    return false;
  }

  /** The user wants to go on. */
  function forward() {
    if (!ui || closing || !met()) return;
    if (gated) ui.nudge();
    else goTo(after(index));
  }

  /** Takes the pending step as far as it can go right now: route, then `before`, then target. */
  function advance() {
    const p = pending;
    const step = p && steps()[p.i];
    if (!p || !step || p.phase === "before") return;
    if (p.phase === "route") {
      if (!onRoute(step.route)) return performance.now() > p.until ? giveUp(p, step) : undefined;
      p.phase = "before";
      p.began = true;
      const look = () => {
        if (step.before || !p.since) p.since = performance.now();
        // Several optional steps in a row share one wait, or leaving them out would take that long for each.
        Object.assign(p, { phase: "target", until: (step.optional ? p.since : performance.now()) + patience(step), work: undefined });
      };
      let work: unknown;
      try {
        work = step.before?.();
      } catch (e) {
        console.error(e);
      }
      if (typeof (work as PromiseLike<unknown> | undefined)?.then === "function") {
        p.work = Promise.resolve(work).catch(console.error).then(look);
        return;
      }
      look();
      if (pending !== p) return;
    }
    if (!step.target) return settle(p, null);
    const node = onRoute(step.route) ? find(step.target) : null;
    if (node) settle(p, node);
    else if (performance.now() > p.until) giveUp(p, step);
  }

  function giveUp(p: Visit, step: S) {
    options.onMissing?.({ tour: name, index: p.i, target: step.target, lost: p === visit });
    if (pending !== p) return;
    // The current step stays even if its target went away.
    if (step.optional && p !== visit) {
      const i = past(p.i, p.dir);
      return i < 0 ? goTo(index) : goTo(i, p.dir, undefined, p);
    }
    console.warn(`[followspot] The target of step ${p.i + 1} never appeared, showing it without a light.`, step.target ?? step.route);
    settle(p, null);
  }

  function settle(p: Visit, node: Element | null) {
    const { i } = p;
    const step = steps()[i]!;
    const previous = fresh ? -1 : showing;
    const dir = Math.sign(i - index);
    // Focus on a target that is no longer lit would be stuck behind the dark. Safari
    // does not focus a clicked button at all, which leaves it on the body.
    const active = focused();
    const stranded = showing >= 0 && el !== node && (!active || active === document.body || within(active, el));
    const again = p === visit;
    if (i > index && showing >= 0 && !fresh) cameFrom.set(i, index);
    pending = null;
    visit = p;
    index = i;
    played = 0;
    final = isLast(i);
    ui!.busy(false);
    if (showing < 0) {
      const birth = currentBox();
      spot = { x: birth.x, y: birth.y, side: null };
      for (const s of [card.x, card.y]) Object.assign(s, { value: 0, velocity: 0 });
    }
    spot = spot && { ...spot, side: null };
    anchor(node, step);
    if (!again) ignored = popups();
    const changed = fresh || showing !== i;
    if (changed) cardHeight = ui!.show(i, dir);
    ui!.raise(node);
    gated = !!(node && step.advanceOn) || !!step.choices;
    ui!.arm(step.interactive === false, !!(node && step.cursor));
    hook(p, node, step.advanceOn);
    if (showing < 0) {
      Object.assign(card.w, { value: cardWidth(), velocity: 0 });
      Object.assign(card.h, { value: cardHeight, velocity: 0 });
    }
    const field = step.focus && node && (node.matches(FOCUSABLE) ? node : node.querySelector(FOCUSABLE));
    if (field) (field as HTMLElement).focus({ preventScroll: true });
    else if ((showing < 0 || stranded) && !isTyping()) ui!.focus();
    if (!changed) return;
    showing = i;
    fresh = false;
    keep({ at: { tour: name, index: i, path: path("") } });
    emit();
    options.onStepChange?.({ tour: name, index: i, previous });
  }

  /** The user is writing in the lit element, so the focus stays there. */
  function isTyping(): boolean {
    const active = focused();
    return !!active?.matches(FIELD) && within(active, el) && steps()[index]?.interactive !== false;
  }

  function hook(p: Visit, node: Element | null, trigger?: string | Trigger) {
    unhook();
    unhook = () => {};
    if (!node || !trigger) return;
    const { event: type, when } = typeof trigger === "string" ? { event: trigger } as Trigger : trigger;
    const on = (e: Event) => {
      const link = (e.target as Element).closest<HTMLAnchorElement>("a[href]");
      const route = link && steps()[after(p.i)]?.route;
      const from = link && route && path(link.href) === home(route) ? path("") : undefined;
      // Give the app's own handlers a chance to run first.
      const { target } = e;
      setTimeout(() => {
        if (visit !== p || index !== p.i) return;
        // Once an event is over, a target inside a shadow root is hidden again.
        if (e.target !== target) Object.defineProperty(e, "target", { value: target });
        if ((!when || when(e)) && met()) goTo(after(p.i), 1, from);
      });
    };
    // Capture also catches events that do not bubble, such as focus on an inner input.
    node.addEventListener(type, on, true);
    unhook = () => node.removeEventListener(type, on, true);
  }

  function start(from: Element | null = null, at?: number | string, tour = first()) {
    const { length } = stepsOf(tour);
    if (!length) return console.warn(`[followspot] There is no tour "${tour}", or it has no steps.`);
    turn++;
    if (hand) rest();
    const kept = options.resume === false && progress.at?.tour === tour ? progress.at.index : 0;
    const to = clamp(indexOf(at ?? kept, tour), 0, length - 1);
    if (ui) {
      if (tour !== name || tour === SOLO) {
        // The light goes straight on to the other tour.
        if (!closing && !(tour === SOLO && name === SOLO)) finish("close");
        name = tour;
        index = to - 1;
        fresh = true;
        cameFrom.clear();
      }
      if (from) origin = from;
      playing = !!setting("autoPlay") && !calm();
      film();
      const revived = closing;
      closing = false;
      goTo(to);
      if (showing >= 0 && !isTyping()) ui.focus();
      if (revived) emit();
      return;
    }
    name = tour;
    playing = !!setting("autoPlay") && !calm();
    fresh = false;
    cameFrom.clear();
    origin = from;
    closing = false;
    index = to;
    showing = -1;
    // Safari does not focus a button on click, so prefer the trigger itself.
    returnFocus = from ?? document.activeElement;
    ui = mount();
    film();
    // Born from the trigger, or an iris closing in from the whole screen.
    // The light waits there if the first target is not on the page yet.
    el = from;
    shape = shapeOf();
    chain = { x: scrollChain(from, "x"), y: scrollChain(from, "y") };
    seen = null;
    beams = [];
    const iris = { w: innerWidth * 1.3, h: innerHeight * 1.3, r: 80 };
    for (const k of KEYS) Object.assign(light[k], { value: from || !(k in iris) ? 0 : iris[k as "w"], velocity: 0 });
    for (const s of [dim, shown]) Object.assign(s, { value: 0, velocity: 0 });
    Object.assign(dark, { value: dimmed() ? 1 : 0, velocity: 0 });
    last = performance.now();
    raf = requestAnimationFrame(frame);
    goTo(to);
  }

  function film() {
    if (!camera && setting("camera") && !calm()) camera = createCamera();
  }

  /** The hand lets go, and the user has the tour. */
  function rest() {
    hand?.remove();
    hand = null;
    emit();
  }

  async function play(from?: Element | null, at?: number | string, tour?: string) {
    const goesOn = state().active && at === undefined && (tour === undefined || tour === name);
    if (!goesOn) start(from, at, tour);
    // Nothing moves by itself for someone who asked for less motion.
    if (!ui || hand || calm()) return;
    const mine = turn;
    const { createHand } = await import("./hand.ts");
    if (mine !== turn || !ui || closing || hand) return;
    playing = false;
    hand = createHand({
      root: ui.root,
      find,
      rate: () => speed,
      over: rest,
      forward,
      scene() {
        if (!visit || pending || fresh || showing !== index) return null;
        const { act, advanceOn, choices } = steps()[index]!;
        const event = typeof advanceOn === "string" ? advanceOn : advanceOn?.event;
        const acts = act ? [act].flat().map((a) => (a === "click" ? {} : a)) : choices ? [{ on: ".fs-choices button" }] : event === "click" ? [{}] : [];
        return { id: visit, acts, el, gated };
      },
    });
    emit();
  }

  /** Without `pick` it only goes on with a tour that was left half way. */
  async function auto(pick?: () => string) {
    const mine = ++turn;
    const ok = await ready();
    // If the store is down, stay quiet instead of showing everyone the tour again.
    if (options.remember && !ok) return;
    let patient = performance.now() + (options.wait ?? 3000);
    while (mine === turn && !ui) {
      const tour = pick?.();
      const open = options.remember ? progress.at : undefined;
      // Left half way, and only the user may go on with it.
      if (open && options.resume === false && open.tour === tour) return;
      const goal: Progress["at"] =
        (options.resume !== false && open) || (tour !== undefined && !progress.seen[tour] ? { tour, index: 0 } : undefined);
      if (!goal) return;
      const list = stepsOf(goal.tour);
      if (list.length) {
        if (isHere(list[goal.index]?.route, goal === progress.at ? goal : undefined)) return start(null, goal.index, goal.tour);
      } else if (performance.now() > patient) {
        // Steps can come from a server, so keep waiting for them.
        patient = Infinity;
        console.warn(`[followspot] The tour "${goal.tour}" has no steps yet.`);
      }
      await new Promise((r) => setTimeout(r, 300));
    }
  }

  /**
   * Whether the user is on the step's page. After a reload a redirect can have changed the path, so then
   * the page the step was last shown on counts too, or before that one that ends in the route.
   */
  function isHere(route: string | undefined, at?: Progress["at"]): boolean {
    const here = path("");
    if (!route || here === home(route) || here === landed.get(route)) return true;
    if (!at || (at.path ? here !== at.path : !path(route) || !here.endsWith(path(route)))) return false;
    landed.set(route, here);
    return true;
  }

  /** Lets go of the current step and of one on its way in. */
  function abandon() {
    const old = [pending, visit];
    pending = visit = null;
    unhook();
    unhook = () => {};
    old.forEach(leave);
  }

  /** Writes the tour off as ended. The light is still on. */
  function finish(reason: EndReason) {
    const index = fresh ? -1 : showing;
    abandon();
    const stays = options.resume === false && reason !== "done" && reason !== "skip" && steps().length > 1;
    // Finished once is finished, even if a second run is cut short.
    keep({ seen: { ...progress.seen, [name]: progress.seen[name] === "done" ? "done" : reason }, at: stays ? progress.at : undefined });
    // A tour whose steps were all skipped showed nothing, so it was not completed.
    options.onEnd?.({ tour: name, completed: reason === "done" && index >= 0, index, reason });
  }

  function end(reason: EndReason = "close") {
    if (!ui || closing) return;
    stopScrolling();
    hand?.remove();
    hand = null;
    if (reason === "done" && setting("celebrate") && showing >= 0 && !calm()) {
      const { x, y } = el ? boxOf(el) : (spot ?? boxOf(null));
      const at = see({ x, y, w: 0, h: 0, r: 0 });
      burst(at.x, at.y);
    }
    closing = true;
    const b = origin?.isConnected ? origin.getBoundingClientRect() : null;
    if (b && b.bottom > 0 && b.top < innerHeight) anchor(origin);
    if (returnFocus instanceof HTMLElement) returnFocus.focus({ preventScroll: true });
    finish(reason);
    if (closing) ui.raise(el);
    emit();
  }

  function teardown() {
    cancelAnimationFrame(raf);
    hand?.remove();
    hand = null;
    ui?.remove();
    ui = null;
    camera?.remove();
    camera = null;
    stopScrolling();
    abandon();
    pull = null;
    closing = false;
  }

  function destroy() {
    // Frameworks may clean up on the server too, where nothing was ever shown.
    if (typeof document === "undefined") return;
    const { active } = state();
    turn++;
    hints?.remove();
    hints = null;
    teardown();
    if (active) emit();
  }

  function mount() {
    const root = document.createElement("div");
    root.className = "fs-root";
    /** -1 where people read from right to left, so that forward is to the left. */
    const flip = () => (getComputedStyle(root).direction === "rtl" ? -1 : 1);
    root.popover = "manual"; // The top layer beats every z-index in the host app.
    const footer = options.custom
      ? ""
      : `<div class="fs-foot"><div class="fs-count"></div>
          <button type="button" class="fs-back"></button><button type="button" class="fs-next"></button></div>
        <button type="button" class="fs-close"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8"/></svg></button>`;
    root.innerHTML = `<svg class="fs-dim" aria-hidden="true"><g><path fill-rule="evenodd"/></g></svg><div class="fs-blur" aria-hidden="true"></div><div class="fs-rays" aria-hidden="true"></div><div class="fs-ring"></div>
      <div class="fs-card" role="dialog" tabindex="-1">
        <div class="fs-panes" aria-live="polite"></div>${footer}
      </div>
      <div class="fs-cursor" aria-hidden="true" hidden><i></i><b><svg viewBox="0 0 24 24"><path d="M2 2l7.2 18.4 2.7-7.6 7.7-2.6z"/></svg></b></div>`;
    document.body.append(root);
    root.showPopover();
    unzoom(root);
    const q = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
    const dimEl = root.querySelector<SVGPathElement>(".fs-dim path")!;
    const id = `fs-cut-${ids++}`;
    // While there are several lights they share one outline, drawn around all of them together.
    const dark = dimEl.parentElement!;
    dark.insertAdjacentHTML("beforeend", `<clipPath id="${id}"><path clip-rule="evenodd"/></clipPath><g class="fs-line" clip-path="url(#${id})"><path/><path/></g>`);
    const [whole, ...lines] = dark.querySelectorAll("clipPath path, .fs-line path");
    const [ring, cardEl, panes] = [q(".fs-ring"), q(".fs-card"), q(".fs-panes")];
    const foot = root.querySelector<HTMLElement>(".fs-foot");
    const next = root.querySelector<HTMLButtonElement>(".fs-next");
    const back = root.querySelector<HTMLButtonElement>(".fs-back");
    const close = root.querySelector<HTMLButtonElement>(".fs-close");
    const count = root.querySelector<HTMLElement>(".fs-count");
    const cursor = q(".fs-cursor");
    /** Cuts for the extra lights. Each one clips the dark once more, so overlapping lights add up. */
    const cuts: { clip: SVGElement; path: SVGElement; group: SVGElement; ring: HTMLElement }[] = [];
    const rays = q(".fs-rays");
    const blur = q(".fs-blur");
    /** Puts on what differs per tour or step. */
    function dress() {
      const effect = setting("effect");
      root.classList.toggle("fs-pulse", effect === "pulse");
      rays.hidden = effect !== "beam";
      if (!close || close.isConnected === closable()) return;
      if (closable()) return cardEl.append(close);
      const had = document.activeElement === close;
      close.remove();
      if (had) cardEl.focus({ preventScroll: true });
    }
    dress();
    let from = { x: 0, y: 0 };
    let demo: Animation[] = [];
    if (next) next.onclick = forward;
    if (close) close.onclick = () => end("close");
    if (back) {
      back.onclick = (e) => {
        if (!isFirst(index)) goTo(before(index), -1);
        // Skip takes the place of Back, so a quick double click on Back must not hit it.
        else if (e.detail < 2) end("skip");
      };
    }
    dimEl.onclick = () => {
      if (setting("outside") === "close" && closable()) end("outside");
      else if (setting("outside") === "next" || gated) forward();
    };
    const leaving = new Set<() => void>();
    let clear = () => {};

    const abort = new AbortController();
    const on = { signal: abort.signal, passive: true };
    addEventListener("wheel", stopScrolling, on);
    addEventListener("touchmove", stopScrolling, on);
    addEventListener("resize", () => {
      absorbCard = true;
      if (showing >= 0) cardHeight = fit();
    }, on);
    addEventListener("keydown", (e) => {
      if (closing || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      playing = false;
      if (e.key === "Tab") return keepFocus(e);
      const on = e.composedPath()[0] as Element;
      if (setting("keyboard") === false || on.closest?.(FIELD)) return;
      if (beams.some((b) => b.popup && b.el?.contains(on))) return;
      // On a page that is in use the keys belong to the page.
      if (!dimmed() && on !== document.body && !cardEl.contains(on)) return;
      if (e.key === "Escape" && closable()) end("escape");
      const way = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!way) return;
      if (way === flip()) return forward();
      goTo(before(index), -1);
    }, { signal: abort.signal });

    cardEl.addEventListener("pointerdown", (down) => {
      playing = false;
      if (down.pointerType !== "touch" || !down.isPrimary || down.defaultPrevented || closing) return;
      if ((down.composedPath()[0] as Element).closest(FIELD)) return;
      const began = card.x.value;
      let at = { x: down.clientX, t: down.timeStamp };
      let pace = 0;
      const stop = new AbortController();
      const during = { signal: stop.signal };
      const canGo = (dx: number) => (dx * flip() < 0 ? !gated && !isLast(index) : !isFirst(index));
      cardEl.addEventListener("pointermove", (e) => {
        if (e.pointerId !== down.pointerId) return;
        const dx = e.clientX - down.clientX;
        if (pull === null && Math.abs(dx) < 8) return;
        // From here on it is no tap. The card keeps the finger even if what it touched goes away.
        if (pull === null) cardEl.setPointerCapture(e.pointerId);
        // Nothing on that side: the card gives a little and pulls back.
        pull = began + (canGo(dx) ? dx : Math.sign(dx) * 40 * (1 - Math.exp(-Math.abs(dx) / 110)));
        pace = 0.6 * pace + (0.4 * (e.clientX - at.x)) / Math.max(1, e.timeStamp - at.t);
        at = { x: e.clientX, t: e.timeStamp };
      }, during);
      const release = (e: PointerEvent) => {
        if (e.pointerId !== down.pointerId) return;
        stop.abort();
        if (pull === null) return;
        const dx = e.clientX - down.clientX;
        pull = null;
        card.x.velocity = clamp(pace * 1000, -2500, 2500);
        // Far enough, or a quick flick the same way.
        if (e.type === "pointercancel" || !canGo(dx) || (Math.abs(dx) < 80 && (Math.abs(dx) < 16 || pace * Math.sign(dx) < 0.4))) return;
        if (dx * flip() < 0) forward();
        else goTo(before(index), -1);
      };
      cardEl.addEventListener("pointerup", release, during);
      cardEl.addEventListener("pointercancel", release, during);
    }, on);

    /** Tab goes round the card and the lit element. Whatever is behind the dark is out of reach. */
    function keepFocus(e: KeyboardEvent) {
      if (!dimmed()) return;
      const lit = el && visit && steps()[visit.i]?.interactive !== false ? [el, ...beams.flatMap((b) => b.el ?? [])] : [];
      const active = focused();
      // The app may have opened something of its own, such as a dialog. Leave that alone.
      if (active && active !== document.body && ![cardEl, ...lit].some((n) => within(active, n))) return;
      const stops = [cardEl, ...lit]
        .flatMap((n) => [n, ...n.querySelectorAll(FOCUSABLE)])
        .filter((n): n is HTMLElement => n instanceof HTMLElement && n.matches(FOCUSABLE) && n.tabIndex >= 0 && isReady(n) && !n.matches(":disabled") && !n.closest("[inert]"));
      e.preventDefault();
      const at = stops.indexOf(active as HTMLElement);
      const to = at < 0 ? (e.shiftKey ? stops.length - 1 : 0) : (at + (e.shiftKey ? -1 : 1) + stops.length) % stops.length;
      stops[to]?.focus();
    }

    const play = (node: Element, frames: Keyframe[], opts: KeyframeAnimationOptions) => {
      const a = node.animate(frames, opts);
      a.playbackRate = speed;
      return a;
    };

    /** One round of the pointer: out of the card, over to the target, press. Then again. */
    const act = () => {
      if (cursor.hidden) return;
      const time = { duration: 2800, delay: 250 };
      const hand = cursor.querySelector("b")!;
      demo = [
        play(cursor, [{ opacity: 0 }, { opacity: 1, offset: 0.08 }, { opacity: 1, offset: 0.86 }, { opacity: 0 }], { ...time, fill: "both" }),
        // Different easing per axis bends the path a little, the way a hand moves.
        play(hand, [{ transform: `translateX(${from.x}px)`, easing: "cubic-bezier(0.6, 0, 0.2, 1)" }, { transform: "none", offset: 0.46 }, { transform: "none" }], { ...time, fill: "both" }),
        play(hand.firstElementChild!, [
          { transform: `translateY(${from.y}px)`, easing: "cubic-bezier(0.3, 0, 0.1, 1)" },
          { transform: "none", offset: 0.46 }, { transform: "none", offset: 0.52 }, { transform: "scale(0.8)", offset: 0.56 },
          { transform: "none", offset: 0.63 }, { transform: "none" },
        ], { ...time, fill: "both" }),
        play(cursor.querySelector("i")!, [
          { transform: "scale(0.2)", opacity: 0 }, { transform: "scale(0.2)", opacity: 0, offset: 0.55 },
          { transform: "scale(0.2)", opacity: 1, offset: 0.56, easing: "ease-out" },
          { transform: "scale(1)", opacity: 0, offset: 0.8 }, { transform: "scale(1)", opacity: 0 },
        ], { ...time, fill: "both" }),
      ];
      demo[0]!.onfinish = act;
    };

    const outline = (h: Box) => {
      const { r } = h;
      const a = (dx: number, dy: number) => `a${r} ${r} 0 0 1 ${dx} ${dy}`;
      return `M${h.x - h.w / 2 + r} ${h.y - h.h / 2}h${h.w - 2 * r}${a(r, r)}v${h.h - 2 * r}${a(-r, r)}h${2 * r - h.w}${a(-r, -r)}v${2 * r - h.h}${a(r, -r)}z`;
    };
    const cutOut = (h: Box) => `M0 0H${innerWidth}V${innerHeight}H0Z ${outline(h)}`;
    /** How much of a light the others cover, added up. */
    const covered = (h: Box, all: Box[]) => all.reduce((sum, o) => {
      const [w, t] = (["x", "y"] as const).map((k, n) => {
        const s = (["w", "h"] as const)[n]!;
        return Math.max(0, Math.min(h[k] + h[s] / 2, o[k] + o[s] / 2) - Math.max(h[k] - h[s] / 2, o[k] - o[s] / 2));
      });
      return o === h ? sum : sum + (w! * t!) / Math.max(1, h.w * h.h);
    }, 0);
    const drawRing = (node: HTMLElement, h: Box, alpha: number) => {
      node.style.cssText = `opacity:${Math.min(h.w, h.h) > 1 ? alpha : 0};width:${h.w}px;height:${h.h}px;border-radius:${h.r}px;transform:translate(${h.x - h.w / 2}px,${h.y - h.h / 2}px)`;
    };
    const svg = (tag: string) => document.createElementNS("http://www.w3.org/2000/svg", tag);

    /** A cone from a lamp above the page down to each light. */
    function drawRays(holes: Box[], alpha: number) {
      const lamp = { x: innerWidth / 2, y: -innerHeight * 0.35 };
      if (rays.childElementCount !== holes.length) rays.innerHTML = "<b><i></i></b>".repeat(holes.length);
      rays.style.opacity = `${alpha}`;
      holes.forEach((h, n) => {
        const outer = rays.children[n] as HTMLElement;
        const cone = outer.firstElementChild as HTMLElement;
        // Still far above the screen, where a cone from the lamp makes no sense.
        outer.hidden = Math.min(h.w, h.h) <= 1 || h.y - h.h / 2 <= lamp.y;
        if (outer.hidden) return;
        // The two outermost corners as seen from the lamp, pulled in a little because corners are round.
        const [w, t] = [h.w / 2 - h.r * 0.3, h.h / 2 - h.r * 0.3];
        const corners = [[-w, -t], [w, -t], [w, t], [-w, t]].map(([dx, dy]) => {
          const [x, y] = [h.x + dx!, h.y + dy!];
          // Degrees the way CSS counts them: clockwise, starting at the top.
          return { x, y, deg: 180 - (Math.atan2(x - lamp.x, y - lamp.y) * 180) / Math.PI };
        }).sort((a, b) => a.deg - b.deg);
        const [a, b] = [corners[0]!, corners[3]!];
        const soft = (b.deg - a.deg) * 0.42;
        outer.style.clipPath = `path(evenodd, "${cutOut(h)}")`;
        cone.style.clipPath = `polygon(${[lamp, a, h, b].map((p) => `${p.x}px ${p.y}px`).join(",")})`;
        cone.style.background = `conic-gradient(at ${lamp.x}px ${lamp.y}px, transparent ${a.deg}deg, var(--fs-beam) ${a.deg + soft}deg ${b.deg - soft}deg, transparent ${b.deg}deg)`;
      });
    }

    function setCuts(count: number) {
      while (cuts.length < count) {
        const cut = { clip: svg("clipPath"), path: svg("path"), group: svg("g"), ring: ring.cloneNode() as HTMLElement };
        cut.clip.id = `${id}-${cuts.length}`;
        cut.path.setAttribute("clip-rule", "evenodd");
        cut.clip.append(cut.path);
        cut.group.setAttribute("clip-path", `url(#${cut.clip.id})`);
        dark.before(cut.group);
        cut.group.append(cut.clip, dark);
        cardEl.before(cut.ring);
        cuts.push(cut);
      }
      while (cuts.length > count) {
        const cut = cuts.pop()!;
        cut.group.replaceWith(dark);
        cut.ring.remove();
      }
    }

    const fit = () => {
      const pane = panes.lastElementChild as HTMLElement;
      pane.style.width = `${cardWidth()}px`;
      return pane.offsetHeight + (foot?.offsetHeight ?? 0);
    };
    // Content can grow after it is shown: async renderers, images, fonts.
    const grown = new ResizeObserver(() => {
      if (!ui || showing < 0) return;
      const height = fit();
      if (height === cardHeight) return;
      cardHeight = height;
      absorbCard = true;
      if (shown.value < 0.1) card.h.value = height;
    });

    return {
      root,
      focus: () => (next && !next.hidden ? next : cardEl).focus({ preventScroll: true }),
      /** `lock` blocks clicks on the lit element, `show` brings out the pointer. */
      arm(lock: boolean, show: boolean) {
        demo.forEach((a) => a.cancel());
        demo = [];
        cursor.hidden = !show;
        // With reduced motion the pointer just rests on the target.
        if (show && !calm()) act();
        root.classList.toggle("fs-locked", lock);
        root.classList.toggle("fs-open", !dimmed());
        if (!next) return;
        const had = document.activeElement === next;
        next.hidden = gated;
        if (gated && had) cardEl.focus({ preventScroll: true });
      },
      /**
       * Modal dialogs make everything outside them inert, and open popovers close on a click outside.
       * So for a target in one of those, the tour moves in with it.
       */
      raise(node: Element | null) {
        const layer = layerOf(node);
        // Our styles do not reach into a shadow root, but what is put into its host shows up in the slot.
        const host = layer ? outer(layer) : document.body;
        if (root.parentElement === host && isReady(root)) return unzoom(root);
        const active = root.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null;
        host.append(root);
        if (!root.matches(":popover-open")) root.showPopover();
        unzoom(root);
        active?.focus({ preventScroll: true });
      },
      nudge(message?: string) {
        const pane = panes.lastElementChild!;
        let note = pane.querySelector(".fs-note");
        if (!message) note?.remove();
        else {
          // Announced when its text changes, so it has to be in the page before.
          if (!note) pane.append((note = Object.assign(document.createElement("p"), { className: "fs-note", role: "alert" })));
          note.textContent = message;
        }
        const time = { duration: 460, easing: "ease-out" };
        if (calm()) play(cardEl, [{ outline: "2px solid var(--fs-accent)" }, { outline: "2px solid transparent" }], time);
        else play(cardEl, [0, -9, 8, -6, 4, -2, 0].map((x) => ({ translate: `${x}px` })), time);
      },
      /** Nobody has the mouse on the card. */
      idle: () => !cardEl.matches(":hover"),
      busy: (on: boolean) => (next ?? cardEl).setAttribute("aria-busy", `${on}`),
      remove() {
        abort.abort();
        demo.forEach((a) => a.cancel());
        grown.disconnect();
        clear();
        for (const done of leaving) done();
        root.remove();
      },
      show(i: number, dir: number): number {
        dress();
        const soft = calm();
        const way = dir * flip();
        const done = clear;
        leaving.add(done);
        const old = panes.lastElementChild;
        if (old) {
          grown.disconnect();
          old.querySelectorAll("#fs-title, #fs-body").forEach((n) => n.removeAttribute("id"));
          old.setAttribute("aria-hidden", "true");
          (old as HTMLElement).inert = true;
          play(old, [{ opacity: 0, transform: soft ? "none" : `translateX(${-way * 28}px)`, filter: "blur(5px)" }], {
            duration: 200, easing: "ease-out", fill: "forwards",
          }).onfinish = () => {
            leaving.delete(done);
            done();
            old.remove();
          };
        }
        const pane = document.createElement("div");
        pane.className = options.custom ? "fs-pane fs-custom" : "fs-pane";
        const title = options.custom ? null : Object.assign(document.createElement("h2"), { id: "fs-title" });
        const body = Object.assign(document.createElement("div"), { id: "fs-body", className: "fs-body" });
        const parts: HTMLElement[] = title ? [title, body] : [body];
        const { choices } = steps()[i]!;
        if (choices && title) {
          const list = Object.assign(document.createElement("div"), { className: "fs-choices" });
          for (const { label, to, onChoose } of choices) {
            const button = Object.assign(document.createElement("button"), { type: "button", textContent: label });
            button.onclick = () => {
              onChoose?.();
              if (visit?.i === i && !pending) goTo(to === undefined ? after(i) : indexOf(to));
            };
            list.append(button);
          }
          parts.push(list);
        }
        pane.append(...parts);
        panes.append(pane);
        clear = options.render
          ? options.render({ title, body }, i, name, { isFirst: isFirst(i), isLast: isLast(i) })
          : renderText({ title, body }, steps()[i] as Anchor as Step);
        grown.observe(pane);
        parts.forEach((node, n) => {
          const delay = 50 + n * 55;
          play(node, [{ opacity: 0, filter: "blur(5px)" }, { opacity: 1, filter: "blur(0)" }], { duration: 260, delay, easing: "ease-out", fill: "backwards" });
          if (!soft) play(node, [{ transform: `translateX(${way * 34}px)` }, { transform: "none" }], { duration: 900, delay, easing: SPRING_EASE, fill: "backwards" });
        });
        if (title) {
          cardEl.setAttribute("aria-labelledby", "fs-title");
          cardEl.setAttribute("aria-describedby", "fs-body");
        } else cardEl.setAttribute("aria-label", `${i + 1} / ${steps().length}`);
        const { labels } = options;
        const shownSteps = steps().flatMap((s, n) => (n === i || !isOff(s) ? n : []));
        const total = shownSteps.length;
        const nth = shownSteps.indexOf(i);
        if (count) {
          // How long a tour with branches is depends on the answers, so there is nothing honest to show.
          const branches = steps().some((s) => s.next !== undefined || s.choices);
          const mode = setting("progress") ?? (total < 2 || branches ? "none" : total > MAX_DOTS ? "text" : "dots");
          const dots = mode === "dots";
          count.className = dots ? "fs-dots" : "fs-count";
          count.ariaHidden = `${dots}`;
          if (dots) {
            if (count.childElementCount !== total) count.innerHTML = "<i></i>".repeat(total);
            [...count.children].forEach((d, n) => d.classList.toggle("on", n === nth));
          } else count.textContent = mode === "none" ? "" : (labels?.progress?.(nth + 1, total) ?? `${nth + 1} of ${total}`);
        }
        close?.setAttribute("aria-label", labels?.close ?? "Close");
        if (next && back) {
          const start = isFirst(i);
          const skips = start && closable() && total > 1;
          next.textContent = isLast(i) ? (labels?.done ?? "Done") : (labels?.next ?? "Next");
          back.textContent = skips ? (labels?.skip ?? "Skip") : (labels?.back ?? "Back");
          back.classList.toggle("off", start && !skips);
          back.disabled = start && !skips;
        }
        return fit();
      },
      draw(h: Box, more: Box[], alpha: number, darkness: number, c: { x: number; y: number; w: number; h: number }, grow: number) {
        // The dialog we moved into may have closed or left the page.
        if (!isReady(root)) this.raise(el);
        dimEl.style.opacity = `${darkness}`;
        dimEl.setAttribute("d", cutOut(h));
        const all = [h, ...more];
        // Lights on top of each other would add up to a flash.
        drawRing(ring, h, alpha / (1 + covered(h, all)));
        if (cuts.length !== more.length) setCuts(more.length);
        root.classList.toggle("fs-split", !!more.length);
        if (more.length) {
          whole!.setAttribute("d", cutOut(h));
          const around = all.filter((b) => Math.min(b.w, b.h) > 1).map(outline).join(" ");
          for (const line of lines) {
            line.setAttribute("d", around);
            line.setAttribute("opacity", `${alpha}`);
          }
        }
        cuts.forEach((cut, n) => {
          cut.path.setAttribute("d", cutOut(more[n]!));
          drawRing(cut.ring, more[n]!, alpha / (1 + covered(more[n]!, all)));
        });
        blur.hidden = !camera?.blurs || !setting("camera");
        if (!blur.hidden) {
          blur.style.clipPath = `path(evenodd, "${[cutOut(h), ...more.map(outline)].join(" ")}")`;
          blur.style.opacity = `${darkness}`;
        }
        if (!rays.hidden) drawRays(all, darkness);
        from = { x: c.x - h.x, y: c.y - h.y };
        cursor.style.transform = `translate(${h.x}px,${h.y}px)`;
        const scale = calm() ? 1 : 0.5 + 0.5 * grow;
        cardEl.style.cssText = `--fs-played:${playing ? clamp(played / setting("autoPlay")!, 0, 1) : 0};opacity:${clamp(grow * 1.5 - 0.1, 0, 1)};width:${c.w}px;height:${c.h}px;transform:translate(${c.x - c.w / 2}px,${c.y - c.h / 2}px) scale(${scale})`;
      },
    };
  }

  return {
    start,
    play: (from, at, tour) => void play(from, at, tour),
    highlight(step, from) {
      // The old one has to end before its step is replaced.
      if (ui && !closing && name === SOLO) finish("close");
      solo = step;
      start(from, 0, SOLO);
    },
    goTo: (to) => goTo(indexOf(to)),
    skip: () => end("skip"),
    end: () => end(),
    destroy,
    autoStart: (tour) => void auto(() => tour ?? first()),
    resume: () => void auto(),
    forget(tour) {
      const { [tour ?? ""]: _, ...rest } = progress.seen;
      keep({ seen: tour === undefined ? {} : rest });
      emit();
    },
    showHints() {
      hints ??= createHints({
        all: () => options.hints ?? {},
        waits: (tour) => !state().active && !progress.seen[tour] && isHere(options.hints?.[tour]?.route),
        label: (step) => options.labels?.hint ?? (typeof (step as Partial<Step>).title === "string" ? (step as Partial<Step>).title! : "Hint"),
        busy: () => !!ui,
        open: (dot, tour) => start(dot, 0, tour),
      });
      const mine = hints;
      // What was seen has to be known first, or old dots would flash up.
      ready().then((ok) => (ok || !options.remember) && hints === mine && mine.show());
    },
    hideHints() {
      hints?.remove();
      hints = null;
    },
    get state() { return state(); },
    get tours() {
      const { steps, tours, hints } = options;
      return { ...(steps && { [DEFAULT]: steps }), ...Object.fromEntries(Object.entries(tours ?? {}).map(([k, v]) => [k, listOf(v)!])), ...Object.fromEntries(Object.entries(hints ?? {}).map(([k, v]) => [k, [v]])), ...(solo && { [SOLO]: [solo] }) };
    },
    next: () => {
      if (met()) goTo(after(index));
    },
    nudge: (message) => {
      if (showing >= 0 && !closing) ui?.nudge(message);
    },
    prev: () => goTo(before(index), -1),
    get speed() { return speed; },
    set speed(v) { speed = v; },
  };
}
