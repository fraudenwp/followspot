import type { Anchor, Tour as Any } from "./tour.ts";

/** Steps of any shape. Nothing that takes a step is called from here. */
type Tour = Omit<Any<Anchor>, "highlight">;
const shared = globalThis as { __followspot?: Set<Tour> };
/** Tours on the page right now, for the devtools. Global, because a bundler can load this file twice. */
export const live: Set<Tour> = (shared.__followspot ??= new Set());
