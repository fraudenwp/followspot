import { useTour } from "followspot";
import { useEffect, useRef } from "react";
import { Spring } from "../../src/spring.ts";

// Four lamps that add up to white. Each follows at its own pace, so the colours part when they move and meet when they rest.
const lamps = [
  { rgb: "255 190 92", at: 0.18, response: 0.55 },
  { rgb: "255 84 146", at: 0.39, response: 0.75 },
  { rgb: "96 112 255", at: 0.61, response: 0.95 },
  { rgb: "70 214 240", at: 0.82, response: 1.2 },
];
const stay = 1900;

function light(hero: HTMLElement, still: () => boolean): () => void {
  const canvas = hero.querySelector("canvas")!;
  const title = hero.querySelector("h1")!;
  const hand = hero.querySelector<SVGElement>(".hand")!;
  const c = canvas.getContext("2d")!;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const spots = ["#word", "#word + span", "#play", "h1 span"].map((s) => hero.querySelector<HTMLElement>(s)!);
  const beams = lamps.map((l) => ({ ...l, x: new Spring(), y: new Spring() }));
  const hx = new Spring();
  const hy = new Spring();
  let w = 0, h = 0, left = 0, top = 0, frame = 0, last = 0, began = 0, spot = 0, moved = 0, seen = true;
  let mouse: { x: number; y: number } | undefined;

  // Offsets instead of client rects: the camera of the tour scales the page.
  const centre = (el: HTMLElement) => {
    let x = el.offsetWidth / 2, y = el.offsetHeight / 2;
    for (let at: HTMLElement | null = el; at && at !== hero; at = at.offsetParent as HTMLElement | null) { x += at.offsetLeft; y += at.offsetTop; }
    return { x, y };
  };

  function size() {
    w = hero.offsetWidth;
    h = hero.offsetHeight;
    left = title.offsetLeft;
    top = title.offsetTop;
    // It is blurred anyway, so a quarter of the pixels is plenty.
    canvas.width = Math.ceil(w / 4);
    canvas.height = Math.ceil(h / 4);
    if (!frame) draw(performance.now());
  }

  function draw(now: number) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (!began) {
      began = now;
      const { x, y } = centre(spots[0]!);
      beams.forEach((b, i) => { b.x.value = calm ? x : w * [0.02, 0.8, 0.2, 0.98][i]!; b.y.value = calm ? y : h * 0.95; });
      hx.value = w * 0.72;
      hy.value = h * 0.8;
      moved = now + 1100;
    }
    const quiet = still();
    if (mouse && (quiet || now - moved > 2600)) mouse = undefined;
    if (!mouse && !quiet && now - moved > stay) { spot = (spot + 1) % spots.length; moved = now; }
    const to = mouse ?? centre(spots[quiet ? 0 : spot]!);
    const r = Math.max(84, Math.min(w * 0.125, 180));

    c.setTransform(0.25, 0, 0, 0.25, 0, 0);
    c.clearRect(0, 0, w, h);
    c.globalCompositeOperation = "lighter";
    const letters: string[] = [];
    beams.forEach((b, i) => {
      if (!calm) { b.x.step(to.x, dt, { response: b.response, bounce: 0.12 }); b.y.step(to.y, dt, { response: b.response, bounce: 0.12 }); }
      const on = calm ? 1 : Math.max(0, Math.min((now - began - i * 130) / 380, 1));
      const x = b.x.value, y = b.y.value, lx = w * b.at, ly = -30;
      const far = Math.hypot(x - lx, y - ly) || 1;
      const nx = -(y - ly) / far, ny = (x - lx) / far;
      // Bright at the lamp and faint behind the letters, or white text would drown in it.
      const fade = c.createLinearGradient(0, ly, 0, top + title.offsetHeight * 0.3);
      fade.addColorStop(0, `rgb(${b.rgb} / ${0.26 * on})`);
      fade.addColorStop(0.55, `rgb(${b.rgb} / ${0.08 * on})`);
      fade.addColorStop(1, `rgb(${b.rgb} / ${0.022 * on})`);
      c.fillStyle = fade;
      for (const wide of [1, 0.8, 0.6, 0.4]) {
        c.beginPath();
        c.moveTo(lx + nx * 9 * wide, ly + ny * 9 * wide);
        c.lineTo(x + nx * r * wide, y + ny * r * wide);
        c.lineTo(x - nx * r * wide, y - ny * r * wide);
        c.lineTo(lx - nx * 9 * wide, ly - ny * 9 * wide);
        c.fill();
      }
      const pool = c.createRadialGradient(x, y, 0, x, y, r * 1.5);
      pool.addColorStop(0, `rgb(${b.rgb} / ${0.17 * on})`);
      pool.addColorStop(0.62, `rgb(${b.rgb} / ${0.12 * on})`);
      pool.addColorStop(1, `rgb(${b.rgb} / 0)`);
      c.fillStyle = pool;
      c.fillRect(x - r * 1.5, y - r * 1.5, r * 3, r * 3);
      letters.push(`radial-gradient(circle ${r * 1.45}px at ${(x - left).toFixed(1)}px ${(y - top).toFixed(1)}px, rgb(${b.rgb} / ${on}) 58%, rgb(${b.rgb} / 0))`);
    });
    title.style.backgroundImage = letters.join();

    const at = centre(spots[spot]!);
    hx.step(at.x, dt, { response: 0.8, bounce: 0.08 });
    hy.step(at.y + 26, dt, { response: 0.8, bounce: 0.08 });
    hand.style.transform = `translate(${hx.value}px, ${hy.value}px)`;
    hand.style.opacity = mouse || quiet || calm ? "0" : "1";

    const rest = quiet && beams.every((b) => Math.abs(b.x.value - to.x) + Math.abs(b.y.value - to.y) + Math.abs(b.x.velocity) < 1);
    frame = seen && !calm && !rest ? requestAnimationFrame(draw) : 0;
  }

  const wake = () => { if (!frame && !calm) { last = performance.now(); frame = requestAnimationFrame(draw); } };
  const follow = (e: PointerEvent) => {
    if (still()) return;
    const box = hero.getBoundingClientRect();
    mouse = { x: e.clientX - box.left, y: e.clientY - box.top };
    moved = performance.now();
    wake();
  };
  const sight = new IntersectionObserver(([e]) => { seen = e!.isIntersecting; if (seen) wake(); });
  const fit = new ResizeObserver(size);
  sight.observe(hero);
  fit.observe(hero);
  hero.addEventListener("pointermove", follow);
  hero.addEventListener("pointerdown", follow);
  hero.addEventListener("wake", wake);
  return () => {
    cancelAnimationFrame(frame);
    sight.disconnect();
    fit.disconnect();
    hero.removeEventListener("pointermove", follow);
    hero.removeEventListener("pointerdown", follow);
    hero.removeEventListener("wake", wake);
  };
}

export function Hero() {
  const { start, active } = useTour("default");
  const { play, active: showing } = useTour("show");
  const hero = useRef<HTMLElement>(null);
  const still = useRef(false);
  useEffect(() => light(hero.current!, () => still.current), []);
  useEffect(() => {
    // The tour brings a light of its own.
    still.current = active || showing;
    hero.current!.dispatchEvent(new Event("wake"));
  }, [active, showing]);
  return (
    <header className="hero" ref={hero}>
      <canvas aria-hidden="true" />
      <nav><b>followspot</b><a href="./docs/">Guide</a><a href="https://github.com/fraudenwp/followspot">GitHub</a></nav>
      <h1><span>Product</span> <span>tours</span> <span>that</span> <span id="word">play</span> <span>themselves</span></h1>
      <p>A camera flies through your real page while a hand clicks and types. Touch the mouse and the tour is yours. For React, Vue, Svelte and plain JavaScript.</p>
      <div className="ways">
        <button className="cta" id="play" onClick={play}>Start the show</button>
        <button className="second" id="start" onClick={start}>Take the tour yourself</button>
      </div>
      <svg className="hand" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 2l7.2 18.4 2.7-7.6 7.7-2.6z" /></svg>
    </header>
  );
}
