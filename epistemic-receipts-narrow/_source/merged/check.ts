// The blind check: the date that the second model (Claude Fable 5.2) gave for every step from the rules alone, next to the
// table's date at that moment. The report lists the differences; every other step agreed. The first five drugs were
// compared earlier and keep their own list in ../drugs/check.ts.
import { GRID as FIVE } from "../drugs/check";
import { CHECK_ROWS, DECIDED, DRUGS, FINAL, MOVED, STEP_NAME, type Drug, type StepKey } from "./data";
import { at, when } from "./dates";

export const GROUPS = ["First five", "Next ten", "The other 39"] as const;
export type Outcome = "same" | "corrected" | "third" | "kept" | "open" | "decided";
/** `decided`: why the author settled the row later, where the rules had left it open or could be read in two ways. `now` is
 *  the date after the check was settled; `later` is the date that the row has got since then, from a search for older papers
 *  (`found`) or from a last check of the finished table. `last` says what that last check did to the row. */
export type Cell = { id: string; d: Drug; key: StepKey; group: number; before: string; helper: string; now: string; later: string; found: boolean; last: string; same: boolean; reason: string; decided: string };
/** Two rows changed later although both models had agreed: another row's settlement turned up a better document. */
const LATER: Record<string, string> = { "alatrofloxacin-e": "2006-06-16", "methoxyflurane-e": "2001-08-16" };
const WHY: Record<string, string> = {
  "baycol-a": "The 1993 paper reports blood levels after oral doses, but it is about a lab method. The rules say that such a paper does not count.",
  "rezulin-d": "31 January is the day the company filed the printed insert. FDA compared it with the label it had approved two days earlier and listed no change to the liver paragraph.",
};

/** The report calls the second model "the helper". */
const said = (s: string) => s.replace(/^Table kept\. /, "").replace(/^Helper (is )?right/, "The second model is right").replace(/\bThe helper/g, "The second model").replace(/\bthe helper/g, "the second model").replace(/\bhelper’?s? (right|found|took)/gi, "second model $1").replace(/"([^"]*)"/g, "“$1”").replace(/'/g, "’").replace("This undoes the correction in the table above.", "This undoes an earlier correction.").replace(/ \(rules 3\.\d, number \d+\)/g, "");
const lastly = (s: string) => said(s.replace("The model wanted the helper's date", "The second model wanted the date that it had given before").replace("The model wanted", "The second model wanted").replace(/^The notes start with "Partly:"/, "The row is marked as covering only some of the products")).replace(/\b\d{4}-\d{2}-\d{2}\b/g, (v) => when(v));
const KEYS = Object.keys(STEP_NAME) as StepKey[];
export const CELLS: Cell[] = DRUGS.flatMap((d, i) => KEYS.map((key) => {
  const id = `${d.id}-${key}`, today = d.steps.find((s) => s.key === key)?.date ?? "", move = MOVED.find(([g, s]) => g === d.g && s === key), end = FINAL.find(([g, s]) => g === d.g && s === key), now = move ? move[2] : end ? end[2] : today, later = now === today ? "" : today, found = !!move, last = end ? lastly(end[4]) : "", group = i < 5 ? 0 : i < 15 ? 1 : 2, decided = said(DECIDED.find(([g, s]) => g === d.g && s === key)?.[2] ?? ""), old = group === 0 ? FIVE.flatMap((r) => r.cells).find((c) => c.id === id) : undefined;
  if (old) return { id, d, key, group, before: old.table, helper: old.blind, now, later, found, last, same: old.same, reason: WHY[id] ?? "", decided };
  const row = CHECK_ROWS.find(([g, s]) => g === d.g && s === key);
  if (row) return { id, d, key, group, before: row[2], helper: row[3], now, later, found, last, same: false, reason: said(row[5]), decided };
  const then = LATER[id] ?? now;
  return { id, d, key, group, before: then, helper: then, now, later, found, last, same: true, reason: "", decided };
}));

/** What became of a difference. `third`: the settlement found a date that neither had. */
export const outcome = (c: Cell): Outcome => (c.same ? "same" : c.decided ? "decided" : c.now === c.before ? (/not decided by the rules|rules don’t decide|^undecided/i.test(c.reason) ? "open" : "kept") : c.now === c.helper ? "corrected" : "third");
/** How far the two were apart. A day and its own month count as within a month. */
export type Gap = "same" | "month" | "year" | "more" | "one";
export const gap = (c: Cell): Gap => {
  if (c.same) return "same";
  if (!c.before || !c.helper) return "one";
  const days = Math.abs(at(c.before) - at(c.helper)) * 365.25;
  const month = Math.min(c.before.length, c.helper.length) >= 7 && c.before.slice(0, 7) === c.helper.slice(0, 7), whole = c.before.length > 4 && c.helper.length > 4;
  return month || (whole && days <= 31.5) ? "month" : days <= 366 || c.before.slice(0, 4) === c.helper.slice(0, 4) ? "year" : "more";
};
export const GAPS: { key: Gap; text: string }[] = [{ key: "same", text: "Same date" }, { key: "month", text: "Within a month" }, { key: "year", text: "Within a year" }, { key: "more", text: "More than a year apart" }, { key: "one", text: "Found by only one" }];
export const count = (f: (c: Cell) => boolean) => CELLS.filter(f).length;
const REST = (c: Cell) => c.group === 2;
export const CHECK = {
  all: CELLS.length, differ: count((c) => !c.same),
  rest: count(REST), same: count((c) => REST(c) && c.same), month: count((c) => REST(c) && ["same", "month"].includes(gap(c))), year: count((c) => REST(c) && ["same", "month", "year"].includes(gap(c))),
};
export const share = (n: number, of: number) => `${Math.round((n / of) * 100)}%`;
