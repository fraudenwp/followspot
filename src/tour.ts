import { Spring, type SpringConfig } from "./spring.ts";

export type Side = "bottom" | "top" | "right" | "left";

/** Where a step points. What the card says is up to the renderer. */
export interface Anchor {
  /** CSS selector. Leave out for a centred card with no light. */
  target?: string;
  side?: Side;
  /** Path of the page the target lives on, as the address bar shows it. Needs `navigate`. */
  route?: string;
}

export interface Step extends Anchor {
  title: string;
  content: string;
}

export interface TourState {
  active: boolean;
  /** Index of the step in the card, -1 while nothing is shown. */
  index: number;
}

/** x and y are the centre, in viewport pixels. */
interface Box { x: number; y: number; w: number; h: number; r: number }

const KEYS = ["x", "y", "w", "h", "r"] as const;
const PAD = 8;
const GAP = 16;
const EDGE = 16;
const CARD_WIDTH = 328;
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
}

/** Empty elements inside the card, to be filled by the renderer. `body` is all of it in custom mode. */
export interface Slot {
  title: HTMLElement | null;
  body: HTMLElement;
}

export interface TourOptions<S extends Anchor = Step> {
  steps: S[];
  /** Client side navigation, such as `router.push`. */
  navigate?: (route: string) => void;
  labels?: Labels;
  onChange?: (state: TourState) => void;
  /** Runs once when the tour closes. `completed` is false if the user left early. */
  onEnd?: (result: { completed: boolean; index: number }) => void;
  /** Fills the card. The returned function runs when that content has left. */
  render?: (slot: Slot, index: number) => () => void;
  /** Leave out the built-in title, dots and buttons. `render` draws the whole card. */
  custom?: boolean;
  /** Milliseconds to wait for a target that is not on the page yet. Default 3000. */
  wait?: number;
  /** Playback rate, for debugging the motion. */
  speed?: number;
}

export interface Tour {
  /** Pass the element that opens the tour, so the light can grow out of it and return to it. */
  start(from?: Element | null): void;
  next(): void;
  prev(): void;
  goTo(index: number): void;
  end(): void;
  /** Removes everything at once, without the closing motion. */
  destroy(): void;
  speed: number;
}

const isReady = (node: Element) => node.isConnected && node.getClientRects().length > 0;
/** First visible match, so a hidden mobile or desktop twin does not win. */
const find = (selector: string) => [...document.querySelectorAll(selector)].find(isReady) ?? null;

const path = (url: string) => new URL(url, location.href).pathname.replace(/\/$/, "");

const renderText = (steps: Anchor[]) => (slot: Slot, i: number) => {
  const step = steps[i] as Step;
  if (slot.title) slot.title.textContent = step.title;
  slot.body.textContent = step.content;
  return () => {};
};

/** Options are read when needed, so getters can feed in fresh values. */
export function createTour(options: TourOptions): Tour;
/** Steps can have any shape as long as `render` knows what to do with them. */
export function createTour<S extends Anchor>(options: TourOptions<S> & Required<Pick<TourOptions, "render">>): Tour;
export function createTour<S extends Anchor>(options: TourOptions<S>): Tour {
  let speed = options.speed ?? 1;
  const patience = () => options.wait ?? 3000;
  /** Routes can end up on another path (base path, locale, redirect). Remembers where. */
  const landed = new Map<string, string>();
  // Every light spring holds the distance to the live target, not a screen position.
  // The light therefore sticks to the target while the page scrolls, and since our own
  // scrolling uses the same spring, both read as one motion.
  const light = { x: new Spring(), y: new Spring(), w: new Spring(), h: new Spring(), r: new Spring() };
  const card = { x: new Spring(), y: new Spring(), w: new Spring(), h: new Spring() };
  const dim = new Spring();
  const shown = new Spring();
  const scrolls = new Map<Element, { pos: Spring; to: number }>();

  let index = 0;
  /** Step whose text is in the card, -1 before the first one appears. */
  let showing = -1;
  let pending: { i: number; until: number; from: string } | null = null;
  let el: Element | null = null;
  let chain: Element[] = [];
  let origin: Element | null = null;
  let closing = false;
  let raf = 0;
  let last = 0;
  let move: SpringConfig = { response: 0.55, bounce: 0 };
  let seen: { box: Box; scroll: number } | null = null;
  let spot: { x: number; y: number; side: Side | null } | null = null;
  let absorbCard = false;
  let cardHeight = 0;
  let ui: ReturnType<typeof mount> | null = null;
  let returnFocus: Element | null = null;

  const cardWidth = () => Math.min(CARD_WIDTH, innerWidth - EDGE * 2);
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  function boxOf(node: Element | null): Box {
    if (!node) return { x: innerWidth / 2, y: innerHeight / 2, w: 0, h: 0, r: 0 };
    const b = node.getBoundingClientRect();
    const w = b.width + PAD * 2;
    const h = b.height + PAD * 2;
    const css = getComputedStyle(node).borderTopLeftRadius;
    const own = css.endsWith("%") ? (parseFloat(css) / 100) * Math.min(b.width, b.height) : parseFloat(css) || 0;
    return { x: b.left + b.width / 2, y: b.top + b.height / 2, w, h, r: Math.min(own + PAD, w / 2, h / 2) };
  }

  /** Box of the current target. A target that left the page keeps its last known box. */
  const currentBox = () => (el && !isReady(el) && seen ? seen.box : boxOf(el));

  /** Scrollable ancestors, inner to outer. Ends at a fixed ancestor. */
  function scrollChain(node: Element | null): Element[] {
    const out: Element[] = [];
    const root = document.scrollingElement!;
    for (let n = node; n && n !== root && n !== document.body; n = n.parentElement) {
      const css = getComputedStyle(n);
      if (n !== node && /auto|scroll/.test(css.overflowY) && n.scrollHeight > n.clientHeight) out.push(n);
      if (css.position === "fixed") return out;
    }
    return node ? [...out, root] : out;
  }

  const scrollSpeed = () => chain.reduce((v, s) => v - (scrolls.get(s)?.pos.velocity ?? 0), 0);
  const scrollSum = () => chain.reduce((v, s) => v + s.scrollTop, 0);
  /** How far the target still has to travel because of our own scrolling. */
  const scrollLeft = () => chain.reduce((v, s) => v - ((scrolls.get(s)?.to ?? s.scrollTop) - s.scrollTop), 0);

  // Vertical only for now. Horizontal scrollers need the same treatment with scrollLeft.
  function planScroll(): number {
    const box = boxOf(el);
    const root = document.scrollingElement;
    let shift = 0;
    let far = 0;
    for (const s of chain) {
      const view = s === root ? { top: 0, bottom: innerHeight } : s.getBoundingClientRect();
      const margin = s === root ? 96 : 20;
      const running = scrolls.get(s);
      let to = running?.to ?? s.scrollTop;
      const top = box.y - box.h / 2 + shift - (to - s.scrollTop);
      const room = view.bottom - view.top;
      if (top < view.top + margin || top + box.h > view.bottom - margin) {
        const fits = box.h + margin * 2 <= room;
        const wanted = view.top + (fits ? (room - box.h) * 0.42 : margin);
        to = clamp(to + top - wanted, 0, s.scrollHeight - s.clientHeight);
        if (running) running.to = to;
        else if (Math.abs(to - s.scrollTop) > 1) scrolls.set(s, { pos: new Spring(s.scrollTop), to });
      }
      shift -= to - s.scrollTop;
      far = Math.max(far, Math.abs(to - s.scrollTop));
    }
    return far;
  }

  function stopScrolling() {
    if (!scrolls.size) return;
    light.y.velocity += scrollSpeed();
    scrolls.clear();
    absorbCard = true;
  }

  /** Re-anchors the light to another element without moving it or losing its speed. */
  function anchor(next: Element | null) {
    const now = currentBox();
    const oldSpeed = scrollSpeed();
    el = next;
    chain = scrollChain(next);
    const far = closing ? 0 : planScroll();
    const box = boxOf(el);
    for (const k of KEYS) light[k].value += now[k] - box[k];
    light.y.velocity += oldSpeed - scrollSpeed();
    const travel = Math.max(far, Math.hypot(light.x.value, light.y.value));
    move = { response: 0.5 + Math.min(0.35, travel / 5000), bounce: far ? 0 : 0.14 };
    seen = { box, scroll: scrollSum() };
    absorbCard = true;
    if (calm()) {
      for (const k of KEYS) Object.assign(light[k], { value: 0, velocity: 0 });
      for (const s of scrolls.values()) s.pos.value = s.to;
    }
  }

  function place(box: Box): { x: number; y: number; side: Side | null } {
    const w = cardWidth();
    const h = cardHeight;
    const mid = { x: innerWidth / 2, y: innerHeight / 2, side: null };
    if (!el) return mid;
    const room: Record<Side, number> = {
      bottom: innerHeight - (box.y + box.h / 2) - h,
      top: box.y - box.h / 2 - h,
      right: innerWidth - (box.x + box.w / 2) - w,
      left: box.x - box.w / 2 - w,
    };
    const order = [spot?.side, options.steps[index]?.side, "bottom", "top", "right", "left"] as const;
    const side = order.find((s) => s && room[s] >= GAP + EDGE);
    if (!side) return { ...mid, y: innerHeight - h / 2 - EDGE };
    const out = { bottom: [0, 1], top: [0, -1], right: [1, 0], left: [-1, 0] }[side] as [number, number];
    return {
      side,
      x: clamp(box.x + out[0] * (box.w / 2 + GAP + w / 2), EDGE + w / 2, innerWidth - EDGE - w / 2),
      y: clamp(box.y + out[1] * (box.h / 2 + GAP + h / 2), EDGE + h / 2, innerHeight - EDGE - h / 2),
    };
  }

  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const dt = clamp((now - last) / 1000, 0.001, 1 / 15) * speed;
    last = now;
    if (!ui) return;

    // Frameworks replace nodes on re-render, so a lost target is looked up again.
    if (!pending && !closing && el && !isReady(el)) pending = { i: index, until: now + patience(), from: path("") };
    if (pending && (locate(pending.i) !== undefined || now > pending.until)) goTo(pending.i, true);
    if (!ui) return;

    for (const [s, m] of scrolls) {
      m.pos.step(m.to, dt, move);
      const done = Math.abs(m.pos.value - m.to) < 0.3 && Math.abs(m.pos.velocity) < 5;
      s.scrollTo({ top: done ? m.to : m.pos.value, behavior: "instant" });
      if (done) scrolls.delete(s);
    }

    const box = currentBox();
    const scroll = scrollSum();
    if (seen) {
      // A layout change moves the target without any scrolling: spring over it, don't jump.
      // Sticky targets move in the content but not on screen, so both have to change.
      for (const k of KEYS) {
        const onScreen = box[k] - seen.box[k];
        const inContent = k === "y" ? onScreen + scroll - seen.scroll : onScreen;
        const jump = Math.abs(onScreen) < Math.abs(inContent) ? onScreen : inContent;
        if (Math.abs(jump) > 2) {
          light[k].value -= jump;
          absorbCard = true;
        }
      }
    }
    seen = { box, scroll };

    light.x.step(0, dt, move);
    light.y.step(0, dt, move);
    for (const k of ["w", "h", "r"] as const) light[k].step(0, dt, SIZE);
    dim.step(closing ? 0 : 1, dt, FADE);
    shown.step(closing || showing < 0 ? 0 : 1, dt, closing ? FADE : SIZE);

    const hole = { ...box };
    for (const k of KEYS) hole[k] += light[k].value;
    // Fast travel stretches the light along its path, like a real beam being swung.
    // Only the light's own speed counts, so it stays put when the user scrolls.
    const vx = calm() ? 0 : light.x.velocity;
    const vy = calm() ? 0 : light.y.velocity + scrollSpeed();
    const sx = Math.min(Math.abs(vx) * 0.03, 56);
    const sy = Math.min(Math.abs(vy) * 0.03, 56);
    hole.x -= (Math.sign(vx) * sx) / 2;
    hole.y -= (Math.sign(vy) * sy) / 2;
    hole.w = Math.max(0, hole.w + sx - sy * 0.12);
    hole.h = Math.max(0, hole.h + sy - sx * 0.12);
    hole.r = clamp(hole.r, 0, Math.min(hole.w, hole.h) / 2);

    const at = closing
      ? { x: el ? box.x : (spot?.x ?? 0), y: el ? box.y : (spot?.y ?? 0), side: null }
      : place({ ...box, y: box.y + scrollLeft() });
    if (spot && (absorbCard || at.side !== spot.side)) {
      card.x.value += spot.x - at.x;
      card.y.value += spot.y - at.y;
      if (calm()) card.x.value = card.y.value = 0;
    }
    absorbCard = false;
    spot = at;
    card.x.step(0, dt, CARD);
    card.y.step(0, dt, CARD);
    card.w.step(cardWidth(), dt, SIZE);
    card.h.step(cardHeight, dt, SIZE);

    ui.draw(hole, dim.value, { x: at.x + card.x.value, y: at.y + card.y.value, w: card.w.value, h: card.h.value }, shown.value);
    if (closing && dim.value < 0.004 && shown.value < 0.004) teardown();
  }

  function onRoute(route: string | undefined): boolean {
    if (!route || !options.navigate) return true;
    const here = path("");
    if (here === path(route) || here === landed.get(route)) return true;
    if (!pending || pending.from === here) return false;
    landed.set(route, here);
    return true;
  }

  /** The step's element, null if it has none by design, undefined if it is not there yet. */
  function locate(i: number): Element | null | undefined {
    const step = options.steps[i];
    if (!step) return null;
    if (!onRoute(step.route)) return undefined;
    return step.target ? (find(step.target) ?? undefined) : null;
  }

  function goTo(i: number, giveUp = false) {
    if (!ui || closing || i < 0) return;
    if (i >= options.steps.length) return end(true);
    const step = options.steps[i]!;
    if (!giveUp) {
      if (pending?.i === i) return;
      pending = null;
      if (!onRoute(step.route)) {
        pending = { i, until: performance.now() + patience(), from: path("") };
        ui.busy(true);
        return options.navigate!(step.route!);
      }
    }
    const node = locate(i);
    if (node === undefined) {
      if (!giveUp) {
        pending = { i, until: performance.now() + patience(), from: path("") };
        ui.busy(true);
        return;
      }
      console.warn(`[followspot] "${step.target ?? step.route}" never appeared, showing the step without a light.`);
    }
    pending = null;
    ui.busy(false);
    const dir = Math.sign(i - index);
    index = i;
    if (showing < 0) {
      const birth = currentBox();
      spot = { x: birth.x, y: birth.y, side: null };
      for (const s of [card.x, card.y]) Object.assign(s, { value: 0, velocity: 0 });
    }
    spot = spot && { ...spot, side: null };
    anchor(node ?? null);
    if (showing !== i) cardHeight = ui.show(i, dir);
    if (showing < 0) {
      Object.assign(card.w, { value: cardWidth(), velocity: 0 });
      Object.assign(card.h, { value: cardHeight, velocity: 0 });
      ui.focus();
    }
    if (showing !== i) {
      showing = i;
      options.onChange?.({ active: true, index: i });
    }
  }

  function start(from: Element | null = null) {
    if (!options.steps.length) return;
    if (ui) {
      const revived = closing;
      closing = false;
      goTo(0);
      if (showing >= 0) ui.focus();
      if (revived) options.onChange?.({ active: true, index: showing });
      return;
    }
    origin = from;
    closing = false;
    index = 0;
    showing = -1;
    // Safari does not focus a button on click, so prefer the trigger itself.
    returnFocus = from ?? document.activeElement;
    ui = mount();
    // Born from the trigger, or an iris closing in from the whole screen.
    // The light waits there if the first target is not on the page yet.
    el = from;
    chain = scrollChain(from);
    seen = null;
    const iris = { w: innerWidth * 1.3, h: innerHeight * 1.3, r: 80 };
    for (const k of KEYS) Object.assign(light[k], { value: from || !(k in iris) ? 0 : iris[k as "w"], velocity: 0 });
    for (const s of [dim, shown]) Object.assign(s, { value: 0, velocity: 0 });
    goTo(0);
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function end(completed = false) {
    if (!ui || closing) return;
    stopScrolling();
    closing = true;
    pending = null;
    const b = origin?.isConnected ? origin.getBoundingClientRect() : null;
    if (b && b.bottom > 0 && b.top < innerHeight) anchor(origin);
    if (returnFocus instanceof HTMLElement) returnFocus.focus({ preventScroll: true });
    options.onChange?.({ active: false, index: -1 });
    options.onEnd?.({ completed, index: showing });
  }

  function teardown() {
    cancelAnimationFrame(raf);
    ui?.remove();
    ui = null;
    scrolls.clear();
    pending = null;
    closing = false;
  }

  function mount() {
    const root = document.createElement("div");
    root.className = "fs-root";
    root.popover = "manual"; // The top layer beats every z-index in the host app.
    const footer = options.custom
      ? ""
      : `<div class="fs-foot"><div class="fs-dots" aria-hidden="true">${"<i></i>".repeat(options.steps.length)}</div>
          <button type="button" class="fs-back"></button><button type="button" class="fs-next"></button></div>`;
    root.innerHTML = `<svg class="fs-dim" aria-hidden="true"><path fill-rule="evenodd"/></svg><div class="fs-ring"></div>
      <div class="fs-card" role="dialog" tabindex="-1">
        <div class="fs-panes" aria-live="polite"></div>${footer}
      </div>`;
    document.body.append(root);
    root.showPopover();
    const q = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
    const dimEl = root.querySelector("path")!;
    const [ring, cardEl, panes] = [q(".fs-ring"), q(".fs-card"), q(".fs-panes")];
    const foot = root.querySelector<HTMLElement>(".fs-foot");
    const next = root.querySelector<HTMLButtonElement>(".fs-next");
    const back = root.querySelector<HTMLButtonElement>(".fs-back");
    if (next) next.onclick = () => goTo(index + 1);
    if (back) back.onclick = () => goTo(index - 1);
    const leaving = new Set<() => void>();
    let leave = () => {};

    const abort = new AbortController();
    const on = { signal: abort.signal, passive: true };
    addEventListener("wheel", stopScrolling, on);
    addEventListener("touchmove", stopScrolling, on);
    addEventListener("resize", () => {
      absorbCard = true;
      if (showing >= 0) cardHeight = fit();
    }, on);
    addEventListener("keydown", (e) => {
      if (closing || (e.target as Element).closest?.("input, textarea, select, [contenteditable]")) return;
      if (e.key === "Escape") end();
      if (e.key === "ArrowRight") goTo(index + 1);
      if (e.key === "ArrowLeft") goTo(index - 1);
    }, on);

    const play = (node: Element, frames: Keyframe[], opts: KeyframeAnimationOptions) => {
      const a = node.animate(frames, opts);
      a.playbackRate = speed;
      return a;
    };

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
      focus: () => (next ?? cardEl).focus({ preventScroll: true }),
      busy: (on: boolean) => (next ?? cardEl).setAttribute("aria-busy", `${on}`),
      remove() {
        abort.abort();
        grown.disconnect();
        leave();
        for (const done of leaving) done();
        root.remove();
      },
      show(i: number, dir: number): number {
        const soft = calm();
        const done = leave;
        leaving.add(done);
        const old = panes.lastElementChild;
        if (old) {
          grown.disconnect();
          old.querySelectorAll("#fs-title, #fs-body").forEach((n) => n.removeAttribute("id"));
          old.setAttribute("aria-hidden", "true");
          (old as HTMLElement).inert = true;
          play(old, [{ opacity: 0, transform: soft ? "none" : `translateX(${-dir * 28}px)`, filter: "blur(5px)" }], {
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
        const parts = title ? [title, body] : [body];
        pane.append(...parts);
        panes.append(pane);
        leave = (options.render ?? renderText(options.steps))({ title, body }, i);
        grown.observe(pane);
        parts.forEach((node, n) => {
          const delay = 50 + n * 55;
          play(node, [{ opacity: 0, filter: "blur(5px)" }, { opacity: 1, filter: "blur(0)" }], { duration: 260, delay, easing: "ease-out", fill: "backwards" });
          if (!soft) play(node, [{ transform: `translateX(${dir * 34}px)` }, { transform: "none" }], { duration: 900, delay, easing: SPRING_EASE, fill: "backwards" });
        });
        if (title) {
          cardEl.setAttribute("aria-labelledby", "fs-title");
          cardEl.setAttribute("aria-describedby", "fs-body");
        } else cardEl.setAttribute("aria-label", `${i + 1} / ${options.steps.length}`);
        root.querySelectorAll(".fs-dots i").forEach((d, n) => d.classList.toggle("on", n === i));
        if (next && back) {
          const { labels } = options;
          next.textContent = i === options.steps.length - 1 ? (labels?.done ?? "Done") : (labels?.next ?? "Next");
          back.textContent = labels?.back ?? "Back";
          back.classList.toggle("off", i === 0);
          back.disabled = i === 0;
        }
        return fit();
      },
      draw(h: Box, alpha: number, c: { x: number; y: number; w: number; h: number }, grow: number) {
        const [l, t, r] = [h.x - h.w / 2, h.y - h.h / 2, h.r];
        const a = (dx: number, dy: number) => `a${r} ${r} 0 0 1 ${dx} ${dy}`;
        dimEl.style.opacity = `${alpha}`;
        dimEl.setAttribute("d", `M0 0H${innerWidth}V${innerHeight}H0Z M${l + r} ${t}h${h.w - 2 * r}${a(r, r)}v${h.h - 2 * r}${a(-r, r)}h${2 * r - h.w}${a(-r, -r)}v${2 * r - h.h}${a(r, -r)}z`);
        ring.style.cssText = `opacity:${h.w > 1 ? alpha : 0};width:${h.w}px;height:${h.h}px;border-radius:${r}px;transform:translate(${l}px,${t}px)`;
        const scale = calm() ? 1 : 0.5 + 0.5 * grow;
        cardEl.style.cssText = `opacity:${clamp(grow * 1.5 - 0.1, 0, 1)};width:${c.w}px;height:${c.h}px;transform:translate(${c.x - c.w / 2}px,${c.y - c.h / 2}px) scale(${scale})`;
      },
    };
  }

  return {
    start,
    goTo: (i: number) => goTo(i),
    end: () => end(),
    destroy: teardown,
    next: () => goTo(index + 1),
    prev: () => goTo(index - 1),
    get speed() { return speed; },
    set speed(v) { speed = v; },
  };
}
