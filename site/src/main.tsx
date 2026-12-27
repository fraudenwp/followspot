import "@fontsource-variable/archivo/standard.css";
import "followspot/styles.css";
import "./site.css";
import { TourProvider, type TourStep } from "followspot";
import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { Console } from "./console.tsx";
import { Code, Gels, Hero, Stress, gels } from "./sections.tsx";

const steps: TourStep[] = [
  { target: "#move", title: "It lands on a word", content: "The light takes the size and corners of whatever it points at." },
  { target: "#go", title: "Then a round button", content: "Same light, new shape. It never fades out and back in." },
  { target: "#fader-3", title: "Then a tall fader", content: "Go on, drag it. What is lit stays usable during the tour." },
  { target: "#cue-19", title: "Then row 19 of a list", content: "The list and the page scroll together with the light, as one movement." },
  { target: "#gels", title: "Then further down", content: "Pick a gel while you are here. The tour changes colour with it." },
  { target: "#install", title: "And that is the tour", content: "Press Done and it goes back to the button it came from." },
];

function App() {
  const [gel, setGel] = useState(gels[0]!);
  const [slow, setSlow] = useState(false);
  return (
    <TourProvider steps={steps} speed={slow ? 0.2 : 1}>
      <style>{`:root { --gel: ${gel.color}; --gel-ink: ${gel.ink}; --gel-dim: ${gel.dim}; }`}</style>
      <Hero />
      <Console />
      <Stress slow={slow} setSlow={setSlow} />
      <Gels gel={gel} setGel={setGel} />
      <Code />
      <footer>
        <span>MIT licensed</span>
        <a href="https://github.com/fraudenwp/followspot">GitHub</a>
        <a href="https://github.com/fraudenwp/followspot#provider-props">Documentation</a>
      </footer>
    </TourProvider>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
