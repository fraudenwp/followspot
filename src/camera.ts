import { createPins } from "./pins.ts";
import { Spring, type SpringConfig } from "./spring.ts";

interface Box { x: number; y: number; w: number; h: number; r: number }
/** What the camera sees: a point p of the viewport ends up at p * z + (x, y). */
interface View { x: number; y: number; z: number }

const FLIGHT: SpringConfig = { response: 1.05, bounce: 0 };
const LEAN: SpringConfig = { response: 0.5, bounce: 0 };
const DEPTH = 1300;
const MAX_ZOOM = 1.9;
/** Tilting makes the browser draw everything on the page anew for each frame. */
const CROWDED = 5000;
/** What this device has shown to be too much: 1 for leaning into turns, 2 for the blur as well. Lasts until a reload. */
let strain = 0;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/**
 * Films the page: a transform on the body that zooms in on what is lit and leans into its turns.
 * The tour itself lives in the top layer, which that transform does not touch.
 */
export function createCamera() {
  const { body, documentElement: html } = document;
  const own = { transform: body.style.transform, origin: body.style.transformOrigin, change: body.style.willChange, overflowX: html.style.overflowX, overflowY: html.style.overflowY };
  const view = { x: new Spring(), y: new Spring(), z: new Spring(1) };
  const lean = { x: new Spring(), y: new Spring(), back: new Spring() };
  const flat = body.getElementsByTagName("*").length > CROWDED;
  let slow = 0;
  let last = 0;
  let now: View = { x: 0, y: 0, z: 1 };

  const pinned = createPins(body);
  const page = document.scrollingElement ?? html;
  const always = getComputedStyle(html).overflowY === "scroll";
  let short = false;
  html.style.overflowX = "clip";
  // Chrome on Android makes the screen as wide as what sticks out, unless the page cannot be zoomed out.
  const meta = document.querySelector<HTMLMetaElement>("meta[name=viewport]");
  const scale = meta?.content;
  if (meta) meta.content += ", minimum-scale=1";

  const fit = (v: View): View => ({ z: v.z, x: clamp(v.x, innerWidth * (1 - v.z), 0), y: clamp(v.y, innerHeight * (1 - v.z), 0) });
  const through = (v: View, b: Box): Box => ({ x: b.x * v.z + v.x, y: b.y * v.z + v.y, w: b.w * v.z, h: b.h * v.z, r: b.r * v.z });
  const tilted = () => Math.abs(lean.x.value) + Math.abs(lean.y.value) > 0.02;

  const moving = () => Math.abs(view.z.velocity) > 0.01 || Math.hypot(view.x.velocity, view.y.velocity) > 4 || tilted();

  return {
    get blurs() { return strain < 2; },
    /** Puts the page back to its real size for as long as it takes to measure it. */
    lift() {
      pinned.update();
      body.style.transform = "scale(1)";
      pinned.put();
      // Zoomed in, a page that fits the window would get a scrollbar, and be narrower than it was just measured.
      const fits = !always && page.scrollHeight <= page.clientHeight;
      if (fits === short) return;
      short = fits;
      html.style.overflowY = fits ? "hidden" : own.overflowY;
    },
    /** The shot for a box, with room for the card underneath. */
    frame(b: Box, card: { w: number; h: number }): View {
      if (!b.w) return { x: 0, y: 0, z: 1 };
      const free = innerHeight - card.h - 72;
      const z = clamp(Math.min((innerWidth * 0.62) / b.w, (free * 0.8) / b.h), 1, MAX_ZOOM);
      const height = b.h * z + 16 + card.h;
      return fit({ z, x: innerWidth / 2 - b.x * z, y: (innerHeight - height) / 2 + (b.h * z) / 2 - b.y * z });
    },
    through,
    step(goal: View, dt: number, scroll: { x: number; y: number }) {
      for (const k of ["x", "y", "z"] as const) view[k].step(goal[k], dt, FLIGHT);
      const t = performance.now();
      // A single long frame is the app at work, a row of them is us.
      if (moving()) slow = t - last > 24 ? slow + 1 : Math.max(0, slow - 0.5);
      last = t;
      if (slow > 5 && strain < 2) {
        slow = 0;
        strain = flat ? 2 : strain + 1;
      }
      const vx = view.x.velocity + scroll.x * view.z.value;
      const vy = view.y.velocity + scroll.y * view.z.value;
      // A long way is flown a little higher up, and the page leans into it like a plane.
      lean.back.step(clamp(Math.hypot(vx, vy) / 5200, 0, 0.42), dt, LEAN);
      const most = flat || strain ? 0 : 7;
      lean.x.step(clamp(vy / 420, -most, most), dt, LEAN);
      lean.y.step(clamp(-vx / 420, -most, most), dt, LEAN);
      const k = Math.max(1 / view.z.value, 1 - lean.back.value);
      const [cx, cy] = [innerWidth / 2, innerHeight / 2];
      now = fit({ z: Math.max(1, view.z.value * k), x: cx + (view.x.value - cx) * k, y: cy + (view.y.value - cy) * k });
    },
    /** Where something on the page is on the screen right now. */
    see(b: Box): Box {
      const p = through(now, b);
      if (!tilted()) return p;
      const [ax, ay] = [(lean.x.value * Math.PI) / 180, (lean.y.value * Math.PI) / 180];
      const [dx, dy] = [p.x - innerWidth / 2, p.y - innerHeight / 2];
      // The same as perspective() rotateX() rotateY() does to the centre of the box.
      const x = dx * Math.cos(ay);
      const depth = -dx * Math.sin(ay);
      const y = dy * Math.cos(ax) - depth * Math.sin(ax);
      const s = DEPTH / (DEPTH - (dy * Math.sin(ax) + depth * Math.cos(ax)));
      return { x: innerWidth / 2 + x * s, y: innerHeight / 2 + y * s, w: p.w * s, h: p.h * s, r: p.r * s };
    },
    shoot() {
      const [cx, cy] = [innerWidth / 2, innerHeight / 2];
      const tilt = tilted() ? `translate(${cx}px,${cy}px) perspective(${DEPTH}px) rotateX(${lean.x.value}deg) rotateY(${lean.y.value}deg) translate(${-cx}px,${-cy}px) ` : "";
      body.style.transformOrigin = `${scrollX - pinned.origin.x}px ${scrollY - pinned.origin.y}px`;
      body.style.transform = `${tilt}translate(${now.x}px,${now.y}px) scale(${now.z})`;
      // Text is only drawn sharp again once the page is no layer of its own.
      body.style.willChange = moving() ? "transform" : own.change;
    },
    /** Back on the ground, so the tour can be taken away. */
    landed: () => Math.abs(now.z - 1) < 0.002 && Math.hypot(now.x, now.y) < 0.5 && !tilted(),
    remove() {
      Object.assign(body.style, { transform: own.transform, transformOrigin: own.origin, willChange: own.change });
      html.style.overflowX = own.overflowX;
      html.style.overflowY = own.overflowY;
      if (meta) meta.content = scale!;
      pinned.remove();
    },
  };
}
