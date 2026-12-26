// The path of a drug: what was held about it, by whom, from when to when. Everything here is counted from the rows.
import { DRUGS, STEP_NAME, onMarket, onPaper, stepOf, utc, type Axis, type Drug, type StepKey } from "../drugs/data";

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

// ── Four answers on any day ──
// "Is it approved?" has four answers, and they change on different days: what the published evidence says, what the label
// says, whether it is sold, and whether the approval stands. Each change is one step of the record, so any day can be read.
export type LaneKey = "evidence" | "label" | "market" | "approval";
export const LANES: { key: LaneKey; name: string }[] = [{ key: "evidence", name: "Evidence" }, { key: "label", name: "Label" }, { key: "market", name: "Market" }, { key: "approval", name: "Approval" }];
export const LANE_OF: Record<StepKey, LaneKey> = { a: "evidence", b: "approval", c: "evidence", d: "label", e: "market", f: "approval", g: "evidence" };
export type Span = { axis: Axis; from: string; to: string; word: string };
const dateOf = (d: Drug, k: StepKey) => d.steps.find((s) => s.key === k)?.date;
/** The record of a drug closes with the formal end of its approval. */
export const endOf = (d: Drug) => dateOf(d, "f") ?? TODAY;
const TODAY = "2026-12-25";

/** Each lane has at most two answers: the one before its step, and the one after it. */
export function spans(d: Drug): Record<LaneKey, Span[]> {
  const b = dateOf(d, "b")!, end = endOf(d);
  const lane = (start: string, turn: string | undefined, before: [Axis, string], after: [Axis, string]): Span[] => [
    ...(!turn || at(turn) > at(start) ? [{ axis: before[0], word: before[1], from: start, to: turn ?? end }] : []),
    ...(turn && at(turn) < at(end) ? [{ axis: after[0], word: after[1], from: turn, to: end }] : []),
  ];
  return {
    evidence: lane(dateOf(d, "a") ?? b, dateOf(d, "c"), ["RECORDED", "no harm reported"], ["CONTESTED", "harm published"]),
    label: lane(b, dateOf(d, "d"), ["SETTLED", "no warning"], ["CONTESTED", "warns"]),
    market: lane(b, dateOf(d, "e"), ["SETTLED", "on sale"], ["REVERSED", "pulled"]),
    approval: lane(b, dateOf(d, "f"), ["SETTLED", "approved"], ["REVERSED", "ended"]),
  };
}
export type Answer = { axis: Axis; word: string } | null;
/** The four answers on one day, given as a year with a fraction. Nothing is said before a lane begins. */
export function answers(d: Drug, day: number): Record<LaneKey, Answer> {
  const s = spans(d), open = day < at(endOf(d));
  const read = (k: LaneKey): Answer => { const hit = s[k].filter((x) => at(x.from) <= day).pop(); return hit ? { axis: hit.axis, word: hit.word } : null; };
  return { evidence: read("evidence"), label: read("label"), market: read("market"), approval: open ? read("approval") : { axis: "REVERSED", word: "ended" } };
}

// ── The same day in words ──
type Situation = "evidence" | "label" | "both" | "calm" | "pulled" | "ended" | "trial" | "none";
export function situation(d: Drug, day: number): Situation {
  const a = answers(d, day);
  if (a.approval?.axis === "REVERSED") return "ended";
  if (!a.approval) return a.evidence ? "trial" : "none";
  if (a.market?.axis === "REVERSED") return "pulled";
  const e = a.evidence?.axis === "CONTESTED", l = a.label?.axis === "CONTESTED";
  return e && l ? "both" : e ? "evidence" : l ? "label" : "calm";
}
const SAY: Record<Situation, (who: string, was: string) => string> = {
  evidence: (w, was) => `${w} ${was} on sale with published evidence of harm and no warning on the label.`,
  label: (w, was) => `${w} ${was} on sale with a warning on the label, before any published evidence that was found.`,
  both: (w, was) => `${w} ${was} on sale with the harm both published and on the label.`,
  calm: (w, was) => `${w} ${was} on sale and uncontested.`,
  pulled: (w, was) => `${w} ${was} off the market and still approved.`,
  ended: (w) => `The approval of ${w} had ended.`,
  trial: (w) => `${w} had a published trial and no approval yet.`,
  none: (w) => `${w} had no published trial yet.`,
};
/** One sentence per situation, the disputed ones first. */
export function sayDay(day: number): { say: Situation; text: string }[] {
  return (Object.keys(SAY) as Situation[]).flatMap((k) => {
    const names = DRUGS.filter((d) => situation(d, day) === k).map((d) => d.brand);
    if (!names.length) return [];
    const all = names.length === N, who = all ? `all ${num(N)}` : list(names);
    return [{ say: k, text: SAY[k](k === "ended" || !all ? who : `All ${num(N)}`, names.length > 1 ? "were" : "was") }];
  });
}
/** The same for one drug. */
export const sayOne = (d: Drug, day: number) => SAY[situation(d, day)](d.brand, "was");
/** The drugs in the order in which that day is told. */
export const told = (day: number) => (Object.keys(SAY) as Situation[]).flatMap((k) => DRUGS.filter((d) => situation(d, day) === k));
/** All dated steps in the order in which they happened. */
export const EVENTS = DRUGS.flatMap((d) => d.steps.map((s) => ({ d, s }))).sort((p, q) => at(p.s.date) - at(q.s.date) || p.d.id.localeCompare(q.d.id));

// ── Status over time ──
/** The step that first put the approval in question: published evidence of the harm, or a label that names it. */
export const firstDoubt = (d: Drug) => d.steps.find((s) => s.toAxis === "CONTESTED" && s.key !== "g")!;
/** Years from the approval to the first doubt. A drug that was in doubt from the start has none. */
export const uncontested = (d: Drug) => Math.max(0, at(firstDoubt(d).date) - at(stepOf(d, "b").date));
export const contested = (d: Drug) => at(stepOf(d, "e").date) - at(firstDoubt(d).date);
export const afterRemoval = (d: Drug) => onPaper(d) - onMarket(d);
