// The claim page, the single receipt, Reversals, Search, Methodology and About, in the markup of the same pages on Epistemic Receipts.
import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useView } from "next/navigation";
import AdaptiveClaimTimeline from "@/claim/AdaptiveClaimTimeline";
import SettlingCurveMini from "@/app/components/SettlingCurveMini";
import { EpistemicAxisBadge } from "@/components/EpistemicAxisBadge";
import { EpistemicLegend } from "@/components/EpistemicLegend";
import { TrajectoryDepth } from "@/components/TrajectoryDepth";
import { EmptyState } from "@/components/DataState";
import { formatAge, formatEmerged } from "@/lib/claimAge";
import { AXIS_COLOR, AXIS_LABEL } from "@/lib/status";
import { ALL_STEPS, COMMUNITY_LABEL, COUNTS, DRUGS, STEP_NAME, byId, claimOf, longDate, milestones, onMarket, onPaper, span, stepOf, year, type Drug, type DrugEdge } from "./data";

const H2 = "text-xs font-semibold uppercase tracking-widest text-gray-500";

// ── Claim page ──
const TYPE_COLOR: Record<string, string> = { FOR: "bg-green-900 text-green-300", AGAINST: "bg-red-900 text-red-300" };
const monthYear = (iso: string) => new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "short", timeZone: "UTC" });

function EdgeRow({ edge }: { edge: DrugEdge }) {
  const [expanded, setExpanded] = useState(false), here = useView() === `evidence-${edge.id}`;
  useEffect(() => { if (here) setExpanded(true); }, [here]);
  const s = edge.step;
  return (
    <>
      <tr id={`evidence-${edge.id}`} className="border-b border-gray-800 hover:bg-gray-900/40 cursor-pointer transition-colors scroll-mt-24" onClick={() => setExpanded((v) => !v)}>
        <td className="py-2.5 pr-4">
          <span className="block text-[11px] text-gray-500 mb-0.5">{s.name}</span>
          <a href={s.url} className="text-gray-200 hover:text-white hover:underline text-sm" onClick={(e) => e.stopPropagation()}>{s.title}</a>
        </td>
        <td className="py-2.5 pr-4"><span className={`text-xs px-2 py-0.5 rounded-full font-medium ${TYPE_COLOR[edge.type]}`}>{edge.type}</span></td>
        <td className="py-2.5 pr-4 hidden sm:table-cell text-xs text-gray-500">{s.kind}</td>
        <td className="py-2.5 pr-4 text-xs text-gray-500 whitespace-nowrap">{edge.source.publishedAt ? monthYear(edge.source.publishedAt) : "—"}</td>
        <td className="py-2.5 pl-2 text-gray-600 text-xs"><button type="button" aria-expanded={expanded} aria-label={`Exact words for ${s.name}`} className="px-2 py-1">{expanded ? "▲" : "▼"}</button></td>
      </tr>
      {expanded && (
        <tr className="border-b border-gray-800 bg-gray-900/30">
          <td colSpan={5} className="px-4 py-3">
            <p className="text-xs text-gray-500 mb-2 font-medium uppercase tracking-wide">Exact words</p>
            <p className="text-sm text-gray-300 leading-relaxed">{s.quote ? <>&ldquo;{s.quote}&rdquo;</> : "None quoted. Only the title was read."}</p>
            {s.note && <p className="mt-2 text-xs text-gray-500 leading-relaxed">{s.note}</p>}
            <p className="mt-2 sm:hidden text-xs text-gray-500">{s.kind}</p>
          </td>
        </tr>
      )}
    </>
  );
}

export function ClaimPage({ id }: { id: string }) {
  const d = byId(id);
  if (!d) return <NotFound />;
  const claim = claimOf(d), chip = "text-xs px-2 py-0.5 rounded bg-gray-800 text-gray-400";
  return (
    <div className="space-y-10">
      <Link href="/settling-curve" className="text-xs text-gray-500 hover:text-gray-300 transition-colors">← all drugs</Link>
      <div className="space-y-3 pb-6 border-b border-dashed border-gray-700">
        <p className="text-xs font-mono uppercase tracking-widest text-gray-500">Receipt <span className="text-gray-600">№</span> <span className="text-gray-400">{d.nda}</span></p>
        <h1 className="text-xl font-semibold text-white leading-snug">{d.claim}</h1>
        <div className="flex items-center gap-2 flex-wrap">
          <EpistemicAxisBadge axis="REVERSED" />
          <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-gray-800/60 text-gray-500 border border-gray-700" title="No person has signed off these rows yet">UNREVIEWED</span>
          <TrajectoryDepth transitionCount={d.steps.length} firstYear={year(d.steps[0].date)} lastYear={year(d.steps[d.steps.length - 1].date)} />
          <Link href={`/settling-curve?t=${d.id}`} className="text-xs px-2 py-0.5 rounded-full font-medium bg-amber-500/15 text-amber-300 border border-amber-500/40 hover:bg-amber-500/25 transition-colors">View settling curve →</Link>
        </div>
        <EpistemicLegend label="Axis key:" className="pt-1" />
        <div className="flex flex-wrap gap-1.5">
          <span className={chip}>{d.maker}</span><span className={chip}>{d.use}</span><span className={chip}>Harm on FDA&apos;s list: {d.harm.charAt(0).toLowerCase() + d.harm.slice(1)}</span>
        </div>
        <div className="flex items-center gap-4 flex-wrap text-xs text-gray-500">
          <span>{formatAge(claim.claimEmergedAt!, claim.claimEmergedPrecision as "DAY" | "MONTH")} · emerged {formatEmerged(claim.claimEmergedAt!, claim.claimEmergedPrecision as "DAY" | "MONTH")}</span>
          <span>{claim.edges.length} sources</span>
          <span className="font-mono text-gray-600">via {claim.ingestedBy}</span>
        </div>
      </div>
      <section className="space-y-3">
        <h2 className={H2}>Timeline</h2>
        <AdaptiveClaimTimeline claim={claim} displayAxis="REVERSED" todayIso={new Date().toISOString()} />
      </section>
      <section className="space-y-3">
        <h2 className={H2}>Evidence &amp; sources<span className="ml-2 text-gray-600 font-normal normal-case tracking-normal">— click any row for the exact words</span></h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead><tr className="text-xs text-gray-600 border-b border-gray-800"><th className="pb-2 pr-4 font-medium">Source</th><th className="pb-2 pr-4 font-medium">Type</th><th className="pb-2 pr-4 font-medium hidden sm:table-cell">Record</th><th className="pb-2 pr-4 font-medium">Published</th><th className="pb-2 pl-4" /></tr></thead>
            <tbody>{claim.edges.map((e) => <EdgeRow key={e.id} edge={e} />)}</tbody>
          </table>
        </div>
      </section>
      {(d.missing.length > 0 || d.undated.length > 0) && (
        <section className="space-y-3">
          <h2 className={H2}>Not proven</h2>
          <div className="space-y-2">
            {d.undated.map((s) => <div key={s.id} className="rounded-md border border-dashed border-gray-700 bg-gray-900/50 px-4 py-3"><p className="text-sm text-gray-300">{s.name}: found, not dated yet</p><p className="mt-1 text-xs text-gray-500 leading-relaxed">{s.note}</p></div>)}
            {d.missing.map((m) => <div key={m.name} className="rounded-md border border-dashed border-gray-700 bg-gray-900/50 px-4 py-3"><p className="text-sm text-gray-300">{m.name}: not found</p><p className="mt-1 text-xs text-gray-500 leading-relaxed">{m.note}</p></div>)}
          </div>
        </section>
      )}
    </div>
  );
}

// ── One receipt ──
export function ReceiptPage({ id }: { id: string }) {
  const hit = ALL_STEPS.find((x) => x.s.id === id);
  if (!hit) return <NotFound />;
  const { d, s } = hit, prev = d.steps[s.seq - 2], next = d.steps[s.seq];
  const pill = (axis: string, strong = false) => <span className={`text-sm font-mono px-2 py-1 rounded ${strong ? "font-semibold" : ""}`} style={{ color: AXIS_COLOR[axis], background: `${AXIS_COLOR[axis]}20` }}>{AXIS_LABEL[axis]}</span>;
  const row = (dt: string, dd: ReactNode) => <div className="flex gap-4 text-sm"><dt className="text-gray-500 w-24 sm:w-28 shrink-0">{dt}</dt><dd className="text-gray-300 leading-relaxed min-w-0">{dd}</dd></div>;
  return (
    <div className="max-w-2xl mx-auto sm:px-6 py-6 sm:py-12 space-y-8">
      <Link href={`/claims/${d.id}`} className="text-xs text-gray-500 hover:text-gray-300 transition-colors">← back to claim</Link>
      <div className="rounded-xl border border-gray-800 bg-gray-900/70 p-6 space-y-5">
        <div>
          <p className="text-[10px] font-mono uppercase tracking-widest text-gray-500 mb-1">Epistemic Receipt<span className="ml-2 text-gray-600">· step {s.seq} of {d.steps.length}</span></p>
          <p className="text-white text-base font-medium leading-snug">{d.claim}</p>
        </div>
        <div className="flex items-center gap-3">
          {!s.fromAxis && <span className="text-xs font-mono text-gray-500 bg-gray-800/50 px-2 py-1 rounded">initial</span>}
          {s.fromAxis && s.fromAxis !== s.toAxis && <>{pill(s.fromAxis)}<span className="text-gray-600 text-lg">→</span></>}
          {pill(s.toAxis, true)}
          {s.fromAxis === s.toAxis && <span className="text-xs text-gray-500">{s.key === "g" ? "The notice flags the paper, not the drug" : "A second community reached the same status"}</span>}
        </div>
        <dl className="space-y-2">
          {row("Step", s.name)}
          {row("Date", longDate(s))}
          {row("Community", COMMUNITY_LABEL[s.community])}
          {row("Reason", s.reason)}
          {s.quote && row("Exact words", <>&ldquo;{s.quote}&rdquo;</>)}
          {row("Source", <><a href={s.url} className="hover:underline text-gray-200">{s.title}</a> <span className="text-gray-500">({s.kind})</span></>)}
          {s.note && row("Notes", <span className="text-gray-500">{s.note}</span>)}
          {row("Checked by", <span className="text-gray-500">no one yet</span>)}
        </dl>
      </div>
      <div className="flex justify-between gap-4 text-xs text-gray-500">
        <span>{prev && <Link href={`/receipts/${prev.id}`} className="hover:text-gray-300">← {prev.name}</Link>}</span>
        <span className="text-right">{next && <Link href={`/receipts/${next.id}`} className="hover:text-gray-300">{next.name} →</Link>}</span>
      </div>
    </div>
  );
}

// ── Reversals ──
export function Reversals() {
  const byGap = [...DRUGS].sort((a, b) => onPaper(b) - onMarket(b) - (onPaper(a) - onMarket(a)));
  const [first, ...rest] = byGap;
  const arc = (d: Drug) => [stepOf(d, "b"), stepOf(d, "e"), stepOf(d, "f")] as const;
  const line = (d: Drug) => { const [b, e, f] = arc(d); return `Approved ${longDate(b)}. Pulled ${longDate(e)}. The approval formally ended ${longDate(f)}, ${span(e.date, f.date)} later.`; };
  const max = Math.max(...DRUGS.map(onPaper));
  return (
    <div className="max-w-4xl mx-auto sm:px-6 py-8 sm:py-16 space-y-16">
      <header className="space-y-3">
        <p className="text-xs text-gray-500 font-mono uppercase tracking-widest">Two reversals per drug</p>
        <h1 className="text-3xl sm:text-4xl font-bold text-white leading-tight">Reversal Index</h1>
        <p className="text-gray-400 text-base max-w-2xl leading-relaxed">
          Each of these drugs reached SETTLED status when the FDA approved it. Then a dated event returned it to REVERSED, and it happened twice: first in the market, when sales stopped, and later in the institution, when the FDA formally ended the approval.
        </p>
      </header>
      <section className="space-y-8" aria-labelledby="market-heading">
        <div className="border-l-2 border-amber-500/50 pl-4 space-y-1">
          <p className="text-[10px] font-mono uppercase tracking-widest text-amber-500">Ratifying communities · Market and Institutional</p>
          <h2 id="market-heading" className="text-xl font-semibold text-white">Pulled, still approved</h2>
          <p className="text-xs text-gray-500">{COUNTS.drugs} drugs, sorted by how long the approval outlived the drug</p>
        </div>
        <Link href={`/settling-curve?t=${first.id}`} className="group block rounded-xl bg-gray-900/70 border border-gray-800 hover:border-amber-500/60 px-6 py-6 transition-colors">
          <span className="text-[10px] font-mono uppercase tracking-widest text-amber-500">Longest gap</span>
          <p className="mt-2 text-white font-semibold text-xl leading-snug group-hover:text-amber-300 transition-colors">{first.brand}: pulled ({year(stepOf(first, "e").date)}) → approval ended ({year(stepOf(first, "f").date)})</p>
          <p className="mt-2 text-gray-400 text-sm leading-relaxed max-w-2xl">{line(first)}</p>
          <span className="mt-3 inline-block text-xs font-mono text-amber-400 opacity-0 group-hover:opacity-100 transition-opacity">trace the full arc →</span>
        </Link>
        <ul className="space-y-3">
          {rest.map((d) => (
            <li key={d.id}>
              <Link href={`/settling-curve?t=${d.id}`} className="group flex flex-col sm:flex-row sm:items-start gap-3 rounded-lg bg-gray-900/50 border border-gray-800 hover:border-gray-600 px-5 py-4 transition-colors">
                <div className="flex-1 min-w-0 space-y-1">
                  <p className="text-white font-medium text-sm leading-snug group-hover:text-amber-300 transition-colors">{d.brand} ({d.name})</p>
                  <p className="text-gray-500 text-xs leading-relaxed">{line(d)}</p>
                </div>
                <span className="shrink-0 font-mono text-[11px] text-gray-500">{arc(d).map((s) => year(s.date)).join(" → ")}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section className="space-y-6" aria-labelledby="bars-heading">
        <div className="border-l-2 border-sky-500/50 pl-4 space-y-1">
          <p className="text-[10px] font-mono uppercase tracking-widest text-sky-400">Side by side</p>
          <h2 id="bars-heading" className="text-xl font-semibold text-white">Years on the market, years on paper</h2>
        </div>
        <div className="space-y-3">
          {byGap.map((d) => (
            <div key={d.id} className="grid grid-cols-[4rem_minmax(0,1fr)_7.6rem] gap-3 items-center">
              <span className="text-sm text-gray-300">{d.brand}</span>
              <div className="flex items-center h-7">
                <span className="h-3 rounded-l bg-emerald-500" style={{ width: `${(onMarket(d) / max) * 100}%` }} title={`${onMarket(d).toFixed(1)} years on the market`} />
                <span className="h-3 rounded-r bg-rose-500" style={{ width: `${((onPaper(d) - onMarket(d)) / max) * 100}%`, minWidth: 3 }} title={`${span(stepOf(d, "e").date, stepOf(d, "f").date)} approved after removal`} />
              </div>
              <span className="font-mono text-[11px] text-gray-500 whitespace-nowrap">{onMarket(d).toFixed(1)} + {(onPaper(d) - onMarket(d)).toFixed(1)} years</span>
            </div>
          ))}
        </div>
        <p className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-gray-500"><span><span className="inline-block w-2.5 h-2.5 rounded-sm bg-emerald-500 mr-1.5" />Approved and on the market</span><span><span className="inline-block w-2.5 h-2.5 rounded-sm bg-rose-500 mr-1.5" />Pulled, still formally approved</span></p>
      </section>
    </div>
  );
}

// ── Search ──
const EXAMPLES = ["Vioxx", "heart attack", "liver", "ketoconazole", "Federal Register", "expression of concern"];
const STRIPE: Record<string, string> = { SETTLED: "border-l-emerald-400/70", CONTESTED: "border-l-amber-400/70", RECORDED: "border-l-slate-400/50", REVERSED: "border-l-rose-400/70" };
function Mark({ text, q }: { text: string; q: string }) {
  if (q.length < 2) return <>{text}</>;
  return <>{text.split(new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi")).map((p, i) => (p.toLowerCase() === q.toLowerCase() ? <mark key={i} className="bg-yellow-400/20 text-yellow-200 rounded-sm px-0.5">{p}</mark> : p))}</>;
}
export function Search() {
  const [input, setInput] = useState(""), [axis, setAxis] = useState("");
  const q = input.trim(), t = q.toLowerCase(), on = q.length >= 2 || axis !== "";
  const has = (...v: string[]) => !t || v.join(" ").toLowerCase().includes(t);
  const drugs = on && !axis ? DRUGS.filter((d) => has(d.claim, d.maker, d.harm, d.use, d.nda)) : [];
  const steps = on ? ALL_STEPS.filter(({ d, s }) => (!axis || s.toAxis === axis) && has(d.brand, d.name, s.name, s.reason, s.quote, s.title, s.kind, s.note, String(year(s.date)))) : [];
  const pill = (active: boolean, style = "bg-white text-gray-950 border-white font-medium") => `text-xs px-3 py-1 rounded-full border transition-colors ${active ? style : "bg-transparent text-gray-400 border-gray-700 hover:border-gray-500"}`;
  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-gray-500 font-mono uppercase tracking-widest">Search</p>
        <h1 className="mt-1 text-2xl font-semibold text-white">Pull the receipt on any step</h1>
        <p className="mt-2 text-gray-400 max-w-2xl text-sm leading-relaxed">{COUNTS.steps} dated steps for {COUNTS.drugs} drugs — approved, contested, or reversed. Every result traces back to the document that shows it.</p>
      </div>
      <div className="space-y-3">
        <input id="q" type="text" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Search drugs, steps and sources…" aria-label="Search" className="w-full bg-gray-900 border border-gray-700 text-gray-100 text-base sm:text-sm rounded px-3 py-2 placeholder-gray-500 focus:outline-none focus:border-gray-500 transition-colors" />
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={() => setAxis("")} className={pill(axis === "")}>All</button>
          <span className="text-gray-700 text-xs">|</span>
          {["RECORDED", "SETTLED", "CONTESTED", "REVERSED"].map((a) => <button key={a} onClick={() => setAxis(axis === a ? "" : a)} className={pill(axis === a)}>{AXIS_LABEL[a]}</button>)}
          {on && <span className="text-xs text-gray-500 ml-auto">{steps.length} {steps.length === 1 ? "step" : "steps"}</span>}
        </div>
      </div>
      {!on && (
        <div className="rounded-lg border border-gray-800 bg-gray-900/60 px-5 py-6 space-y-3">
          <p className="text-sm text-gray-400">Start with a drug, a harm, or a kind of document. Try:</p>
          <div className="flex flex-wrap gap-2">{EXAMPLES.map((e) => <button key={e} onClick={() => setInput(e)} className="text-xs px-3 py-1.5 rounded-full border border-gray-700 bg-gray-900 text-gray-300 hover:border-gray-500 hover:text-white transition-colors">{e}</button>)}</div>
        </div>
      )}
      {on && drugs.length + steps.length === 0 && <EmptyState title={`Nothing found for “${q}”.`} hint="Only these five drugs are in here so far." action={{ label: "Clear", onClick: () => { setInput(""); setAxis(""); } }} />}
      {drugs.length > 0 && (
        <section className="space-y-2">
          <h2 className={H2}>Settling curves ({drugs.length})</h2>
          <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 pt-1">
            {drugs.map((d) => (
              <Link key={d.id} href={`/settling-curve?t=${d.id}`} className="block rounded-lg p-4 bg-gray-900/80 border border-gray-800 hover:border-amber-400/50 transition-colors group">
                <div className="flex items-center justify-between gap-2 mb-2"><span className="font-mono text-[10px] text-gray-500">{year(d.steps[0].date)} → {year(d.steps[d.steps.length - 1].date)}</span><span className="font-mono text-[10px] text-rose-400">↩ reversed</span></div>
                <p className="text-[13px] text-gray-200 leading-snug mb-3" style={{ minHeight: 36 }}><Mark text={d.claim} q={q} /></p>
                <SettlingCurveMini milestones={milestones(d)} animate={false} ariaLabel={`Settling curve: ${d.claim}`} />
                <div className="mt-2 flex items-center justify-between"><TrajectoryDepth transitionCount={d.steps.length} firstYear={year(d.steps[0].date)} lastYear={year(d.steps[d.steps.length - 1].date)} /><span className="font-mono text-[11px] text-amber-400 opacity-0 group-hover:opacity-100 transition-opacity">trace it →</span></div>
              </Link>
            ))}
          </div>
        </section>
      )}
      {steps.length > 0 && (
        <section className="space-y-2">
          <h2 className={H2}>Steps ({steps.length})</h2>
          <div className="space-y-2">
            {steps.map(({ d, s }) => (
              <Link key={s.id} href={`/receipts/${s.id}`} className={`block rounded-lg border border-gray-800 border-l-2 ${STRIPE[s.toAxis]} bg-gray-900 px-4 py-3 hover:border-gray-600 transition-colors group`}>
                <p className="text-sm text-gray-200 group-hover:text-white leading-relaxed"><Mark text={`${d.brand}: ${s.reason}`} q={q} /></p>
                <div className="flex items-center gap-2 mt-1.5 text-xs text-gray-500"><span className="truncate flex-1"><span className="text-gray-600">From:</span> <Mark text={s.title} q={q} /></span><span className="shrink-0 font-mono text-gray-500">{s.date}</span></div>
                <div className="flex items-center justify-between mt-2 gap-2"><span className="flex items-center gap-1.5 flex-wrap"><EpistemicAxisBadge axis={s.toAxis} /><span className="text-xs px-2 py-0.5 rounded-full font-medium bg-gray-800 text-gray-400">{s.name}</span></span><span className="text-xs text-gray-600 group-hover:text-gray-400 transition-colors shrink-0">Receipt →</span></div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

// ── Methodology ──
function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="space-y-3"><h2 className="text-base font-semibold text-white border-b border-gray-800 pb-2">{title}</h2>{children}</section>;
}
const P = ({ children }: { children: ReactNode }) => <p className="text-sm text-gray-400 leading-relaxed">{children}</p>;
const RULES: [keyof typeof STEP_NAME, string, string, string][] = [
  ["a", "RECORDED", "Expert literature", "The earliest paper found about a study in which people took the drug. A paper about a lab method does not count."],
  ["b", "SETTLED", "Institutions", "The day the FDA first approved a product with the drug."],
  ["c", "CONTESTED", "Expert literature", "The earliest paper, trial report or safety notice found whose authors tie the harm to the drug. A label does not count here, nor does a petition or an alert that only counts reports sent to a regulator."],
  ["d", "CONTESTED", "Institutions", "The day the FDA approved the first label that names the harm, or the day the FDA or the company announced that label change, whichever came first."],
  ["e", "REVERSED", "Markets", "The day the company or the FDA made public that US sales of every product with the drug would stop."],
  ["f", "REVERSED", "Institutions", "The Federal Register notice that withdraws the approval."],
  ["g", "CONTESTED", "Expert literature", "The journal's notice on a key paper. It flags the paper, so it does not change the drug's own status."],
];
export function Methodology() {
  const a = "underline underline-offset-2 hover:text-gray-200";
  return (
    <div className="max-w-3xl mx-auto py-4 space-y-10">
      <header className="space-y-2"><p className="text-xs text-gray-500 font-mono uppercase tracking-widest">Methodology</p><h1 className="text-2xl font-semibold text-white">The same seven steps for every drug</h1></header>
      <Section title="The seven steps">
        <div className="rounded-lg border border-gray-800 bg-gray-900 divide-y divide-gray-800">
          {RULES.map(([k, axis, com, text]) => (
            <div key={k} className="px-4 py-3 grid gap-1 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-4">
              <div><p className="text-sm text-gray-200">{STEP_NAME[k]}</p><p className="mt-1 flex items-center gap-2 text-[11px] text-gray-500"><EpistemicAxisBadge axis={axis} className="text-[10px] px-1.5 py-0.5 rounded-full font-medium" />{com}</p></div>
              <P>{text}</P>
            </div>
          ))}
        </div>
      </Section>
      <Section title="Which drugs"><P>All five are on the FDA&apos;s own <a className={a} href="https://www.law.cornell.edu/cfr/text/21/216.24">list of drugs pulled for safety or effectiveness</a> (21 CFR 216.24). The harm shown for each is the one the FDA gave.</P></Section>
      <Section title="What counts as proof"><P>The original or official document, never Wikipedia. The document itself has to give the date, and the quoted words are exact. &ldquo;First&rdquo; always means the earliest we found.</P><P>A step that cannot be proved stays on the page as &ldquo;not found&rdquo;. No date is guessed.</P></Section>
      <Section title="What this does not do"><P>It does not decide what is true. It shows what was held, when, on what authority, and what changed.</P></Section>
      <Section title="How it was made"><P>An AI model (Claude Opus 5.6) looked for the documents and filled in the table. A second one (Claude Fable 5.2) then dated every step again without seeing the table. The <Link href="/research-report" className={a}>research report</Link> shows what it found. People sign off each row after that, and until then every receipt says &ldquo;not signed off&rdquo;.</P></Section>
      <Section title="Earlier work it builds on">
        <ul className="list-disc pl-5 space-y-1 text-sm text-gray-400">
          <li><a className={a} href="https://doi.org/10.1001/jama.287.17.2215">Lasser and colleagues, 2002</a>: warnings and withdrawals in the US</li>
          <li><a className={a} href="https://www.ncbi.nlm.nih.gov/pmc/articles/PMC4085091/">Lexchin, 2014</a>: withdrawals in Canada</li>
          <li><a className={a} href="https://doi.org/10.1186/s12916-016-0553-2">Onakpoya and colleagues, 2016</a>: withdrawals worldwide</li>
        </ul>
      </Section>
    </div>
  );
}

export function About() {
  return (
    <div className="max-w-xl space-y-6 text-sm text-gray-300 leading-relaxed">
      <h1 className="text-lg font-semibold text-white">About</h1>
      <p>This is a small Epistemic Receipts for drugs. It tracks how the consensus on a drug gets made and unmade — the documents that argued for or against it, when they came out, and what shifted over time.</p>
      <p>It holds {COUNTS.drugs} drugs that the FDA approved and that were later pulled from the market: {DRUGS.map((d) => d.brand).join(", ")}. Each one goes through the same seven steps, from its first published trial to the formal end of its approval.</p>
      <p>It is not a fact-checker. It does not render verdicts; it preserves the record. A step that could not be proved is listed as such.</p>
      <p className="text-gray-400">Auditability is the principle. The receipts are the product.</p>
      <p className="text-gray-500 text-xs"><Link href="/methodology" className="underline hover:text-gray-300 transition-colors">Methodology</Link>{" · "}<a href="https://epistemic-receipts.vercel.app" className="underline hover:text-gray-300 transition-colors">The main Epistemic Receipts site</a></p>
    </div>
  );
}

export function NotFound() {
  return <EmptyState title="Nothing here under that name." action={{ label: "All settling curves", href: "/settling-curve" }} />;
}
