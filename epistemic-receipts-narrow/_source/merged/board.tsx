// The board: every drug with its four lanes, and one day drawn through all of them. Left of the line is what had
// happened by that day; the rest is dimmed, because nobody knew it yet. The slip below it is the last receipt before the
// day. The switch shows the same drugs as the FDA's list has them: a state, without the path.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { DRUGS, stepOf, type Drug } from "../drugs/data";
import { BoardPrint, hue, iso, saveFigure } from "./figures";
import { EVENTS, LANES, LANE_OF, N, answers, at, endOf, lower, sayDay, spans, told, when } from "./path";

const ROWS = [...DRUGS].sort((a, b) => at(stepOf(a, "b").date) - at(stepOf(b, "b").date));
const T0 = Math.floor(at(EVENTS[0].s.date)) - 0.6, T1 = Math.ceil(Math.max(...DRUGS.map((d) => at(endOf(d))))) + 0.6;
/** The day the board rests on: on it the five drugs were in four different situations. */
const REST = "2002-01-01";
const LAW: Record<string, string> = { vioxx: "Rofecoxib", baycol: "Cerivastatin sodium", rezulin: "Troglitazone", meridia: "Sibutramine hydrochloride", seldane: "Terfenadine" };
const LIST = "https://www.ecfr.gov/current/title-21/chapter-I/subchapter-C/part-216/subpart-B/section-216.24";

const clamp = (y: number) => Math.max(T0, Math.min(T1, y));
/** What the words on the board depend on: the answers of every drug, and the last receipt. */
const last = (y: number) => EVENTS.reduce((n, e, i) => (at(e.s.date) <= y + 1e-6 ? i : n), -1);
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let shown = false;

export function Board({ day }: { day: string }) {
  const start = /^\d{4}-\d{2}-\d{2}$/.test(day) ? clamp(at(day)) : at(REST);
  const [intro] = useState(() => { const first = !shown && !day && !still(); shown = true; return first; });
  const [path, setPath] = useState(!intro), [playing, setPlaying] = useState(false), [i, setI] = useState(() => last(start)), [W, setW] = useState(1080), [pad, setPad] = useState(26);
  // The drug whose receipt is on the slip: the one under the pointer, or the one that moved last, or the first one told.
  const [near, setNear] = useState<string | null>(null), [moved, setMoved] = useState(false), [pick, setPick] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null), clip = useRef<SVGRectElement>(null), line = useRef<SVGGElement>(null), pill = useRef<SVGTextElement>(null), head = useRef<HTMLHeadingElement>(null), range = useRef<HTMLInputElement>(null);
  const y = useRef(start), seen = useRef(i), frame = useRef(0), timer = useRef(0), drag = useRef(false);

  const phone = W < 700, L = phone ? 58 : 176, R = phone ? 10 : 104, P = 13, H = phone ? 8 : 8.6, title = phone ? 21 : 0, block = title + 4 * P + (phone ? 13 : 20), top = 38, bottom = top + ROWS.length * block, X = L + (W - L - R);
  const x = (v: number) => L + ((v - T0) / (T1 - T0)) * (W - L - R), place = useRef(x);
  place.current = x;
  const lane = (row: number, k: number) => top + row * block + title + k * P + P / 2;

  /** Moves the line. Only a change of the words redraws the rest. */
  const show = useCallback((v: number) => {
    y.current = clamp(v);
    const px = place.current(y.current), date = iso(y.current), n = last(y.current);
    clip.current?.setAttribute("width", String(Math.max(0, px)));
    line.current?.setAttribute("transform", `translate(${px.toFixed(1)} 0)`);
    if (pill.current) pill.current.textContent = when(date, true);
    if (head.current) head.current.textContent = `On ${when(date)}`;
    if (range.current) { range.current.value = String(Math.round(y.current * 1000)); range.current.setAttribute("aria-valuetext", `${when(date)}. ${sayDay(y.current).map((s) => s.text).join(" ")}`); }
    if (n !== seen.current) { seen.current = n; setI(n); }
  }, []);
  useLayoutEffect(() => { const el = box.current!, fit = () => { const p = parseFloat(getComputedStyle(el).paddingLeft); setPad(p); setW(el.clientWidth - 2 * p); }, o = new ResizeObserver(fit); fit(); o.observe(el); return () => o.disconnect(); }, []);
  useLayoutEffect(() => { show(y.current); });

  const stop = useCallback(() => { cancelAnimationFrame(frame.current); clearTimeout(timer.current); setPlaying(false); }, []);
  /** The address follows the day, so a day can be shared. */
  const settle = useCallback(() => { try { history.replaceState({ y: Math.round(window.scrollY) }, "", `#day-${iso(y.current)}`); } catch { /* the page works without it */ } }, []);
  const glide = useCallback((to: number, ms: number, done?: () => void) => {
    cancelAnimationFrame(frame.current);
    const from = y.current, t0 = performance.now();
    if (still() || ms === 0) { show(to); done?.(); return; }
    const tick = (t: number) => { const p = Math.min(1, (t - t0) / ms), e = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2; show(from + (to - from) * e); if (p < 1) frame.current = requestAnimationFrame(tick); else done?.(); };
    frame.current = requestAnimationFrame(tick);
  }, [show]);
  const run = useCallback((from: number, done?: () => void) => {
    cancelAnimationFrame(frame.current); setPath(true); setPlaying(true); setMoved(true); setPick(null); setNear(null); show(from);
    let t0 = performance.now();
    const tick = (t: number) => { show(y.current + Math.min(0.5, ((t - t0) / 1000) * 4.6)); t0 = t; if (y.current < T1) frame.current = requestAnimationFrame(tick); else { setPlaying(false); done?.(); } };
    frame.current = requestAnimationFrame(tick);
  }, [show]);
  // The first visit starts with the list, opens it into the paths, runs through the years and settles on one day.
  useEffect(() => {
    if (!intro) return;
    show(T0);
    timer.current = window.setTimeout(() => { setPath(true); timer.current = window.setTimeout(() => run(T0, () => { timer.current = window.setTimeout(() => { setMoved(false); glide(at(REST), 1100); }, 500); }), 750); }, 1900);
    return () => { cancelAnimationFrame(frame.current); clearTimeout(timer.current); };
  }, []); // eslint-disable-line
  useEffect(() => () => { cancelAnimationFrame(frame.current); clearTimeout(timer.current); }, []);

  const open = (n: number, ms: number) => { stop(); setPath(true); setMoved(true); setNear(null); setPick(n); glide(at(EVENTS[n].s.date), ms, settle); };
  const step = (by: number) => { const now = pick ?? last(y.current), on = pick !== null || (now >= 0 && Math.abs(at(EVENTS[now].s.date) - y.current) < 1e-3); open(Math.max(0, Math.min(EVENTS.length - 1, by < 0 && !on ? now : now + by)), 420); };
  const toEvent = (id: string) => open(EVENTS.findIndex((e) => e.s.id === id), 300);
  /** The reader chose a day and not a receipt. */
  const free = () => { stop(); setMoved(false); setPick(null); };
  const rowAt = (e: PointerEvent) => { const r = Math.floor((e.clientY - box.current!.querySelector("svg")!.getBoundingClientRect().top - top + 7) / block); setNear(ROWS[r]?.id ?? null); };
  const fromX = (e: PointerEvent) => { const r = box.current!.querySelector("svg")!.getBoundingClientRect(); return T0 + ((e.clientX - r.left - L) / (W - L - R)) * (T1 - T0); };
  const keys = (e: KeyboardEvent) => { const by = { ArrowRight: 1 / 12, ArrowUp: 1 / 12, ArrowLeft: -1 / 12, ArrowDown: -1 / 12, PageUp: 1, PageDown: -1 }[e.key], to = e.key === "Home" ? T0 : e.key === "End" ? T1 : by === undefined ? null : y.current + by; if (to === null) return; e.preventDefault(); free(); show(to); settle(); };

  const lastOf = (id: string | undefined) => EVENTS.slice(0, i + 1).filter((e) => e.d.id === id).pop();
  const ev = (near ? lastOf(near) : undefined) ?? (pick !== null ? EVENTS[pick] : moved ? EVENTS[i] : told(y.current).map((d) => lastOf(d.id)).find(Boolean)), flip = phone && x(y.current) > W - 104, ticks = Array.from({ length: 60 }, (_, k) => 1970 + k).filter((v) => v > T0 && v < T1);
  const layer = (lit: boolean) => ROWS.map((d, r) => (
    <g key={d.id} className="lanes" style={{ transitionDelay: `${r * 70}ms` }}>
      {LANES.map(({ key }, k) => spans(d)[key].map((s) => {
        const a = x(at(s.from)), w = Math.max(1, x(at(s.to)) - a), cy = lane(r, k);
        return <g key={key + s.word}>{lit && <rect x={a - 1} y={cy - H / 2 - 3} width={w + 2} height={H + 6} rx={5} fill={hue(s.axis)} opacity={0.16} />}<rect x={a} y={cy - H / 2} width={w} height={H} fill={hue(s.axis)} /></g>;
      }))}
      {d.steps.map((s) => {
        const cx = x(at(s.date)), cy = lane(r, LANES.findIndex((l) => l.key === LANE_OF[s.key]));
        return <g key={s.id} className={lit ? "dot" : ""} onPointerDown={lit ? (e) => { e.stopPropagation(); toEvent(s.id); } : undefined}>{s.key === "g" ? <path d={`M${cx} ${cy - 5.4}l4.8 5.4-4.8 5.4-4.8-5.4z`} fill="var(--board)" stroke="var(--ink)" strokeWidth={1.4} /> : <circle cx={cx} cy={cy} r={5.2} fill={hue(s.toAxis)} stroke="var(--board)" strokeWidth={1.8} />}{lit && <title>{`${d.brand}, ${lower(s.name)}, ${when(s.date)}`}</title>}</g>;
      })}
    </g>
  ));

  return (
    <figure id="fig-1" className={`board ${path ? "path" : "state"} ${playing ? "playing" : ""}`}>
      <div className="tools">
        <div className="switch" role="group" aria-label="How the status is stored">
          <button type="button" aria-pressed={!path} onClick={() => { stop(); setPath(false); }}><b>State</b> <span>the FDA’s list</span></button>
          <button type="button" aria-pressed={path} onClick={() => { stop(); setPath(true); }}><b>Path</b> <span>the receipts</span></button>
        </div>
        <div className="keys">
          <button type="button" onClick={() => step(-1)} aria-label="Previous receipt">‹</button>
          <button type="button" className="play" onClick={() => { if (playing) { stop(); settle(); } else { stop(); run(y.current > T1 - 0.7 || !path ? T0 : y.current); } }}>{playing ? "Pause" : "Play the years"}</button>
          <button type="button" onClick={() => step(1)} aria-label="Next receipt">›</button>
        </div>
      </div>
      <div className="stage" ref={box}>
        <svg width={W} height={bottom + 30} viewBox={`0 0 ${W} ${bottom + 30}`} role="group" aria-label={`Four lanes for each of ${N} drugs, from the first published trial to the end of the approval. Table 1 holds the same dates.`}>
          <defs><clipPath id="lit"><rect ref={clip} x={0} y={0} width={0} height={bottom + 4} /></clipPath></defs>
          {ROWS.map((d, r) => (
            <g key={d.id} className={path && ev?.d.id === d.id ? "told" : ""}>
              <rect className="row" x={-12} y={top + r * block - 7} width={W + 24} height={block - 6} rx={8} />
              <a href={`#drug-${d.id}`} className="drug-name">{phone ? <text x={0} y={top + r * block + 13} className="brand-name">{d.brand}<tspan className="generic" dx={6}>{d.name}</tspan></text> : <><text x={0} y={lane(r, 0) + 9} className="brand-name">{d.brand}</text><text x={0} y={lane(r, 0) + 25} className="generic">{d.name}</text></>}</a>
              {!path && (phone ? null : <text x={L + 4} y={lane(r, 0) + 16} className="law">{LAW[d.id]}: All drug products containing {LAW[d.id].toLowerCase()}.</text>)}
              {!path && phone && <foreignObject x={0} y={top + r * block + 20} width={W} height={52}><p className="law">{LAW[d.id]}: All drug products containing {LAW[d.id].toLowerCase()}.</p></foreignObject>}
              <g className="lane-names" aria-hidden="true">{LANES.map(({ key, name }, k) => <text key={key} x={L - 9} y={lane(r, k) + 3.6} textAnchor="end">{name}</text>)}</g>
            </g>
          ))}
          <g className="years" aria-hidden="true">{ticks.map((t) => <g key={t}><line x1={x(t)} x2={x(t)} y1={bottom + 2} y2={bottom + (t % 5 ? 5 : 8)} />{t % (phone ? 10 : 5) === 0 && <text x={x(t)} y={bottom + 22} textAnchor="middle">{t}</text>}</g>)}<line x1={x(T0)} x2={X} y1={bottom + 2} y2={bottom + 2} /></g>
          <g className="later" aria-hidden="true">{layer(false)}</g>
          <g className="known" clipPath="url(#lit)" aria-hidden="true">{layer(true)}</g>
          <rect className="grab" x={L - 4} y={0} width={W - L - R + 8} height={bottom + 26} onPointerDown={(e) => { free(); drag.current = true; e.currentTarget.setPointerCapture(e.pointerId); rowAt(e); show(fromX(e)); }} onPointerMove={(e) => { if (playing) return; if (drag.current) show(fromX(e)); rowAt(e); }} onPointerLeave={(e) => { if (e.pointerType === "mouse" && !drag.current) setNear(null); }} onPointerUp={() => { drag.current = false; settle(); }} onPointerCancel={() => { drag.current = false; }} />
          <g className="known hits" clipPath="url(#lit)" aria-hidden="true">{ROWS.map((d, r) => d.steps.map((s) => <circle key={s.id} cx={x(at(s.date))} cy={lane(r, LANES.findIndex((l) => l.key === LANE_OF[s.key]))} r={8} onPointerDown={(e) => { e.stopPropagation(); toEvent(s.id); }}><title>{`${d.brand}, ${lower(s.name)}, ${when(s.date)}`}</title></circle>))}</g>
          <g ref={line} className="day" aria-hidden="true">
            <line x1={0} x2={0} y1={26} y2={bottom + 2} />
            <rect x={-46} y={2} width={92} height={24} rx={12} /><text ref={pill} x={0} y={18} textAnchor="middle" />
            {ROWS.map((d, r) => { const a = answers(d, y.current), open = y.current < at(endOf(d)); return LANES.map(({ key }, k) => { const v = a[key]; return v && (open || key === "approval") ? <text key={d.id + key} className="says" x={flip ? -9 : 9} y={lane(r, k) + 3.8} textAnchor={flip ? "end" : "start"}>{v.word}</text> : null; }); })}
          </g>
        </svg>
        <input ref={range} className="range" type="range" min={Math.round(T0 * 1000)} max={Math.round(T1 * 1000)} defaultValue={Math.round(start * 1000)} aria-label="Day" style={{ left: pad + L - 8, width: W - L - R + 16 }} onKeyDown={keys} onChange={(e) => { free(); show(+e.target.value / 1000); }} onPointerUp={settle} />
      </div>
      <div className="under">
        <div className="words">
          {path ? <><h2 key="day" ref={head} /><ul>{sayDay(y.current).map((s) => <li key={s.say} className={s.say}>{s.text}</li>)}</ul></>
            : <><h2 key="list">What a list stores</h2><p>The <a href={LIST}>FDA’s list</a> gives each of these drugs one line. It says that the drug was withdrawn, without a date or a document.</p></>}
        </div>
        {path && (ev ? (
          <div className="slip" key={playing ? "run" : ev.s.id}>
            <p className="slip-top"><span>Receipt {EVENTS.indexOf(ev) + 1} of {EVENTS.length}</span><span>{when(ev.s.date)}</span></p>
            <p className="slip-what"><b>{ev.d.brand}</b>, {lower(ev.s.name)}</p>
            <q>{ev.s.quote}</q>
            <p className="slip-links"><a href={`#receipt-${ev.s.id}`}>Open the receipt</a><a href={ev.s.url}>Open the document</a></p>
          </div>
        ) : <div className="slip none"><p className="slip-top"><span>No receipt yet</span></p></div>)}
      </div>
      <figcaption>
        <p><b>Fig. 1 | Four answers on any day.</b> Each drug has four lanes: published evidence of its harm, the label, the market and the FDA’s approval. A dot is a dated document. Everything right of the line is dimmed, because it had not happened yet. Diamonds are journal notices about a key paper. Sales are counted from the approval, because the launch is not one of the seven steps.</p>
        <p className="files"><span>This day at print size</span> <button type="button" onClick={() => saveFigure(<BoardPrint day={y.current} />, `fig-1-${iso(y.current)}`, "svg")}>SVG</button> <button type="button" onClick={() => saveFigure(<BoardPrint day={y.current} />, `fig-1-${iso(y.current)}`, "png")}>PNG</button></p>
      </figcaption>
    </figure>
  );
}
