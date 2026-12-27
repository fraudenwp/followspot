import { unzoom } from "./tour.ts";

const COLORS = ["var(--fs-accent)", "#ffc53d", "#ff5d8f", "#4cc9a6", "#6b8cff"];

/** Confetti from a point. Has a layer of its own because it outlives the tour. */
export function burst(x: number, y: number) {
  const layer = Object.assign(document.createElement("div"), { className: "fs-burst", popover: "manual", ariaHidden: "true" });
  // Near the top of the screen there is no room to go up, so they fan out instead.
  const room = Math.min(1, y / 320);
  const flights = Array.from({ length: 46 }, (_, i) => {
    const bit = document.createElement("i");
    bit.style.cssText = `left:${x}px;top:${y}px;background:${COLORS[i % COLORS.length]};${i % 3 ? "" : "border-radius:50%;"}`;
    layer.append(bit);
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.6;
    const force = 130 + Math.random() * 260;
    const [dx, dy, turn] = [Math.cos(angle) * force, Math.sin(angle) * force * room, (Math.random() - 0.5) * 900];
    // Thrown up fast, then falling while it slows down sideways.
    return [bit, [
      { transform: "translate(0, 0) scale(0.4)", opacity: 1, easing: "cubic-bezier(0.1, 0.7, 0.4, 1)" },
      { transform: `translate(${dx * 0.8}px, ${dy}px) rotate(${turn * 0.6}deg)`, opacity: 1, offset: 0.4, easing: "cubic-bezier(0.5, 0, 0.9, 0.7)" },
      { transform: `translate(${dx * 0.95}px, ${dy + 300}px) rotate(${turn * 0.9}deg)`, opacity: 1, offset: 0.8 },
      { transform: `translate(${dx}px, ${dy + 460}px) rotate(${turn}deg)`, opacity: 0 },
    ], 1300 + Math.random() * 700] as const;
  });
  document.body.append(layer);
  layer.showPopover();
  unzoom(layer);
  // Animations need the element in the page.
  Promise.all(flights.map(([bit, frames, duration]) => bit.animate([...frames], { duration, fill: "both" }).finished)).finally(() => layer.remove());
}
