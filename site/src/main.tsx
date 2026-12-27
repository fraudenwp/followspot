import "@fontsource-variable/archivo/standard.css";
import "followspot/styles.css";
import "./site.css";
import { TourProvider, type TourProviderProps, type TourStep } from "followspot";
import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { Console } from "./console.tsx";
import { Hero } from "./hero.tsx";
import { Code, Gels, Moves, Rehearsal, Show, Stress, Usher, gels, type Look } from "./sections.tsx";

const steps: TourStep[] = [
  { target: "#word", title: "It lands on a word", content: "The light takes the size and corners of whatever it points at." },
  { target: "#go", title: "Then a round button", content: "Same light, new shape. It never fades out and back in." },
  { target: "#fader-3", title: "Then a tall fader", content: "Go on, drag it. What is lit stays usable during the tour." },
  { target: "#cue-19", title: "Then row 19 of a list", content: "The list and the page scroll together with the light, as one movement." },
  { target: "#gels", title: "Then further down", content: "Pick a gel while you are here. The tour changes colour with it." },
  { target: "#install", title: "And that is the tour", content: "Press Done and it goes back to the button it came from." },
];

const tours: TourProviderProps["tours"] = {
  show: {
    camera: true,
    steps: [
      { target: "#fader-2", title: "It works the desk", content: "That is a real fader on a real page. No video.", advanceOn: "change", act: { type: "100" } },
      { target: "#write", title: "It types", content: "One letter after the other, like you would.", advanceOn: "submit", act: [{ type: "Everyone on stage" }, { on: "button" }] },
      { target: "#cue-new", title: "And the page answers", content: "The new cue is next in line." },
      { target: "#go", title: "So it presses GO", content: "Watch the stage.", advanceOn: "click" },
      { target: ".stage", title: "Everyone on stage", content: "Nobody recorded this. It just happened in your browser." },
      { target: "#gels", title: "A different colour", content: "The tour follows the design of the page, even in the middle of it.", advanceOn: "click", act: { on: "button:nth-child(3)" } },
      { target: "#install", title: "Your app can do this", content: "One package. The camera and the hand are in it." },
    ],
  },
  split: [
    { target: "#fader-1", title: "One fader", content: "So far, one light on one thing." },
    { target: "#fader-1", also: ["#fader-2", "#fader-3", "#fader-4"], title: "All four", content: "The light splits and lands on each of them." },
    { target: "#go", title: "And one again", content: "They run back together on the way to the next step." },
  ],
  press: [
    { target: "#go", cursor: true, advanceOn: "click", title: "Your turn", content: "The pointer shows what to do. The tour goes on when you press GO yourself." },
    { target: ".stage", title: "There it is", content: "The next cue is on stage." },
  ],
  ask: [
    {
      target: "#cue-19",
      title: "Which seat do you take?",
      content: "Your answer decides where the light goes next.",
      choices: [{ label: "Lighting desk", to: "desk" }, { label: "Front row", to: "row" }],
    },
    { id: "desk", target: ".faders", title: "All yours", content: "Go back and pick the other one, too.", next: false },
    { id: "row", target: ".stage", title: "Best view in the house", content: "Go back and pick the other one, too." },
  ],
  moves: [
    { target: "#moves-title", title: "From here", content: "Keep an eye on how it leaves." },
    { target: "#motion", title: "To here", content: "Each style changes how fast it travels and how it lands." },
    { target: "#effect", title: "And here", content: "Press Done for the confetti." },
  ],
  dialog: [
    { target: "#open-notes", title: "This opens a dialog", content: "Open it yourself, or press Next and the tour does it for you." },
    {
      target: "#note",
      title: "Still with you",
      content: "The tour moves into the dialog, and closes it again when you leave.",
      before: () => document.querySelector<HTMLDialogElement>("#notes")?.showModal(),
      after: () => document.querySelector<HTMLDialogElement>("#notes")?.close(),
    },
  ],
};

const hints: Record<string, TourStep> = {
  stage: { target: ".stage", title: "This is a hint", content: "A dot waits here until someone is curious. Once read, it is gone." },
  gels: { target: "#gels", title: "Another one", content: "Hints share the light with your tours, so they look and move the same." },
};

function App() {
  const [gel, setGel] = useState(gels[0]!);
  const [slow, setSlow] = useState(false);
  const [look, setLook] = useState<Look>({ motion: "smooth", effect: "none", camera: "still" });
  return (
    <TourProvider steps={steps} tours={tours} hints={hints} speed={slow ? 0.2 : 1} motion={look.motion} effect={look.effect} camera={look.camera === "flying"} celebrate>
      <style>{`:root { --gel: ${gel.color}; --gel-ink: ${gel.ink}; --gel-dim: ${gel.dim}; }`}</style>
      <Hero />
      <Console />
      <Show />
      <Stress slow={slow} setSlow={setSlow} />
      <Moves look={look} setLook={setLook} />
      <Rehearsal />
      <Gels gel={gel} setGel={setGel} />
      <Code />
      <Usher />
      <footer>
        <span>MIT licensed</span>
        <a href="https://github.com/fraudenwp/followspot">GitHub</a>
        <a href="./docs/">Guide</a>
      </footer>
    </TourProvider>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
