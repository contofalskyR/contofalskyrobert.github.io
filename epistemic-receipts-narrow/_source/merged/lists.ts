// The years of the list that Onakpoya, Heneghan and Aronson made of 462 withdrawn medicines, next to the dates here. Theirs
// come from their corrected table of 2019 (BMC Medicine 17:56, CC BY 4.0). It names no source for them.
import { DRUGS, stepOf, type Drug, type Step } from "./data";
import raw from "./rows.json";

export type Which = "c" | "e";
/** `apart`: our year minus theirs, so a negative number means that this record goes further back. */
export type Pair = { d: Drug; key: Which; theirs: number; ours: Step; apart: number; why: string };
const ROWS = raw.oxford as [string, string, string, string, string, string][];
/** The reasons were written for the table: curly quotes, "the FDA", and no names of the sheets in its Excel file. */
const plain = (s: string) => s.replace(/'/g, "’").replace(/"([^"]*)"/g, "“$1”").replace(/(?<!the )\bFDA\b(?! (?:list|table|rule|report|record|data))/g, "the FDA").replace(/(^|\. )the FDA/g, "$1The FDA").replace("it is on the sheet Library", "it is one of the papers for the library");
const drug = (g: string) => DRUGS.find((x) => x.g === g)!;
const pairs = (key: Which): Pair[] => ROWS.flatMap(([g, , c, e, whyC, whyE]) => {
  const d = drug(g), ours = stepOf(d, key), theirs = +(key === "c" ? c : e);
  return ours && theirs ? [{ d, key, theirs, ours, apart: +ours.date.slice(0, 4) - theirs, why: plain(key === "c" ? whyC : whyE) }] : [];
});
export const PAIRS: Record<Which, Pair[]> = { c: pairs("c"), e: pairs("e") };
export const BOTH = ROWS.filter((r) => r[1]).length;
export const ONLY_HERE = ROWS.filter((r) => !r[1]).map((r) => drug(r[0]));
/** They have a year for the first report of harm, and here no document was found. */
export const ONLY_THERE = ROWS.filter((r) => r[2] && !stepOf(drug(r[0]), "c")).map((r) => ({ d: drug(r[0]), theirs: r[2] }));
export const same = (key: Which) => PAIRS[key].filter((p) => p.apart === 0);
/** The drugs for which this record has the older date, the furthest apart first. */
export const older = (key: Which) => PAIRS[key].filter((p) => p.apart < 0).sort((a, b) => a.apart - b.apart || a.d.brand.localeCompare(b.d.brand));
/** The drugs for which their list has it. */
export const younger = (key: Which) => PAIRS[key].filter((p) => p.apart > 0).sort((a, b) => b.apart - a.apart || a.d.brand.localeCompare(b.d.brand));
