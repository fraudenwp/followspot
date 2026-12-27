import type { Tour } from "./tour.ts";

const shared = globalThis as { __followspot?: Set<Tour> };
/** Tours on the page right now, for the devtools. Global, because a bundler can load this file twice. */
export const live: Set<Tour> = (shared.__followspot ??= new Set());
