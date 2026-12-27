const PLACE = ["top", "left", "right", "bottom", "width", "height", "marginTop", "marginLeft"] as const;
const SAFE = "opacity, visibility, transform, translate, scale, rotate, filter, color, background-color, border-color, box-shadow";
type Placed = Record<(typeof PLACE)[number], string>;

interface Pin {
  /** Inline values of the app, to put back. */
  own: Placed;
  /** Inline values of ours. If one of them is another now, the app has changed it. */
  set: Placed;
  top: number;
  left: number;
  /** Inline transition-property of the app. */
  moves: string;
  /** Its size when it was placed. */
  size: [number, number];
}

const read = (node: HTMLElement) => Object.fromEntries(PLACE.map((k) => [k, node.style[k]])) as Placed;
const ours = (node: Element) => !!node.closest(".fs-root");

/** An ancestor below the body can catch a fixed element as well, and in the top layer nothing does. */
function onScreen(node: Element, body: Element): boolean {
  if (node.matches(":popover-open, :modal")) return false;
  for (let up = node.parentElement; up && up !== body; up = up.parentElement) {
    const { transform, translate, rotate, scale, perspective, filter, backdropFilter, contain, willChange } = getComputedStyle(up);
    if ([transform, translate, rotate, scale, perspective, filter, backdropFilter ?? "none"].some((v) => v && v !== "none")) return false;
    if (/paint|layout|strict|content/.test(contain) || /transform|perspective|filter|translate|rotate|scale/.test(willChange)) return false;
    if (up.matches(":popover-open, :modal")) return false;
  }
  return true;
}

/**
 * Inside a transformed body "fixed" means fixed to the body, so those elements are carried along by hand,
 * also the ones that turn up later, such as a toast or a dialog.
 */
export function createPins(body: HTMLElement) {
  const pins = new Map<HTMLElement, Pin>();
  /** Fixed, but not drawn right now. */
  const hidden = new Set<HTMLElement>();
  const origin = { x: 0, y: 0 };
  /** What has to be looked at again. The value says whether that goes for everything inside as well. */
  const dirty = new Map<Element, boolean>([[body, true]]);
  let at = { x: -1, y: -1 };

  const watch = new MutationObserver((changes) => {
    for (const { type, target, addedNodes, attributeName } of changes) {
      if (ours(target as Element)) continue;
      if (type === "childList") {
        addedNodes.forEach((n) => n instanceof HTMLElement && !ours(n) && dirty.set(n, true));
        continue;
      }
      // The camera itself writes to the body all the time.
      if (target === body && attributeName === "style") continue;
      const deep = attributeName === "class";
      dirty.set(target as Element, deep || !!dirty.get(target as Element));
    }
  });
  watch.observe(body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "style", "hidden", "open", "data-state"] });
  const again = (node: HTMLElement) => {
    pins.get(node)!.set.top = "";
    dirty.set(node, false);
  };
  const resized = () => pins.forEach((_, node) => again(node));
  addEventListener("resize", resized);
  // One that hangs from the bottom of the screen has to go up when it grows.
  const grown = new ResizeObserver((list) => list.forEach(({ target }) => {
    const node = target as HTMLElement;
    const size = pins.get(node)?.size;
    if (size && Math.hypot(size[0] - node.offsetWidth, size[1] - node.offsetHeight) > 1) again(node);
  }));

  /** Back in the hands of the app. Its transitions stay off for as long as it is only being measured. */
  function free(node: HTMLElement): string | undefined {
    const pin = pins.get(node);
    if (!pin) return;
    for (const k of PLACE) if (node.style[k] === pin.set[k] || (k === "top" && !pin.set.top)) node.style[k] = pin.own[k];
    pins.delete(node);
    grown.unobserve(node);
    return pin.moves;
  }

  function release(node: HTMLElement, moves = free(node)) {
    if (moves === undefined) return;
    // Take in the new place first, or the app's own transition would travel there.
    void getComputedStyle(node).top;
    node.style.transitionProperty = moves;
    if (!node.getAttribute("style")) node.removeAttribute("style");
  }

  function hold(node: HTMLElement, moves?: string) {
    const css = getComputedStyle(node);
    hidden.delete(node);
    const fixed = css.position === "fixed" && onScreen(node, body);
    if (fixed && !node.getClientRects().length) hidden.add(node);
    if (!fixed || hidden.has(node)) return release(node, moves);
    const own = read(node);
    const { marginTop, marginLeft, transitionProperty } = css;
    const [top, left] = [parseFloat(css.top), parseFloat(css.left)];
    // Its place follows the page from now on, and that must not be animated.
    const still = transitionProperty.split(", ").map((p) => (p === "all" ? SAFE : /^(top|left|right|bottom|inset|width|height|margin)/.test(p) ? "--fs" : p)).join(", ");
    moves ??= node.style.transitionProperty;
    if (still !== transitionProperty && /[1-9]/.test(css.transitionDuration)) node.style.transitionProperty = still;
    pins.set(node, { own, set: own, top, left, moves, size: [node.offsetWidth, node.offsetHeight] });
    return () => Object.assign(node.style, { right: "auto", bottom: "auto", marginTop, marginLeft, top: `${top}px`, left: `${left}px` });
  }

  /** Only a size that comes from the screen is written down, so that the others can still grow. */
  function keepSize(node: HTMLElement, pin: Pin, want: { width: string; height: string }) {
    const css = getComputedStyle(node);
    const off = (["width", "height"] as const).filter((k) => Math.abs(parseFloat(css[k]) - parseFloat(want[k])) > 0.5);
    for (const k of off) node.style[k] = want[k];
    pin.set = read(node);
    grown.observe(node);
  }

  /** Left alone by the app since we placed it. */
  const settled = (node: HTMLElement) => {
    const pin = pins.get(node);
    return !!pin && PLACE.every((k) => node.style[k] === pin.set[k]);
  };

  return {
    origin,
    update() {
      if (!dirty.size) return;
      const all = new Set<HTMLElement>();
      for (const [node, deep] of dirty) {
        const inside = deep ? node.querySelectorAll<HTMLElement>("*") : [...hidden].filter((n) => node.contains(n));
        for (const n of [node as HTMLElement, ...inside]) {
          if (!n.isConnected || !(n instanceof HTMLElement) || n === body || ours(n)) continue;
          if (deep ? pins.has(n) || getComputedStyle(n).position === "fixed" : !settled(n) && getComputedStyle(n).position === "fixed") all.add(n);
        }
      }
      const first = dirty.has(body);
      dirty.clear();
      for (const node of pins.keys()) if (!node.isConnected) release(node);
      if (!all.size && !first) return;
      // Without the transform they are where the app wants them, which can be read then.
      body.style.transform = "none";
      const { left, top } = body.getBoundingClientRect();
      Object.assign(origin, { x: left + scrollX, y: top + scrollY });
      const moves = [...all].map((node) => [node, free(node)] as const);
      const places = moves.map(([node, was]) => hold(node, was));
      const sizes = [...all].map((node) => ({ width: getComputedStyle(node).width, height: getComputedStyle(node).height }));
      places.forEach((place) => place?.());
      body.style.transform = "scale(1)";
      [...all].forEach((node, i) => pins.has(node) && keepSize(node, pins.get(node)!, sizes[i]!));
      at = { x: -1, y: -1 };
      watch.takeRecords();
    },
    /** To their place on the screen, for a body of real size. */
    put() {
      if (at.x === scrollX && at.y === scrollY) return;
      at = { x: scrollX, y: scrollY };
      for (const [node, pin] of pins) {
        node.style.top = `${pin.top + scrollY - origin.y - body.clientTop}px`;
        node.style.left = `${pin.left + scrollX - origin.x - body.clientLeft}px`;
        pin.set.top = node.style.top;
        pin.set.left = node.style.left;
      }
    },
    remove() {
      watch.disconnect();
      grown.disconnect();
      removeEventListener("resize", resized);
      for (const node of [...pins.keys()]) release(node);
    },
  };
}
