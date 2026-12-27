import type { EndReason } from "./tour.ts";

export interface Progress {
  /** How each tour ended, by name. Stays "done" once a tour was finished. */
  seen: Record<string, EndReason>;
  /** The step that was open, so that a reload can pick it up. `path` is the page it was shown on. */
  at?: { tour: string; index: number; path?: string };
}

/** Where progress is kept. Both functions may be async, so it can live in your own database. */
export interface Store {
  load(): Progress | null | undefined | Promise<Progress | null | undefined>;
  save(progress: Progress): unknown;
}

/** The getter is a function because just touching storage throws when the browser blocks it. */
function read(area: () => Storage, key: string): unknown {
  try {
    return JSON.parse(area().getItem(key) ?? "null");
  } catch {
    return null;
  }
}

function write(area: () => Storage, key: string, value: unknown) {
  try {
    if (value === undefined) area().removeItem(key);
    else area().setItem(key, JSON.stringify(value));
  } catch {
    // Blocked or full. The tour works without it, it is just not remembered.
  }
}

/** Finished tours last. The open step belongs to the tab, so a second tab does not start in the middle. */
export function browserStore(key: string): Store {
  return {
    load() {
      const seen = read(() => localStorage, key);
      const at = read(() => sessionStorage, key) as Progress["at"] | null;
      return {
        seen: seen && typeof seen === "object" ? (seen as Progress["seen"]) : {},
        at: typeof at?.tour === "string" && typeof at.index === "number" ? at : undefined,
      };
    },
    save({ seen, at }) {
      write(() => localStorage, key, seen);
      write(() => sessionStorage, key, at);
    },
  };
}
