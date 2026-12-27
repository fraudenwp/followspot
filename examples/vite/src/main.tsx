import { TourProvider, useTour, type CardProps, type TourStep } from "followspot";
import "followspot/styles.css";
import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes, useNavigate } from "react-router";

const tours: Record<string, TourStep[]> = {
  welcome: [
    { route: "/", target: "#inbox", title: "Inbox", content: "Messages from every channel." },
    { route: "/settings", target: "#hours", title: "Working hours", content: "Replies wait until you are back." },
  ],
  inbox: [{ route: "/", target: "#inbox", title: "Just the inbox", content: "A second, shorter tour." }],
};

/** A card of your own. State and context work inside it like anywhere else. */
function Card({ step, index, total, isFirst, isLast, next, prev, skip }: CardProps) {
  const [liked, setLiked] = useState(false);
  return (
    <div className="my-card" style={{ padding: 20 }}>
      <small>{index + 1} of {total}</small>
      <h3 style={{ margin: "4px 0" }}>{step.title}</h3>
      <p>{step.content}</p>
      <button onClick={() => setLiked(true)}>{liked ? "Thanks!" : "Helpful?"}</button>{" "}
      {!isFirst && <button onClick={prev}>Back</button>}{" "}
      <button onClick={next}>{isLast ? "Finish" : "Continue"}</button>{" "}
      <button onClick={skip}>Skip</button>
    </div>
  );
}

function Start() {
  const { start, active, highlight } = useTour();
  return (
    <>
      <button id="start" onClick={start}>{active ? "Tour running" : "Take the tour"}</button>{" "}
      <button id="where" onClick={(e) => highlight({ target: "#inbox", title: "Right here", content: <b>Your inbox</b> }, e.currentTarget)}>Where is my inbox?</button>
    </>
  );
}

function Short() {
  const { start, seen } = useTour("inbox");
  return <button id="short" onClick={start}>Inbox tour{seen ? ` (${seen})` : ""}</button>;
}

function App() {
  const navigate = useNavigate();
  const [result, setResult] = useState("");
  return (
    <TourProvider tours={tours} autoStart="welcome" remember navigate={navigate} card={Card} onEnd={(r) => setResult(r.completed ? "completed" : "left early")}>
      <Start /> <Short /> <output id="result">{result}</output>
      <Routes>
        <Route path="/" element={<section id="inbox" style={{ width: 300, padding: 24 }}>Inbox</section>} />
        <Route path="/settings" element={<section id="hours" style={{ width: 360, margin: 80, padding: 24 }}>Hours</section>} />
      </Routes>
    </TourProvider>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode><BrowserRouter><App /></BrowserRouter></StrictMode>,
);

if (import.meta.env.DEV || location.search === "?devtools") {
  import("followspot/devtools").then(({ mountDevtools }) => mountDevtools());
}
