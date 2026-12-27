import { useEffect, useRef, useState, type CSSProperties } from "react";

const channels = [
  { name: "Front", color: "#ffd58a" },
  { name: "Side", color: "#ff7fae" },
  { name: "Back", color: "#7f8cff" },
  { name: "Floor", color: "#74d3e8" },
];

const names = [
  "House open", "House to half", "Blackout", "Curtain", "First light", "Kitchen, morning", "She enters", "The letter",
  "Window storm", "Lamp out", "Interval", "Act two", "Street, night", "Neon", "The argument", "Door slams",
  "Alone", "Slow dawn", "The follow spot", "Last word", "Bows", "House up",
];
const levels = (i: number) => channels.map((_, c) => (i === 2 ? 0 : 15 + ((i * 37 + c * 53 + i * c * 11) % 86)));

export function Console() {
  const [level, setLevel] = useState([80, 45, 65, 30]);
  const [cue, setCue] = useState(4);
  const fade = useRef(0);
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => () => cancelAnimationFrame(fade.current), []);

  function run(i: number) {
    cancelAnimationFrame(fade.current);
    setCue(i);
    const to = levels(i);
    const row = list.current?.children[i] as HTMLElement | undefined;
    list.current?.scrollTo({ top: (row?.offsetTop ?? 0) - 90, behavior: "smooth" });
    let frames = 0;
    const step = () => {
      setLevel((now) => now.map((v, c) => {
        const next = v + (to[c]! - v) * 0.09;
        return Math.abs(to[c]! - next) < 0.5 ? to[c]! : next;
      }));
      if (++frames < 90) fade.current = requestAnimationFrame(step);
    };
    fade.current = requestAnimationFrame(step);
  }

  return (
    <section className="console" aria-label="Lighting console demo">
      <div className="stage" aria-hidden="true">
        {channels.map((c, i) => (
          <i key={c.name} style={{ "--c": c.color, "--n": i, opacity: level[i]! / 100 } as CSSProperties} />
        ))}
        <span>Cue {cue + 1}. {names[cue]}</span>
      </div>
      <div className="faders">
        {channels.map((c, i) => (
          <label key={c.name} id={`fader-${i + 1}`} className="fader" style={{ "--c": c.color } as CSSProperties}>
            <output>{Math.round(level[i]!)}</output>
            <input type="range" min={0} max={100} value={level[i]} onChange={(e) => {
              cancelAnimationFrame(fade.current);
              const v = +e.target.value;
              setLevel((now) => now.map((x, n) => (n === i ? v : x)));
            }} />
            {c.name}
          </label>
        ))}
      </div>
      <div className="cues">
        <ol ref={list}>
          {names.map((n, i) => (
            <li key={n} id={`cue-${i + 1}`} className={i === cue ? "on" : ""}><button onClick={() => run(i)}><b>{i + 1}</b>{n}</button></li>
          ))}
        </ol>
        <button id="go" className="go" onClick={() => run((cue + 1) % names.length)}>GO</button>
      </div>
    </section>
  );
}
