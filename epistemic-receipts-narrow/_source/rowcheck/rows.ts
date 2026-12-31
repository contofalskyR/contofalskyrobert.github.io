// The rows of the table that have a date, one by one and in its own words (merged/rows.json), with what a person needs to
// check them: where the document opens, what to search for, and what counts for the step.
import { DRUGS, clean, curl, type Drug, type Step, type StepKey } from "../merged/data";
import raw from "../merged/rows.json";
import { LINE, SCAN } from "./jump";
import { PICS } from "./pics";
import { PLANTED, type Plant } from "./planted";
import changed from "./changed.json";

/** True for the page at /epistemic-receipts-check/four/, which asks only for the rows that changed after the check of all 300. */
declare const CHANGED_ONLY: boolean;
/** Those rows as the next version of the table has them. `why` says what changed; `line` has words that stand on one line of the page. */
const CHANGED = changed as Record<string, { date: string; flags: string; what: string; words: string; title: string; kind: string; url: string; note: string; why: string; line?: string[] }>;
export const why = (r: Row) => (CHANGED_ONLY ? CHANGED[r.id].why : "");
const lineOf = (r: Row) => (CHANGED_ONLY ? CHANGED[r.id].line : LINE[r.d.g]?.[r.key]);

export type Row = {
  id: string; n: number; d: Drug; s: Step; key: StepKey; date: string; flags: string[];
  /** As the table has them, with straight quotes: "what changed" and the quoted words. */
  what: string; words: string; title: string; kind: string; url: string; note: string; where: string;
  /** No program could read the document, so a search finds nothing in it. `where` says where the words are. */
  still: boolean;
  /** Another one if the row changes, so that an old answer never stands for a new row. */
  print: string;
  plant?: Plant;
};

/** A short sign for a text (FNV-1a). */
const sign = (s: string) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16).padStart(8, "0"); };
/** Rows for which a better document was found after the table of this import. The address is part of `print`, so an old
 *  answer is dropped and the row comes up again. None at the moment: the table has Raplon's new label since version 1.0. */
const CLOSER: Record<string, { url: string; title: string; kind: string; note: string; where: string }> = {};
/** Since version 1.0 the link of this row also names the page. It is the same PDF, so an answer from before still counts. */
const PAGE: Record<string, string> = { "rezulin-d": "#page=38" };
const all = new Map<string, Omit<Row, "n">>();
for (const x of raw.drugs) {
  const d = DRUGS.find((y) => y.g === x.g)!, seen: Record<string, number> = {};
  for (const [k, date, flags, what, words, title0, kind0, url0, note0, by, , where0] of x.s as string[][]) {
    if (!date) continue;
    const key = k as StepKey, nth = (seen[k] = (seen[k] ?? 0) + 1), id = `${d.id}-${k}${nth > 1 ? nth : ""}`, s = d.steps.find((y) => y.id === id);
    const { url, title, kind, note, where } = CLOSER[id] ?? { url: url0, title: title0, kind: kind0, note: note0, where: where0 };
    if (!s) throw new Error(`no step ${id}`);
    all.set(id, { id, d, s, key, date, flags: flags.split(" ").filter(Boolean), what, words, title: curl(title), kind: curl(kind), url, note: clean(curl(note)), where: curl(where), still: by === "m", print: sign([date, what, words, url.replace(PAGE[id] ?? " ", "")].join("|")), plant: nth === 1 ? PLANTED[x.g]?.[key] : undefined });
  }
}
/** Drug by drug, and within a drug in the order in which things happened. */
const WHOLE: Row[] = DRUGS.flatMap((d) => d.steps.map((s) => all.get(s.id)!)).map((r, i) => ({ ...r, n: i + 1 }));
export const ROWS: Row[] = !CHANGED_ONLY ? WHOLE : Object.entries(CHANGED).map(([id, c], i) => {
  if (!all.has(id)) throw new Error(`${id}: a changed row without a row`);
  return { ...all.get(id)!, n: i + 1, date: c.date, flags: c.flags.split(" ").filter(Boolean), what: c.what, words: c.words, title: curl(c.title), kind: curl(c.kind), url: c.url, note: clean(curl(c.note)), where: "", still: false, print: sign([c.date, c.what, c.words, c.url].join("|")), plant: undefined };
});
export const FROM = CHANGED_ONLY ? "1.1" : raw.from;

/** The row as it looks with its mistake. */
export function mistaken(r: Row): Row {
  const p = r.plant!, put = (s: string, v?: [string, string]) => { if (!v) return s; if (!s.includes(v[0])) throw new Error(`${r.id}: "${v[0]}" is not in the row`); return s.replace(v[0], v[1]); };
  return { ...r, date: p.date ?? r.date, words: put(r.words, p.words), what: put(r.what, p.what), note: put(r.note, p.note) };
}
/** Has the row a better document than at the first look? */
export const renewed = (r: Row) => r.id in CLOSER;
export const PLANTS = WHOLE.filter((r) => r.plant).length;
if (PLANTS !== Object.values(PLANTED).reduce((n, v) => n + Object.keys(v).length, 0)) throw new Error("a planted mistake has no row");
for (const r of WHOLE) if (r.plant) mistaken(r);
for (const id of Object.keys(CLOSER)) if (!all.has(id)) throw new Error(`${id}: a better document without a row`);
for (const id of Object.keys(PAGE)) if (!all.get(id)?.url.endsWith(PAGE[id])) throw new Error(`${id}: the link does not name the page`);
for (const id of Object.keys(PICS)) if (!WHOLE.some((r) => r.id === id)) throw new Error(`${id}: pictures without a row`);

// ── Opening the document at the right place ──
const isPdf = (u: string) => /\.pdf($|[#/?])/i.test(u);
const parts = (words: string) => words.split("[…]").map((p) => p.trim()).filter(Boolean);
/** A comma and a hyphen mean something in such an address, so they are written as codes. */
const code = (s: string) => encodeURIComponent(s).replace(/[-!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
const bare = (s: string) => s.replace(/^[^\p{L}\p{N}(“"]+|[^\p{L}\p{N}).”"%]+$/gu, "");
/** Long passages are named by their first and their last four words. */
const target = (p: string) => { const w = bare(p).split(/\s+/); return w.length > 9 ? `${code(w.slice(0, 4).join(" "))},${code(w.slice(-4).join(" "))}` : code(w.join(" ")); };
type Kind = "marked" | "scan" | "found" | "fda" | "frame" | "pdf" | "still" | "image" | "file";
export function kindOf(r: Row): Kind {
  const u = r.url;
  if (/\.zip$|download\?attachment/.test(u)) return "file";
  if (/babel\.hathitrust|pmc\.ncbi/.test(u)) return "image";
  if (/archive\.org\/details/.test(u)) return SCAN[r.d.g]?.[r.key] || /[?&]q=/.test(u) ? "found" : "scan";
  if (/accessdata\.fda\.gov\/scripts/.test(u)) return "fda";
  if (isPdf(u)) return r.still ? "still" : "pdf";
  return /webarchive\.library\.unt\.edu/.test(u) ? "frame" : "marked";
}
/** The page of a PDF: in the link, or where the words are said to be. */
const pageOf = (r: Row) => (/#page=(\d+)/.exec(r.url) ?? (isPdf(r.url) ? /page (\d+) of the PDF/.exec(r.where) : null))?.[1];
/** A word of the quoted passage that hardly any other line of the page has. HathiTrust marks the word that stands in the link. */
const RARE: Record<string, string> = { "azaribine-d": "thromboembolic", "azaribine-e": "Parke", "flosequinan-d": "incidence", "sulfadimethoxine-b": "Madribon", "suprofen-d": "flank", "tetrachlorosalicylanilide-b": "Coleo", "ticrynafen-b": "Ticrynafen", "ticrynafen-e": "suspend", "tribromsalan-b": "Spice", "zomepirac-b": "1980" };
/** The link of the row. Where the browser can jump to words on the page, they are added behind it; the document stays the same. */
export function address(r: Row): string {
  const kind = kindOf(r), u = r.url, seen = PICS[r.id]?.words[0].at, rare = CHANGED_ONLY ? undefined : RARE[r.id];
  if (seen) return seen;
  if (rare) return `${u}&q1=${rare}`;
  if (kind === "found") { const w = SCAN[r.d.g]?.[r.key]; return w ? `${u.replace(/\?.*$/, "")}?q=${encodeURIComponent(`"${w[0]}"`)}` : u; }
  if (isPdf(u) && !u.includes("#") && pageOf(r)) return `${u}#page=${pageOf(r)}`;
  if (kind !== "marked") return u;
  const line = lineOf(r), v = line ? line.map(code) : parts(r.words).filter((p) => bare(p).split(/\s+/).length > 1).map(target);
  return v.length ? `${u}${u.includes("#") ? "" : "#"}:~:${v.map((t) => `text=${t}`).join("&")}` : u;
}
/** What to paste into the search of the browser: the first words, because a line may break after them. */
export const first = (r: Row) => (CHANGED_ONLY && lineOf(r)?.[0]) || bare(parts(r.words)[0]).replace(/^["“(]+/, "").split(/\s+/).slice(0, 5).join(" ");

const TOUCH = window.matchMedia("(hover: none) and (pointer: coarse)").matches, MAC = /Mac/.test(navigator.platform);
const SEARCH = TOUCH ? "paste them into “Find on page”" : MAC ? "press ⌘F, then ⌘V" : "press Ctrl+F, then Ctrl+V";
export function tip(r: Row): string {
  const page = pageOf(r), look = "look where the receipt says", rare = RARE[r.id];
  if (PICS[r.id]) return "It opens the whole page, if you want to see more of it.";
  switch (kindOf(r)) {
    case "marked": return `It opens at the words and marks them. If nothing is marked, ${SEARCH}. The first words are copied.`;
    case "found": return "A scan. The viewer turns to the page with the words and marks them, which can take a few seconds.";
    case "scan": return "A scan, so it can’t be searched. The note below gives the pages.";
    case "image": return /hathitrust/.test(r.url) ? `A scan that opens at the right page: ${look}.${rare ? ` The word “${rare}” may be marked on it.` : ""} To search it, press View at the bottom and choose Plain Text. The first words are copied: ${SEARCH}. The site may first ask whether you’re human.` : `A scan, so it can’t be searched: ${look}.`;
    case "still": return `A scan, so it can’t be searched. ${page ? `Go to page ${page} and ${look}` : `Open it and ${look}`}.`;
    case "file": return `${/\.zip$/.test(r.url) ? "A ZIP file. It downloads, so unpack it" : "An Excel file. It downloads, so open it"} and ${look}.`;
    case "fda": return "On the page, open the blue bar “Approval Date(s) and History” and look for the line ORIG-1.";
    case "frame": return `The first words are copied: ${SEARCH}.`;
    default: return `A PDF${page ? ` that opens at page ${page}` : ""}. The first words are copied: ${SEARCH}. If nothing is found, search for one rare word.`;
  }
}

/** Which day the date of a row means. It stands right under the date, because a document often has another date at its top. */
export const DAY: Record<StepKey, string> = {
  a: "The date is the day the paper came out, online or in print, whichever was first.",
  b: "The date is the day the FDA approved the drug, not the day of the document, which is often from much later. Look for it in the text.",
  c: "The date is the day the paper or the notice came out, online or in print, whichever was first.",
  d: "The date is the day the label warning was approved, ordered or announced. If the document has another date at its top, look in the text or in the note.",
  e: "The date is the day the end of the sale was announced, or the day it ended if no announcement was found. If the document has another date at its top, look in the text or in the note.",
  f: "The date is the day the Federal Register printed the notice, which stands at the top. The approval can end on a later day.",
  g: "The date is the day the notice came out, online or in print, whichever was first. PubMed gives the online date after “Epub”.",
};
/** The same for one row. A label that the drug was approved with has the date of the approval, which the label itself may not show. */
export const dayOf = (r: Row) => (r.key === "d" && ROWS.some((x) => x.d === r.d && x.key === "b" && x.date === r.date) ? "The drug was approved with this label, so the date is the day of the approval. The label itself may not show it." : DAY[r.key]);
/** The question about the date, as the words before and after it. It names the day that is meant, because the document often has another one too. */
export function asking(r: Row): [string, string] {
  if (r.flags.includes("latest")) return ["Does the document show that it had happened by", "?"];
  const on = r.date.length === 10 ? "on" : "in";
  switch (r.key) {
    case "b": return [`Did the FDA approve the drug ${on}`, "?"];
    case "d": return [`Was the label warning approved, ordered or announced ${on}`, "?"];
    case "e": return [`Did the sale end, or was its end announced, ${on}`, "?"];
    case "f": return ["Did the Federal Register print the notice on", "?"];
    default: return [`Did the ${r.key === "g" || /^(company|letter|FDA|Federal)/i.test(r.kind) ? "notice" : "paper"} come out ${on}`, "?"];
  }
}
/** What the quoted words mean, where they are not in English. A language model translated them. None of these rows has a planted mistake in its words. */
export const ENGLISH: Record<string, Partial<Record<StepKey, [string, string]>>> = {
  dipyrone: { a: ["German", "a new drug against fever and pain"] },
  mepazine: { a: ["German", "after clinical experience with more than 400 patients, preferred P 391 (made by Promonta)"] },
  "oxyphenisatin acetate": { a: ["French", "The 300 cases observed are divided by dose as follows"] },
  phenacetin: { a: ["German", "Acetphenetidin is an effective drug against fever, which in patients with tuberculosis […] lowers the temperature by 2° on average"], c: ["German", "The examination of the blood showed methemoglobin in both cases"] },
  sparteine: { a: ["French", "in fourteen patients"] },
  urethane: { a: ["German", "My experiments are based on 20 cases"] },
};
for (const [g, v] of Object.entries(ENGLISH)) for (const k of Object.keys(v) as StepKey[]) { const r = WHOLE.find((x) => x.d.g === g && x.key === k); if (!r || r.plant?.words) throw new Error(`${g} ${k}: no row for the translation, or one with a planted mistake`); }
/** Why a row comes up for a second look. */
export const LOOK: Record<string, string> = {
  d: "Only the date this time.",
  o: "The document wasn’t opened from this page.",
  r: "The question at the bottom now says which day is meant. The day the document came out doesn’t matter here.",
  s: "It’s a scan. The line by the button says how to search it.",
  p: "It’s the same document on purpose: this is the row without the planted mistake.",
  t: "It’s the same notice on purpose: it proves two steps.",
  w: "Only the words this time.",
  v: "You don’t have to search this time: the place on the page is shown below.",
  h: "HathiTrust’s pages can’t be shown here, so please open this one. It opens at the right page, and the receipt says where to look.",
  i: "Only the words this time. HathiTrust’s pages can’t be shown here, so please open this one. It opens at the right page, and the receipt says where to look.",
  m: "The row only says the month. For an old monthly issue the journal’s site fills in the first day.",
};
/** The rules of the table for each step, in a few words. */
export const COUNTS: Record<StepKey, string> = {
  a: "A published study in which people were given the drug, healthy people included. You don’t have to check that it was the first.",
  b: "The first approval of a product with the drug. Before October 1962 an application “became effective” instead.",
  c: "A paper, or a safety notice from the FDA or the company, that reports this harm from the drug. A label doesn’t count. You don’t have to check that it was the first.",
  d: "A label with a warning about this harm. The warning stands under boxed warning, contraindications, warnings or precautions.",
  e: "The company or the FDA says that the US sale stops.",
  f: "The notice that withdraws the approval.",
  g: "A notice by the journal about one of the papers of this drug.",
};
export const SIGN: Record<string, string> = {
  latest: "“By” means that nobody recorded the day itself. The document only has to show that it had happened by then. The date is that of the document, or one that it gives.",
  partly: "The document covers only some of the products. The note says which were left.",
  animals: "The first evidence came from animals.",
};
