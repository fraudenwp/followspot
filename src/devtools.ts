import { live } from "./live.ts";
import { find, isReady, type Anchor, type Tour } from "./tour.ts";

const STYLE = `
:host { all: initial; }
* { box-sizing: border-box; }
.panel, .mark { font: 13px/1.45 system-ui, sans-serif; color: #eceef4; }
.panel { position: fixed; inset: auto auto 12px 12px; margin: 0; padding: 0; border: 0; background: none; overflow: visible; }
button, select, textarea { font: inherit; color: inherit; }
button { border: 0; border-radius: 7px; padding: 6px 10px; background: #343846; white-space: nowrap; cursor: pointer; }
button:hover { background: #424758; }
button:focus-visible, select:focus-visible, input:focus-visible, textarea:focus-visible { outline: 2px solid #7ea6ff; outline-offset: 1px; }
.toggle { background: #1c1e26; box-shadow: 0 4px 16px rgb(0 0 0 / 0.35); font-weight: 600; }
.box { width: 320px; margin-bottom: 8px; padding: 12px; border-radius: 12px; background: #1c1e26; box-shadow: 0 10px 34px rgb(0 0 0 / 0.45); }
.box[hidden], .out[hidden] { display: none; }
.row { display: flex; gap: 8px; align-items: center; }
.row + .row, .out { margin-top: 10px; }
select { flex: 1; min-width: 0; padding: 5px 8px; border: 1px solid #434859; border-radius: 7px; background: #262934; }
ol { max-height: 38vh; margin: 10px 0; padding: 0; overflow: auto; list-style: none; }
li button { display: flex; gap: 8px; width: 100%; padding: 6px 8px; background: none; text-align: left; }
li button:hover { background: #2b2f3b; }
li .on { background: #343846; }
li i { flex: none; width: 8px; height: 8px; margin-top: 5px; border-radius: 50%; background: var(--c); }
li span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
li small { color: #a4aabb; }
label { display: flex; gap: 8px; align-items: center; flex: 1; }
input { flex: 1; min-width: 0; accent-color: #7ea6ff; }
textarea { display: block; width: 100%; height: 112px; padding: 8px; border: 1px solid #434859; border-radius: 7px; background: #12141a; font: 12px/1.5 ui-monospace, Menlo, monospace; resize: vertical; }
p { margin: 6px 0 0; color: #a4aabb; }
.mark { position: fixed; inset: auto; margin: 0; padding: 0; border: 2px solid #7ea6ff; border-radius: 4px; background: rgb(126 166 255 / 0.18); pointer-events: none; overflow: visible; }
.mark span { position: absolute; top: 100%; left: -2px; padding: 2px 6px; border-radius: 0 0 4px 4px; background: #7ea6ff; color: #0c1020; white-space: nowrap; }
`;

/** Ids that frameworks make up change with every render or build. */
const lasting = (name: string) => name.length > 1 && !/[:«»]|^\d|\d{3,}|^(radix|headlessui|react-aria|mui|ember|v-)\b/i.test(name);
const only = (selector: string, node: Element) => {
  const all = document.querySelectorAll(selector);
  return all.length === 1 && all[0] === node;
};
const NAMES = ["data-tour", "data-testid", "data-test", "data-cy", "name", "aria-label", "href"];

/** The shortest selector that finds only this element. `firm` is false if a change of layout would break it. */
export function selectorFor(node: Element): { selector: string; firm: boolean } {
  const own = (n: Element) => {
    const tag = n.localName;
    const options = [
      ...(n.id && lasting(n.id) ? [`#${CSS.escape(n.id)}`] : []),
      ...NAMES.flatMap((a) => {
        const v = n.getAttribute(a);
        return v && v.length < 60 ? [`${a.startsWith("data-") ? "" : tag}[${a}=${JSON.stringify(v)}]`] : [];
      }),
    ];
    return options.find((s) => only(s, n));
  };
  const direct = own(node);
  if (direct) return { selector: direct, firm: true };
  let selector = "";
  for (let n: Element | null = node; n; n = n.parentElement) {
    const named = n !== node && own(n);
    if (named) return { selector: `${named} > ${selector}`, firm: false };
    const { parentElement: parent, localName: tag } = n;
    const twins = parent ? [...parent.children].filter((c) => c.localName === tag) : [];
    const part = twins.length > 1 ? `${tag}:nth-of-type(${twins.indexOf(n) + 1})` : tag;
    selector = selector ? `${part} > ${selector}` : part;
    if (only(selector, node)) return { selector, firm: false };
  }
  return { selector, firm: false };
}

const STATES = {
  found: ["#54d18a", ""],
  off: ["#7b8194", "left out"],
  away: ["#7ea6ff", "other page"],
  hidden: ["#ffb84d", "hidden"],
  missing: ["#ff6b6b", "not found"],
} as const;

function check(step: Anchor): keyof typeof STATES {
  if (step.when && !step.when()) return "off";
  const route = step.route && new URL(step.route, location.href).pathname.replace(/\/$/, "");
  if (route !== undefined && !location.pathname.replace(/\/$/, "").endsWith(route)) return "away";
  if (!step.target || find(step.target)) return "found";
  try {
    // An invalid selector throws.
    return typeof step.target === "string" && document.querySelector(step.target) ? "hidden" : "missing";
  } catch {
    return "missing";
  }
}

/**
 * A panel to try steps, find broken targets and make new ones. For development only.
 * Finds the tours of the React and Vue providers by itself, pass the one from `createTour`.
 * Returns a function that takes it away.
 */
export function mountDevtools(tour?: Tour): () => void {
  const host = document.createElement("div");
  host.setAttribute("data-followspot-devtools", "");
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `<style>${STYLE}</style>
    <div class="panel" popover="manual">
      <div class="box" hidden>
        <div class="row"><select aria-label="Tour"></select><button class="end">Close tour</button></div>
        <ol></ol>
        <div class="row"><label>Speed <input type="range" min="0.1" max="1" step="0.1" value="1"></label><button class="pick">Pick an element</button></div>
        <div class="out" hidden><textarea readonly aria-label="Step"></textarea><p></p></div>
      </div>
      <button class="toggle" aria-expanded="false">followspot</button>
    </div>
    <div class="mark" popover="manual"><span></span></div>`;
  document.body.append(host);
  const q = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const [panel, box, list, mark, out] = [q(".panel"), q(".box"), q("ol"), q(".mark"), q(".out")];
  const select = q<HTMLSelectElement>("select");
  const toggle = q("button.toggle");
  const abort = new AbortController();
  const { signal } = abort;
  let above: Element | null = null;
  let picking: AbortController | null = null;
  let names = "";

  const engines = () => (tour ? [tour] : [...live]);
  const all = () => engines().flatMap((engine) => Object.entries(engine.tours).map(([name, steps]) => ({ engine, name, steps })));
  const chosen = () => all()[Math.max(0, select.selectedIndex)];
  const label = (step: Anchor, i: number) => {
    const { title } = step as { title?: unknown };
    return typeof title === "string" && title ? title : (step.id ?? (typeof step.target === "string" ? step.target : `Step ${i + 1}`));
  };

  function refresh() {
    // A tour opens in the top layer too, over this panel.
    const open = document.querySelector(".fs-root:popover-open");
    if (open && open !== above) {
      panel.hidePopover();
      panel.showPopover();
    }
    above = open;
    if (box.hidden) return;
    const tours = all();
    const now = tours.map((t) => t.name).join("\n");
    if (now !== names || select.options.length !== tours.length) {
      const { selectedIndex } = select;
      names = now;
      select.replaceChildren(...tours.map((t) => new Option(t.name)));
      select.selectedIndex = Math.min(Math.max(0, selectedIndex), tours.length - 1);
    }
    const mine = chosen();
    const steps = mine?.steps ?? [];
    // Rows are kept, or the focus would be lost each time.
    while (list.children.length > steps.length) list.lastElementChild!.remove();
    while (list.children.length < steps.length) {
      const i = list.children.length;
      const row = document.createElement("li");
      row.innerHTML = "<button><i></i><span></span><small></small></button>";
      row.firstElementChild!.addEventListener("click", () => {
        const to = chosen();
        to?.engine.start(null, i, to.name);
        refresh();
      });
      list.append(row);
    }
    steps.forEach((step, i) => {
      const button = list.children[i]!.firstElementChild as HTMLElement;
      const [dot, text, note] = button.children as unknown as [HTMLElement, HTMLElement, HTMLElement];
      const [color, word] = STATES[check(step)];
      dot.style.setProperty("--c", color);
      text.textContent = label(step, i);
      note.textContent = word;
      const { state } = mine!.engine;
      button.classList.toggle("on", state.active && state.tour === mine!.name && state.index === i);
    });
  }

  function pick() {
    if (picking) return stop();
    picking = new AbortController();
    const on = { signal: picking.signal, capture: true };
    q(".pick").textContent = "Cancel";
    let node: Element | null = null;
    const block = (e: Event) => {
      if (e.composedPath().includes(host)) return false;
      e.preventDefault();
      e.stopImmediatePropagation();
      return true;
    };
    addEventListener("pointermove", (e) => {
      node = e.composedPath().includes(host) ? null : document.elementFromPoint(e.clientX, e.clientY);
      if (!node || node === document.documentElement || !isReady(node)) return mark.hidePopover();
      const b = node.getBoundingClientRect();
      mark.style.cssText = `left:${b.left}px;top:${b.top}px;width:${b.width}px;height:${b.height}px`;
      mark.firstElementChild!.textContent = selectorFor(node).selector;
      if (!mark.matches(":popover-open")) mark.showPopover();
    }, on);
    for (const type of ["pointerdown", "pointerup", "mousedown", "mouseup"]) addEventListener(type, block, on);
    addEventListener("click", (e) => {
      if (!block(e)) return;
      node = document.elementFromPoint(e.clientX, e.clientY) ?? node;
      stop();
      if (node) write(node);
    }, on);
    addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      block(e);
      stop();
    }, on);
  }

  function stop() {
    picking?.abort();
    picking = null;
    q(".pick").textContent = "Pick an element";
    if (mark.matches(":popover-open")) mark.hidePopover();
  }

  function write(node: Element) {
    const { selector, firm } = selectorFor(node);
    const code = `{\n  target: ${JSON.stringify(selector)},\n  title: "",\n  content: "",\n},`;
    out.hidden = false;
    q<HTMLTextAreaElement>("textarea").value = code;
    const note = q(".out p");
    const hint = firm ? "" : " It depends on the layout of the page. Give the element an id or data-tour to make it last.";
    note.textContent = `Copy this step.${hint}`;
    navigator.clipboard?.writeText(code).then(() => { note.textContent = `Copied.${hint}`; }, () => {});
  }

  toggle.onclick = () => {
    box.hidden = !box.hidden;
    toggle.ariaExpanded = `${!box.hidden}`;
    if (box.hidden) stop();
    refresh();
  };
  select.onchange = refresh;
  q(".end").onclick = () => engines().forEach((engine) => engine.end());
  q(".pick").onclick = pick;
  q<HTMLInputElement>("input").oninput = (e) => engines().forEach((engine) => { engine.speed = Number((e.target as HTMLInputElement).value); });
  // The tour listens for keys on the window. What is typed here is not meant for it.
  panel.addEventListener("keydown", (e) => e.stopPropagation(), { signal });

  panel.showPopover();
  const timer = setInterval(refresh, 300);
  return () => {
    clearInterval(timer);
    stop();
    abort.abort();
    host.remove();
  };
}
