// The claims, as import.mjs wrote them. The index with every step comes first and is enough for the board and the curves.
// The texts of the claims follow, and the receipts of a claim load when a page needs them.
import { useEffect, useState } from "react";
import { reach } from "./time";

export type Axis = "OPEN" | "RECORDED" | "CONTESTED" | "SETTLED" | "REVERSED" | "ABANDONED" | "UNRESOLVABLE";
/** In the order of the files. */
const AXES: Axis[] = ["OPEN", "RECORDED", "CONTESTED", "SETTLED", "REVERSED", "ABANDONED", "UNRESOLVABLE"];
export const WHO = ["Expert literature", "Institutions", "Courts", "Market", "Public"], WHO_ONE = ["the expert literature", "an institution", "a court", "the market", "the public record"];
export const AXIS_WORD: Record<Axis, string> = { RECORDED: "Recorded", OPEN: "Open", CONTESTED: "Contested", SETTLED: "Settled", REVERSED: "Reversed", ABANDONED: "Abandoned", UNRESOLVABLE: "Unresolvable" };
export const hue = (a: Axis) => `var(--${a.toLowerCase()})`;
export const ended = (a: Axis) => a === "REVERSED" || a === "ABANDONED";

/** `at` is the place in time where a step is drawn: its day, or the middle of its month or year, moved only as far as the order of the steps asks. */
export type Step = { date: string; axis: Axis; who: number; at: number; exact: boolean };
export type Kind = "fell" | "failed" | "back" | "open" | "won" | "calm" | "record";
/** `after`: what a settled step after a reversal is about, if there is one. */
export type Claim = { n: number; id: string; name: string; field: number; steps: Step[]; undated: number; reviewed: boolean; kind: Kind; held: string | null; after: "claim" | "reversal" | null };
/** A stretch in which a claim stood as settled, and the step that ended it. */
export type Fall = { c: Claim; from: Step; to: Step; a: number; b: number };
export const KINDS: [Kind, string, string][] = [
  ["fell", "Settled, then overturned", "It stood as settled and was later reversed or abandoned."],
  ["failed", "Overturned before it settled", "It was reversed or abandoned without having been settled, and it stayed that way."],
  ["back", "Overturned, then settled", "It was reversed or abandoned first, and is settled now."],
  ["won", "In dispute, then settled", "It was open or contested first, and is settled now."],
  ["open", "In dispute today", "Its last status is contested, open or unresolvable."],
  ["calm", "Settled without a dispute", "It went to settled, and nothing on record speaks against it."],
  ["record", "On record only", "It was recorded, and no later step has settled it."],
];

type Row = [string, string, number, [string, number, number][], number, number, string?];
type Index = { from: { export: string; taken: string; claims: number; changed: number; curated: number; wiki: number; linked: number; shards: number }; fields: string[]; first: number[]; claims: Row[] };
export let FROM: Index["from"], FIELDS: string[] = [], FIRST: Claim[] = [], CLAIMS: Claim[] = [], FALLS: Fall[] = [], TODAY = "", NOW = 0;
export let EVENTS: { c: Claim; i: number; at: number }[] = [], byId = new Map<string, Claim>();
let counts = new Int16Array(0);

function place(steps: [string, number, number][]): Step[] {
  const v = steps.map(([date, a, who]) => { const [lo, hi] = reach(date); return { date, axis: AXES[a], who, at: (lo + hi) / 2, exact: lo === hi }; });
  v.forEach((s, i) => { const next = s.exact ? Infinity : Math.min(...v.slice(i + 1).filter((x) => x.exact).map((x) => x.at)); s.at = Math.max(i ? v[i - 1].at : -Infinity, Math.min(s.at, next)); });
  return v;
}
/** The first stretch as settled that ended in a reversal. */
function fallOf(steps: Step[]): [Step, Step] | null {
  let from: Step | null = null;
  for (const s of steps) { if (ended(s.axis)) { if (from) return [from, s]; } else if (s.axis === "SETTLED" && !from) from = s; }
  return null;
}
/** The first that fits. */
function kindOf(steps: Step[], after: Claim["after"]): Kind {
  const last = steps[steps.length - 1].axis, doubt = (s: Step) => s.axis === "CONTESTED" || s.axis === "OPEN" || s.axis === "UNRESOLVABLE";
  if (fallOf(steps)) return "fell";
  if (doubt(steps[steps.length - 1])) return "open";
  if (steps.some((s) => ended(s.axis))) return after === "claim" ? "back" : "failed";
  return last === "RECORDED" ? "record" : steps.some(doubt) ? "won" : "calm";
}
/** Where the settled steps begin that are about the reversal and not about the claim. */
const turned = (c: Claim) => (c.after === "reversal" ? c.steps.length - [...c.steps].reverse().findIndex((s) => ended(s.axis)) : Infinity);
/** The status of a step in a word. */
export const wordOf = (c: Claim, i: number) => (i >= turned(c) && c.steps[i].axis === "SETTLED" ? "Reversal settled" : AXIS_WORD[c.steps[i].axis]);
/** The stretches in which the claim itself stood as settled. */
export function stood(c: Claim): [number, number][] {
  const v: [number, number][] = [], end = turned(c); let from: number | null = null;
  c.steps.forEach((s, i) => { if (ended(s.axis)) { if (from !== null) v.push([from, s.at]); from = null; } else if (s.axis === "SETTLED" && from === null && i < end) from = s.at; });
  if (from !== null) v.push([from, Infinity]);
  return v;
}
function init(d: Index) {
  FROM = d.from; FIELDS = d.fields; TODAY = d.from.taken; NOW = reach(TODAY)[0];
  CLAIMS = d.claims.map(([id, name, field, s, undated, marks, held], n) => { const steps = place(s), after = marks & 2 ? "reversal" : steps.some((x, i) => x.axis === "SETTLED" && steps.slice(0, i).some((y) => ended(y.axis))) ? "claim" : null; return { n, id, name, field, steps, undated, reviewed: !!(marks & 1), kind: kindOf(steps, after), held: held ?? null, after }; });
  byId = new Map(CLAIMS.map((c) => [c.id, c])); FIRST = d.first.map((i) => CLAIMS[i]);
  FALLS = CLAIMS.flatMap((c) => { const f = c.held ? fallOf(c.steps) : null; return f ? [{ c, from: f[0], to: f[1], a: f[0].at, b: f[1].at }] : []; }).sort((p, q) => p.b - q.b || p.a - q.a);
  EVENTS = CLAIMS.flatMap((c) => c.steps.map((s, i) => ({ c, i, at: s.at }))).sort((p, q) => p.at - q.at || p.c.n - q.c.n || p.i - q.i);
  const now = new Int16Array(7); counts = new Int16Array(EVENTS.length * 7);
  EVENTS.forEach(({ c, i }, k) => { if (i) now[AXES.indexOf(c.steps[i - 1].axis)]--; now[AXES.indexOf(c.steps[i].axis)]++; counts.set(now, k * 7); });
}
/** How many steps have happened by a day. */
export function passed(y: number) { let lo = 0, hi = EVENTS.length; while (lo < hi) { const m = (lo + hi) >> 1; if (EVENTS[m].at <= y + 1e-7) lo = m + 1; else hi = m; } return lo; }
/** How many claims had each status on a day. */
export function tally(y: number) { const k = passed(y) - 1; return Object.fromEntries(AXES.map((a, i) => [a, k < 0 ? 0 : counts[k * 7 + i]])) as Record<Axis, number>; }
export const statusOn = (c: Claim, y: number) => { let s: Step | null = null; for (const x of c.steps) if (x.at <= y + 1e-7) s = x; return s; };
/** The status that the claim itself has today, and the step that gave it. */
export function lately(c: Claim) { let i = Math.min(c.steps.length, turned(c)) - 1; const { axis } = c.steps[i]; while (i && c.steps[i - 1].axis === axis) i--; return { axis, since: c.steps[i] }; }
/** The claims that had settled by a day, were still standing, and have been overturned since. */
export const standing = (y: number) => FALLS.filter((f) => f.a <= y + 1e-7 && f.b > y + 1e-7);

// ── Loading ──
declare const __DATA__: string;
const files = new Map<string, Promise<unknown>>();
function get<T>(name: string): Promise<T> {
  let p = files.get(name);
  if (!p) { p = fetch(`data/${name}.json?v=${__DATA__}`).then((r) => { if (!r.ok) throw new Error(`${name}: ${r.status}`); return r.json(); }); p.catch(() => files.delete(name)); files.set(name, p); }
  return p as Promise<T>;
}
export const loadIndex = () => get<Index>("index").then(init);
let texts: string[] | null = null, words: string[] = [];
/** The full texts of the claims, or null while they load. If they can't be reached, it tries again after a while. */
export function useTexts() {
  const [v, set] = useState(texts), [round, again] = useState(0);
  useEffect(() => {
    let on = true, wait = 0;
    if (!v) get<{ texts: string[]; words: string[] }>("claims").then((t) => { ({ texts, words } = t); if (on) set(texts); }, () => { if (on && round < 6) wait = window.setTimeout(() => again(round + 1), 2000 * (round + 1)); });
    return () => { on = false; clearTimeout(wait); };
  }, [round]); // eslint-disable-line
  return v;
}
export const textOf = (c: Claim) => texts?.[c.n] ?? null;
/** Words for the search from the names of the sources and from other versions of the claim. */
export const wordsBy = (c: Claim) => words[c.n] ?? "";
/** What changed, the name of the source and its link. */
export type Receipt = [string, string, string];
export type Receipts = { r: Receipt[]; u: [string, string, string, number, number][]; m: [string, string][]; t: number };
export const undatedAxis = (i: number) => AXES[i];
/** The receipts of a claim: null while they load, "failed" if they can't be reached. */
export function useReceipts(c: Claim | null): [Receipts | null | "failed", () => void] {
  const [v, set] = useState<{ id: string; r: Receipts | "failed" } | null>(null), [round, again] = useState(0);
  useEffect(() => { let on = true; if (c) get<Record<string, Receipts>>(`receipts/${c.n % FROM.shards}`).then((s) => { if (on) set({ id: c.id, r: s[c.id] }); }, () => { if (on) set({ id: c.id, r: "failed" }); }); return () => { on = false; }; }, [c?.id, round]); // eslint-disable-line
  return [v && c && v.id === c.id ? v.r : null, () => { set(null); again((n) => n + 1); }];
}
