// The 54 paths, made from rows.json (see import.mjs). Nothing here adds a date, a quote or a link. For the first five
// drugs the shorter wording of the main design is used wherever its row still has the same date. The words that show the
// harm always come from the table.
import { DRUGS as FIVE, STEP_NAME, type Axis, type Community, type StepKey } from "../drugs/data";
import { NAMES } from "./names";
import { at, onDay, when } from "./dates";
import raw from "./rows.json";

export { STEP_NAME, COMMUNITY_LABEL, type Axis, type Community, type StepKey } from "../drugs/data";

export type Flag = "latest" | "animals" | "partly" | "reformulated" | "rule" | "hand";
export type Step = {
  id: string; key: StepKey; name: string; date: string; flags: Set<Flag>; latest: boolean;
  fromAxis: Axis | null; toAxis: Axis; community: Community;
  reason: string; quote: string; title: string; kind: string; url: string; note: string;
  /** Why a program could not read the page, where it could not. */
  hand: string;
  /** "yes" or "no" from the author and from a second person, once they have checked the row. */
  signed: { me: string; second: string };
};
export type Missing = { key: StepKey; name: string; note: string };
export type Drug = {
  id: string; g: string; brand: string; name: string; maker: string; use: string; harm: string; nda: string; law: string; entry: string; claim: string; back: string; rest: string;
  /** In the order in which they happened. */
  steps: Step[]; missing: Missing[];
};

const KEYS = Object.keys(STEP_NAME) as StepKey[];
const AXIS_OF: Record<StepKey, Axis> = { a: "RECORDED", b: "SETTLED", c: "CONTESTED", d: "CONTESTED", e: "REVERSED", f: "REVERSED", g: "CONTESTED" };
/** The rules name the community of each step. For the evidence it depends on who published it. */
const mover = (key: StepKey, kind: string): Community => (key === "c" ? (/company/i.test(kind) ? "MARKET" : /^(FDA|Federal Register)/i.test(kind) ? "INSTITUTIONAL" : "EXPERT_LITERATURE") : key === "e" ? "MARKET" : key === "a" || key === "g" ? "EXPERT_LITERATURE" : "INSTITUTIONAL");

export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1), stop = (s: string) => (/[.!?”]$/.test(s) ? s : `${s}.`);
/** Straight quotes and apostrophes become curly ones, except inside links. */
const curl = (s: string) => s.split(/(https?:\/\/\S+)/).map((p, i) => (i % 2 ? p : p.replace(/(^|[\s([—-])"/g, "$1“").replace(/"/g, "”").replace(/(^|[\s([“])'(?=\w)/g, "$1‘").replace(/'/g, "’"))).join("");
const kindOf = (s: string) => cap(curl(s).replace(/ \((PubMed record|PubMed abstract|journal’s page|scan|PubMed Central scan|Crossref record|abstract|first page on the journal site|abstract on the journal site|FDA|FDA MedWatch|MedWatch|CourtListener|proposed rule)\)$/, "").replace(/^case report$/, "journal article"));
const many = (s: string) => { const v = s.split(/;\s*/).filter(Boolean); return v.length < 2 ? s : `${v.slice(0, -1).join(", ")} and ${v[v.length - 1]}`; };
/** "First published study in people" says no more than the name of the step, so the title of the paper stands in for it. */
const plain = (what: string, key: StepKey, title: string) => (key === "a" && /^First published/i.test(what) ? `“${curl(title).replace(/[.“”]+$/g, "")}”` : stop(curl(what).replace(/\bFDA\b(?!’s| (?:list|table|rule|report|record|data))/g, "the FDA").replace(/^the FDA/, "The FDA")));

export const DRUGS: Drug[] = raw.drugs.map((d) => {
  const n = NAMES[d.g];
  if (!n) throw new Error(`names.ts has no entry for ${d.g}`);
  const id = n.id ?? slug(d.g), five = FIVE.find((x) => x.id === id), steps: Step[] = [], missing: Missing[] = [], seen: Record<string, number> = {};
  for (const [k, date, flags, what, quote, title, kind, url, note, hand, me = "", second = ""] of d.s as string[][]) {
    const key = k as StepKey;
    if (!date) { missing.push({ key, name: STEP_NAME[key], note: curl(note) }); continue; }
    seen[k] = (seen[k] ?? 0) + 1;
    const sid = `${id}-${k}${seen[k] > 1 ? seen[k] : ""}`, old = five?.steps.find((s) => s.id === sid && s.date === date), set = new Set(flags.split(" ").filter(Boolean) as Flag[]);
    steps.push({
      id: sid, key, name: STEP_NAME[key], date, flags: set, latest: set.has("latest"), fromAxis: null, toAxis: AXIS_OF[key], community: old?.community ?? mover(key, kind),
      reason: old?.reason ?? plain(what, key, title), quote: old && !"cd".includes(k) ? old.quote : curl(quote), title: old?.title ?? curl(title), kind: old?.kind ?? kindOf(kind), url: old?.url ?? url, note: old && !set.has("partly") ? old.note : curl(note).replace(/ \(rule change[^)]*\)/g, ""), hand: curl(hand), signed: { me, second },
    });
  }
  // Steps of the same moment keep the order of the table. Then one chain: each step starts from the status the drug had,
  // and a notice about a paper leaves that status alone. A paper or a warning that comes after the removal confirms it and
  // doesn't make the drug contested again, unless it was back on sale.
  steps.sort((p, q) => at(p.date) - at(q.date) || KEYS.indexOf(p.key) - KEYS.indexOf(q.key));
  const e = steps.find((s) => s.key === "e"), f = steps.find((s) => s.key === "f"), generic = d.g.replace(/ hydrochloride$/, ""), brand = n.sub ? "" : ` (${n.brand})`;
  let status: Axis | null = null;
  for (const s of steps) {
    s.fromAxis = status;
    if (s.key === "g") continue;
    if ("cd".includes(s.key) && e && steps.indexOf(e) < steps.indexOf(s) && !(n.back && s.date >= n.back)) s.toAxis = "REVERSED";
    status = s.toAxis;
  }
  const claim = five?.claim ?? `The claim that ${generic}${brand} was ${n.part ?? `a safe and effective drug for ${curl(d.use)}`} was reversed ${!e ? "" : e.latest ? `by ${when(e.date)}, ` : `${onDay(e.date)}, `}when ${n.how}.`;
  return { id, g: d.g, brand: n.brand, name: n.sub ?? generic, maker: five?.maker ?? cap(many(curl(d.maker))), use: five?.use ?? cap(curl(d.use)), harm: five?.harm ?? cap(curl(d.harm)), nda: five?.nda ?? (d.nda ? `NDA ${many(d.nda)}` : "None. The FDA certified it as an antibiotic"), law: d.law, entry: d.entry, claim, back: n.back ?? "", rest: f?.flags.has("partly") ? n.rest ?? "" : "", steps, missing };
});

/** A drug answers to its name here and to its substance, so #drug-raxar and #drug-grepafloxacin open the same page. */
export const byId = (id: string) => DRUGS.find((d) => d.id === id) ?? DRUGS.find((d) => slug(d.g) === id || slug(d.brand) === id) ?? null;
export const stepOf = (d: Drug, k: StepKey): Step | undefined => d.steps.find((s) => s.key === k);
export const ALL_STEPS = DRUGS.flatMap((d) => d.steps.map((s) => ({ d, s })));
export const COUNTS = { drugs: DRUGS.length, steps: ALL_STEPS.length, missing: DRUGS.reduce((n, d) => n + d.missing.length, 0), documents: new Set(ALL_STEPS.map(({ s }) => s.url.replace(/#.*$/, ""))).size, latest: ALL_STEPS.filter(({ s }) => s.latest).length };
export const SIGNED = ALL_STEPS.filter(({ s }) => s.signed.me === "yes").length;
export const LEFT = raw.left as [string, string, string][];
export const FROM = raw.from;
export const DECIDED = raw.decided as [string, string, string][];
export const CHECK_ROWS = raw.check as [string, string, string, string, string, string][];
/** The second search for the first papers: how many names were used, and for each step the works listed and the ones opened. */
export const SEARCH = raw.search as { names: number; a: [number, number]; c: [number, number] };
/** Dates that the second search moved: drug, step, before, now, why. */
export const MOVED = raw.moved as [string, string, string, string, string][];
/** Papers that nobody could read on the web and that could still move a date. */
export type Paper = { d: Drug; key: StepKey; paper: string; link: string; would: string; question: string; answer: string };
export const LIBRARY: Paper[] = (raw.library as [string, string, string, string, string, string, string][]).map(([g, key, paper, link, would, question, answer]) => ({ d: DRUGS.find((d) => d.g === g)!, key: key as StepKey, paper: curl(paper), link, would, question: curl(question), answer }));
export const median = (v: number[]) => { const s = [...v].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
