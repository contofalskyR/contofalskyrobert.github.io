// The five trails in the shapes the Epistemic Receipts components expect.
// raw.json holds the rows; nothing here adds a date, a quote or a link.
import raw from "./raw.json";
import type { ClaimDetail, EdgeDetail, StatusTransitionSummary } from "@/lib/claim-detail";

export type Axis = "RECORDED" | "SETTLED" | "CONTESTED" | "REVERSED";
export type Community = "EXPERT_LITERATURE" | "INSTITUTIONAL" | "MARKET";
export type StepKey = "a" | "b" | "c" | "d" | "e" | "f" | "g";

export const STEP_NAME: Record<StepKey, string> = {
  a: "First published trial in people",
  b: "FDA approval",
  c: "First published evidence of the harm",
  d: "First label warning",
  e: "Removal from the market",
  f: "Formal end of approval",
  g: "Retraction or expression of concern",
};
export const COMMUNITY_LABEL: Record<Community, string> = {
  EXPERT_LITERATURE: "Expert literature",
  INSTITUTIONAL: "Institutions",
  MARKET: "Markets",
};
const AXIS_OF: Record<StepKey, Axis> = { a: "RECORDED", b: "SETTLED", c: "CONTESTED", d: "CONTESTED", e: "REVERSED", f: "REVERSED", g: "CONTESTED" };
const COMMUNITY_OF: Record<StepKey, Community> = {
  a: "EXPERT_LITERATURE", b: "INSTITUTIONAL", c: "EXPERT_LITERATURE", d: "INSTITUTIONAL", e: "MARKET", f: "INSTITUTIONAL", g: "EXPERT_LITERATURE",
};

export type Step = {
  id: string; key: StepKey; name: string; seq: number;
  date: string; precision: "DAY" | "MONTH";
  fromAxis: Axis | null; toAxis: Axis; community: Community;
  reason: string; quote: string; title: string; kind: string; url: string; note: string;
  published: string | null;
};
export type Drug = {
  id: string; brand: string; name: string; maker: string; use: string; harm: string; nda: string; claim: string;
  steps: Step[];
  /** Found, but its document cannot prove a date. */
  undated: Step[];
  /** Looked for and not found. */
  missing: { name: string; note: string }[];
};

const NDA: Record<string, string> = { vioxx: "NDA 21-042", baycol: "NDA 20-740", rezulin: "NDA 20-720", meridia: "NDA 20-632", seldane: "NDA 18-949" };
// Written the way the site writes a reversed claim, so no headline says on its own that the drug is safe.
const CLAIM: Record<string, string> = {
  vioxx: "The claim that rofecoxib (Vioxx) was a safe and effective drug for arthritis pain was reversed when Merck withdrew it from the market on September 30, 2004.",
  baycol: "The claim that cerivastatin (Baycol) was a safe and effective drug for high cholesterol was reversed when Bayer stopped selling it on August 8, 2001.",
  rezulin: "The claim that troglitazone (Rezulin) was a safe and effective drug for type 2 diabetes was reversed when the FDA asked for its removal and the maker agreed on March 21, 2000.",
  meridia: "The claim that sibutramine (Meridia) was a safe and effective drug for weight loss was reversed when Abbott agreed to stop selling it on October 8, 2010.",
  seldane: "The claim that terfenadine (Seldane) was a safe and effective drug for allergies was reversed when the FDA made public on February 27, 1998 that all US sales had stopped.",
};
// Documents that came out on another day than the step they prove.
const PUBLISHED: Record<string, string | null> = {
  "vioxx-b": null, "baycol-b": "2001-05-11", "rezulin-b": "1997-09-03", "meridia-b": "1998-12-28", "seldane-b": "1997-01-14", "seldane-d": "1992-07-07",
};
// Steps that were found but whose document cannot prove a date. None at the moment.
const UNDATED = new Set<string>([]);
// Rezulin's first evidence is a company letter, so the company is the one that moved.
const COMMUNITY_FIX: Record<string, Community> = { "rezulin-c": "MARKET" };

const stop = (s: string) => (/[.!?]$/.test(s) ? s : s + ".");

export const DRUGS: Drug[] = raw.map((d) => {
  const steps: Step[] = [], undated: Step[] = [], missing: Drug["missing"] = [];
  // One chain per drug: each step starts from the status the drug had. A notice about a paper leaves that status alone.
  let status: Axis | null = null;
  const seen: Record<string, number> = {};
  for (const [k, date, what, quote, title, kind, url, note] of d.s as string[][]) {
    const key = k as StepKey;
    if (!date) {
      missing.push({ name: STEP_NAME[key], note: "None turned up in the PubMed records of the key papers. That does not prove there is none." });
      continue;
    }
    seen[k] = (seen[k] ?? 0) + 1;
    const id = `${d.id}-${k}${seen[k] > 1 ? seen[k] : ""}`;
    const community = COMMUNITY_FIX[id] ?? COMMUNITY_OF[key];
    const step: Step = {
      id, key, name: STEP_NAME[key], seq: 0, date, precision: date.length === 7 ? "MONTH" : "DAY",
      fromAxis: key === "g" ? AXIS_OF.g : status, toAxis: AXIS_OF[key], community,
      reason: stop(what), quote, title, kind, url, note,
      published: id in PUBLISHED ? PUBLISHED[id] : date,
    };
    if (UNDATED.has(id)) { step.published = null; undated.push(step); continue; }
    if (key !== "g") status = step.toAxis;
    step.seq = steps.length + 1;
    steps.push(step);
  }
  return { id: d.id, brand: d.brand, name: d.name, maker: d.maker, use: d.use, harm: d.harm, nda: NDA[d.id], claim: CLAIM[d.id], steps, undated, missing };
});

export const byId = (id: string) => DRUGS.find((d) => d.id === id) ?? null;
export const stepOf = (d: Drug, k: StepKey) => d.steps.find((s) => s.key === k)!;
export const ALL_STEPS = DRUGS.flatMap((d) => d.steps.map((s) => ({ d, s })));
export const COUNTS = {
  drugs: DRUGS.length,
  steps: ALL_STEPS.length,
  documents: ALL_STEPS.length + DRUGS.reduce((n, d) => n + d.undated.length, 0),
  missing: DRUGS.reduce((n, d) => n + d.missing.length, 0),
  undated: DRUGS.reduce((n, d) => n + d.undated.length, 0),
};

// ── Dates ──
export const utc = (s: string) => new Date((s.length === 7 ? s + "-01" : s) + "T00:00:00Z");
export const year = (s: string) => Number(s.slice(0, 4));
export const yearsBetween = (a: string, b: string) => (utc(b).getTime() - utc(a).getTime()) / (365.25 * 864e5);
export function span(a: string, b: string): string {
  const y = yearsBetween(a, b);
  if (y < 1.5) { const m = Math.round(y * 12); return `${m} month${m === 1 ? "" : "s"}`; }
  return y < 10 ? `${(Math.round(y * 10) / 10).toString()} years` : `${Math.round(y)} years`;
}
export function longDate(s: Step): string {
  return utc(s.date).toLocaleDateString("en-US", s.precision === "MONTH" ? { year: "numeric", month: "long", timeZone: "UTC" } : { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}
export const onMarket = (d: Drug) => yearsBetween(stepOf(d, "b").date, stepOf(d, "e").date);
export const onPaper = (d: Drug) => yearsBetween(stepOf(d, "b").date, stepOf(d, "f").date);
export const median = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)];

/** Status of the drug over time. A notice about a paper is not a status of the drug, so it stays out of the small curves. */
export const milestones = (d: Drug) => d.steps.filter((s) => s.key !== "g").map((s) => ({ year: year(s.date), axis: s.toAxis as string, reason: s.reason }));

// ── The claim page's record ──
const summary = (s: Step): StatusTransitionSummary => ({
  id: s.id, seq: s.seq, fromAxis: s.fromAxis, toAxis: s.toAxis, community: s.community,
  occurredAt: utc(s.date).toISOString(), datePrecision: s.precision, label: s.name,
});
export type DrugEdge = EdgeDetail & { step: Step };
const edge = (s: Step): DrugEdge => ({
  id: s.id, type: s.key === "a" || s.key === "b" ? "FOR" : "AGAINST", evidenceType: "EVIDENTIARY", createdAt: "2026-12-25T00:00:00Z",
  autoApproved: false, humanReviewed: false, ingestedBy: "trails.csv",
  source: { id: s.id, name: s.title, url: s.url, publishedAt: s.published ? utc(s.published).toISOString() : null, methodologyType: s.kind, externalId: null, politicalContext: null, legislativeVotes: [] },
  revisions: [], metaEdges: [], step: s,
});
export type DrugClaim = Omit<ClaimDetail, "edges"> & { edges: DrugEdge[] };
export function claimOf(d: Drug): DrugClaim {
  // One axis for the whole drug, so the status runs through every step in order.
  const chain: StatusTransitionSummary[] = [];
  let prev: string | null = null;
  for (const s of d.steps.filter((x) => x.key !== "g")) { chain.push({ ...summary(s), fromAxis: prev }); prev = s.toAxis; }
  return {
    id: d.id, text: d.claim, currentStatus: "REVERSED", epistemicAxis: "REVERSED", claimType: "HYBRID",
    claimEmergedAt: utc(d.steps[0].date).toISOString(), claimEmergedPrecision: d.steps[0].precision, createdAt: "2026-12-25T00:00:00Z",
    trajectorySlug: d.id, isEnactedLaw: false, duplicateOf: null, humanReviewed: false, epistemicStatus: null, ingestedBy: "trails.csv", verificationStatus: null,
    _count: { statusHistory: d.steps.length }, parent: null, children: [], thresholdEvents: [], topics: [],
    edges: [...d.steps, ...d.undated].map(edge),
    statusHistory: chain.reverse(),
  } as DrugClaim;
}
