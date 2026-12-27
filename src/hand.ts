import { Spring } from "./spring.ts";

/** Something the hand does on a step: a press, or some typing. */
export interface Act {
  /** What to press or type into. The target of the step by default. */
  on?: string;
  /** Typed letter by letter, into the first field if this is not one. */
  type?: string;
}

/** The step that is open, or null while the tour is on its way. */
export interface Scene {
  id: unknown;
  acts: Act[];
  el: Element | null;
  /** Only the act itself can move the tour on. */
  gated: boolean;
}

interface Stage {
  root: HTMLElement;
  scene: () => Scene | null;
  find: (selector: string) => Element | null;
  forward: () => void;
  /** How fast time goes. */
  rate: () => number;
  /** The user has it now, or the hand does not know how to go on. */
  over: () => void;
}

const FIELD = "input, textarea, select, [contenteditable]";
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function press(node: Element) {
  const { left, top, width, height } = node.getBoundingClientRect();
  const init = { bubbles: true, cancelable: true, composed: true, clientX: left + width / 2, clientY: top + height / 2, button: 0, pointerId: 1, pointerType: "mouse", isPrimary: true };
  // Menus and selects often open on the way down.
  node.dispatchEvent(new PointerEvent("pointerdown", { ...init, buttons: 1 }));
  node.dispatchEvent(new MouseEvent("mousedown", { ...init, buttons: 1 }));
  (node.closest("a[href], button, input, select, textarea, [tabindex], [contenteditable]") as HTMLElement | null)?.focus({ preventScroll: true });
  node.dispatchEvent(new PointerEvent("pointerup", init));
  node.dispatchEvent(new MouseEvent("mouseup", init));
  if (node instanceof HTMLElement) node.click();
  else node.dispatchEvent(new MouseEvent("click", init));
}

/** Past the value property that React and others put on the field, so that they notice the change. */
function write(field: HTMLElement, text: string, data: string) {
  if (!("value" in field)) return void document.execCommand("insertText", false, data);
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), "value")!.set!.call(field, text);
  field.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true, data, inputType: "insertText" }));
}

/** Goes through the tour with a hand that really presses and types, until the user reaches for the mouse. */
export function createHand({ root, scene, find, forward, rate, over }: Stage) {
  const node = document.createElement("div");
  node.className = "fs-hand";
  node.setAttribute("aria-hidden", "true");
  node.innerHTML = `<i></i><svg viewBox="0 0 24 24"><path d="M2 2l7.2 18.4 2.7-7.6 7.7-2.6z"/></svg>`;
  const [ring, arrow] = node.children as unknown as [HTMLElement, SVGElement];
  root.append(node);
  const [x, y] = [new Spring(innerWidth * 0.5), new Spring(innerHeight * 0.8)];
  let goal: Element | null = null;
  /** How far along a slider the hand holds on, from 0 to 1. */
  let grip: number | null = null;
  let alive = true;
  let last = performance.now();
  const born = last;
  /** Counted in frames, so that nothing happens while nobody can see it. */
  let naps: { left: number; wake: () => void }[] = [];
  const nap = (ms: number) => new Promise<void>((wake) => naps.push({ left: ms, wake }));

  let raf = requestAnimationFrame(function move(t) {
    raf = requestAnimationFrame(move);
    const dt = clamp((t - last) / 1000, 0, 0.05) * rate();
    last = t;
    let r = goal?.isConnected ? goal.getBoundingClientRect() : null;
    // Waits where it is until the page has brought the thing into view.
    if (r && (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth)) r = null;
    if (r && grip !== null) {
      const up = r.height > r.width;
      x.step(up ? r.left + r.width / 2 : r.left + r.width * grip, dt, { response: 0.8, bounce: 0 });
      y.step(up ? r.bottom - r.height * grip : r.top + r.height / 2, dt, { response: 0.8, bounce: 0 });
    } else if (r) {
      // Sideways and down on different springs, so the path bends the way an arm does.
      x.step(clamp(r.left + Math.min(r.width * 0.6, r.width - 10), 0, innerWidth - 12), dt, { response: 0.72, bounce: 0.06 });
      y.step(clamp(r.top + r.height * 0.62, 0, innerHeight - 12), dt, { response: 0.95, bounce: 0 });
    }
    arrow.style.transform = `translate(${x.value}px,${y.value}px) rotate(${clamp(x.velocity / 130, -14, 14)}deg)`;
    const due = naps.filter((n) => (n.left -= dt * 1000) <= 0);
    naps = naps.filter((n) => n.left > 0);
    due.forEach((n) => n.wake());
  });

  /** Goes there and shows the press. False if it was called off, or there is nothing to press. */
  async function reach(to: Element | null): Promise<boolean> {
    if (!to) return false;
    goal = to;
    for (let i = 0; alive && i < 60; i++) {
      await nap(40);
      const r = to.getBoundingClientRect();
      if (x.value >= r.left && x.value <= r.right && y.value >= r.top && y.value <= r.bottom && Math.hypot(x.velocity, y.velocity) < 60) break;
    }
    await nap(260);
    if (!alive) return false;
    const spot = `translate(${x.value}px,${y.value}px)`;
    ring.animate([{ transform: `${spot} scale(.2)`, opacity: 1 }, { transform: `${spot} scale(1)`, opacity: 0 }], { duration: 520, easing: "ease-out" });
    node.classList.add("fs-down");
    await nap(130);
    node.classList.remove("fs-down");
    return alive && to.isConnected;
  }

  /** Takes the knob of a slider and pulls it along. */
  async function slide(field: HTMLInputElement, to: number): Promise<boolean> {
    const [min, max] = [Number(field.min || 0), Number(field.max || 100)];
    const part = (v: number) => clamp((v - min) / (max - min || 1), 0, 1);
    grip = part(Number(field.value));
    if (await reach(field)) {
      node.classList.add("fs-down");
      grip = part(to);
      for (let i = 0; alive && i < 150 && Math.abs(part(Number(field.value)) - grip) > 0.01; i++) {
        await nap(16);
        const r = field.getBoundingClientRect();
        const at = r.height > r.width ? (r.bottom - y.value) / r.height : (x.value - r.left) / r.width;
        if (alive) write(field, `${min + clamp(at, 0, 1) * (max - min)}`, "");
      }
      if (alive) write(field, `${to}`, "");
      node.classList.remove("fs-down");
    }
    grip = null;
    return alive;
  }

  async function perform({ on, type }: Act, el: Element | null): Promise<boolean> {
    let to = on ? (el?.querySelector(on) ?? find(on)) : el;
    if (type !== undefined && to && !to.matches(FIELD)) to = to.querySelector(FIELD);
    if (type !== undefined && to?.matches("[type=range]")) {
      if (!(await slide(to as HTMLInputElement, Number(type)))) return false;
      to.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    }
    if (!(await reach(to))) return false;
    if (type === undefined) {
      press(to!);
      return true;
    }
    const field = to as HTMLInputElement;
    field.focus({ preventScroll: true });
    if (field.matches("select, [type=date], [type=time], [type=color]")) write(field, type, type);
    else {
      let text = field.value ?? "";
      for (const letter of type) {
        if (!alive) return false;
        write(field, (text += letter), letter);
        await nap(60 + Math.random() * 80);
      }
      await nap(300);
    }
    if (alive) field.dispatchEvent(new Event("change", { bubbles: true }));
    return alive;
  }

  async function run() {
    let done: unknown;
    while (alive) {
      await nap(60);
      const now = scene();
      if (!now || now.id === done) continue;
      done = now.id;
      goal = null;
      const left = () => !alive || scene()?.id !== done;
      const { acts, el, gated } = now;
      const words = root.querySelector(".fs-panes > :last-child")?.textContent ?? "";
      const read = clamp(700 + 38 * words.length, 1300, 6000);
      await nap(acts.length ? read / 2 : read);
      for (const act of acts) if (left() || !(await perform(act, el))) break;
      // Give the app a moment to answer.
      for (let i = 0; !left() && gated && i < 60; i++) await nap(50);
      if (left()) continue;
      if (gated) return over();
      await reach(root.querySelector(".fs-next"));
      if (left()) continue;
      forward();
      for (let i = 0; !left() && i < 20; i++) await nap(50);
      // Next did not do anything, for example because something is still required.
      if (!left()) return over();
    }
  }

  let moved = 0;
  let when = 0;
  const abort = new AbortController();
  const taken = (e: Event) => {
    // Whoever pressed play is still moving the mouse for a moment.
    if (!e.isTrusted || e.timeStamp - born < 700) return;
    if (e.type === "pointermove") {
      // A nudge of the table is not a takeover.
      moved = (e.timeStamp - when > 400 ? 0 : moved) + Math.hypot((e as PointerEvent).movementX, (e as PointerEvent).movementY);
      when = e.timeStamp;
      if (moved < 60) return;
    }
    over();
  };
  for (const type of ["pointermove", "pointerdown", "keydown", "wheel"]) addEventListener(type, taken, { capture: true, passive: true, signal: abort.signal });
  void run();

  return {
    remove() {
      if (!alive) return;
      alive = false;
      abort.abort();
      cancelAnimationFrame(raf);
      node.classList.add("fs-gone");
      setTimeout(() => node.remove(), 300);
    },
  };
}
