// Thirty rows show up with a mistake that was put there on purpose, before the person who checks them sees the real row. One
// person makes the whole check, so this is how a reader can tell how much of what is wrong the check finds.
// The rows were drawn at random, five for each step from a to f and never two of one drug, among those with an exact date.
// A language model wrote the mistakes. None of them is in the table, and the page says which one it was right after the answer.
import type { StepKey } from "../merged/data";

export type Wrong = "date" | "words" | "step";
/** `date` stands in for the date. Each pair names what is replaced in the quoted words, in "what changed" and in the note, so
 *  that the row doesn't give itself away. `is` says what counts as finding it. */
export type Plant = { is: Wrong[]; date?: string; words?: [string, string]; what?: [string, string]; note?: [string, string] };

const day = (date: string, more: Omit<Plant, "is" | "date"> = {}): Plant => ({ is: more.words ? ["date", "words"] : ["date"], date, ...more });
const said = (from: string, to: string, more: Omit<Plant, "is" | "words"> = {}): Plant => ({ is: ["words"], words: [from, to], ...more });

export const PLANTED: Record<string, Partial<Record<StepKey, Plant>>> = {
  "iodinated casein": { a: said("definitely increase the metabolism", "definitely lower the metabolism", { note: ["their metabolism rose", "their metabolism fell"] }) },
  dibromsalan: { a: day("1966-05") },
  encainide: { a: said("in 10 patients", "in 16 patients") },
  etretinate: { a: day("1975-05-04") },
  methapyrilene: { a: said("lists 77 cases", "lists 47 cases") },
  methopholine: { b: day("1964-03-13", { note: ["Mar. 31, 1964", "Mar. 13, 1964"] }) },
  pemoline: { b: day("1975-06-27", { words: ["January 27, 1975", "June 27, 1975"] }) },
  tetrachlorosalicylanilide: { b: day("1960-09-16", { words: ["Dec. 16, 1960", "Sept. 16, 1960"] }) },
  ticrynafen: { b: day("1979-05-12", { words: ["approved May 2", "approved May 12"] }) },
  trovafloxacin: { b: day("1997-12-08", { words: ["12/18/1997", "12/08/1997"] }) },
  azaribine: { c: said("1 patient experienced", "3 patients experienced", { what: ["in one of 25 patients", "in three of 25 patients"] }) },
  "chlormadinone acetate": { c: day("1970-01-24") },
  flosequinan: { c: said("significantly increased risk", "slightly increased risk") },
  grepafloxacin: { c: said("reported very rarely in patients", "reported twice in patients") },
  "oxyphenisatin acetate": { c: day("1970-01-12") },
  troglitazone: { d: said("Two of the 20 patients", "Two of the 26 patients") },
  sibutramine: { d: day("2010-01-12") },
  dihydrostreptomycin: { d: day("1961-05-12") },
  pergolide: { d: said("one or more valves", "two or more valves") },
  suprofen: { d: said("generally reversible renal", "often irreversible renal") },
  cerivastatin: { e: day("2001-08-18") },
  bromfenac: { e: said("voluntary market withdrawal", "voluntary market suspension") },
  dipyrone: { e: day("1977-06-07") },
  fenfluramine: { e: said("to voluntarily withdraw", "to temporarily withdraw") },
  mibefradil: { e: day("1998-07-08") },
  phenacetin: { f: day("1983-10-25") },
  phenformin: { f: day("1978-11-15") },
  rapacuronium: { f: day("2012-03-09") },
  tribromsalan: { f: day("1972-08-18") },
  zomepirac: { f: said("18-236", "18-326") },
};
