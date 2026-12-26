// The path of a drug: what was held about it, by whom, from when to when. Everything here is counted from the rows.
import { DRUGS, STEP_NAME, stepOf, type Axis, type Drug, type StepKey } from "./data";
import { at, lasted } from "./dates";
export * from "./dates";

export const AXES: Axis[] = ["RECORDED", "SETTLED", "CONTESTED", "REVERSED"];
export const AXIS_WORD: Record<Axis, string> = { RECORDED: "Recorded", SETTLED: "Settled", CONTESTED: "Contested", REVERSED: "Reversed" };
export const KEYS = Object.keys(STEP_NAME) as StepKey[];
export const N = DRUGS.length;
/** The day of the draft. A lane without an end runs up to it. */
export const TODAY = "2026-12-26";
const NOW = at(TODAY);

// ── Words ──
/** For the middle of a sentence. "FDA approval" and "Federal Register notice" keep their capitals. */
export const lower = (s: string) => (/^[A-Z][a-z]/.test(s) && !/^(Federal Register|Parkinson)/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);
const WORDS = "no one two three four five six seven eight nine".split(" ");
export const num = (n: number) => WORDS[n] ?? String(n);
export const range = (a: number, b: number, step: number) => Array.from({ length: Math.floor((b - a) / step + 1e-9) + 1 }, (_, i) => a + i * step);
export const list = (v: string[]) => (v.length < 2 ? v.join("") : `${v.slice(0, -1).join(", ")} and ${v[v.length - 1]}`);

// ── One scale for every path ──
// Nearly everything happened after 1945. The years before are squeezed into a strip at the left, with the same scale.
export const OLD = 1830, TURN = 1945, STRIP = 0.055;
/** Where a day stands on the scale, from 0 to 1. */
export const pos = (y: number) => (y < TURN ? ((Math.max(OLD, y) - OLD) / (TURN - OLD)) * STRIP : STRIP + ((Math.min(NOW, y) - TURN) / (NOW - TURN)) * (1 - STRIP));
export const unpos = (p: number) => (p < STRIP ? OLD + (Math.max(0, p) / STRIP) * (TURN - OLD) : TURN + ((Math.min(1, p) - STRIP) / (1 - STRIP)) * (NOW - TURN));

// ── Four answers on any day ──
// "Is it approved?" has four answers, and they change on different days: what the published evidence says, what the label
// says, whether it is sold, and whether the approval stands. Each change is one step of the record, so any day can be read.
export type LaneKey = "evidence" | "label" | "market" | "approval";
export const LANES: { key: LaneKey; name: string }[] = [{ key: "evidence", name: "Evidence" }, { key: "label", name: "Label" }, { key: "market", name: "Market" }, { key: "approval", name: "Approval" }];
export const LANE_OF: Record<StepKey, LaneKey> = { a: "evidence", b: "approval", c: "evidence", d: "label", e: "market", f: "approval", g: "evidence" };
/** `open`: the document gives no exact end, so the stretch is striped. `thin`: before the approval. */
export type Span = { axis: Axis; from: number; to: number; word: string; open?: boolean; thin?: boolean };

type Marks = { a?: number; b: number; c?: number; d?: number; e: number; f?: number; back?: number; rest?: number; end: number; doubt?: number; sure: number };
const cache = new Map<string, Marks>();
/** The days of a drug as numbers. `end` closes the record, `sure` is the last day on which the sale is shown. */
export function marks(d: Drug): Marks {
  const old = cache.get(d.id);
  if (old) return old;
  const v = (k: StepKey) => { const s = stepOf(d, k); return s && at(s.date); };
  const b = v("b")!, c = v("c"), t = v("d"), e = v("e")!, f = v("f"), back = d.back ? at(d.back) : undefined, rest = d.rest ? at(d.rest) : undefined, doubts = [c, t].filter((x): x is number => x !== undefined && x <= e);
  const m: Marks = { a: v("a"), b, c, d: t, e, f, back, rest, end: f === undefined ? NOW : Math.max(e, f, rest ?? 0), doubt: doubts.length ? Math.min(...doubts) : undefined, sure: stepOf(d, "e")!.latest ? Math.max(b, ...[c, t, f].filter((x): x is number => x !== undefined && x < e)) : e };
  cache.set(d.id, m);
  return m;
}

/** On this day the approval had ended for some of the products and not, as far as was found, for the others. */
const partly = (d: Drug, day: number) => { const m = marks(d); return stepOf(d, "f")!.flags.has("partly") && !(m.rest !== undefined && day >= m.rest); };
/** Cuts a stretch where the proof of the sale stops, so the rest can be striped. */
const cut = (s: Span, day: number): Span[] => (day <= s.from ? [{ ...s, open: true }] : day >= s.to ? [s] : [{ ...s, to: day }, { ...s, from: day, open: true }]);
const real = (v: Span[]) => v.filter((s) => s.to - s.from > 1e-9);
/** Each lane keeps its answer until its next step. */
export function spans(d: Drug): Record<LaneKey, Span[]> {
  const m = marks(d), f = stepOf(d, "f"), start = m.a ?? m.b;
  const lane = (from: number, turn: number | undefined, before: [Axis, string], after: [Axis, string], none = before[1]): Span[] => (turn === undefined ? real([{ axis: before[0], word: none, from, to: m.end }])
    : real([{ axis: before[0], word: before[1], from, to: turn }, { axis: after[0], word: after[1], from: Math.max(from, turn), to: m.end }]));
  const market = real([...cut({ axis: "SETTLED", word: "on sale", from: m.b, to: m.e }, m.sure), { axis: "REVERSED", word: "pulled", from: m.e, to: m.back ?? m.end }, ...(m.back ? [{ axis: "CONTESTED" as Axis, word: "back for some", from: m.back, to: m.end, open: true }] : [])]);
  return {
    evidence: lane(Math.min(start, m.c ?? start), m.c, ["RECORDED", "no harm reported"], ["CONTESTED", "harm published"], "no report found"),
    label: lane(m.b, m.d, ["SETTLED", "no warning"], ["CONTESTED", "warns"], "no warning found"),
    market,
    approval: f ? real([{ axis: "SETTLED", word: "approved", from: m.b, to: m.f! }, { axis: "REVERSED", word: partly(d, m.f!) ? "partly ended" : "ended", from: m.f!, to: m.rest ?? m.end }, ...(m.rest ? [{ axis: "REVERSED" as Axis, word: "ended", from: m.rest, to: m.end }] : [])]) : real([{ axis: "SETTLED", word: "approved", from: m.b, to: m.e }, { axis: "SETTLED", word: "no end found", from: m.e, to: m.end, open: true }]),
  };
}
/** The whole path in one line: before the approval, on sale without and with a doubt, then gone and still approved. */
export function line(d: Drug): Span[] {
  const m = marks(d), a = Math.min(m.a ?? m.b, m.c ?? m.b), doubt = m.doubt ?? Infinity, v: Span[] = [], loose = stepOf(d, "b")!.latest;
  if (a < m.b) v.push({ axis: "RECORDED", word: "", from: a, to: Math.min(m.b, doubt), thin: true, open: loose }, { axis: "CONTESTED", word: "", from: Math.min(m.b, doubt), to: m.b, thin: true, open: loose });
  v.push(...cut({ axis: "SETTLED", word: "", from: m.b, to: Math.min(m.e, Math.max(m.b, doubt)) }, m.sure), ...cut({ axis: "CONTESTED", word: "", from: Math.min(m.e, Math.max(m.b, doubt)), to: m.e }, m.sure));
  if (m.f === undefined) v.push({ axis: "REVERSED", word: "", from: m.e, to: m.end, open: true });
  else if (m.f > m.e) v.push({ axis: "REVERSED", word: "", from: m.e, to: m.back ?? m.f }, ...(m.back ? [{ axis: "CONTESTED" as Axis, word: "", from: m.back, to: m.f, open: true }] : []));
  return real(v);
}

export type Answer = { axis: Axis; word: string } | null;
/** The four answers on one day, given as a year with a fraction. Nothing is said before a lane begins. */
export function answers(d: Drug, day: number): Record<LaneKey, Answer> {
  const m = marks(d), y = day + 1e-9, start = Math.min(m.a ?? m.b, m.c ?? Infinity), by = (v: number | undefined) => v !== undefined && y >= v, say = (axis: Axis, word: string): Answer => ({ axis, word });
  return {
    evidence: y < start ? null : by(m.c) ? say("CONTESTED", "harm published") : say("RECORDED", m.c === undefined ? "no report found" : "no harm reported"),
    label: y < m.b ? null : by(m.d) ? say("CONTESTED", "warns") : say("SETTLED", m.d === undefined ? "no warning found" : "no warning"),
    market: y < m.b ? null : y < m.e ? say("SETTLED", "on sale") : by(m.back) && y < m.end ? say("CONTESTED", "back for some") : say("REVERSED", "pulled"),
    approval: y < m.b ? null : by(m.f) ? say("REVERSED", partly(d, y) ? "partly ended" : "ended") : m.f === undefined && y >= m.e ? say("SETTLED", "no end found") : say("SETTLED", "approved"),
  };
}

// ── Where a drug stood on a day ──
export type Situation = "evidence" | "warned" | "loose" | "back" | "calm" | "pulled" | "noend" | "partly" | "before" | "ended";
/** In the order in which a day is told: the disputed ones first. The words follow the number of drugs. */
export const SITUATIONS: { key: Situation; text: string; axis: Axis | null }[] = [
  { key: "evidence", text: "on sale with the harm published and no warning on record", axis: "CONTESTED" },
  { key: "warned", text: "on sale with a warning on the label", axis: "CONTESTED" },
  { key: "back", text: "back on sale for some patients", axis: "CONTESTED" },
  { key: "calm", text: "on sale, with no doubt on record", axis: "SETTLED" },
  { key: "loose", text: "on sale or already gone, because nobody announced the end", axis: "CONTESTED" },
  { key: "pulled", text: "off the market and still approved", axis: "REVERSED" },
  { key: "noend", text: "off the market, with no end of the approval found", axis: "REVERSED" },
  { key: "partly", text: "off the market, with the approval ended for some of the products", axis: null },
  { key: "before", text: "not approved yet, as far as the record shows", axis: null },
  { key: "ended", text: "off the market and no longer approved", axis: null },
];
export function situation(d: Drug, day: number): Situation {
  const m = marks(d), y = day + 1e-9;
  if (y >= m.e) return m.back !== undefined && y >= m.back && y < m.end ? "back" : m.f === undefined ? "noend" : y < m.f ? "pulled" : partly(d, y) ? "partly" : "ended";
  if (y < m.b) return "before";
  if (y >= m.sure) return "loose";
  return m.d !== undefined && y >= m.d ? "warned" : m.c !== undefined && y >= m.c ? "evidence" : "calm";
}
export const SOLD: Situation[] = ["evidence", "warned", "back", "calm", "loose"], GONE: Situation[] = ["pulled", "noend"];
export const tally = (day: number) => { const n = Object.fromEntries(SITUATIONS.map((s) => [s.key, 0])) as Record<Situation, number>; for (const d of DRUGS) n[situation(d, day)]++; return n; };
/** The drugs in each situation on one day, without the empty ones. */
export const told = (day: number) => SITUATIONS.map((s) => ({ ...s, drugs: DRUGS.filter((d) => situation(d, day) === s.key).sort((a, b) => a.brand.localeCompare(b.brand)) })).filter((s) => s.drugs.length > 0);
const ONE: Record<Situation, string> = { evidence: "was on sale with the harm published and no warning on record.", warned: "was on sale with a warning on the label.", back: "was back on sale for some patients.", calm: "was on sale, with no doubt on record.", loose: "was on sale or already gone. Nobody announced the end of its sale.", pulled: "was off the market and still approved.", noend: "was off the market. No end of its approval was found.", partly: "was off the market, and its approval had ended for some of the products.", before: "was not approved yet, as far as the record shows.", ended: "was off the market and no longer approved." };
export const sayOne = (d: Drug, now: Situation) => `${d.brand} ${ONE[now]}`;
/** The same without the name: "On sale with a warning on the label." */
export const sayDay = (now: Situation) => ONE[now].replace(/^was ./, (v) => v.slice(4).toUpperCase());
/** All dated steps in the order in which they happened. */
export const EVENTS = DRUGS.flatMap((d) => d.steps.map((s) => ({ d, s }))).sort((p, q) => at(p.s.date) - at(q.s.date) || p.d.id.localeCompare(q.d.id));

// ── How long things lasted ──
/** Two steps and what can be said about the time between them: exact, or only a limit, because one of the two is a latest day. */
export type Wait = { d: Drug; from: string; to: string; y: number; exact: boolean; text: string };
export function wait(d: Drug, a: StepKey, b: StepKey): Wait | null {
  const p = stepOf(d, a), q = stepOf(d, b);
  if (!p || !q) return null;
  const y = at(q.date) - at(p.date), exact = !p.latest && !q.latest, how = p.latest && q.latest ? "" : p.latest ? "at least " : q.latest ? "at most " : "";
  return { d, from: p.date, to: q.date, y, exact, text: p.latest && q.latest ? "not known" : how + lasted(p.date, q.date) };
}
/** Years on sale in doubt, as far as the sale is shown. */
export const doubted = (d: Drug) => { const m = marks(d); return m.doubt === undefined ? 0 : m.sure - Math.max(m.b, m.doubt); };
/** The step that first put the drug in question: published evidence of the harm, or a label that names it. */
export const firstDoubt = (d: Drug) => d.steps.find((s) => s.key === "c" || s.key === "d");
export const waits = (a: StepKey, b: StepKey) => DRUGS.flatMap((d) => wait(d, a, b) ?? []);
