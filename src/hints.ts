import { find, isReady, outer, unzoom, type Anchor } from "./tour.ts";

interface HintsOptions<S extends Anchor> {
  all: () => Record<string, S>;
  /** Whether the hint still has something to tell. */
  waits: (name: string) => boolean;
  label: (step: S) => string;
  /** A tour is on screen, so its dot may still be needed for the light to return to. */
  busy: () => boolean;
  open: (dot: HTMLElement, name: string) => void;
}

/** Pulsing dots on the corner of their targets. They follow the target, so nothing in the page has to change. */
export function createHints<S extends Anchor>(options: HintsOptions<S>) {
  const dots = new Map<string, { dot: HTMLButtonElement; el: Element }>();
  let raf = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let frame = 0;

  /** Scrolled out of its box, under a sticky header or behind a dialog. */
  function isCovered(el: Element, x: number, y: number) {
    const top = document.elementsFromPoint(x, y).find((n) => !n.closest(".fs-hint"));
    return !top || !(top.contains(outer(el)) || el.contains(top));
  }

  function drop(name: string) {
    const { dot, el } = dots.get(name)!;
    dots.delete(name);
    if (document.activeElement === dot && el instanceof HTMLElement && el.tabIndex >= 0) el.focus({ preventScroll: true });
    dot.classList.add("off");
    dot.disabled = true;
    setTimeout(() => dot.remove(), 250);
  }

  function tick() {
    const look = frame++ % 10 === 0 || !dots.size;
    const all = options.all();
    if (look) {
      for (const [name, step] of Object.entries(all)) {
        if (dots.has(name) || !step.target || !options.waits(name)) continue;
        const el = find(step.target);
        if (!el) continue;
        const dot = Object.assign(document.createElement("button"), { type: "button", className: "fs-hint off" });
        dot.setAttribute("aria-label", options.label(step));
        dot.onclick = () => options.open(dot, name);
        document.body.append(dot);
        unzoom(dot);
        dots.set(name, { dot, el });
      }
    }
    for (const [name, entry] of dots) {
      const { dot } = entry;
      if (!options.busy() && (!all[name] || !options.waits(name))) {
        drop(name);
        continue;
      }
      if (!isReady(entry.el)) {
        const again = all[name]?.target && find(all[name].target);
        if (again) entry.el = again;
        else if (!options.busy()) drop(name);
        continue;
      }
      const b = entry.el.getBoundingClientRect();
      dot.style.transform = `translate(${b.right}px,${b.top}px)`;
      if (look && !options.busy()) dot.classList.toggle("off", isCovered(entry.el, b.right - 3, b.top + 3));
    }
    // With no dot to move, a look now and then is enough.
    if (dots.size) raf = requestAnimationFrame(tick);
    else timer = setTimeout(tick, 300);
  }

  function stop() {
    cancelAnimationFrame(raf);
    clearTimeout(timer);
  }

  return {
    show() {
      stop();
      tick();
    },
    remove() {
      stop();
      dots.forEach(({ dot }) => dot.remove());
      dots.clear();
    },
  };
}
