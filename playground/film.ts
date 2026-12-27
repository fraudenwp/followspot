import "../src/styles.css";
import { createTour, type Step } from "../src/tour.ts";

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const cities = ["Rotterdam", "Izmir", "Valencia", "Gdansk"];
$("#list").innerHTML = Array.from({ length: 24 }, (_, i) => `<div><span>HB-${4210 + i}</span><span>${cities[i % 4]}</span></div>`).join("");

const drawer = $("#drawer");
const city = $<HTMLInputElement>("#to input");
$("#create").onclick = () => drawer.classList.add("open");
$("#how").onclick = (e) => {
  const button = (e.target as Element).closest("button");
  if (button) $("#how").querySelectorAll("button").forEach((b) => b.classList.toggle("on", b === button));
};
$("#send").onclick = () => {
  drawer.classList.remove("open");
  $("#list").insertAdjacentHTML("afterbegin", `<div id="fresh" class="new"><span>HB-4234</span><span>${city.value || "Izmir"}</span></div>`);
  $(".tile strong").textContent = "129";
  $(".bars i:last-child").style.height = "100%";
};
function reset() {
  drawer.classList.remove("open");
  document.querySelector("#fresh")?.remove();
  city.value = "";
  $("#how .on")?.classList.remove("on");
  $(".tile strong").textContent = "128";
  $(".bars i:last-child").style.height = "94%";
  scrollTo({ top: 0, behavior: "instant" });
}

const film: Step[] = [
  { target: "#create", title: "One button", content: "Everything starts here.", advanceOn: "click" },
  { target: "#to", side: "bottom", title: "Where is it going?", content: "Type a city.", advanceOn: "change", act: { type: "Lisbon" } },
  { target: "#how", side: "bottom", title: "Pick a way", content: "The price follows.", advanceOn: "click", act: { on: "#how [data-way=Sea]" } },
  { target: "#send", title: "And off it goes", content: "No forms after this one.", advanceOn: "click" },
  { target: "#fresh", title: "There it is", content: "On the list a moment later." },
  { target: "#chart", title: "Your week, up to date", content: "The last bar just grew." },
  { target: "#invite", title: "Bring the others", content: "They only see their own routes." },
  { target: ".tile", title: "129 on the move", content: "One of them is yours." },
  { title: "That was the real page", content: "No video. Take the mouse whenever you like." },
];
let played = false;
const tour = createTour({
  steps: film,
  camera: true,
  celebrate: true,
  onChange({ active, playing }) {
    if (played && !playing && active) say("It's yours now");
    played = playing;
  },
});
Object.assign(window, { tour });

function say(text: string) {
  const note = Object.assign(document.createElement("div"), { className: "free", popover: "manual", textContent: text });
  document.body.append(note);
  note.showPopover();
  note.animate([{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], 2200).onfinish = () => note.remove();
}
$("#play").onclick = (e) => {
  reset();
  tour.play(e.currentTarget as Element);
};
$("#self").onclick = (e) => {
  reset();
  tour.start(e.currentTarget as Element);
};
