// One name per page after the # in the address, such as #curve-pluto-discovery-1930, #day-1950-01-01 or #curves?field=law.
// The page names of the live site work here too.
import { useSyncExternalStore } from "react";

export type View = "home" | "curves" | "curve" | "reversals" | "patterns" | "methods" | "search" | "none";
/** `at` is the part of the page to scroll to; `back` is where the reader was when they return to a page. */
export type Route = { view: View; id: string; ask: URLSearchParams; at: string | null; back: number | null };

const PAGES: Record<string, [View, string | null]> = {
  home: ["home", null], "fig-1": ["home", "fig-1"], start: ["home", "start"], "table-1": ["home", "table-1"], curves: ["curves", null], "settling-curve": ["curves", null], "settling-curves": ["curves", null], claims: ["curves", null], topics: ["curves", null], fields: ["home", "table-1"],
  reversals: ["reversals", null], "fig-3": ["reversals", "fig-3"], "table-2": ["reversals", "table-2"], patterns: ["patterns", null], "fig-4": ["patterns", "fig-4"], "fig-5": ["patterns", "fig-5"], "table-3": ["patterns", "table-3"], "table-4": ["patterns", "table-4"],
  methods: ["methods", null], methodology: ["methods", null], about: ["methods", null], glossary: ["methods", "table-5"], "table-5": ["methods", "table-5"], data: ["methods", "data"], search: ["search", null],
};
function read(): Route {
  const [name, ask = ""] = (decodeURIComponent(window.location.hash.slice(1)) || "home").split("?"), back = typeof history.state?.y === "number" ? history.state.y : null, rest = { ask: new URLSearchParams(ask), back };
  const [, kind, id] = /^(curve|claim|day)-(.+)$/.exec(name) ?? [];
  if (kind) return { view: kind === "day" ? "home" : "curve", id, at: null, ...rest };
  const [view, at] = PAGES[name] ?? ["none", null];
  return { view, id: "", at, ...rest };
}

let now = read();
const subscribe = (f: () => void) => { const g = () => { now = read(); f(); }; window.addEventListener("hashchange", g); return () => window.removeEventListener("hashchange", g); };
export const useRoute = () => useSyncExternalStore(subscribe, () => now);
/** Writes the state of a page into its address without leaving it. */
export const stay = (hash: string) => { try { history.replaceState({ y: Math.round(window.scrollY) }, "", hash); } catch { /* some browsers limit how often this may be called */ } };

// Every page has its own place in the history, so Back returns to the row the reader came from.
history.scrollRestoration = "manual";
const keep = () => { try { history.replaceState({ y: Math.round(window.scrollY) }, ""); } catch { /* the same limit */ } };
let wait = 0;
window.addEventListener("scroll", () => { clearTimeout(wait); wait = window.setTimeout(keep, 150); }, { passive: true });
document.addEventListener("click", (e) => { if ((e.target as Element).closest?.('a[href^="#"]')) { clearTimeout(wait); keep(); } }, true);
