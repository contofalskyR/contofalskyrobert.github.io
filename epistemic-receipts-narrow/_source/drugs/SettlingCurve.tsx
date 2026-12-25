// The Settling Curve explorer of Epistemic Receipts (app/settling-curve/SettlingCurve.tsx) with the five trails in it.
// Kept: layout, colors, sidebar, chart, key receipt, transition log. Changed: the data is on the page, a step's exact
// words are shown, and a second bracket marks the years between removal and the formal end of approval.
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import SettlingCurveMini from "@/app/components/SettlingCurveMini";
import { AXIS_COLOR } from "@/lib/status";
import { EpistemicLegend } from "@/components/EpistemicLegend";
import { EmptyState } from "@/components/DataState";
import { receiptHref } from "@/lib/receipts";
import { COMMUNITY_LABEL, COUNTS, DRUGS, byId, milestones, onMarket, onPaper, span, stepOf, year, type Axis, type Community, type Drug, type Step } from "./data";

const C = { bg: "#0a0a0a", panel: "#10101c", panelEdge: "#23233a", ink: "#e9e9f2", mut: "#8b8ba3", faint: "#6d6d88", brand: "#d4a853", green: "#22c55e", red: "#ef4444", amber: "#f59e0b" };
const STATUS: Record<Axis, { c: string; label: string }> = {
  RECORDED: { c: AXIS_COLOR.RECORDED, label: "Recorded" },
  SETTLED: { c: AXIS_COLOR.SETTLED, label: "Settled" },
  CONTESTED: { c: AXIS_COLOR.CONTESTED, label: "Contested" },
  REVERSED: { c: AXIS_COLOR.REVERSED, label: "Reversed" },
};
const COMMUNITY_ORDER: Community[] = ["EXPERT_LITERATURE", "INSTITUTIONAL", "MARKET"];
const MONO = "ui-monospace, monospace";
const REDUCED_MOTION_CSS = "@media (prefers-reduced-motion: reduce){.sc-anim{transition:none !important}}";

type Sort = "approved" | "market" | "paper";
const SORTS: { key: Sort; label: string }[] = [
  { key: "approved", label: "Date approved" },
  { key: "market", label: "Years on market" },
  { key: "paper", label: "Years after removal" },
];
const truncate = (s: string, n: number) => (s.length <= n ? s : s.slice(0, n).trimEnd() + "…");
const paperGap = (d: Drug) => onPaper(d) - onMarket(d);
const SORT_FN: Record<Sort, (a: Drug, b: Drug) => number> = {
  approved: (a, b) => stepOf(a, "b").date.localeCompare(stepOf(b, "b").date),
  market: (a, b) => onMarket(b) - onMarket(a),
  paper: (a, b) => paperGap(b) - paperGap(a),
};

function frac(d: string) {
  const [y, m, day] = d.split("-").map(Number);
  return y + (m ? (m - 1) / 12 : 0) + (day ? (day - 1) / 365 : 0);
}
const years = (d: Drug) => [year(d.steps[0].date), year(d.steps[d.steps.length - 1].date)] as const;
const matches = (d: Drug, q: string) => {
  const t = q.trim().toLowerCase();
  return !t || [d.claim, d.maker, d.harm, ...d.steps.map((s) => s.reason + " " + s.title)].join(" ").toLowerCase().includes(t);
};

function Quote({ s, size = 13 }: { s: Step; size?: number }) {
  if (!s.quote) return null;
  return (
    <p className="mb-3 pl-3" style={{ fontSize: size, color: C.mut, lineHeight: 1.55, borderLeft: `2px solid ${C.panelEdge}` }}>
      &ldquo;{s.quote}&rdquo;
    </p>
  );
}
function Provenance({ s }: { s: Step }) {
  return (
    <div className="flex items-center gap-3 mt-3">
      <span className="font-mono px-1.5 py-px rounded" title="An AI model filled in this row. No person has signed it off yet."
        style={{ fontSize: 10, color: C.faint, border: `1px solid ${C.panelEdge}`, letterSpacing: "0.05em", cursor: "help" }}>
        not signed off
      </span>
      <Link href={receiptHref(s.id)} className="font-mono" style={{ fontSize: 10, color: C.faint, letterSpacing: "0.05em" }}>permalink →</Link>
    </div>
  );
}

/** On a phone the chart is drawn narrow, with each lane's name above its line, so nothing scrolls sideways. */
function useNarrow() {
  const [n, setN] = useState(() => window.matchMedia("(max-width: 640px)").matches);
  useEffect(() => { const m = window.matchMedia("(max-width: 640px)"), f = () => setN(m.matches); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, []);
  return n;
}

function Chart({ d, selected, onSelect }: { d: Drug; selected: string | null; onSelect: (id: string) => void }) {
  const approval = stepOf(d, "b"), removal = stepOf(d, "e"), end = stepOf(d, "f");
  const lanes = COMMUNITY_ORDER.filter((c) => d.steps.some((s) => s.community === c));
  const all = d.steps.map((s) => frac(s.date));
  const minY = Math.floor(Math.min(...all) - 2), maxY = Math.ceil(Math.max(...all) + 2);
  const narrow = useNarrow();
  const W = narrow ? 420 : 920, padL = narrow ? 14 : 132, padR = narrow ? 16 : 36, padTop = 96, laneH = narrow ? 66 : 54, axisH = 46;
  const H = padTop + lanes.length * laneH + axisH;
  const x = (v: number) => padL + ((v - minY) / (maxY - minY)) * (W - padL - padR);
  const laneY = (i: number) => padTop + i * laneH + laneH / 2;
  const range = maxY - minY, step = range > 22 || narrow ? 5 : 2;
  const ticks: number[] = [];
  for (let t = Math.ceil(minY / step) * step; t <= maxY; t += step) ticks.push(t);

  const bracket = (from: Step, to: Step, color: string, label: string, small: boolean) => {
    const xa = x(frac(from.date)), xb = x(frac(to.date)), by = padTop - 44;
    return (
      <g key={label}>
        <line x1={xa} x2={xb} y1={by} y2={by} stroke={color} strokeWidth={1.5} />
        <line x1={xa} x2={xa} y1={by} y2={by + 8} stroke={color} strokeWidth={1.5} />
        <line x1={xb} x2={xb} y1={by} y2={by + 8} stroke={color} strokeWidth={1.5} />
        <text x={small ? (flip ? W - 8 : xb + 8) : (xa + xb) / 2} y={small ? (flip ? by - 24 : by + 5) : by - 8} textAnchor={small ? (flip ? "end" : "start") : "middle"} fontFamily={MONO} fontSize={small ? 13 : 20} fontWeight="700" fill={color}>{label}</text>
      </g>
    );
  };
  const shortGap = x(frac(end.date)) - x(frac(removal.date)) < 90;
  const flip = shortGap && x(frac(end.date)) > W - 110;

  return (
    <div className="rounded-lg p-2 mb-5" style={{ background: C.panel, border: `1px solid ${C.panelEdge}` }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", height: "auto" }} role="img" aria-label={`Settling curve for ${d.brand}: ${d.steps.map((s) => `${s.name} ${s.date}`).join(", ")}`}>
        {[approval, removal, end].map((s) => (
          <line key={s.id} x1={x(frac(s.date))} x2={x(frac(s.date))} y1={padTop - 14} y2={H - axisH} stroke={C.brand} strokeOpacity={0.22} strokeDasharray="3 4" />
        ))}
        {bracket(approval, removal, C.brand, span(approval.date, removal.date), false)}
        {bracket(removal, end, C.red, span(removal.date, end.date), shortGap)}
        {lanes.map((com, i) => {
          const y = laneY(i), rows = d.steps.filter((s) => s.community === com);
          return (
            <g key={com}>
              <line x1={padL} x2={W - padR} y1={y} y2={y} stroke={C.panelEdge} strokeWidth={1} />
              <text x={14} y={y - (narrow ? 17 : 5)} fontFamily={MONO} fontSize={11.5} fill={C.ink} fontWeight="600">{COMMUNITY_LABEL[com]}</text>
              {!narrow && <text x={14} y={y + 11} fontFamily={MONO} fontSize={9.5} fill={C.faint}>{rows.length} {rows.length === 1 ? "marker" : "markers"}</text>}
              {rows.map((r, k) => (
                <line key={r.id} x1={x(frac(r.date))} x2={k < rows.length - 1 ? x(frac(rows[k + 1].date)) : W - padR} y1={y} y2={y} stroke={STATUS[r.toAxis].c} strokeWidth={3} strokeOpacity={0.85} />
              ))}
              {rows.map((r, k) => {
                const cx = x(frac(r.date)), prev = k > 0 ? x(frac(rows[k - 1].date)) : -99, next = k < rows.length - 1 ? x(frac(rows[k + 1].date)) : W + 99;
                // Two steps weeks apart land on one spot: the later one sits just above, so both can be tapped.
                const cy = cx - prev < 12 ? y - 14 : y, hit = Math.min(cx - prev, next - cx) < 28 ? 8 : 14;
                return (
                  <g key={r.id} style={{ cursor: "pointer" }} tabIndex={0} role="button" aria-label={`${r.name}: ${STATUS[r.toAxis].label} (${r.date})`}
                    onClick={() => onSelect(r.id)} onKeyDown={(e) => e.key === "Enter" && onSelect(r.id)}>
                    {selected === r.id && <circle cx={cx} cy={cy} r={11} fill="none" stroke={C.brand} strokeWidth={2} />}
                    <circle cx={cx} cy={cy} r={hit} fill="transparent" />
                    <circle cx={cx} cy={cy} r={7} fill={STATUS[r.toAxis].c} stroke={C.bg} strokeWidth={2} />
                    {cx - prev > 26 && <text x={cx} y={y + 26} textAnchor="middle" fontFamily={MONO} fontSize={10} fill={C.mut}>{year(r.date)}</text>}
                    <title>{`${r.name}, ${r.date}`}</title>
                  </g>
                );
              })}
            </g>
          );
        })}
        {ticks.map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={H - axisH} y2={H - axisH + 5} stroke={C.faint} />
            <text x={x(t)} y={H - axisH + 20} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={C.faint}>{t}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}

function KeyReceipt({ d, selected }: { d: Drug; selected: string | null }) {
  const [open, setOpen] = useState(true);
  const s = d.steps.find((x) => x.id === selected) ?? stepOf(d, "e");
  return (
    <div className="rounded-lg overflow-hidden" style={{ background: C.panel, border: `1px solid ${C.panelEdge}` }}>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="w-full flex items-center justify-between px-5 py-3 text-left">
        <div className="flex items-center gap-x-3 gap-y-1 flex-wrap">
          <span className="font-mono tracking-widest" style={{ fontSize: 10, color: C.faint }}>{selected ? "SELECTED RECEIPT" : "KEY RECEIPT"} · {COMMUNITY_LABEL[s.community]}</span>
          <span className="font-mono shrink-0 px-2 py-0.5 rounded" style={{ fontSize: 10, color: STATUS[s.toAxis].c, border: `1px solid ${STATUS[s.toAxis].c}55` }}>{STATUS[s.toAxis].label}</span>
          <span className="font-mono" style={{ fontSize: 11, color: C.mut }}>{s.date}</span>
          <span className="font-mono" style={{ fontSize: 11, color: C.mut }}>{s.name}</span>
        </div>
        <span className="font-mono ml-3 shrink-0" style={{ fontSize: 10, color: C.faint }}>{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div className="px-5 pb-5 border-t" style={{ borderColor: C.panelEdge }}>
          <p className="mt-3 mb-3" style={{ fontSize: 14, color: C.ink }}>{s.reason}</p>
          <Quote s={s} />
          <a href={s.url} style={{ fontSize: 13, color: C.brand }}>{s.title}</a>
          <span style={{ fontSize: 12, color: C.faint }}> · {s.kind}</span>
          {s.note && <p className="mt-2" style={{ fontSize: 12, color: C.faint, lineHeight: 1.55 }}>{s.note}</p>}
          <Provenance s={s} />
          <p className="mt-4" style={{ fontSize: 12, color: C.faint }}>Each point is a dated source — the receipt for when a community changed its mind. Tap any marker.</p>
        </div>
      )}
    </div>
  );
}

function link(a: Step, b: Step): { label: string; color: string } {
  if (b.key === "g") return { label: "PAPER FLAGGED", color: C.amber };
  if (b.toAxis === "REVERSED") return { label: b.key === "f" ? "MADE FORMAL" : "OVERTURNED", color: C.red };
  if (b.toAxis === "CONTESTED") return { label: "CONTESTED", color: C.amber };
  return { label: "RATIFIED", color: C.green };
}

function TransitionLog({ d }: { d: Drug }) {
  const [open, setOpen] = useState(true);
  const rest = [...d.undated.map((s) => ({ name: s.name, tag: "NOT DATED YET", text: s.reason, note: s.note, title: s.title, url: s.url })), ...d.missing.map((m) => ({ name: m.name, tag: "NOT FOUND", text: "", note: m.note, title: "", url: "" }))];
  return (
    <div className="mt-5 rounded-lg overflow-hidden" style={{ background: C.panel, border: `1px solid ${C.panelEdge}` }}>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="w-full flex items-center justify-between px-5 py-3">
        <span className="font-mono tracking-widest" style={{ fontSize: 10, color: C.faint, letterSpacing: "0.08em" }}>TRANSITION LOG · {d.steps.length} EVENTS</span>
        <span className="font-mono" style={{ fontSize: 10, color: C.faint }}>{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div className="border-t" style={{ borderColor: C.panelEdge }}>
          {d.steps.map((s, i) => {
            const next = d.steps[i + 1], isLast = !next && rest.length === 0, l = next ? link(s, next) : null;
            return (
              <div key={s.id}>
                <div className="px-5 py-4 flex gap-4" style={{ borderBottom: isLast ? "none" : `1px solid ${C.panelEdge}33` }}>
                  <div className="flex flex-col items-center" style={{ width: 24, flexShrink: 0, paddingTop: 2 }}>
                    <div style={{ width: 9, height: 9, borderRadius: 9, background: STATUS[s.toAxis].c, border: `2px solid ${C.bg}`, flexShrink: 0 }} />
                    {!isLast && <div style={{ width: 1, flex: 1, background: C.panelEdge, marginTop: 4, minHeight: 28 }} />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <span className="font-mono px-1.5 py-0.5 rounded" style={{ fontSize: 9, color: STATUS[s.toAxis].c, border: `1px solid ${STATUS[s.toAxis].c}55`, letterSpacing: "0.05em" }}>
                        {s.fromAxis && s.fromAxis !== s.toAxis ? `${s.fromAxis} → ${s.toAxis}` : s.toAxis}
                      </span>
                      <span className="font-mono" style={{ fontSize: 10, color: C.mut }}>{COMMUNITY_LABEL[s.community]}</span>
                      <span className="font-mono" style={{ fontSize: 10, color: C.faint }}>{s.date}</span>
                      <span className="font-mono" style={{ fontSize: 10, color: C.faint }}>{s.name}</span>
                    </div>
                    <p style={{ fontSize: 13, color: C.ink, lineHeight: 1.55, marginBottom: 6 }}>{s.reason}</p>
                    <Quote s={s} size={12.5} />
                    <a href={s.url} style={{ fontSize: 11.5, color: C.brand, textDecoration: "underline" }}>{s.title}</a>
                    <Provenance s={s} />
                  </div>
                </div>
                {next && l && (
                  <div className="flex items-center gap-3 px-5 py-1.5" style={{ background: `${C.panelEdge}18` }}>
                    <div style={{ width: 24, flexShrink: 0 }} />
                    <span className="font-mono" style={{ fontSize: 9, color: l.color, letterSpacing: "0.08em" }}>↓ {l.label}</span>
                    <span className="font-mono" style={{ fontSize: 9, color: C.faint }}>{s.date === next.date ? "the same day" : `${span(s.date, next.date)} later`}</span>
                  </div>
                )}
              </div>
            );
          })}
          {rest.map((r, i) => (
            <div key={r.name} className="px-5 py-4 flex gap-4" style={{ borderTop: `1px solid ${C.panelEdge}66` }}>
              <div className="flex flex-col items-center" style={{ width: 24, flexShrink: 0, paddingTop: 2 }}>
                <div style={{ width: 9, height: 9, borderRadius: 9, border: `1.5px solid ${C.faint}` }} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <span className="font-mono px-1.5 py-0.5 rounded" style={{ fontSize: 9, color: C.mut, border: `1px dashed ${C.faint}`, letterSpacing: "0.05em" }}>{r.tag}</span>
                  <span className="font-mono" style={{ fontSize: 10, color: C.mut }}>{r.name}</span>
                </div>
                {r.text && <p style={{ fontSize: 13, color: C.ink, lineHeight: 1.55, marginBottom: 6 }}>{r.text}</p>}
                {r.url && <a href={r.url} style={{ fontSize: 11.5, color: C.brand, textDecoration: "underline" }}>{r.title}</a>}
                <p className={r.url ? "mt-1.5" : ""} style={{ fontSize: 12, color: C.faint, lineHeight: 1.55 }}>{r.note}</p>
              </div>
              <span hidden>{i}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function SettlingCurve({ activeId }: { activeId: string | null }) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("approved");
  const [selected, setSelected] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const landing = activeId === null;
  const active = activeId ? byId(activeId) : null;
  useEffect(() => { setSelected(null); setDrawerOpen(false); }, [activeId]);
  const list = useMemo(() => DRUGS.filter((d) => matches(d, query)).sort(SORT_FN[sort]), [query, sort]);

  const chip = (on: boolean) => ({
    fontSize: 10, letterSpacing: "0.05em", textTransform: "uppercase" as const,
    background: on ? `${C.brand}22` : "transparent", border: `1px solid ${on ? C.brand : C.panelEdge}`, color: on ? C.brand : C.mut,
  });
  const sortChips = SORTS.map((s) => (
    <button key={s.key} type="button" aria-pressed={sort === s.key} onClick={() => setSort(s.key)} className="font-mono rounded-full px-2.5 py-1" style={chip(sort === s.key)}>{s.label}</button>
  ));

  function sidebar() {
    const groups = [...new Set(list.map((d) => `Approved in the ${Math.floor(year(stepOf(d, "b").date) / 10) * 10}s`))];
    return (
      <div className="flex flex-col h-full">
        <div className="px-4 pt-4 pb-3 border-b" style={{ background: C.panel, borderColor: C.panelEdge }}>
          <div className="flex items-center justify-between mb-3">
            <div className="font-mono tracking-widest" style={{ fontSize: 11, color: C.brand, textTransform: "uppercase" }}>Drug Receipts</div>
            <button type="button" onClick={() => setDrawerOpen(false)} className="md:hidden rounded px-2 py-1" style={{ fontSize: 14, color: C.mut, border: `1px solid ${C.panelEdge}` }} aria-label="Close trajectory list">✕</button>
          </div>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search trajectories…" aria-label="Search trajectories" className="w-full px-3 py-2 mb-2 rounded outline-none" style={{ background: C.bg, border: `1px solid ${C.panelEdge}`, color: C.ink, fontSize: 13 }} />
          <div className="mb-3"><span className="font-mono" style={{ fontSize: 9.5, color: C.faint, letterSpacing: "0.05em", textTransform: "uppercase" }}>{list.length} trajectories · {COUNTS.steps} dated steps</span></div>
          <div className="border-t" style={{ borderColor: C.panelEdge }}>
            <div className="py-2 font-mono" style={{ fontSize: 10, color: C.faint, letterSpacing: "0.07em", textTransform: "uppercase" }}>Sort</div>
            <div className="flex flex-wrap gap-1.5 pb-2">{sortChips}</div>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-2 py-3" style={{ background: C.bg, overscrollBehavior: "contain" }}>
          {list.length === 0 && <EmptyState title="No trajectories match this search." className="mx-1" />}
          {(sort === "approved" ? groups : [SORTS.find((s) => s.key === sort)!.label]).map((g) => {
            const items = sort === "approved" ? list.filter((d) => g.includes(String(Math.floor(year(stepOf(d, "b").date) / 10) * 10))) : list;
            return items.length === 0 ? null : (
              <section key={g} className="mb-4">
                <header className="font-mono px-2 mb-1 flex items-center justify-between" style={{ fontSize: 10, color: C.mut, letterSpacing: "0.08em", textTransform: "uppercase" }}><span>{g}</span><span style={{ color: C.faint }}>{items.length}</span></header>
                <ul className="space-y-1">
                  {items.map((d) => {
                    const on = d.id === activeId, [y0, y1] = years(d);
                    return (
                      <li key={d.id}>
                        <Link href={`/settling-curve?t=${d.id}`} className="sc-anim w-full text-left px-3 py-2 transition-colors flex items-start gap-2.5" aria-current={on ? "page" : undefined}
                          style={{ background: on ? `${C.brand}14` : "transparent", borderLeft: `3px solid ${on ? C.brand : "transparent"}`, borderRadius: 4 }}>
                          <span aria-hidden className="shrink-0 mt-1" style={{ width: 8, height: 8, borderRadius: 8, background: C.red, boxShadow: `0 0 0 2px ${C.bg}` }} />
                          <span className="flex-1 min-w-0">
                            <span className="block leading-snug" style={{ fontSize: 12.5, color: on ? C.ink : C.mut }}>{truncate(d.claim, 110)}</span>
                            <span className="font-mono flex items-center gap-2 mt-1" style={{ fontSize: 10, color: C.faint }}>
                              <span className="px-1.5 py-px rounded" style={{ background: `${C.panelEdge}66`, color: C.mut }}>{d.steps.length} ↻</span>
                              <span>{y0}–{y1}</span>
                              <span style={{ color: C.red }}>↩ reversed</span>
                            </span>
                            <span className="block mt-1.5"><SettlingCurveMini milestones={milestones(d)} animate={false} ariaLabel={`Settling-curve preview for: ${d.claim}`} /></span>
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
          {list.length > 0 && <div className="px-3 py-4 text-center font-mono" style={{ color: C.faint, fontSize: 10, letterSpacing: "0.06em" }}>{list.length} RECEIPTS</div>}
        </div>
      </div>
    );
  }

  function landingPage() {
    return (
      <div>
        <header className="mb-6">
          <h1 className="font-semibold tracking-tight" style={{ fontSize: 28, lineHeight: 1.15 }}>Settling curves</h1>
          <p className="mt-2" style={{ fontSize: 14, color: C.mut, lineHeight: 1.6, maxWidth: 760 }}>
            Trace how confidence in a drug builds — and unravels — across expert literature, institutions, and markets. Every curve is receipt-by-receipt: each point is a dated, sourced transition. Open one to audit it.
          </p>
          <p className="font-mono mt-2" style={{ fontSize: 11, color: C.faint, letterSpacing: "0.05em" }}>{list.length} DRUG TRAJECTORIES · {COUNTS.steps} DATED STEPS</p>
          <div className="mt-3"><EpistemicLegend label="Axis key:" /></div>
        </header>
        <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-2">
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search trajectories…" aria-label="Search trajectories" className="px-3 py-1.5 rounded outline-none" style={{ background: C.panel, border: `1px solid ${C.panelEdge}`, color: C.ink, fontSize: 13, minWidth: 220 }} />
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Sort">{sortChips}</div>
        </div>
        {list.length === 0 && <EmptyState className="mb-6" title="No trajectories match this search." action={{ label: "Clear search", onClick: () => setQuery("") }} />}
        <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((d) => {
            const [y0, y1] = years(d);
            return (
              <Link key={d.id} href={`/settling-curve?t=${d.id}`} className="block text-left rounded-lg sc-anim group"
                style={{ background: C.panel, border: `1px solid ${C.panelEdge}`, padding: "14px 16px", transition: "border-color 0.15s" }}
                onMouseEnter={(e) => { e.currentTarget.style.borderColor = C.brand + "66"; }} onMouseLeave={(e) => { e.currentTarget.style.borderColor = C.panelEdge; }}>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="font-mono" style={{ fontSize: 10, color: C.faint }}>{y0} → {y1}</span>
                  <span className="font-mono" style={{ fontSize: 10, color: C.red }}>↩ reversed</span>
                </div>
                <p className="leading-snug mb-3" style={{ fontSize: 13, color: C.ink, minHeight: 51 }}>{truncate(d.claim, 120)}</p>
                <SettlingCurveMini milestones={milestones(d)} animate={false} ariaLabel={`Settling curve: ${d.claim}`} />
                <div className="mt-2 flex items-center justify-between">
                  <span className="font-mono" style={{ fontSize: 10, color: C.faint }}>{d.steps.length} transitions · {d.maker.split(",")[0]}</span>
                  <span className="font-mono opacity-0 group-hover:opacity-100 sc-anim" style={{ fontSize: 11, color: C.brand, transition: "opacity 0.15s" }}>trace it →</span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    );
  }

  function detail(d: Drug) {
    const approval = stepOf(d, "b"), removal = stepOf(d, "e"), end = stepOf(d, "f"), [y0, y1] = years(d);
    const card = (title: string, a: Step, b: Step, color: string) => (
      <div className="rounded-lg px-4 py-3" style={{ background: `${color}0f`, border: `1px solid ${color}`, minWidth: 168 }}>
        <div className="font-mono tracking-widest mb-1" style={{ fontSize: 9, color, textTransform: "uppercase" }}>{title}</div>
        <div className="font-mono font-semibold" style={{ fontSize: 22, color, lineHeight: 1.1 }}>{span(a.date, b.date)}</div>
        <div className="font-mono mt-1" style={{ fontSize: 10.5, color: C.faint }}>{year(a.date)} → {year(b.date)}</div>
      </div>
    );
    return (
      <>
        <Link href="/settling-curve" className="inline-block font-mono mb-3 rounded px-2.5 py-1" style={{ fontSize: 11, color: C.mut, border: `1px solid ${C.panelEdge}`, letterSpacing: "0.05em" }}>← ALL CURVES</Link>
        <div className="flex items-start justify-between gap-4 mb-5 flex-wrap">
          <div className="flex-1 min-w-0" style={{ minWidth: 260 }}>
            <h1 className="font-semibold tracking-tight mb-1.5" style={{ fontSize: "clamp(20px, 1.4vw + 14px, 26px)", lineHeight: 1.2 }}>{d.claim}</h1>
            <p className="font-mono" style={{ fontSize: 12, color: C.mut, letterSpacing: "0.04em" }}>{d.steps.length} TRANSITIONS · {y0} → {y1}<span style={{ color: C.faint }}> · {d.maker}</span></p>
            <p className="mt-1.5" style={{ fontSize: 13, color: C.mut }}>The harm on FDA&apos;s list: {d.harm.charAt(0).toLowerCase() + d.harm.slice(1)}. <Link href={`/claims/${d.id}`} style={{ color: C.brand }}>Open receipt →</Link></p>
          </div>
          <div className="flex gap-3 flex-wrap">
            {card("Key interval", approval, removal, C.brand)}
            {card("Still approved after", removal, end, C.red)}
          </div>
        </div>
        <Chart d={d} selected={selected} onSelect={setSelected} />
        <div className="flex flex-wrap gap-x-5 gap-y-2 mb-5">
          {[...new Set(d.steps.map((s) => s.toAxis))].map((a) => (
            <div key={a} className="flex items-center gap-2">
              <span style={{ width: 10, height: 10, borderRadius: 9, background: STATUS[a].c, display: "inline-block" }} />
              <span className="font-mono" style={{ fontSize: 11, color: C.mut }}>{STATUS[a].label}</span>
            </div>
          ))}
        </div>
        <KeyReceipt d={d} selected={selected} />
        <TransitionLog d={d} />
      </>
    );
  }

  return (
    <div style={{ background: C.bg, color: C.ink, marginLeft: "-1.5rem", marginRight: "-1.5rem", marginTop: "-2rem", marginBottom: "-2rem" }} className="w-auto">
      <style>{REDUCED_MOTION_CSS}</style>
      <div className="flex" style={{ minHeight: "calc(100vh - 140px)" }}>
        {!landing && (
          <aside className="hidden md:flex md:flex-col md:sticky shrink-0 z-30 sc-anim" style={{ width: sidebarOpen ? "min(35%, 340px)" : 0, minWidth: sidebarOpen ? 260 : 0, top: 48, height: "calc(100vh - 48px)", borderRight: sidebarOpen ? `1px solid ${C.panelEdge}` : "none", background: C.panel, overflow: "hidden", transition: "width 0.25s ease, min-width 0.25s ease" }}>
            {sidebar()}
          </aside>
        )}
        {!landing && (
          <button type="button" onClick={() => setSidebarOpen((v) => !v)} className="hidden md:flex items-center justify-center sticky z-30 sc-anim" style={{ top: 48, height: "calc(100vh - 48px)", width: 20, background: C.panel, borderRight: `1px solid ${C.panelEdge}`, color: C.faint, fontSize: 12, cursor: "pointer", flexShrink: 0 }} aria-label={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}>
            {sidebarOpen ? "◀" : "▶"}
          </button>
        )}
        {!landing && drawerOpen && <div onClick={() => setDrawerOpen(false)} className="md:hidden fixed left-0 right-0 top-0 z-40" style={{ bottom: "80vh", background: "rgba(0,0,0,0.6)" }} aria-hidden />}
        {!landing && (
          <aside className="md:hidden fixed left-0 right-0 bottom-0 z-50 flex flex-col sc-anim" style={{ height: "80vh", background: C.panel, borderTop: `1px solid ${C.panelEdge}`, borderTopLeftRadius: 12, borderTopRightRadius: 12, transform: drawerOpen ? "translateY(0)" : "translateY(100%)", transition: "transform 0.25s ease-out", visibility: drawerOpen ? "visible" : "hidden" }} aria-hidden={!drawerOpen}>
            {sidebar()}
          </aside>
        )}
        <main className="flex-1 min-w-0">
          <div className={`px-5 md:px-8 py-6 mx-auto ${landing || !sidebarOpen ? "max-w-6xl" : "max-w-5xl"}`}>
            {landing ? landingPage() : active ? detail(active) : <EmptyState title="No trajectory with this name." action={{ label: "All curves", href: "/settling-curve" }} />}
          </div>
        </main>
      </div>
      {!landing && (
        <button type="button" onClick={() => setDrawerOpen(true)} className="md:hidden fixed left-1/2 z-30 px-5 py-3 rounded-full shadow-lg" style={{ bottom: 20, transform: "translateX(-50%)", background: C.brand, color: C.bg, fontSize: 13, fontWeight: 600, letterSpacing: "0.02em", boxShadow: "0 6px 24px rgba(0,0,0,0.5)", display: drawerOpen ? "none" : undefined }}>
          Browse Trajectories ({DRUGS.length})
        </button>
      )}
    </div>
  );
}
