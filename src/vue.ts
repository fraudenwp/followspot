import {
  Teleport, computed, defineComponent, h, inject, onBeforeUnmount, onMounted, provide, shallowRef, watch,
  type ComputedRef, type InjectionKey, type PropType, type ShallowRef, type VNode, type VNodeChild,
} from "vue";
import { live } from "./live.ts";
import { createTour, listOf, type Anchor, type EndReason, type Labels, type Slot, type Tour, type TourOptions, type TourState } from "./tour.ts";

export type { Align, Choice, EndReason, Labels, Motion, Padding, Progress, Side, Store, Target, TourSetup, Trigger } from "./tour.ts";

export interface TourStep extends Anchor {
  title: string | (() => VNodeChild);
  content: string | (() => VNodeChild);
}

interface Actions {
  /** Pass the trigger, or use it directly as `@click="start"`, to open the tour from that element. */
  start: (from?: Element | Event | null, at?: number | string) => void;
  /** Like `start`, but a hand goes through the tour by itself, until the user moves the mouse, taps or presses a key. */
  play: (from?: Element | Event | null, at?: number | string) => void;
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

interface Status {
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
}

export type TourControls = Actions & { [K in keyof Status]: ComputedRef<Status[K]> };
export type CardProps = Actions & Status & { step: TourStep };

interface Shared {
  engine: Tour<TourStep>;
  state: ShallowRef<TourState>;
  labels: () => Labels | undefined;
  stepsOf: (tour: string) => TourStep[];
}

const KEY: InjectionKey<Shared> = Symbol("followspot");

function useShared(who: string): Shared {
  const shared = inject(KEY, null);
  if (!shared) throw new Error(`${who} needs a <TourProvider> above it.`);
  return shared;
}

function controls({ engine, state, stepsOf }: Shared, name?: string): TourControls {
  const tour = computed(() => name ?? state.value.tour);
  const mine = computed(() => tour.value === state.value.tour);
  const { next, prev, goTo, nudge, skip, end, highlight } = engine;
  return {
    tour,
    active: computed(() => mine.value && state.value.active),
    index: computed(() => (mine.value ? state.value.index : -1)),
    total: computed(() => stepsOf(tour.value).length),
    isFirst: computed(() => mine.value && state.value.isFirst),
    isLast: computed(() => mine.value && state.value.isLast),
    playing: computed(() => mine.value && state.value.playing),
    seen: computed(() => state.value.seen[tour.value]),
    start: (from, at) => engine.start(from && "currentTarget" in from ? (from.currentTarget as Element | null) : from, at, name),
    play: (from, at) => engine.play(from && "currentTarget" in from ? (from.currentTarget as Element | null) : from, at, name),
    forget: () => engine.forget(tour.value),
    next, prev, goTo, nudge, skip, end, highlight,
  };
}

/** Without a name the controls follow whichever tour runs, and `start` opens the first one. */
export function useTour(name?: string): TourControls {
  return controls(useShared("useTour"), name);
}

export interface ChecklistItem {
  /** Tour that the row starts. Finishing it ticks the row. */
  tour: string;
  label: string;
  /** Decide for yourself whether the row is ticked. */
  done?: boolean;
}

export interface TourChecklistProps {
  items: ChecklistItem[];
  title?: string;
}

type Options = TourOptions<TourStep>;

export interface TourProviderProps extends Omit<Options, "custom" | "render" | "onChange"> {
  /** Starts a tour by itself, by name or `true` for the first one. Not again once it was seen, if `remember` is set. */
  autoStart?: boolean | string;
}

// What defineComponent returns has a different type in every Vue version, and the published types have to fit them all.
type Component<Props, Slots = {}> = new () => { $props: Props; $slots: Slots };

/** A list of tours that ticks itself off. The light grows out of the row and comes back to it. */
export const TourChecklist = defineComponent({
  name: "TourChecklist",
  props: { items: { type: Array as PropType<ChecklistItem[]>, required: true }, title: String },
  setup(props) {
    const { engine, state, labels } = useShared("TourChecklist");
    const isDone = (item: ChecklistItem) => item.done ?? state.value.seen[item.tour] === "done";
    return () => {
      const { items, title } = props;
      const count = items.filter(isDone).length;
      const words = labels();
      return h("section", { class: "fs-list" }, [
        h("header", [h("span", title), h("small", words?.progress?.(count, items.length) ?? `${count} of ${items.length}`)]),
        h("div", { class: "fs-bar", "aria-hidden": "true" }, h("i", { style: { width: `${(count / (items.length || 1)) * 100}%` } })),
        h("ul", items.map((item) => {
          const done = isDone(item);
          return h("li", { key: item.tour }, h("button", {
            type: "button",
            class: { done },
            onClick: (e: MouseEvent) => engine.start(e.currentTarget as Element, undefined, item.tour),
          }, [
            h("svg", { viewBox: "0 0 22 22", role: "img", "aria-label": done ? (words?.ticked ?? "Done:") : (words?.open ?? "To do:") }, [
              h("circle", { cx: 11, cy: 11, r: 9 }), h("path", { d: "M6.8 11.4l2.9 2.9 5.6-6.2" }),
            ]),
            h("span", item.label),
          ]));
        })),
      ]);
    };
  },
}) as unknown as Component<TourChecklistProps>;

/** Vue turns a missing boolean into false. Here missing means the default. */
const flag = { type: Boolean, default: undefined };
const any = <T>(...type: (StringConstructor | NumberConstructor | BooleanConstructor | ObjectConstructor | FunctionConstructor)[]) =>
  ({ type: type as unknown as PropType<T>, default: undefined });

export const TourProvider = defineComponent({
  name: "TourProvider",
  props: {
    steps: Array as PropType<TourStep[]>,
    tours: Object as PropType<Options["tours"]>,
    hints: Object as PropType<Record<string, TourStep>>,
    autoStart: any<boolean | string>(Boolean, String),
    remember: any<Options["remember"]>(Boolean, String, Object),
    resume: flag,
    navigate: Function as PropType<Options["navigate"]>,
    basePath: String,
    labels: Object as PropType<Labels>,
    wait: Number,
    closable: flag,
    dim: flag,
    outside: String as PropType<Options["outside"]>,
    progress: String as PropType<Options["progress"]>,
    keyboard: flag,
    padding: any<Options["padding"]>(Number, Object),
    radius: Number,
    width: Number,
    scroll: flag,
    scrollOffset: Number,
    motion: any<Options["motion"]>(String, Object),
    effect: String as PropType<Options["effect"]>,
    celebrate: Boolean,
    camera: flag,
    autoPlay: Number,
    speed: Number,
    // These are what `@end`, `@step-change` and `@missing` set.
    onEnd: Function as PropType<Options["onEnd"]>,
    onStepChange: Function as PropType<Options["onStepChange"]>,
    onMissing: Function as PropType<Options["onMissing"]>,
  },
  setup(props, { slots }) {
    // More than one while old content is still fading out.
    const shown = shallowRef<{ key: number; tour: string; index: number; slot: Slot; place: Pick<TourState, "isFirst" | "isLast"> }[]>([]);
    let keys = 0;

    // The core reads its options when it needs them, so props can stay live.
    const options = Object.create(null) as Options & Pick<Required<TourOptions>, "render">;
    for (const key of Object.keys(props) as (keyof typeof props)[]) {
      Object.defineProperty(options, key, { get: () => props[key] });
    }
    Object.defineProperty(options, "custom", { get: () => !!slots.card });
    options.onChange = (next) => { state.value = next; };
    options.render = (slot, index, tour, place) => {
      const key = keys++;
      shown.value = [...shown.value, { key, tour, index, slot, place }];
      return () => { shown.value = shown.value.filter((s) => s.key !== key); };
    };
    const engine = createTour<TourStep>(options);
    const state = shallowRef(engine.state);

    const shared: Shared = {
      engine,
      state,
      labels: () => props.labels,
      stepsOf: (tour) => (tour === "default" && props.steps) || listOf(props.tours?.[tour]) || (props.hints?.[tour] ? [props.hints[tour]] : (engine.tours[tour] ?? [])),
    };
    provide(KEY, shared);
    const all = controls(shared);

    onMounted(() => {
      live.add(engine);
      watch(() => props.speed, (speed) => { engine.speed = speed ?? 1; }, { immediate: true });
      // A new key means another user, so what was seen has to be read again.
      const memory = () => (typeof props.remember === "object" ? "custom" : props.remember);
      watch([() => props.autoStart, memory], ([auto, kept]) => {
        if (auto) engine.autoStart(auto === true ? undefined : auto);
        else if (kept) engine.resume();
      }, { immediate: true });
      watch([() => !!props.hints, memory], ([on]) => {
        engine.hideHints();
        if (on) engine.showHints();
      }, { immediate: true });
    });
    onBeforeUnmount(() => {
      live.delete(engine);
      engine.destroy();
    });

    const draw = (part: TourStep["title"]) => (typeof part === "function" ? part() : part);
    return () => [
      slots.default?.(),
      shown.value.flatMap(({ key, tour, index, slot, place }) => {
        const step = shared.stepsOf(tour)[index];
        if (!step) return [];
        if (slots.card) {
          const { next, prev, goTo, nudge, skip, end, start, play, forget, highlight } = all;
          const card = { ...place, step, index, tour, active: all.active.value, total: all.total.value, playing: all.playing.value, seen: all.seen.value, next, prev, goTo, nudge, skip, end, start, play, forget, highlight };
          return [h(Teleport, { key: `${key}`, to: slot.body }, slots.card(card satisfies CardProps))];
        }
        return [
          h(Teleport, { key: `${key}t`, to: slot.title }, [draw(step.title)]),
          h(Teleport, { key: `${key}b`, to: slot.body }, [draw(step.content)]),
        ];
      }),
    ];
  },
}) as unknown as Component<TourProviderProps, { default?: () => VNode[]; card?: (props: CardProps) => VNode[] }>;
