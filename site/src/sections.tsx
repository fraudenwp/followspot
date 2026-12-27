import { TourChecklist, useTour } from "followspot";
import { useRef, useState, type MouseEvent } from "react";

export const gels = [
  { name: "Congo blue", color: "#4a37d6", ink: "#ffffff", dim: "rgb(17 9 62 / 0.74)" },
  { name: "Straw", color: "#f6b93b", ink: "#2b1a00", dim: "rgb(48 27 4 / 0.72)" },
  { name: "Rose pink", color: "#e8457f", ink: "#ffffff", dim: "rgb(58 6 32 / 0.72)" },
  { name: "Moss green", color: "#1f8f5f", ink: "#ffffff", dim: "rgb(3 38 27 / 0.74)" },
  { name: "Blackout", color: "#1b1b22", ink: "#ffffff", dim: "rgb(4 4 8 / 0.82)" },
];
type Gel = (typeof gels)[number];

export function Hero() {
  const { start } = useTour();
  return (
    <header className="hero">
      <nav><b>followspot</b><a href="./docs/">Guide</a><a href="https://github.com/fraudenwp/followspot">GitHub</a></nav>
      <h1>Product tours that <span id="move">move</span> well</h1>
      <div className="lead">
        <p>One light travels between your elements, changes shape on the way and scrolls the page with it. For React, Vue, Svelte and plain JavaScript.</p>
        <button className="cta" id="start" onClick={start}>Dim the lights</button>
      </div>
    </header>
  );
}

export function Stress({ slow, setSlow }: { slow: boolean; setSlow: (v: boolean) => void }) {
  const tour = useTour();
  const timers = useRef<number[]>([]);
  function hammer(e: MouseEvent) {
    timers.current.forEach(clearTimeout);
    tour.start(e);
    const presses = [tour.next, tour.next, tour.next, tour.prev, tour.prev, tour.next, tour.next, tour.prev];
    timers.current = presses.map((press, i) => window.setTimeout(press, 700 + i * 170));
  }
  return (
    <section className="stress">
      <div>
        <h2>Try to make it stutter</h2>
        <p>People click faster than any animation runs. The light keeps its speed and turns, instead of finishing the old move or jumping to the new one.</p>
      </div>
      <div className="actions">
        <button onClick={hammer}>Mash Next and Back</button>
        <button aria-pressed={slow} onClick={() => setSlow(!slow)}>{slow ? "Back to full speed" : "Run at one fifth speed"}</button>
      </div>
    </section>
  );
}

export interface Look {
  motion: "smooth" | "snappy" | "bouncy" | "gentle";
  effect: "none" | "beam" | "pulse";
}
const looks = { motion: ["smooth", "snappy", "bouncy", "gentle"], effect: ["none", "beam", "pulse"] } as const;

export function Moves({ look, setLook }: { look: Look; setLook: (look: Look) => void }) {
  const { start } = useTour("moves");
  return (
    <section className="moves">
      <div>
        <h2><span id="moves-title">Pick how it moves</span></h2>
        <p>Quick and quiet for a tool people use all day, or a full show for a launch. One prop each.</p>
      </div>
      <div className="picks">
        {(["motion", "effect"] as const).map((prop) => (
          <div key={prop} id={prop} role="group" aria-label={prop}>
            {looks[prop].map((value) => (
              <button key={value} aria-pressed={look[prop] === value} onClick={() => setLook({ ...look, [prop]: value })}>{value}</button>
            ))}
          </div>
        ))}
        <button className="run" onClick={start}>Run it</button>
      </div>
    </section>
  );
}

export function Rehearsal() {
  const { active, index, next } = useTour("dialog");
  function openNotes() {
    document.querySelector<HTMLDialogElement>("#notes")?.showModal();
    // Opened by hand during the tour counts as Next, or the tour would stay behind the dialog.
    if (active && index === 0) next();
  }
  return (
    <section className="rehearsal">
      <TourChecklist
        title="Things to try"
        items={[
          { tour: "split", label: "Split the light over four faders" },
          { tour: "press", label: "Follow the pointer and press GO" },
          { tour: "ask", label: "Answer a question and pick a path" },
          { tour: "dialog", label: "Take the tour into a dialog" },
        ]}
      />
      <div>
        <h2>Let people pick what to learn</h2>
        <p>Name your tours, list them, and each one ticks itself off when it is finished. For the small things there are hints: the dots on this page wait until someone opens them.</p>
        <button id="open-notes" onClick={openNotes}>Open the show notes</button>
      </div>
      <dialog id="notes">
        <h3>Show notes</h3>
        <p id="note">Hold the blackout for two breaths before cue 5.</p>
        <form method="dialog"><button>Close notes</button></form>
      </dialog>
    </section>
  );
}

export function Gels({ gel, setGel }: { gel: Gel; setGel: (g: Gel) => void }) {
  return (
    <section className="gel-section">
      <div>
        <h2>Bring your own colour</h2>
        <p>The whole look is seven CSS variables. If that is not enough, hand over a component and draw the card yourself.</p>
      </div>
      <div id="gels" className="gels" role="group" aria-label="Tour colour">
        {gels.map((g) => (
          <button key={g.name} aria-pressed={g === gel} style={{ background: g.color, color: g.ink }} onClick={() => setGel(g)}>{g.name}</button>
        ))}
      </div>
    </section>
  );
}

const managers = { npm: "npm install followspot", pnpm: "pnpm add followspot", yarn: "yarn add followspot" };

export function Code() {
  const [pm, setPm] = useState<keyof typeof managers>("npm");
  const [copied, setCopied] = useState(false);
  return (
    <section className="code">
      <div id="install" className="install">
        <div role="group" aria-label="Package manager">
          {(Object.keys(managers) as (keyof typeof managers)[]).map((m) => (
            <button key={m} aria-pressed={m === pm} onClick={() => setPm(m)}>{m}</button>
          ))}
        </div>
        <code>{managers[pm]}</code>
        <button className="copy" onClick={async () => {
          await navigator.clipboard.writeText(managers[pm]);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}>{copied ? "Copied" : "Copy"}</button>
      </div>
      <pre><code>{`import { TourProvider, useTour } from "followspot";
import "followspot/styles.css";

const steps = [
  {
    target: "#create",
    title: "Start here",
    content: "Add your first shipment.",
  },
  {
    route: "/reports",
    target: "#weekly",
    title: "Weekly report",
    content: "Sent every Monday.",
  },
];

function Help() {
  const { start } = useTour();
  return <button onClick={start}>Take the tour</button>;
}

<TourProvider steps={steps} navigate={router.push}>
  <Help />
</TourProvider>`}</code></pre>
      <ul>
        <li><b>Waits for your app.</b> Slow pages and lazy components hold the light until the element is there.</li>
        <li><b>Crosses pages.</b> Give a step a route and pass your router.</li>
        <li><b>Remembers.</b> A finished tour stays away, and a reload goes on where it stopped.</li>
        <li><b>Respects people.</b> Works from the keyboard, returns focus, and stays still when reduced motion is on.</li>
        <li><b>Stays small.</b> About 15 KB of JavaScript, gzipped, and nothing else to install.</li>
      </ul>
    </section>
  );
}
