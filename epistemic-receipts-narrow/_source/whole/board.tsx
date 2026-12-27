// The board: any day, with what came after it. Each row is something that had settled by the day and has been overturned
// since. The line is the day. What lies right of it is dimmed, because nobody knew it yet. The shape on top counts the rows
// on every day. A row opens into its settling curve and the two receipts, the one that settled it and the one that ended it.
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { BoardCurve } from "./curve";
import { AXIS_WORD, CLAIMS, EVENTS, FALLS, FIELDS, NOW, TODAY, hue, passed, standing, tally, type Axis, type Fall } from "./data";
import { FONT, FULL, Files, INK, Letter, SOFT, Tick, widthOf } from "./figure";
import { Slip, Status, many, num } from "./parts";
import { stay, type Route } from "./route";
import { BREAKS, iso, pos, reach, unpos, when, yearWord } from "./time";

/** The day the board rests on. */
const REST = "1950-01-01", START = -888;
const at = (date: string) => { const [a, b] = reach(date); return (a + b) / 2; };
const clamp = (y: number) => Math.max(START, Math.min(NOW, y)), pct = (p: number) => `${(p * 100).toFixed(3)}%`;
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let shown = false, kept: string | null = null;
/** While a row opens, the browser would keep what stands below the board in its place, and so push the row itself away. */
let anchor = 0;
const freeze = () => { const { style } = document.documentElement; style.setProperty("overflow-anchor", "none"); clearTimeout(anchor); anchor = window.setTimeout(() => style.removeProperty("overflow-anchor"), 800); };

// ── The order of the rows ──
type Order = "next" | "held" | "field";
const ORDERS: [Order, string, (p: Fall, q: Fall) => number][] = [
  ["next", "Next to fall", (p, q) => p.b - q.b || p.a - q.a],
  ["held", "Longest settled", (p, q) => p.a - q.a || p.b - q.b],
  ["field", "By field", (p, q) => p.c.field - q.c.field || p.b - q.b],
];

// ── The shape on top: on every day, how many claims had settled and have been overturned since ──
/** The days on which the count changes, with the count from then on. */
const steps = () => { const v = [...new Set(FALLS.flatMap((f) => [f.a, f.b]))].sort((p, q) => p - q); return v.map((y) => ({ y, n: standing(y).length })); };
const shapePath = (cuts: { y: number; n: number }[], x: (y: number) => number, y: (n: number) => number) => { let d = `M${x(cuts[0].y).toFixed(2)} ${y(0)}`; cuts.forEach((c, i) => { d += `V${y(c.n).toFixed(2)}H${x(cuts[i + 1]?.y ?? NOW).toFixed(2)}`; }); return `${d}V${y(0)}Z`; };
const Mass = memo(function Mass({ W, k }: { W: number; k: number }) {
  const cuts = useMemo(steps, []), top = Math.max(...cuts.map((c) => c.n)), H = Math.round(top * k) + 2;
  return <svg className="mass" width={W} height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true"><path d={shapePath(cuts, (y) => pos(y) * W, (n) => H - 1 - n * k)} fill="var(--reversed)" /><line x1={0} x2={W} y1={H - 0.5} y2={H - 0.5} stroke="var(--ink)" /></svg>;
});

// ── One row ──
/** The path up to the fall, as bars in the color of each status. */
const bars = (f: Fall) => { const v = f.c.steps.slice(0, f.c.steps.indexOf(f.to)); return v.map((s, i) => ({ axis: s.axis, from: s.at, to: v[i + 1]?.at ?? f.b, thin: s.at < f.a })); };
const Row = memo(function Row({ f, open, W, onOpen }: { f: Fall; open: boolean; W: number; onOpen: (id: string) => void }) {
  const p = pos(f.b), body = useRef<HTMLDivElement>(null);
  return (
    <li className={`row${open ? " open" : ""}`} data-id={f.c.id}>
      <button type="button" className="name" aria-expanded={open} onClick={() => onOpen(f.c.id)}><span>{f.c.held}</span><span className="sr">. {AXIS_WORD[f.to.axis]} {when(f.to.date)}</span></button>
      <div className="lane" aria-hidden="true" onClick={() => onOpen(f.c.id)}>
        {bars(f).map((s, i) => <i key={i} className={`seg ${s.axis.toLowerCase()}${s.thin ? " thin" : ""}`} style={{ left: pct(pos(s.from)), width: pct(pos(s.to) - pos(s.from)) }} />)}
        <i className={`end ${f.to.axis.toLowerCase()}`} style={{ left: pct(p) }} /><span className="ends" style={{ left: pct(p) }}>{yearWord(Math.floor(f.b))}</span>
      </div>
      {open && (
        <div className="opened" ref={body}><div>
          <div className="rise draw"><BoardCurve c={f.c} W={W} /></div>
          <div className="two-slips"><Slip c={f.c} i={f.c.steps.indexOf(f.from)} brief /><Slip c={f.c} i={f.c.steps.indexOf(f.to)} brief /></div>
          <p className="foot"><a href={`#curve-${f.c.id}`}>Open its settling curve</a></p>
        </div></div>
      )}
    </li>
  );
});

// ── The day in numbers ──
const ORDER: Axis[] = ["SETTLED", "RECORDED", "CONTESTED", "OPEN", "UNRESOLVABLE", "REVERSED", "ABANDONED"], LAST = 6;
function Panel({ y, head }: { y: number; head: (el: HTMLHeadingElement | null) => void }) {
  const n = tally(y), sum = ORDER.reduce((t, a) => t + n[a], 0), k = passed(y), last = EVENTS.slice(Math.max(0, k - LAST), k).reverse();
  return (
    <div className="panel">
      <h2 ref={head} />
      <p>{sum ? `${num(sum)} of the ${num(CLAIMS.length)} claims were on record.` : "None of the claims was on record yet."}</p>
      <p className="stack" aria-hidden="true">{ORDER.filter((a) => n[a]).map((a) => <i key={a} style={{ flexGrow: n[a], background: hue(a) }} />)}</p>
      <ul>{ORDER.filter((a) => n[a] || a === "SETTLED" || a === "CONTESTED" || a === "REVERSED").map((a) => <li key={a}><Status axis={a}><b>{num(n[a])}</b> {AXIS_WORD[a].toLowerCase()}</Status></li>)}</ul>
      <h3>Last changes before it</h3>
      <ol>{last.map(({ c, i }) => { const s = c.steps[i]; return <li key={`${c.id} ${i}`}><a href={`#curve-${c.id}`}><span className="last-date">{when(s.date, true)}</span><span className="last-name">{c.name}</span><Status axis={s.axis} /></a></li>; })}</ol>
    </div>
  );
}

/** Marks on the years. Those without a word have no room for it. */
const TICKS: [number, string][] = [[1, ""], [1000, ""], [1500, "1500"], [1600, ""], [1700, ""], [1800, "1800"], [1850, "1850"], [1900, "1900"], [1950, "1950"], [2000, "2000"]];

export function Board({ r }: { r: Route }) {
  const day = r.id, asked = /^-?\d{4}(-\d{2}(-\d{2})?)?$/.test(day), start = asked ? clamp(at(day)) : at(REST);
  const [intro] = useState(() => { const first = !shown && !asked && !still(); shown = true; return first; });
  const [playing, setPlaying] = useState(false), [, setK] = useState(() => passed(start)), [W, setW] = useState(640), [order, setOrder] = useState<Order>("next"), [open, setOpen] = useState<string | null>(kept), [all, setAll] = useState(false), [small, setSmall] = useState(false);
  const box = useRef<HTMLElement>(null), plot = useRef<HTMLDivElement>(null), pill = useRef<HTMLSpanElement>(null), head = useRef<HTMLHeadingElement | null>(null), range = useRef<HTMLInputElement>(null), date = useRef<HTMLInputElement>(null);
  const y = useRef(intro ? NOW : start), seen = useRef(-1), frame = useRef(0), timer = useRef(0), drag = useRef(false), held = useRef<{ id: string; top: number } | null>(null);

  /** Moves the line. Only a change in the record redraws the rest. */
  const show = useCallback((v: number) => {
    y.current = clamp(v);
    const d = iso(y.current), k = passed(y.current), p = pos(y.current).toFixed(5);
    for (const el of box.current!.querySelectorAll<HTMLElement>(".on-day")) el.style.setProperty("--p", p);
    if (pill.current) pill.current.textContent = when(d, true);
    if (head.current) head.current.textContent = `On ${when(d)}`;
    if (date.current && document.activeElement !== date.current) date.current.value = d[0] === "-" ? "" : d;
    if (range.current) { range.current.value = String(Math.round(+p * 1e4)); range.current.setAttribute("aria-valuetext", `${when(d)}. ${standing(y.current).length} claims had settled by this day and have been overturned since.`); }
    if (k !== seen.current) { seen.current = k; setK(k); }
  }, []);
  useLayoutEffect(() => { const el = plot.current!, fit = () => { setW(Math.max(120, el.clientWidth)); setSmall(window.innerWidth <= 700); }, o = new ResizeObserver(fit); fit(); o.observe(el); return () => o.disconnect(); }, []);
  useLayoutEffect(() => { show(y.current); });

  const stop = useCallback(() => { cancelAnimationFrame(frame.current); clearTimeout(timer.current); setPlaying(false); }, []);
  /** The address follows the day, so a day can be shared. */
  const settle = useCallback(() => stay(`#day-${iso(y.current)}`), []);
  const glide = useCallback((to: number, ms: number, done?: () => void) => {
    cancelAnimationFrame(frame.current);
    const from = pos(y.current), end = pos(clamp(to)), t0 = performance.now();
    if (still() || ms === 0) { show(to); done?.(); return; }
    const tick = (t: number) => { const p = Math.min(1, (t - t0) / ms), e = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2; show(p < 1 ? unpos(from + (end - from) * e) : to); if (p < 1) frame.current = requestAnimationFrame(tick); else done?.(); };
    frame.current = requestAnimationFrame(tick);
  }, [show]);
  /** Runs through the years at an even pace along the scale. */
  const run = useCallback((from: number) => {
    cancelAnimationFrame(frame.current); setPlaying(true); show(from);
    let t0 = performance.now();
    const tick = (t: number) => { show(unpos(pos(y.current) + Math.min(0.012, (t - t0) / 17000))); t0 = t; if (y.current < NOW - 0.01) frame.current = requestAnimationFrame(tick); else { setPlaying(false); settle(); } };
    frame.current = requestAnimationFrame(tick);
  }, [show, settle]);
  // The first visit starts today, where nothing settled has fallen yet, and goes back to a day on which a lot had not fallen yet.
  useEffect(() => {
    if (intro) timer.current = window.setTimeout(() => glide(at(REST), 2800), 1500);
    return () => { cancelAnimationFrame(frame.current); clearTimeout(timer.current); };
  }, []); // eslint-disable-line
  // A day in the address, from a link or typed in. It can be the day that was asked for before.
  useEffect(() => { if (asked && Math.abs(at(day) - y.current) > 0.002) { stop(); glide(at(day), 500); } }, [r]); // eslint-disable-line

  // ── Rows ──
  useEffect(() => { kept = open; }, [open]);
  const onOpen = useCallback((id: string) => { const el = box.current?.querySelector(`[data-id="${id}"]`); held.current = el ? { id, top: el.getBoundingClientRect().top } : null; freeze(); stop(); setOpen((was) => (was === id ? null : id)); }, [stop]);
  /** The row that the reader pressed stays under the finger, although another row above it closes. */
  useLayoutEffect(() => { const was = held.current, el = was && box.current?.querySelector(`[data-id="${was.id}"]`); held.current = null; if (el) { const by = el.getBoundingClientRect().top - was!.top; if (Math.abs(by) > 1) window.scrollBy({ top: by, behavior: "instant" }); } }, [open]);

  const fromX = (x: number) => { const r = plot.current!.getBoundingClientRect(); return unpos(Math.max(0, Math.min(1, (x - r.left) / r.width))); };
  const down = (e: PointerEvent) => { if (e.button !== 0) return; stop(); drag.current = true; e.currentTarget.setPointerCapture(e.pointerId); show(fromX(e.clientX)); };
  const moveTo = (e: PointerEvent) => { if (drag.current) show(fromX(e.clientX)); };
  const up = () => { if (drag.current) { drag.current = false; settle(); } };
  const keys = (e: KeyboardEvent) => { const by = { ArrowRight: 1 / 12, ArrowUp: 1 / 12, ArrowLeft: -1 / 12, ArrowDown: -1 / 12, PageUp: 10, PageDown: -10 }[e.key], to = e.key === "Home" ? START : e.key === "End" ? NOW : by === undefined ? null : y.current + by; if (to === null) return; e.preventDefault(); stop(); show(to); settle(); };
  const cuts = useMemo(() => steps().map((c) => c.y), []);
  /** To the next or the last day on which a row comes or goes. */
  const jump = (by: 1 | -1) => { const to = by > 0 ? cuts.find((v) => v > y.current + 1e-4) : [...cuts].reverse().find((v) => v < y.current - 1e-4); stop(); if (to !== undefined) glide(to, 420, settle); };

  const v = standing(y.current).sort(ORDERS.find(([k]) => k === order)![2]), limit = small && !all ? 12 : v.length, rows = v.slice(0, limit), day0 = y.current > NOW - 0.004;
  return (
    <figure id="fig-1" ref={box} className={`board${playing ? " playing" : ""}`}>
      <div className="tools">
        <label className="day-field">Day <input ref={date} type="date" min="0001-01-01" max={TODAY} onChange={(e) => { const d = e.target.value; if (/^\d{4}-\d{2}-\d{2}$/.test(d) && +d.slice(0, 4) > 0 && d <= TODAY) { stop(); glide(at(d), 500, settle); } }} onBlur={() => show(y.current)} /></label>
        <label className="order">Rows <select value={order} onChange={(e) => setOrder(e.target.value as Order)}>{ORDERS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
        <span className="hint-row">Press a row for its curve and receipts</span>
        <div className="keys">
          <button type="button" onClick={() => jump(-1)} aria-label="Back to the last change of the rows" title="Back to the last change of the rows">‹</button>
          <button type="button" className="play" onClick={() => { if (playing) { stop(); settle(); } else { stop(); run(y.current > NOW - 0.1 ? 1700 : y.current); } }}>{playing ? "Pause" : "Play the years"}</button>
          <button type="button" onClick={() => jump(1)} aria-label="On to the next change of the rows" title="On to the next change of the rows">›</button>
        </div>
      </div>
      <div className="stage">
        <div className="main">
          <div className="ruler">
            <p className="ruler-name"><b>{v.length}</b> had settled by this day and {v.length === 1 ? "has" : "have"} been overturned since</p>
            <div className="plot" ref={plot} onPointerDown={down} onPointerMove={moveTo} onPointerUp={up} onPointerCancel={() => { drag.current = false; }}>
              <Mass W={W} k={small ? 1.1 : 1.45} />
              <div className="years" aria-hidden="true">{BREAKS.map((b) => <i key={b} className="turn-mark" style={{ left: pct(b) }} />)}{TICKS.map(([t, text]) => <span key={t} className={t % 100 && text ? "odd" : undefined} style={{ left: pct(pos(t)) }}>{text}</span>)}</div>
              <span className="veil on-day" /><span className="day-line on-day" /><span className="pill on-day" ref={pill} />
              <input ref={range} className="range" type="range" min={0} max={10000} defaultValue={Math.round(pos(start) * 1e4)} aria-label="Day" onKeyDown={keys} onChange={(e) => { stop(); show(unpos(+e.target.value / 1e4)); }} />
            </div>
          </div>
          <ol className="rows">
            {rows.map((f, i) => { const field = order === "field" && f.c.field !== rows[i - 1]?.c.field; return [field && <li key={`f${f.c.field}`} className="row-field">{FIELDS[f.c.field]}</li>, <Row key={f.c.id} f={f} open={open === f.c.id} W={W} onOpen={onOpen} />]; })}
            {!v.length && <li className="empty">{day0 ? <><b>Nothing that is settled today has been overturned since.</b> The same was true on every other day, for the people who lived it. Pick an earlier day to see what they could not.</> : "Nothing that had settled by this day has been overturned since."}</li>}
          </ol>
          {v.length > limit && <button type="button" className="show-all" onClick={() => setAll(true)}>Show all {v.length}</button>}
          <span className="veil below on-day" /><span className="day-line below on-day" />
        </div>
        <Panel y={y.current} head={(el) => { head.current = el; }} />
      </div>
      <figcaption>
        <div>
          <p className="legend"><span><i className="seg thin recorded" />not settled yet</span><span><i className="seg settled" />settled</span><span><i className="seg contested" />still standing, but contested</span><span><i className="end reversed" />reversed</span><span><i className="end abandoned" />abandoned</span></p>
          <p><b>Fig. 1 | Any day, with what came after it.</b> Each row had settled by the chosen day and has been overturned since. The shape on top counts such rows on every day. Everything right of the line is dimmed, because it had not happened yet. Press a row for its curve and its receipts. The years before 1800 are squeezed, and those before 1500 more.</p>
        </div>
        <Files draw={() => <BoardPrint day={y.current} order={order} />} name={() => `any-day-${iso(y.current)}`} label="This day at print size" />
      </figcaption>
    </figure>
  );
}

/** The board on one day, for a journal page. */
function BoardPrint({ day, order }: { day: number; order: Order }) {
  const v = standing(day).sort(ORDERS.find(([k]) => k === order)![2]), n = tally(day), x0 = 214, x1 = FULL - 24, x = (y: number) => x0 + pos(y) * (x1 - x0), cuts = steps(), k = 0.62, base = 12 + Math.max(...cuts.map((c) => c.n)) * k, P = Math.min(9.4, 560 / Math.max(1, v.length)), top = base + 14, bottom = top + v.length * P;
  const fit = (s: string) => { let t = s; while (widthOf(t, 6.2) > x0 - 8) t = t.slice(0, -2); return t === s ? s : `${t.trimEnd()}…`; };
  return (
    <svg viewBox={`0 0 ${FULL} ${bottom + 38}`} fontFamily={FONT} fontSize={6.2} fill={INK}>
      <Letter y={7}>a</Letter><Letter y={top - 3}>b</Letter>
      <text x={12} y={base - 16} fontSize={8} fontWeight={700}>{when(iso(day))}</text><text x={12} y={base - 7}>{many(v.length, "claim")} had settled and {v.length === 1 ? "has" : "have"} been overturned since</text><text x={12} y={base + 1} fill={SOFT}>{num(n.SETTLED)} settled, {num(n.CONTESTED)} contested, {num(n.REVERSED + n.ABANDONED)} overturned</text>
      <path d={shapePath(cuts, x, (c) => base - c * k)} fill="var(--reversed)" /><Tick x1={x0} x2={x1} y1={base} y2={base} />
      {[20, 40].map((c) => <g key={c}><Tick x1={x0 - 2} x2={x0} y1={base - c * k} y2={base - c * k} /><text x={x0 - 4} y={base - c * k + 2.1} textAnchor="end">{c}</text></g>)}
      {v.map((f, i) => { const y = top + i * P + P / 2; return <g key={f.c.id}><text x={x0 - 6} y={y + 2.1} textAnchor="end">{fit(f.c.held!)}</text>{bars(f).map((s, j) => <rect key={j} x={x(s.from)} y={y - (s.thin ? 0.4 : 1.6)} width={Math.max(0.5, x(s.to) - x(s.from))} height={s.thin ? 0.8 : 3.2} fill={hue(s.axis)} />)}<circle cx={x(f.b)} cy={y} r={2} fill={hue(f.to.axis)} /><text x={x(f.b) + 4} y={y + 2.1} fill={SOFT} fontSize={5.6}>{Math.floor(f.b)}</text></g>; })}
      <line x1={x(day)} x2={x(day)} y1={8} y2={bottom + 3} stroke={INK} strokeWidth={0.8} />
      <Tick x1={x0} x2={x1} y1={bottom + 3} y2={bottom + 3} />{TICKS.map(([t, s]) => <g key={t}><Tick x1={x(t)} x2={x(t)} y1={bottom + 3} y2={bottom + 6} /><text x={x(t)} y={bottom + 12.5} textAnchor="middle" fontSize={5.8}>{s}</text></g>)}
      {BREAKS.map((b) => <path key={b} d={`M${x0 + b * (x1 - x0) - 1.6} ${bottom + 5.4}l2 -4.8m1.4 4.8l2 -4.8`} stroke={INK} strokeWidth={0.5} fill="none" />)}
      <text x={(x0 + x1) / 2} y={bottom + 21} textAnchor="middle" fontSize={7}>Year</text>
      {([["SETTLED", "Settled"], ["CONTESTED", "Standing, but contested"], ["REVERSED", "Reversed"], ["ABANDONED", "Abandoned"]] as [Axis, string][]).map(([a, t], i) => <g key={a} transform={`translate(${x0 + [0, 42, 134, 180][i]} ${bottom + 33})`}>{i < 2 ? <rect y={-4} width={7} height={3.2} fill={hue(a)} /> : <circle cx={4} cy={-2.4} r={2} fill={hue(a)} />}<text x={10}>{t}</text></g>)}
    </svg>
  );
}
