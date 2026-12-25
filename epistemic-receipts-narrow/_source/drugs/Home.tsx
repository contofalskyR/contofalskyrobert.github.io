// The homepage of Epistemic Receipts (HomeHero, HomeSurvivalFig, HomeCarousel, HomepageSections, MobileTrajectoryCarousel)
// with five drugs in it. Every number is counted from the data.
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import SettlingCurveMini from "@/app/components/SettlingCurveMini";
import { EpistemicAxisBadge } from "@/components/EpistemicAxisBadge";
import { AXIS_COLOR } from "@/lib/status";
import { ALL_STEPS, COUNTS, DRUGS, median, milestones, onMarket, onPaper, utc, year, type Drug } from "./data";
import { CHECK } from "./check";

// ── Fig. 1 ──
const X_MAX = 25, W = 960, H = 300, PAD_L = 60, PAD_R = 30, PLOT_TOP = 20, PLOT_BOTTOM = 248, BALL_DUR = 9, SETTLE_AT = BALL_DUR + 1.2;
const xs = (t: number) => PAD_L + (t / X_MAX) * (W - PAD_L - PAD_R);
const ys = (p: number) => PLOT_BOTTOM - (p / 100) * (PLOT_BOTTOM - PLOT_TOP);
const market = DRUGS.map(onMarket), paper = DRUGS.map(onPaper);
const shareAfter = (v: number[], t: number) => (v.filter((x) => x > t).length / v.length) * 100;
// One point every tenth of a year, so the ball moves evenly along the years.
const curve = (v: number[]) => Array.from({ length: X_MAX * 10 + 1 }, (_, i) => `${i ? "L" : "M"}${xs(i / 10).toFixed(1)},${ys(shareAfter(v, i / 10)).toFixed(1)}`).join(" ");
const one = (y: number) => y.toFixed(1);
const M_MARKET = median(market), M_PAPER = median(paper);
const CARD_W = 132, CARD_H = 60;
const LEVEL: Record<string, number> = { RECORDED: 60, SETTLED: 8, CONTESTED: 46, REVERSED: 88 };
/** The drug's path in a small box: x is the date, y is how settled it was. */
function path(d: Drug): [number, number][] {
  const s = d.steps.filter((x) => x.key !== "g"), t0 = utc(s[0].date).getTime(), t1 = utc(s[s.length - 1].date).getTime();
  return s.map((x) => [((utc(x.date).getTime() - t0) / (t1 - t0)) * 100, LEVEL[x.toAxis]]);
}

function Exemplar({ id, on, index, box }: { id: string; on: "market" | "paper"; index: number; box: [number, number] }) {
  const d = DRUGS.find((x) => x.id === id)!, age = on === "market" ? onMarket(d) : onPaper(d), v = on === "market" ? market : paper;
  const cx = xs(age), cy = ys(shareAfter(v, age + 0.05)), color = on === "market" ? AXIS_COLOR.REVERSED : AXIS_COLOR.CONTESTED;
  const [boxX, boxY] = box;
  const delay = 0.2 + (age / X_MAX) * (BALL_DUR - 0.4), p = path(d), gid = `fig-ex-${index}`;
  const mini = p.map(([x, y], i) => `${i ? "L" : "M"}${(10 + (x / 100) * (CARD_W - 20)).toFixed(1)},${(24 + (y / 100) * 16).toFixed(1)}`).join(" ");
  return (
    <g className="figcard">
      <circle cx={cx} cy={cy} r={13} fill="transparent" pointerEvents="all" aria-hidden="true" />
      <circle cx={cx} cy={cy} r={3} fill={color} opacity={0} className="rm-show" aria-hidden="true">
        <animate attributeName="opacity" begin={`${delay.toFixed(2)}s`} dur="0.4s" values="0;1" fill="freeze" />
      </circle>
      <g opacity={0} className="figcard-body">
        <animate attributeName="opacity" begin={`${delay.toFixed(2)}s`} dur="0.5s" values="0;1" fill="freeze" />
        <animate attributeName="opacity" begin={`${SETTLE_AT.toFixed(2)}s`} dur="0.8s" values="1;0" fill="freeze" />
        <line x1={cx} y1={cy} x2={Math.min(Math.max(cx, boxX + 12), boxX + CARD_W - 12)} y2={cy > boxY ? boxY + CARD_H : boxY} stroke="#374151" strokeWidth={1} strokeDasharray="2 3" />
        <a href={`#curve-${d.id}`} aria-label={`${d.brand}: ${on === "market" ? "pulled" : "approval ended"} after ${one(age)} years, view the trajectory`}>
          <g transform={`translate(${boxX},${boxY})`} cursor="pointer">
            <rect width={CARD_W} height={CARD_H} rx={6} fill="#0d1320" stroke="#1f2937" />
            <defs>
              <linearGradient id={gid} x1="0" y1="0" x2={CARD_W} y2="0" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor={AXIS_COLOR.SETTLED} /><stop offset="55%" stopColor={AXIS_COLOR.CONTESTED} /><stop offset="100%" stopColor={AXIS_COLOR.REVERSED} />
              </linearGradient>
            </defs>
            <text x={10} y={15} fontSize={10} fill="#d1d5db" fontFamily="ui-sans-serif,system-ui">{d.brand} ({d.name})</text>
            <path d={mini} fill="none" stroke={`url(#${gid})`} strokeWidth={1.4} strokeLinejoin="round" strokeLinecap="round" />
            <circle cx={10 + (CARD_W - 20)} cy={24 + (p[p.length - 1][1] / 100) * 16} r={2.2} fill={AXIS_COLOR.REVERSED} />
            <text x={10} y={CARD_H - 7} fontSize={8.5} fill={color} fontFamily="ui-monospace,monospace">{on === "market" ? `pulled after ${Math.round(age)}y` : `approval ended: ${Math.round(age)}y`}</text>
          </g>
        </a>
      </g>
    </g>
  );
}

function Fig() {
  const dMarket = curve(market), dPaper = curve(paper), mx = xs(M_MARKET), my = ys(50), md = 0.2 + (M_MARKET / X_MAX) * (BALL_DUR - 0.4);
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={`Share of the ${COUNTS.drugs} drugs still on the market, and share still formally approved, by years since FDA approval. Median time on the market: ${one(M_MARKET)} years. Median time to the formal end of approval: ${one(M_PAPER)} years.`}>
        <line x1={PAD_L} y1={PLOT_TOP - 4} x2={PAD_L} y2={PLOT_BOTTOM} stroke="#2a2a3a" />
        <line x1={PAD_L} y1={PLOT_BOTTOM} x2={W - PAD_R} y2={PLOT_BOTTOM} stroke="#2a2a3a" />
        {[100, 50, 0].map((p) => <text key={p} x={PAD_L - 8} y={ys(p) + 4} textAnchor="end" fontSize="12" fill="#6f6d7c">{p}%</text>)}
        {[0, 5, 10, 15, 20, 25].map((t) => <text key={t} x={xs(t)} y={PLOT_BOTTOM + 22} textAnchor={t === 0 ? "start" : t === 25 ? "end" : "middle"} fontSize="12" fill="#6f6d7c">{t}</text>)}
        <text x={(PAD_L + W - PAD_R) / 2} y={PLOT_BOTTOM + 42} textAnchor="middle" fontSize="12" fill="#6f6d7c">years since FDA approval</text>
        <line x1={PAD_L} y1={ys(50)} x2={W - PAD_R} y2={ys(50)} stroke="#2a2a3a" strokeDasharray="3 6" />
        <path d={dPaper} fill="none" stroke="#f59e0b" strokeWidth="2.5" strokeLinejoin="round" strokeOpacity="0.9" />
        <path d={dMarket} fill="none" stroke="#34d399" strokeWidth="3" strokeLinejoin="round" />
        <text x={xs(14.2)} y={ys(40) - 10} fontSize="13" fill="#f59e0b">share still formally approved</text>
        <text x={mx + 14} y={ys(40) + 20} fontSize="13" fill="#34d399">share still on the market</text>
        <Exemplar id="rezulin" on="market" index={0} box={[66, 118]} />
        <Exemplar id="vioxx" on="market" index={1} box={[246, 84]} />
        <Exemplar id="meridia" on="market" index={2} box={[383, 84]} />
        <Exemplar id="vioxx" on="paper" index={3} box={[796, 126]} />
        <g className="figcard">
          <circle cx={mx} cy={my} r={13} fill="transparent" pointerEvents="all" aria-hidden="true" />
          <circle cx={mx} cy={my} r={5} fill="#ef4444" opacity={0} className="rm-show"><animate attributeName="opacity" begin={`${md.toFixed(2)}s`} dur="0.4s" values="0;1" fill="freeze" /></circle>
          <g opacity={0} className="figcard-body">
            <animate attributeName="opacity" begin={`${md.toFixed(2)}s`} dur="0.4s" values="0;1" fill="freeze" />
            <animate attributeName="opacity" begin={`${SETTLE_AT.toFixed(2)}s`} dur="0.8s" values="1;0" fill="freeze" />
            <text x={mx + 14} y={ys(40) + 40} fontSize="12" fill="#f0a5a5">median time on the market: {one(M_MARKET)}y</text>
          </g>
        </g>
        <g opacity={0} className="rm-hide" aria-hidden="true">
          <animate attributeName="opacity" begin="0.2s" dur="0.3s" values="0;1" fill="freeze" />
          <animate attributeName="opacity" begin={`${(BALL_DUR - 0.4).toFixed(2)}s`} dur="0.4s" values="1;0" fill="freeze" />
          {[dPaper, dMarket].map((p, i) => [{ r: 8, o: 0.18 }, { r: 4.5, o: 1 }].map((c) => (
            <circle key={`${i}-${c.r}`} r={c.r} fill={i ? "#34d399" : AXIS_COLOR.CONTESTED} opacity={c.o}><animateMotion begin="0.2s" dur={`${BALL_DUR - 0.4}s`} calcMode="linear" fill="freeze" path={p} /></circle>
          )))}
        </g>
      </svg>
      <figcaption className="mt-2 text-[12.5px] leading-relaxed text-gray-500">
        Fig. 1 — the settling curve for five withdrawn drugs: share still on the market, and share still formally approved, by years since FDA approval. Median time on the market: {one(M_MARKET)} years. Median time to the formal end of approval: {one(M_PAPER)} years. Drawn from <span className="text-gray-400">{COUNTS.steps}</span> dated steps.{" "}
        <Link href="/settling-curve" className="text-gray-400 underline-offset-2 hover:text-gray-200 hover:underline">Explore the trajectories →</Link>
      </figcaption>
    </figure>
  );
}

function Hero() {
  return (
    <div className="mx-auto max-w-5xl">
      <section className="max-w-2xl pt-2 sm:pt-6">
        <p className="text-xs font-mono uppercase tracking-[0.14em] text-amber-400/90">A research observatory · {COUNTS.drugs} drugs</p>
        <h1 className="font-news mt-4 text-[clamp(34px,4.6vw,46px)] font-medium leading-[1.14] text-gray-100">How long does &ldquo;approved&rdquo; stay approved?</h1>
        <p className="mt-3.5 max-w-[56ch] text-base leading-relaxed text-gray-400">
          Every drug here carries a dated, sourced trajectory — recorded, settled, contested, and in the end reversed. This is what five of them look like, aging.
        </p>
      </section>
      <section className="pt-7" aria-label="Survival curve of the five drugs"><Fig /></section>
      <div className="flex flex-wrap gap-3 pb-9 pt-6">
        <Link href="/settling-curve" className="inline-block rounded-lg bg-gray-100 px-5 py-3 text-sm font-medium text-gray-950 transition-colors hover:bg-white">Explore the curves</Link>
        <Link href="/methodology" className="inline-block rounded-lg border border-gray-700 px-5 py-3 text-sm font-medium text-gray-300 transition-colors hover:border-gray-500 hover:text-white">Data &amp; methods</Link>
      </div>
    </div>
  );
}

// ── Carousel ──
const STORY: Record<string, string> = {
  vioxx: "A trial had reported more heart attacks in November 2000, and the label changed in April 2002. The approval itself stayed on the books until September 2022.",
  baycol: "The label had tied it to a breakdown of muscle in January 1999, before the first paper we found. The approval stayed on the books for sixteen more years.",
  rezulin: "Its first label already had a liver paragraph, and in October 1997 the company told doctors of 35 liver injuries. It lasted three years after approval, the shortest run of the five.",
  meridia: "A letter in November 2007 had reported a heart attack in a 24-year-old woman who took it. The approval formally ended 74 days after the removal.",
  seldane: "Doctors had been warned in August 1990 about taking it with ketoconazole, and a case was published that December. The approval ended seven months after the removal.",
};
const CW0 = 340, CH0 = 90, P = { l: 6, r: 6, t: 14, b: 18 }, CW = CW0 - P.l - P.r, CH = CH0 - P.t - P.b;
function MiniCurve({ d, still }: { d: Drug; still: boolean }) {
  const pts = path(d).map(([x, y]) => [P.l + (x / 100) * CW, P.t + (y / 100) * CH]);
  const line = pts.map((p) => p.map((n) => n.toFixed(1)).join(",")).join(" "), dPath = pts.map((p, i) => `${i ? "L" : "M"}${p.map((n) => n.toFixed(1)).join(",")}`).join(" ");
  const gid = `mini-grad-${d.id}`, [fx, fy] = pts[0], [lx, ly] = pts[pts.length - 1];
  return (
    <div className="overflow-hidden rounded-md bg-[#0b0b12]">
      <svg viewBox={`0 0 ${CW0} ${CH0}`} className="w-full" aria-hidden="true">
        <defs><linearGradient id={gid} x1={P.l} y1="0" x2={CW0 - P.r} y2="0" gradientUnits="userSpaceOnUse">{path(d).map(([x], i) => <stop key={i} offset={`${x.toFixed(1)}%`} stopColor={AXIS_COLOR[d.steps.filter((q) => q.key !== "g")[i].toAxis]} />)}</linearGradient></defs>
        <text x={CW0 - P.r} y={P.t - 3} textAnchor="end" fontSize={8.5} fill={AXIS_COLOR.REVERSED} fontFamily="ui-monospace,monospace">Reversed</text>
        <line x1={P.l} y1={P.t + 4} x2={CW0 - P.r} y2={P.t + 4} stroke={AXIS_COLOR.SETTLED} strokeWidth={0.5} strokeDasharray="3 3" opacity={0.22} />
        <polyline points={`${P.l},${CH0 - P.b} ${line} ${CW0 - P.r},${CH0 - P.b}`} fill={`url(#${gid})`} opacity={0.09} />
        <polyline points={line} fill="none" stroke={`url(#${gid})`} strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={fx} cy={fy} r={3} fill={AXIS_COLOR.RECORDED} /><circle cx={lx} cy={ly} r={3.5} fill={AXIS_COLOR.REVERSED} />
        {!still && <circle key={d.id} className="pong-once" r={2.8} fill={AXIS_COLOR.CONTESTED} style={{ offsetPath: `path("${dPath}")` }} />}
        <text x={P.l} y={CH0 - 4} fontSize={8.5} fill="#6b7280" fontFamily="ui-monospace,monospace">{year(d.steps[0].date)}</text>
        <text x={CW0 - P.r} y={CH0 - 4} textAnchor="end" fontSize={8.5} fill="#6b7280" fontFamily="ui-monospace,monospace">{year(d.steps[d.steps.length - 1].date)}</text>
      </svg>
    </div>
  );
}
function Carousel() {
  const [idx, setIdx] = useState(0), [paused, setPaused] = useState(false), [visible, setVisible] = useState(true);
  const still = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pending = useRef<number | null>(null);
  const goTo = useCallback((i: number) => { setVisible(false); pending.current = i; }, []);
  useEffect(() => {
    if (visible || pending.current === null) return;
    const id = setTimeout(() => { setIdx(pending.current!); pending.current = null; setVisible(true); }, 280);
    return () => clearTimeout(id);
  }, [visible]);
  useEffect(() => {
    if (paused || still) return;
    const id = setInterval(() => goTo((idx + 1) % DRUGS.length), 6500);
    return () => clearInterval(id);
  }, [paused, still, idx, goTo]);
  const d = DRUGS[idx], y0 = year(d.steps[0].date), y1 = year(d.steps[d.steps.length - 1].date);
  return (
    <div className="rounded-xl border border-gray-800 bg-gray-900/80 p-5" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <div style={{ opacity: visible ? 1 : 0, transform: visible ? "translateY(0)" : "translateY(6px)", transition: still ? "none" : "opacity 0.28s ease, transform 0.28s ease" }}>
        <div className="flex items-baseline justify-between gap-2">
          <span className="shrink-0 text-[11px] font-mono uppercase tracking-[0.14em]" style={{ color: AXIS_COLOR.REVERSED }}>The reversal</span>
          <span className="truncate text-right text-[11px] font-mono text-gray-500">{y0} → {y1} · {d.steps.length} milestones</span>
        </div>
        <p className="mt-3 text-[13.5px] leading-relaxed text-gray-300 sm:min-h-[154px]"><span className="text-gray-100">{d.claim}</span> {STORY[d.id]}</p>
        <div className="mt-4"><MiniCurve d={d} still={still} /></div>
      </div>
      <div className="mt-3 flex items-center justify-between">
        <Link href={`/settling-curve?t=${d.id}`} className="text-[12.5px] text-amber-400/80 transition-colors hover:text-amber-300">See the full curve →</Link>
        <div className="flex items-center gap-1.5">
          {DRUGS.map((x, i) => (
            <button key={x.id} onClick={() => goTo(i)} aria-label={`Show ${x.brand}`} className="flex items-center" style={{ height: 28 }}>
              <span className="rounded-full transition-all duration-300" style={{ height: 6, width: i === idx ? 20 : 6, background: i === idx ? "#f59e0b" : "#374151" }} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Sections ──
const START = [
  { tag: "REVERSAL", color: "#f87171", title: "Vioxx was pulled in 2004", desc: "The FDA formally ended its approval in 2022, eighteen years later.", id: "vioxx" },
  { tag: "WARNING FIRST", color: "#fb923c", title: "Baycol's label came before the paper", desc: "It named the muscle danger in January 1999. The first paper we found is from that April.", id: "baycol" },
  { tag: "SHORTEST", color: "#22d3ee", title: "Rezulin lasted three years", desc: "The FDA asked for its removal over liver damage in March 2000.", id: "rezulin" },
  { tag: "FASTEST", color: "#34d399", title: "Meridia's approval ended in 74 days", desc: "The shortest gap of the five between removal and the formal end.", id: "meridia" },
  { tag: "WARNING FIRST", color: "#fb923c", title: "Seldane's warning came by letter", desc: "Doctors were told in August 1990. The first normal-dose case was published that December.", id: "seldane" },
];
function StartHere() {
  return (
    <section className="mx-auto max-w-5xl pb-8 pt-6">
      <h2 className="text-[11px] font-mono uppercase tracking-[0.14em] text-gray-500">Start here</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {START.map((s) => (
          <Link key={s.id} href={`/settling-curve?t=${s.id}`} className="group flex flex-col rounded-xl border border-gray-800 bg-gray-900/60 p-4 transition-colors hover:border-gray-600">
            <span className="text-[10.5px] font-mono uppercase tracking-[0.12em]" style={{ color: s.color }}>{s.tag}</span>
            <h3 className="mt-2 text-[14px] font-medium leading-snug text-gray-100 transition-colors group-hover:text-white">{s.title}</h3>
            <p className="mt-1.5 flex-1 text-[12.5px] leading-relaxed text-gray-500">{s.desc}</p>
            <span className="mt-3 text-[12px] text-gray-500 transition-colors group-hover:text-gray-300">See the receipt →</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
function Ticker() {
  const items = [...ALL_STEPS].sort((a, b) => b.s.date.localeCompare(a.s.date)).slice(0, 7);
  return (
    <section aria-label="Latest moves" className="-mx-6 border-y border-gray-800/80 bg-gray-900/30">
      <div className="mx-auto flex max-w-5xl items-center gap-5 overflow-x-auto px-6 py-3 no-scrollbar">
        <span className="shrink-0 text-[11px] font-mono uppercase tracking-[0.14em] text-amber-400/90">Latest moves</span>
        {items.map(({ d, s }) => (
          <Link key={s.id} href={`/receipts/${s.id}`} className="inline-flex shrink-0 items-center gap-2 text-[13px] text-gray-400 transition-colors hover:text-gray-200">
            <EpistemicAxisBadge axis={s.toAxis} className="shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-medium" />
            <span className="whitespace-nowrap">{d.brand}: {s.name.charAt(0).toLowerCase() + s.name.slice(1)}</span>
            <span className="font-mono text-[11px] text-gray-500">{year(s.date)}</span>
          </Link>
        ))}
        <Link href="/settling-curve" className="shrink-0 text-[13px] text-amber-400/80 transition-colors hover:text-amber-300">All settling curves →</Link>
      </div>
    </section>
  );
}
function Pillars() {
  const card = "group rounded-xl border border-gray-800 bg-gray-900/60 p-5 transition-colors hover:border-gray-600";
  const h = "mt-2.5 text-[15px] font-medium text-gray-100 transition-colors group-hover:text-white", p = "mt-1.5 text-[13.5px] leading-relaxed text-gray-500";
  return (
    <section className="mx-auto max-w-5xl py-8">
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/settling-curve" className={card}>
          <span aria-hidden="true" className="text-xl text-emerald-400">◠</span>
          <h3 className={h}>Settling curves</h3>
          <p className={p}>Follow any drug&apos;s dated trajectory — see every move. No date is ever invented; undatable steps are refused, on the record.</p>
        </Link>
        <Link href="/reversals" className={card}>
          <span aria-hidden="true" className="text-xl text-rose-300">↩</span>
          <h3 className={h}>Pulled, still approved</h3>
          <p className={p}>Five drugs that left the market — named, dated, sourced — and how long the approval outlived each one.</p>
        </Link>
        <Link href="/research-report" className={card}>
          <span aria-hidden="true" className="text-xl text-sky-300">⧉</span>
          <h3 className={h}>Research report</h3>
          <p className={p}>A second AI model dated every step again without seeing the table. {CHECK.same} of {CHECK.compared} came out the same.</p>
        </Link>
        <div className="rounded-xl border border-amber-700/60 bg-gray-900/60 p-5">
          <p className="text-[11px] font-mono uppercase tracking-[0.1em] text-amber-400/90">Coming next</p>
          <h3 className="mt-2.5 text-[15px] font-medium text-gray-100">The rest of the FDA&apos;s list</h3>
          <p className={p}>The same seven steps for every whole drug on the FDA&apos;s list of products pulled for safety or effectiveness.</p>
        </div>
      </div>
    </section>
  );
}
function Corpus() {
  const cells: [string, number][] = [["drugs", COUNTS.drugs], ["dated transitions", COUNTS.steps], ["settling curves", COUNTS.drugs], ["source documents", COUNTS.documents], ["steps not found", COUNTS.missing], ["steps not dated yet", COUNTS.undated]].filter(([, n]) => n) as [string, number][];
  const chip = "inline-flex items-baseline gap-1.5 rounded-full border border-gray-800 bg-gray-900/50 px-3 py-1 text-[12.5px] text-gray-300 transition-colors hover:border-gray-600 hover:text-white";
  return (
    <section className="mx-auto max-w-5xl pb-12 pt-2">
      <h2 className="text-[11px] font-mono uppercase tracking-[0.14em] text-gray-500">The corpus</h2>
      <p className="mt-3 flex flex-wrap gap-x-2 gap-y-1 font-mono text-[13px] leading-relaxed text-gray-500">
        {cells.map(([label, n], i) => <span key={label} className="whitespace-nowrap"><span className="tabular-nums text-gray-200">{n}</span> {label}{i < cells.length - 1 && <span className="text-gray-700"> ·</span>}</span>)}
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        {DRUGS.map((d) => <Link key={d.id} href={`/claims/${d.id}`} className={chip}>{d.brand}<span className="font-mono text-[11px] tabular-nums text-gray-500">{d.steps.length}</span></Link>)}
        <Link href="/methodology" className={chip}>The seven steps</Link>
      </div>
    </section>
  );
}
function MobileCarousel() {
  return (
    <div className="block sm:hidden" aria-label="Featured trajectories">
      <p className="mb-3 text-[10.5px] font-mono uppercase tracking-[0.14em] text-amber-400/90">Featured trajectories — swipe to browse</p>
      <h1 className="font-news mb-4 text-[32px] font-medium leading-[1.14] text-gray-100">How long does &ldquo;approved&rdquo; stay approved?</h1>
      <div className="flex gap-4 overflow-x-auto pb-3" style={{ scrollSnapType: "x mandatory" }}>
        {DRUGS.map((d) => (
          <Link key={d.id} href={`/settling-curve?t=${d.id}`} className="group flex shrink-0 flex-col rounded-xl border border-gray-800 bg-gray-900/60 p-4 no-underline transition-colors hover:border-gray-600" style={{ scrollSnapAlign: "start", width: "min(calc(100vw - 3rem), 320px)" }}>
            <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-rose-400">Reversal · {d.brand}</span>
            <p className="mt-2 text-[14px] font-medium leading-snug text-gray-100">{d.claim}</p>
            <div className="mt-3 w-full" aria-hidden="true"><SettlingCurveMini milestones={milestones(d)} className="w-full" animate={false} /></div>
            <p className="mt-2 text-[12px] text-gray-500">Pulled after {one(onMarket(d))} years. Approval ended after {one(onPaper(d))}.</p>
            <span className="mt-2 text-[12px] text-amber-400/70 transition-colors group-hover:text-amber-300">See the full curve →</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

export default function Home() {
  const first = DRUGS[0];
  return (
    <>
      <div className="mx-auto max-w-5xl"><MobileCarousel /></div>
      <div className="hidden sm:block"><Hero /></div>
      <div className="mx-auto max-w-5xl pb-4 pt-10">
        <div className="grid items-start gap-8 lg:grid-cols-[1fr_420px]">
          <div className="flex flex-col justify-center gap-6">
            <div>
              <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-amber-400/90">Drug provenance database</p>
              <h2 className="mt-4 text-[clamp(26px,3.4vw,38px)] font-semibold leading-[1.16] text-gray-100">Track the status of every drug — when it was approved, contested, or pulled.</h2>
              <p className="mt-3.5 max-w-[52ch] text-base leading-relaxed text-gray-400">
                A dated record of drugs that the FDA approved and that were later pulled from the market. <strong className="text-gray-200">{COUNTS.drugs}</strong> drugs, each sourced and traceable, carrying <strong className="text-gray-200">{COUNTS.steps}</strong> dated status transitions. Open any drug, follow the evidence trail, and see how its status shifted over time.
              </p>
            </div>
            <div className="flex flex-col gap-3">
              <Link href="/settling-curve" className="inline-block w-fit rounded-lg bg-amber-400 px-5 py-3 text-sm font-medium text-gray-950 transition-colors hover:bg-amber-300">Explore the Settling Curve →</Link>
              <Link href={`/settling-curve?t=${first.id}`} className="text-sm text-amber-400/80 transition-colors hover:text-amber-300 hover:underline underline-offset-4">View a sample trajectory: {first.name} ({first.brand}) →</Link>
              <Link href="/methodology" className="text-sm text-gray-500 transition-colors hover:text-gray-300 hover:underline underline-offset-4">New here? Start with the seven steps →</Link>
            </div>
          </div>
          <Carousel />
        </div>
      </div>
      <StartHere />
      <Ticker />
      <Pillars />
      <Corpus />
      <section className="-mx-6 border-t border-gray-800/80">
        <div className="mx-auto max-w-5xl px-6 py-5 text-xs text-gray-500">
          Dates are never invented — undatable steps are refused, and we say so. <Link href="/methodology" className="text-gray-400 underline-offset-2 transition-colors hover:text-gray-200 hover:underline">Methods</Link>
        </div>
      </section>
    </>
  );
}
