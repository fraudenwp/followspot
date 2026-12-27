import { TourChecklist, useTour } from "followspot";
import { useEffect, useRef, useState, type MouseEvent } from "react";

export const gels = [
  { name: "Congo blue", color: "#4a37d6", ink: "#ffffff", dim: "rgb(17 9 62 / 0.74)" },
  { name: "Straw", color: "#f6b93b", ink: "#2b1a00", dim: "rgb(48 27 4 / 0.72)" },
  { name: "Rose pink", color: "#e8457f", ink: "#ffffff", dim: "rgb(58 6 32 / 0.72)" },
  { name: "Moss green", color: "#1f8f5f", ink: "#ffffff", dim: "rgb(3 38 27 / 0.74)" },
  { name: "Blackout", color: "#1b1b22", ink: "#ffffff", dim: "rgb(4 4 8 / 0.82)" },
];
type Gel = (typeof gels)[number];

export function Hero() {
  const { start } = useTour("default");
  const { play } = useTour("show");
  return (
    <header className="hero">
      <nav><b>followspot</b><a href="./docs/">Guide</a><a href="https://github.com/fraudenwp/followspot">GitHub</a></nav>
      <h1>Product tours that <span id="word">play</span> themselves</h1>
      <div className="lead">
        <p>A camera flies through your real page while a hand clicks and types. Touch the mouse and the tour is yours. For React, Vue, Svelte and plain JavaScript.</p>
        <div className="ways">
          <button className="cta" id="play" onClick={play}>Start the show</button>
          <button className="second" id="start" onClick={start}>Take the tour yourself</button>
        </div>
      </div>
    </header>
  );
}

/** Says who has the mouse during the show, and gives it back to the hand. */
export function Usher() {
  const { active, playing, play } = useTour("show");
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (active) bar.current?.showPopover();
    else bar.current?.hidePopover();
  }, [active]);
  return (
    <div ref={bar} className="usher" popover="manual" role="status">
      {playing ? <>Playing by itself. <span className="mouse">Move the mouse</span><span className="tap">Tap</span> to take over.</> : <>You have it now. <button onClick={() => play()}>Let it play on</button></>}
    </div>
  );
}

export function Show() {
  const { play } = useTour("show");
  return (
    <section className="show">
      <div>
        <h2>You write the steps, it does the demo</h2>
        <ul>
          <li><b>The page is real.</b> The hand presses your buttons and fills in your fields, and your app answers.</li>
          <li><b>The user comes first.</b> One move of the mouse and the hand is gone. The tour stays on the same step.</li>
          <li><b>The camera is one prop.</b> It zooms in on what is lit, flies to the next step and leaves the page as it was.</li>
        </ul>
        <button className="run" onClick={play}>Play it again</button>
      </div>
      <pre><code>{`const steps = [
  {
    target: "#write",
    title: "It types",
    content: "Into the real field.",
    act: [
      { type: "Everyone on stage" },
      { on: "button" },
    ],
    advanceOn: "submit",
  },
  {
    target: "#go",
    title: "It clicks",
    content: "Real buttons, real results.",
    advanceOn: "click",
  },
];

<TourProvider steps={steps} camera>

const { play } = useTour();
<button onClick={play}>Show me</button>`}</code></pre>
    </section>
  );
}

export function Stress({ slow, setSlow }: { slow: boolean; setSlow: (v: boolean) => void }) {
  const tour = useTour("default");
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
  camera: "still" | "flying";
}
const looks = { motion: ["smooth", "snappy", "bouncy", "gentle"], effect: ["none", "beam", "pulse"], camera: ["still", "flying"] } as const;

export function Moves({ look, setLook }: { look: Look; setLook: (look: Look) => void }) {
  const { start } = useTour("moves");
  return (
    <section className="moves">
      <div>
        <h2><span id="moves-title">Pick how it moves</span></h2>
        <p>Quick and quiet for a tool people use all day, or a full show for a launch. One prop each.</p>
      </div>
      <div className="picks">
        {(["motion", "effect", "camera"] as const).map((prop) => (
          <div key={prop} id={prop} role="group" aria-label={prop}>
            {looks[prop].map((value) => (
              <button key={value} aria-label={prop === "camera" ? `${value} camera` : undefined} aria-pressed={look[prop] === value} onClick={() => setLook({ ...look, [prop]: value })}>{prop === "camera" ? `${value} camera` : value}</button>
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
        <li><b>Stays small.</b> About 20 KB of JavaScript, gzipped, and nothing else to install. The hand is another 3 KB, loaded when it is needed.</li>
      </ul>
    </section>
  );
}
