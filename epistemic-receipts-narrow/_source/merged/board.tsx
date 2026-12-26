// The board: one row per drug, and one day drawn through all of them. Left of the line is what had happened by that day;
// the rest is dimmed, because nobody knew it yet. A row opens into the four lanes behind it. The shape on top counts the
// rows on every day: drugs on sale above the line, drugs that were gone but still approved below it. The switch shows the
// same drugs as the FDA's list has them: a state, without the path.
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { DRUGS, byId, type Axis, type Drug, type Step } from "./data";
import { BoardPrint, saveFigure } from "./figures";
import { Bar, Hole, LaneBars, hue } from "./lanes";
import { EVENTS, LANES, N, SOLD, STRIP, answers, at, iso, line, lower, marks, pos, sayOne, situation, told, unpos, when, type Situation } from "./path";
import { SHAPE, layerPath } from "./shape";

/** The day the board rests on, and the drug that is open on it: the harm was in print and the label said nothing. */
const REST = "2002-01-01", FIRST = "vioxx";
const LIST = "https://www.ecfr.gov/current/title-21/chapter-I/subchapter-C/part-216/subpart-B/section-216.24";
const START = at(EVENTS[0].s.date), END = unpos(1);
const clamp = (y: number) => Math.max(START, Math.min(END, y)), pct = (p: number) => `${(p * 100).toFixed(3)}%`;
const last = (y: number) => EVENTS.reduce((n, e, i) => (at(e.s.date) <= y + 1e-6 ? i : n), -1);
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let shown = false, kept: string | null = FIRST;

/** The numbers beside the shape leave out the striped part, whose end nobody announced or nobody found. */
const SURE = SOLD.filter((s) => s !== "loose");

// ── The order of the rows ──
type Order = "removal" | "approval" | "doubt" | "name";
/** Years on sale in doubt, as far as the sale is shown. */
const doubted = (d: Drug) => { const m = marks(d); return m.doubt === undefined ? 0 : m.sure - Math.max(m.b, m.doubt); };
const ORDERS: [Order, string, (p: Drug, q: Drug) => number][] = [
  ["removal", "Last to leave the market", (p, q) => marks(q).e - marks(p).e || p.brand.localeCompare(q.brand)],
  ["approval", "Last to be approved", (p, q) => marks(q).b - marks(p).b || p.brand.localeCompare(q.brand)],
  ["doubt", "Longest on sale in doubt", (p, q) => doubted(q) - doubted(p)],
  ["name", "A to Z", (p, q) => p.brand.localeCompare(q.brand)],
];
const BY_ENTRY = [...DRUGS].sort((p, q) => p.entry.replace(/^[\d,′-]+/, "").localeCompare(q.entry.replace(/^[\d,′-]+/, "")));

// ── The shape on top ──
const Mass = memo(function Mass({ W, k }: { W: number; k: number }) {
  const { UP, DOWN, TOP, LOW } = SHAPE, base = TOP * k + 1, H = base + LOW * k + 2, x = (y: number) => pos(y) * W;
  return (
    <svg className="mass" width={W} height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>{(["CONTESTED", "REVERSED"] as Axis[]).map((a) => <pattern key={a} id={`stripe-${a}`} width={5} height={5} patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width={5} height={5} fill={hue(a)} opacity={0.18} /><rect width={2} height={5} fill={hue(a)} /></pattern>)}</defs>
      {UP.map((l, i) => <path key={`u${i}`} d={layerPath(UP, i, x, (n) => base - n * k)} fill={l.open ? `url(#stripe-${l.axis})` : hue(l.axis)} />)}
      {DOWN.map((l, i) => <path key={`d${i}`} d={layerPath(DOWN, i, x, (n) => base + 1 + n * k)} fill={l.open ? `url(#stripe-${l.axis})` : hue(l.axis)} />)}
      <line x1={0} x2={W} y1={base + 0.5} y2={base + 0.5} stroke="var(--ink)" strokeWidth={1} />
    </svg>
  );
});

// ── One row ──
const Row = memo(function Row({ d, now, path, open, day, slip, onName }: { d: Drug; now: Situation; path: boolean; open: boolean; day: number; slip: Step | null; onName: (id: string) => void }) {
  const said = open ? answers(d, day) : null, m = marks(d);
  return (
    <li className={`row${open ? " open" : ""}${m.a !== undefined && m.a < 1935 ? " aged" : ""}`} data-id={d.id}>
      <button type="button" className="name" aria-expanded={open} disabled={!path} onClick={() => onName(d.id)}>
        <span className={`light ${now}`} aria-hidden="true" /><span className="brand-name">{d.brand}</span> <span className="generic">{d.name}</span>
        <span className="sr">. {path ? sayOne(d, now) : d.law}</span>
      </button>
      <div className="lane one" aria-hidden="true">
        {m.a !== undefined && m.a < 1935 && <span className="since">{Math.floor(m.a)}</span>}
        {line(d).map((s, i) => <Bar key={i} s={s} />)}{d.steps.map((s) => <Hole key={s.id} d={d} s={s} thin />)}
        <span className="law"><b>{d.entry}</b> {d.law}</span>
      </div>
      {open && (
        <div className="four"><div>
          {LANES.map(({ key, name }) => (
            <div key={key} className="quarter"><span className="lane-name">{name}</span><div className="lane" aria-hidden="true"><LaneBars d={d} lane={key} />{said![key] && <span className={`says on-day${pos(day) > 0.8 ? " flip" : pos(day) > 0.52 ? " early" : ""}`}>{said![key]!.word}</span>}</div></div>
          ))}
          <div className="inline"><Slip d={d} s={slip} /></div>
          <p className="foot"><a href={`#drug-${d.id}`}>Open the page of {d.brand}</a></p>
        </div></div>
      )}
    </li>
  );
});

function Slip({ d, s }: { d: Drug | null; s: Step | null }) {
  if (!d) return null;
  if (!s) return <div className="slip none"><p className="slip-top"><span>{d.brand}</span><span>No receipt yet</span></p></div>;
  return (
    <div className="slip" key={s.id}>
      <p className="slip-top"><span>Receipt {d.steps.indexOf(s) + 1} of {d.steps.length}</span><span>{s.latest && "by "}{when(s.date)}</span></p>
      <p className="slip-what"><b>{d.brand}</b>, {lower(s.name)}</p>
      <q>{s.quote}</q>
      <p className="slip-links"><a href={`#receipt-${s.id}`}>Open the receipt</a><a href={s.url}>Open the document</a></p>
    </div>
  );
}

export function Board({ day }: { day: string }) {
  const start = /^\d{4}-\d{2}-\d{2}$/.test(day) ? clamp(at(day)) : at(REST);
  const [intro] = useState(() => { const first = !shown && !day && !still(); shown = true; return first; });
  const [path, setPath] = useState(!intro), [playing, setPlaying] = useState(false), [i, setI] = useState(() => last(start)), [W, setW] = useState(640), [order, setOrder] = useState<Order>("removal");
  const [open, setOpen] = useState<string | null>(kept), [pick, setPick] = useState<string | null>(null);
  const box = useRef<HTMLElement>(null), main = useRef<HTMLDivElement>(null), plot = useRef<HTMLDivElement>(null), pill = useRef<HTMLSpanElement>(null), head = useRef<HTMLHeadingElement>(null), range = useRef<HTMLInputElement>(null);
  const y = useRef(start), seen = useRef(i), frame = useRef(0), timer = useRef(0), drag = useRef<{ x: number; y: number; id: string | null; on: boolean } | null>(null), tops = useRef<Map<string, number> | null>(null), held = useRef<{ id: string; top: number } | null>(null);

  /** Moves the line. Only a change of the words redraws the rest. */
  const show = useCallback((v: number) => {
    y.current = clamp(v);
    const date = iso(y.current), n = last(y.current);
    // Only what moves with the day gets the number, because every element below it would have to be styled anew.
    const p = pos(y.current).toFixed(5);
    for (const el of box.current!.querySelectorAll<HTMLElement>(".on-day")) el.style.setProperty("--p", p);
    if (pill.current) pill.current.textContent = when(date, true);
    if (head.current) head.current.textContent = `On ${when(date)}`;
    if (range.current) { range.current.value = String(Math.round(pos(y.current) * 1e4)); range.current.setAttribute("aria-valuetext", `${when(date)}. ${told(y.current).map((t) => `${t.drugs.length} ${t.text}`).join(". ")}.`); }
    if (n !== seen.current) { seen.current = n; setI(n); }
  }, []);
  useLayoutEffect(() => { const el = plot.current!, fit = () => setW(Math.max(120, el.clientWidth)), o = new ResizeObserver(fit); fit(); o.observe(el); return () => o.disconnect(); }, []);
  useLayoutEffect(() => { show(y.current); });

  const stop = useCallback(() => { cancelAnimationFrame(frame.current); clearTimeout(timer.current); setPlaying(false); }, []);
  /** The address follows the day, so a day can be shared. */
  const settle = useCallback(() => { try { history.replaceState({ y: Math.round(window.scrollY) }, "", `#day-${iso(y.current)}`); } catch { /* the page works without it */ } }, []);
  const glide = useCallback((to: number, ms: number, done?: () => void) => {
    cancelAnimationFrame(frame.current);
    const from = pos(y.current), end = pos(clamp(to)), t0 = performance.now();
    if (still() || ms === 0) { show(to); done?.(); return; }
    const tick = (t: number) => { const p = Math.min(1, (t - t0) / ms), e = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2; show(p < 1 ? unpos(from + (end - from) * e) : to); if (p < 1) frame.current = requestAnimationFrame(tick); else done?.(); };
    frame.current = requestAnimationFrame(tick);
  }, [show]);
  /** Runs through the years at an even pace along the scale. */
  const run = useCallback((from: number, done?: () => void) => {
    cancelAnimationFrame(frame.current); setPath(true); setPlaying(true); setPick(null); show(from);
    let t0 = performance.now();
    const tick = (t: number) => { show(unpos(pos(y.current) + Math.min(0.012, (t - t0) / 12500))); t0 = t; if (pos(y.current) < 0.9999) frame.current = requestAnimationFrame(tick); else { setPlaying(false); done?.(); } };
    frame.current = requestAnimationFrame(tick);
  }, [show]);
  // The first visit starts with the list, opens it into the paths, runs through the years and settles on one day.
  useEffect(() => {
    if (!intro) return;
    show(START);
    timer.current = window.setTimeout(() => { move(); setPath(true); timer.current = window.setTimeout(() => run(START, () => { timer.current = window.setTimeout(() => glide(at(REST), 1400), 700); }), 900); }, 2100);
    return () => { cancelAnimationFrame(frame.current); clearTimeout(timer.current); };
  }, []); // eslint-disable-line
  useEffect(() => () => { cancelAnimationFrame(frame.current); clearTimeout(timer.current); }, []);

  // ── The rows and their order. A row that changes its place travels there. ──
  const rows = useMemo(() => (path ? [...DRUGS].sort(ORDERS.find(([k]) => k === order)![2]) : BY_ENTRY), [path, order]);
  const move = () => { tops.current = new Map([...main.current!.querySelectorAll<HTMLElement>(".row")].map((el) => [el.dataset.id!, el.offsetTop])); };
  useLayoutEffect(() => {
    const was = tops.current; tops.current = null;
    if (!was || still()) return;
    for (const el of main.current!.querySelectorAll<HTMLElement>(".row")) { const dy = (was.get(el.dataset.id!) ?? el.offsetTop) - el.offsetTop; if (dy) el.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 620, easing: "cubic-bezier(.2,.7,.2,1)" }); }
  }, [rows]);

  // The drug that is open stays open when the reader comes back from another page.
  useEffect(() => { kept = open; }, [open]);
  /** The row that the reader pressed stays under the finger, although another row above it closes. */
  const hold = useCallback((id: string) => { const el = main.current?.querySelector(`[data-id="${id}"]`); held.current = el ? { id, top: el.getBoundingClientRect().top } : null; requestAnimationFrame(() => { held.current = null; }); }, []);
  useLayoutEffect(() => { const was = held.current, el = was && main.current?.querySelector(`[data-id="${was.id}"]`); held.current = null; if (el) { const by = el.getBoundingClientRect().top - was!.top; if (Math.abs(by) > 1) window.scrollBy({ top: by, behavior: "instant" }); } }, [open]);
  const shownDrug = path && open ? byId(open) : null;
  const lastOf = (d: Drug) => d.steps.filter((s) => at(s.date) <= y.current + 1e-6).pop() ?? null;
  const ev = EVENTS[i], slipDrug = shownDrug ?? ev?.d ?? null, slip = shownDrug ? shownDrug.steps.find((s) => s.id === pick) ?? lastOf(shownDrug) : ev?.s ?? null;

  const go = useCallback((d: Drug, s: Step, ms: number) => { stop(); setPath(true); setOpen(d.id); setPick(s.id); glide(at(s.date), ms, settle); }, [stop, glide, settle]);
  /** One receipt on or back: within the drug that is open, or among all of them. */
  const step = (by: number) => {
    const v = shownDrug ? shownDrug.steps.map((s) => ({ d: shownDrug, s })) : EVENTS, now = pick ? v.findIndex((e) => e.s.id === pick) : v.reduce((n, e, k) => (at(e.s.date) <= y.current + 1e-6 ? k : n), -1), on = now >= 0 && (pick !== null || Math.abs(at(v[now].s.date) - y.current) < 1e-3);
    const to = v[Math.max(0, Math.min(v.length - 1, by < 0 && !on ? now : now + by))];
    if (shownDrug) go(to.d, to.s, 420); else { stop(); setPath(true); glide(at(to.s.date), 420, settle); }
  };
  /** The reader chose a day and not a receipt. */
  const free = () => { stop(); setPick(null); };
  const onName = useCallback((id: string) => { hold(id); setPick(null); setOpen((was) => (was === id ? null : id)); }, [hold]);
  const find = (id: string) => { setPick(null); setOpen(id); requestAnimationFrame(() => main.current?.querySelector(`[data-id="${id}"]`)?.scrollIntoView({ block: "nearest", behavior: still() ? "instant" : "smooth" })); };

  const fromX = (x: number) => { const r = plot.current!.getBoundingClientRect(); return unpos(Math.max(0, Math.min(1, (x - r.left) / r.width))); };
  const down = (e: PointerEvent) => {
    const el = e.target as Element, id = el.closest<HTMLElement>(".row")?.dataset.id ?? null;
    if (e.button !== 0 || !path || !el.closest(".lane, .plot") || el.closest("a, button")) return;
    drag.current = { x: e.clientX, y: e.clientY, id, on: false };
    if (!id) { free(); drag.current.on = true; e.currentTarget.setPointerCapture(e.pointerId); show(fromX(e.clientX)); }
  };
  const moveTo = (e: PointerEvent) => {
    const g = drag.current;
    if (!g) return;
    if (!g.on && Math.abs(e.clientX - g.x) > 4 && Math.abs(e.clientX - g.x) > Math.abs(e.clientY - g.y)) { g.on = true; free(); e.currentTarget.setPointerCapture(e.pointerId); }
    if (g.on) show(fromX(e.clientX));
  };
  const up = (e: PointerEvent) => {
    const g = drag.current; drag.current = null;
    if (!g) return;
    if (g.on) return settle();
    // A click on a row asks what was the case for this drug on this day. Close to a hole it means that receipt.
    const d = byId(g.id!)!, w = plot.current!.clientWidth, p = pos(fromX(e.clientX)), near = [...d.steps].sort((a, b) => Math.abs(pos(at(a.date)) - p) - Math.abs(pos(at(b.date)) - p))[0];
    if (Math.abs(pos(at(near.date)) - p) * w < 8) { hold(d.id); return go(d, near, 260); }
    hold(d.id); free(); setOpen(d.id); glide(fromX(e.clientX), 260, settle);
  };
  const keys = (e: KeyboardEvent) => { const by = { ArrowRight: 1 / 12, ArrowUp: 1 / 12, ArrowLeft: -1 / 12, ArrowDown: -1 / 12, PageUp: 1, PageDown: -1 }[e.key], to = e.key === "Home" ? START : e.key === "End" ? END : by === undefined ? null : y.current + by; if (to === null) return; e.preventDefault(); free(); show(to); settle(); };

  const groups = told(y.current), k = W < 420 ? 1.6 : 2.4, sum = (keys: Situation[]) => groups.filter((g) => keys.includes(g.key)).reduce((n, g) => n + g.drugs.length, 0), sold = sum(SURE), gone = sum(["pulled"]);
  const ticks = Array.from({ length: 8 }, (_, n) => 1950 + n * 10);
  return (
    <figure id="fig-1" ref={box} className={`board ${path ? "path" : "state"} ${playing ? "playing" : ""}`}>
      <div className="tools">
        <div className="switch" role="group" aria-label="How the status is stored">
          <button type="button" aria-pressed={!path} onClick={() => { stop(); move(); setPath(false); }}><b>State</b> <span>the FDA’s list</span></button>
          <button type="button" aria-pressed={path} onClick={() => { stop(); move(); setPath(true); }}><b>Path</b> <span>the receipts</span></button>
        </div>
        <label className="order">Order <select value={order} disabled={!path} onChange={(e) => { move(); setOrder(e.target.value as Order); }}>{ORDERS.map(([key, t]) => <option key={key} value={key}>{t}</option>)}</select></label>
        <div className="keys">
          <button type="button" onClick={() => step(-1)} aria-label={shownDrug ? `Previous receipt of ${shownDrug.brand}` : "Previous receipt"} title={shownDrug ? `Previous receipt of ${shownDrug.brand}` : "Previous receipt"}>‹</button>
          <button type="button" className="play" onClick={() => { if (playing) { stop(); settle(); } else { stop(); if (!path) move(); run(pos(y.current) > 0.985 || !path ? START : y.current); } }}>{playing ? "Pause" : "Play the years"}</button>
          <button type="button" onClick={() => step(1)} aria-label={shownDrug ? `Next receipt of ${shownDrug.brand}` : "Next receipt"} title={shownDrug ? `Next receipt of ${shownDrug.brand}` : "Next receipt"}>›</button>
        </div>
      </div>
      <div className="stage">
        <div className="main" ref={main} onPointerDown={down} onPointerMove={moveTo} onPointerUp={up} onPointerCancel={() => { drag.current = null; }}>
          <div className="ruler">
            <p className="ruler-name"><span className="when-path"><b>{sold}</b> on sale</span><span className="when-path"><b>{gone}</b> gone, still approved</span><span className="when-state">21 CFR 216.24</span></p>
            <div className="plot" ref={plot}>
              <Mass W={W} k={k} />
              <div className="years" aria-hidden="true"><i className="turn-mark" style={{ left: pct(STRIP) }} />{ticks.map((t) => <span key={t} className={t % 20 ? "odd" : ""} style={{ left: pct(pos(t)) }}>{t}</span>)}<span className="old" style={{ left: 0 }}>1830</span></div>
              <p className="when-state">Drug products withdrawn or removed from the market for reasons of safety or effectiveness.</p>
              <span className="veil on-day" /><span className="day-line on-day" /><span className="pill on-day" ref={pill} />
              <input ref={range} className="range" type="range" min={0} max={10000} defaultValue={Math.round(pos(start) * 1e4)} aria-label="Day" onKeyDown={keys} onChange={(e) => { free(); show(unpos(+e.target.value / 1e4)); }} />
            </div>
          </div>
          <ol className="rows">{rows.map((d) => <Row key={d.id} d={d} now={situation(d, y.current)} path={path} open={path && open === d.id} day={path && open === d.id ? y.current : 0} slip={path && open === d.id ? slip : null} onName={onName} />)}</ol>
          <span className="veil below on-day" /><span className="day-line below on-day" />
        </div>
        <div className="panel">
          {path ? (
            <>
              <h2 key="day" ref={head} />
              <ul>{groups.map((g) => (
                <li key={g.key} className={g.key}><p><b>{g.drugs.length}</b> {g.text}</p>
                  {g.key !== "before" && g.key !== "ended" && <p className="names">{g.drugs.map((d, n) => <span key={d.id}>{n > 0 && ", "}<button type="button" aria-pressed={open === d.id} onClick={() => find(d.id)}>{d.brand}</button></span>)}</p>}
                </li>
              ))}</ul>
              <Slip d={slipDrug} s={slip} />
            </>
          ) : <><h2 key="list">What a list stores</h2><p>The <a href={LIST}>FDA’s list</a> gives each of these {N} drugs one line. It says that the drug was withdrawn, without a date or a document. No day can be read from it.</p></>}
        </div>
      </div>
      <figcaption>
        <div>
          <p className="legend"><span><i className="seg thin recorded" />before approval</span><span><i className="seg settled" />on sale, no doubt on record</span><span><i className="seg contested" />on sale, in doubt</span><span><i className="seg reversed" />gone, still approved</span><span><i className="seg contested open" />end not announced or not found</span><span><i className="hole" />a dated document</span></p>
          <p><b>Fig. 1 | Fifty-four paths, and any day through them.</b> Each row is one drug, from its first published trial to the end of its approval. Click a row to open the four lanes behind it: the evidence, the label, the market and the approval. The shape on top counts the rows on every day, with the drugs on sale above the line and the drugs that were gone but still approved below it. Everything right of the day is dimmed, because it had not happened yet. The years before 1945 are squeezed.</p>
        </div>
        <p className="files"><span>This day at print size</span> <button type="button" onClick={() => saveFigure(<BoardPrint day={y.current} />, `fig-1-${iso(y.current)}`, "svg")}>SVG</button> <button type="button" onClick={() => saveFigure(<BoardPrint day={y.current} />, `fig-1-${iso(y.current)}`, "png")}>PNG</button></p>
      </figcaption>
    </figure>
  );
}
