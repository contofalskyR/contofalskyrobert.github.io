// The path of a drug: which status it had, from when to when. Everything here is counted from the rows.
import { DRUGS, STEP_NAME, onMarket, onPaper, stepOf, utc, type Axis, type Drug, type Step, type StepKey } from "../drugs/data";

export const AXES: Axis[] = ["RECORDED", "SETTLED", "CONTESTED", "REVERSED"];
export const AXIS_WORD: Record<Axis, string> = { RECORDED: "Recorded", SETTLED: "Settled", CONTESTED: "Contested", REVERSED: "Reversed" };
export const KEYS = Object.keys(STEP_NAME) as StepKey[];
export const N = DRUGS.length;

// ── Dates ──
const MONTHS = "January February March April May June July August September October November December".split(" ");
/** "11 April 2002", or "11 Apr 2002" when short. A date known to the month has no day. */
export const when = (date: string, short = false) => {
  const [y, m, d] = date.split("-"), name = MONTHS[+m - 1];
  return `${d ? `${+d} ` : ""}${short ? name.slice(0, 3) : name} ${y}`;
};
/** The date as a year with a fraction. A date known to the month only counts as the middle of that month. */
export const at = (date: string) => { const y = +date.slice(0, 4), t = utc(date).getTime() + (date.length === 7 ? 14 * 864e5 : 0), a = Date.UTC(y, 0, 1); return y + (t - a) / (Date.UTC(y + 1, 0, 1) - a); };
/** The rows write dates the American way; these pages put the day first, as journals do. Quoted words are left alone. */
export const dayFirst = (s: string) => s.replace(/\b(January|February|March|April|May|June|July|August|September|October|November|December) (\d{1,2}), (\d{4})/g, "$2 $1 $3");
export const years = (n: number) => { const r = Math.round(n * 10) / 10; return `${r} ${r === 1 ? "year" : "years"}`; };
/** How long something lasted: days up to 100, months up to a year and a half, then years. */
export function lasted(from: string, to: string) {
  const y = at(to) - at(from), days = Math.round((utc(to).getTime() - utc(from).getTime()) / 864e5), exact = from.length === 10 && to.length === 10;
  if (exact && days < 100) return `${days} ${days === 1 ? "day" : "days"}`;
  const months = Math.round(y * 12);
  return y < 1.45 ? `${months} ${months === 1 ? "month" : "months"}` : years(y);
}

// ── Words ──
/** For the middle of a sentence. "FDA approval" and "Federal Register notice" keep their capitals. */
export const lower = (s: string) => (/^[A-Z][a-z]/.test(s) && !s.startsWith("Federal Register") ? s.charAt(0).toLowerCase() + s.slice(1) : s);
const WORDS = "no one two three four five six seven eight nine".split(" ");
export const num = (n: number) => WORDS[n] ?? String(n);
export const list = (v: string[]) => (v.length < 2 ? v.join("") : `${v.slice(0, -1).join(", ")} and ${v[v.length - 1]}`);

// ── Status over time ──
export type Phase = { axis: Axis; from: Step; to: Step; years: number };
/** One phase per status. A journal notice flags a paper and leaves the status of the drug as it is, so it starts no phase. */
export function phases(d: Drug): Phase[] {
  const s = d.steps.filter((x) => x.key !== "g"), out: Phase[] = [];
  s.slice(0, -1).forEach((from, i) => {
    const last = out[out.length - 1];
    if (last?.axis === from.toAxis) last.to = s[i + 1]; else out.push({ axis: from.toAxis, from, to: s[i + 1], years: 0 });
  });
  return out.map((p) => ({ ...p, years: at(p.to.date) - at(p.from.date) }));
}
/** The step that first put the approval in question: published evidence of the harm, or a label that names it. */
export const firstDoubt = (d: Drug) => d.steps.find((s) => s.toAxis === "CONTESTED" && s.key !== "g")!;
/** Years from the approval to the first doubt. A drug that was in doubt from the start has none. */
export const uncontested = (d: Drug) => Math.max(0, at(firstDoubt(d).date) - at(stepOf(d, "b").date));
export const afterRemoval = (d: Drug) => onPaper(d) - onMarket(d);
/** Time spent in each status: of one drug, or of all of them together. */
export const timeIn = (ds: Drug[]) => AXES.map((axis) => ({ axis, years: ds.flatMap(phases).filter((p) => p.axis === axis).reduce((n, p) => n + p.years, 0) }));
