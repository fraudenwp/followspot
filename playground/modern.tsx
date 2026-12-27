import { TourProvider, useTour } from "modern-tour";
import { createRoot } from "react-dom/client";
import { steps } from "./steps.ts";

let begin = () => {};
export const startModern = () => begin();

function Hook() {
  const { start } = useTour();
  begin = () => start();
  return null;
}

createRoot(document.querySelector("#modern")!).render(
  <TourProvider options={{ steps: steps.map((s) => ({ target: s.target!, title: s.title, content: s.content })), animation: "smooth" }}>
    <Hook />
  </TourProvider>,
);
