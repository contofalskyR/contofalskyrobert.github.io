// One name per page after the # in the address, such as #drug-vioxx, #receipt-vioxx-d, #ref-17 or #day-2002-01-01. Names from the two
// earlier sections work here too, so an old link only needs the new address in front of it.
import { useSyncExternalStore } from "react";

export type View = "home" | "drug" | "receipt" | "search" | "report" | "methods" | "references" | "none";
/** `at` is the part of the page to scroll to; `back` is where the reader was when they return to a page. */
export type Route = { view: View; id: string; at: string | null; back: number | null };

const PAGES: Record<string, [View, string | null]> = {
  home: ["home", null], doubt: ["home", "doubt"], "fig-2": ["home", "fig-2"], drugs: ["home", "drugs"], dates: ["home", "dates"], "fig-1": ["home", "fig-1"], "table-1": ["home", "dates"],
  search: ["search", null], "research-report": ["report", null], "fig-4": ["report", "fig-4"], "table-3": ["report", "table-3"],
  methods: ["methods", null], "table-4": ["methods", "table-4"], references: ["references", null],
  "settling-curve": ["home", "drugs"], reversals: ["home", "drugs"], methodology: ["methods", null], about: ["methods", null],
};
function read(): Route {
  const name = window.location.hash.slice(1) || "home", back = typeof history.state?.y === "number" ? history.state.y : null;
  const [, kind, id] = /^(drug|claim|curve|receipt|evidence|ref|day)-(.+)$/.exec(name) ?? [];
  if (kind === "day") return { view: "home", id, at: null, back };
  if (kind === "ref") return { view: "references", id, at: name, back };
  if (kind) return { view: kind === "receipt" || kind === "evidence" ? "receipt" : "drug", id, at: null, back };
  const [view, at] = PAGES[name] ?? ["none", null];
  return { view, id: "", at, back };
}

let now = read();
const subscribe = (f: () => void) => { const g = () => { now = read(); f(); }; window.addEventListener("hashchange", g); return () => window.removeEventListener("hashchange", g); };
export const useRoute = () => useSyncExternalStore(subscribe, () => now);

// Every page has its own place in the history, so Back returns to the row the reader came from.
history.scrollRestoration = "manual";
const keep = () => { try { history.replaceState({ y: Math.round(window.scrollY) }, ""); } catch { /* some browsers limit how often this may be called */ } };
let wait = 0;
window.addEventListener("scroll", () => { clearTimeout(wait); wait = window.setTimeout(keep, 150); }, { passive: true });
document.addEventListener("click", (e) => { if ((e.target as Element).closest?.('a[href^="#"]')) { clearTimeout(wait); keep(); } }, true);
