// The figures, drawn in points at a journal's double-column width (183 mm): text of 6 to 8 pt, tick marks, units, no
// gridlines, no colored text. Color is always the status: recorded, settled, contested, reversed. On the screen a figure
// takes the colors and the font of the site. A saved one gets print colors and Helvetica or Arial.
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactElement, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { CHECK, CHECKED_DRUGS, GRID, type Cell } from "../drugs/check";
import { COMMUNITY_LABEL, DRUGS, STEP_NAME, onMarket, onPaper, stepOf, utc, type Axis, type Drug, type Step } from "../drugs/data";
import { AXIS_WORD, LANES, LANE_OF, N, answers, at, dayFirst, endOf, lasted, lower, spans, uncontested, when } from "./path";

const FULL = 519, SINGLE = 252;
const PRINT: Record<string, string> = { ground: "#fff", board: "#fff", ink: "#000", text: "#222", soft: "#5B6368", rule: "#C8CDD0", on: "#000", accent: "#000", recorded: "#8A8F93", settled: "#009E73", contested: "#E69F00", reversed: "#D55E00", fig: "Helvetica, Arial, sans-serif" };
const FONT = "var(--fig)", GROUND = "var(--ground)", INK = "var(--ink)", TEXT = "var(--text)", SOFT = "var(--soft)", GRAY = "var(--recorded)", ON = "var(--on)";
export const hue = (a: Axis) => `var(--${a.toLowerCase()})`;

// ── Text ──
let pen: CanvasRenderingContext2D | null = null;
/** Measured in the font of the screen, which is a little wider than the one of the saved file. */
function widthOf(text: string, size: number, bold = false) {
  pen ??= document.createElement("canvas").getContext("2d");
  if (!pen) return text.length * size * 0.55;
  pen.font = `${bold ? "bold " : ""}${size * 10}px Geist, Helvetica, Arial, sans-serif`;
  return pen.measureText(text).width / 10;
}
function wrap(text: string, width: number, size: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (line && widthOf(next, size) > width) { lines.push(line); line = word; } else line = next;
  }
  return [...lines, line];
}
const Lines = ({ x, y, lines, size, lead, ...rest }: { x: number; y: number; lines: string[]; size: number; lead: number; fill?: string }) => (
  <text x={x} y={y} fontSize={size} {...rest}>{lines.map((l, i) => <tspan key={i} x={x} dy={i ? lead : 0}>{l}</tspan>)}</text>
);

// ── The frame of a figure: caption, the card over a mark, and the two downloads ──
type Bind = (id: string, label: string, body: (open: boolean) => ReactNode) => Record<string, unknown>;
type Card = { id: string; x: number; y: number; below: boolean; body: (open: boolean) => ReactNode; open: boolean };

function save(svg: SVGSVGElement, name: string, type: "svg" | "png") {
  const copy = svg.cloneNode(true) as SVGSVGElement, [, , w, h] = svg.getAttribute("viewBox")!.split(" ").map(Number), mm = (v: number) => (v * 25.4) / 72;
  copy.querySelectorAll("[data-ui]").forEach((n) => n.remove());
  copy.querySelectorAll("a").forEach((n) => n.replaceWith(...n.childNodes));
  copy.querySelectorAll("[tabindex]").forEach((n) => { n.removeAttribute("tabindex"); n.removeAttribute("role"); });
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg"); copy.setAttribute("width", `${mm(w).toFixed(2)}mm`); copy.setAttribute("height", `${mm(h).toFixed(2)}mm`); copy.removeAttribute("class");
  const text = new XMLSerializer().serializeToString(copy).replace(/var\(--([a-z]+)\)/g, (_, k: string) => PRINT[k]);
  const give = (url: string) => { const a = document.createElement("a"); a.href = url; a.download = `${name}.${type}`; document.body.append(a); a.click(); a.remove(); };
  const url = URL.createObjectURL(new Blob([text], { type: "image/svg+xml" }));
  if (type === "svg") { give(url); setTimeout(() => URL.revokeObjectURL(url), 1000); return; }
  const img = new Image();
  img.onload = () => {
    // 600 dots per inch at the printed width
    const c = document.createElement("canvas"), k = 600 / 72; c.width = Math.round(w * k); c.height = Math.round(h * k);
    const g = c.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    c.toBlob((b) => { if (b) { const u = URL.createObjectURL(b); give(u); setTimeout(() => URL.revokeObjectURL(u), 1000); } URL.revokeObjectURL(url); }, "image/png");
  };
  img.src = url;
}
/** Draws a figure out of sight and saves it. */
export function saveFigure(figure: ReactElement, name: string, type: "svg" | "png") {
  const box = document.createElement("div"), root = createRoot(box);
  flushSync(() => root.render(figure));
  save(box.querySelector("svg")!, name, type); root.unmount();
}

export function Figure({ n, title, caption, file, long = false, from = 760, draw }: { n: number; title: string; caption: ReactNode; file: string; long?: boolean; from?: number; draw: (wide: boolean, bind: Bind, active: string | null) => ReactNode }) {
  const box = useRef<HTMLDivElement>(null), [wide, setWide] = useState(true), [card, setCard] = useState<Card | null>(null);
  useLayoutEffect(() => {
    const el = box.current!, fit = () => setWide(el.clientWidth >= from), o = new ResizeObserver(fit);
    fit(); o.observe(el); return () => o.disconnect();
  }, []);
  // Lines are broken by measuring them, so draw once more when the font has arrived.
  const [, again] = useState(0);
  useEffect(() => { let on = true; document.fonts.ready.then(() => on && again(1)); return () => { on = false; }; }, []);
  useEffect(() => { setCard(null); }, [file]);
  useEffect(() => {
    if (!card?.open) return;
    const off = (e: MouseEvent) => { if (!(e.target as Element).closest?.(".card,[data-mark]")) setCard(null); };
    const esc = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape") setCard(null); };
    document.addEventListener("click", off); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("click", off); document.removeEventListener("keydown", esc); };
  }, [card?.open]);
  const bind: Bind = (id, label, body) => {
    const put = (el: Element, open: boolean) => {
      const a = (el.querySelector("[data-at]") ?? el).getBoundingClientRect(), b = box.current!.getBoundingClientRect(), half = Math.min(150, b.width / 2), y = a.top - b.top;
      setCard({ id, body, open, below: a.top < 290, x: Math.max(half, Math.min(b.width - half, a.left + a.width / 2 - b.left)), y: a.top < 290 ? y + a.height + 8 : y - 8 });
    };
    const close = () => setCard((c) => (c?.open ? c : null));
    return {
      "data-mark": id, tabIndex: 0, role: "button", "aria-label": label || undefined,
      onPointerEnter: (e: PointerEvent) => { if (e.pointerType === "mouse" && !card?.open) put(e.currentTarget, false); }, onPointerLeave: close,
      onFocus: (e: { currentTarget: Element }) => { if (!card?.open && e.currentTarget.matches(":focus-visible")) put(e.currentTarget, false); }, onBlur: close,
      onClick: (e: { currentTarget: Element }) => put(e.currentTarget, true),
      onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); put(e.currentTarget, true); } },
    };
  };
  const get = (type: "svg" | "png") => save(box.current!.querySelector("svg")!, file, type);
  return (
    <figure id={`fig-${n}`} className="figure">
      <div ref={box} className={`plate ${wide ? "wide" : "narrow"}`}>
        {draw(wide, bind, card?.id ?? null)}
        {card && <div className={`card ${card.below ? "below" : ""} ${card.open ? "open" : ""}`} style={{ left: card.x, top: card.y }} role={card.open ? "dialog" : "tooltip"}>{card.body(card.open)}</div>}
      </div>
      <figcaption>
        <p className={long ? "long" : ""}><b>Fig. {n} | {title}</b> {caption}</p>
        <p className="files"><span>Figure at print size</span> <button type="button" onClick={() => get("svg")}>SVG</button> <button type="button" onClick={() => get("png")}>PNG</button></p>
      </figcaption>
    </figure>
  );
}

/** What a card says about one step. Opened with a click, it links to the document and to the receipt. */
const stepCard = (d: Drug, s: Step) => (open: boolean) => (
  <>
    <p className="card-date">{when(s.date)}</p>
    <p>{d.brand}, {lower(s.name)}</p>
    <p className="card-what">{dayFirst(s.reason)}</p>
    {s.quote && <p className="card-quote">“{s.quote}”</p>}
    <p className="card-ref">{open ? <><a href={`#receipt-${s.id}`}>Open the receipt</a> <a href={s.url}>Open the document</a></> : "Click for the receipt and the document."}</p>
  </>
);

// ── Marks and axes ──
/** The open diamond of a journal notice. */
const Mark = ({ x, y, r = 2.3 }: { k: "g"; x: number; y: number; r?: number }) => <path d={`M${x} ${y - r * 1.25}L${x + r * 1.1} ${y}L${x} ${y + r * 1.25}L${x - r * 1.1} ${y}Z`} fill={GROUND} stroke={INK} strokeWidth={0.8} />;
const Letter = ({ x = 0, y, children, size = 8 }: { x?: number; y: number; children: string; size?: number }) => <text x={x} y={y} fontSize={size} fontWeight={700}>{children}</text>;
const Tick = ({ x1, x2, y1, y2, w = 0.5 }: { x1: number; x2: number; y1: number; y2: number; w?: number }) => <line x1={x1} x2={x2} y1={y1} y2={y2} stroke={INK} strokeWidth={w} />;

function XAxis({ y, x, from, to, ticks, minor = [], label, size }: { y: number; x: (v: number) => number; from: number; to: number; ticks: number[]; minor?: number[]; label: string; size: number }) {
  return (
    <g fontSize={size - 1}>
      <Tick x1={x(from)} x2={x(to)} y1={y} y2={y} />
      {minor.map((t) => <Tick key={`m${t}`} x1={x(t)} x2={x(t)} y1={y} y2={y + 1.6} w={0.35} />)}
      {ticks.map((t) => <g key={t}><Tick x1={x(t)} x2={x(t)} y1={y} y2={y + 3} /><text x={x(t)} y={y + 3 + size} textAnchor="middle">{String(t).replace("-", "−")}</text></g>)}
      <text x={(x(from) + x(to)) / 2} y={y + 5 + size * 2.15} textAnchor="middle" fontSize={size}>{label}</text>
    </g>
  );
}
const range = (a: number, b: number, step: number) => Array.from({ length: Math.floor((b - a) / step + 1e-9) + 1 }, (_, i) => a + i * step);

const years = (v: number[]) => Math.ceil(Math.max(...v) / 5) * 5;
export const AFTER = years(DRUGS.map(onPaper)), BEFORE = Math.floor((Math.min(...DRUGS.map((d) => at(d.steps[0].date) - at(stepOf(d, "b").date))) - 0.3) / 5) * 5;
const FIRST = Math.floor((Math.min(...DRUGS.map((d) => at(d.steps[0].date))) - 0.5) / 5) * 5, LAST = Math.ceil((Math.max(...DRUGS.map((d) => at(endOf(d)))) + 0.5) / 5) * 5;
const BY_APPROVAL = [...DRUGS].sort((a, b) => at(stepOf(a, "b").date) - at(stepOf(b, "b").date));
const laneNo = (s: Step) => LANES.findIndex((l) => l.key === LANE_OF[s.key]);

/** The four lanes of one drug: what the evidence, the label, the market and the approval said, from when to when. */
function Lanes({ d, x, y, h, words = 0 }: { d: Drug; x: (date: string) => number; y: (lane: number) => number; h: number; words?: number }) {
  return <>{LANES.map(({ key }, k) => spans(d)[key].map((s) => {
    const a = x(s.from), w = Math.max(0.9, x(s.to) - a);
    return <g key={key + s.word}><rect x={a} y={y(k) - h / 2} width={w} height={h} fill={hue(s.axis)} />{words > 0 && widthOf(s.word, words) + 7 < w && <text x={a + 5} y={y(k) + words * 0.34} fontSize={words} fill={ON}>{s.word}</text>}</g>;
  }))}{d.steps.some((s) => s.key === "f") && <rect x={x(endOf(d)) - h * 0.22} y={y(3) - h / 2} width={h * 0.44} height={h} fill={hue("REVERSED")} />}</>;
}
const Dots = ({ d, x, y, r }: { d: Drug; x: (date: string) => number; y: (lane: number) => number; r: number }) => <>{d.steps.map((s) => s.key === "g" ? <Mark key={s.id} k="g" x={x(s.date)} y={y(laneNo(s))} r={r} /> : <circle key={s.id} cx={x(s.date)} cy={y(laneNo(s))} r={r} fill={GROUND} stroke={INK} strokeWidth={0.7} />)}</>;

/** The calendar day of a year with a fraction. */
export const iso = (y: number) => { const n = Math.floor(y), a = Date.UTC(n, 0, 1), b = Date.UTC(n + 1, 0, 1); return new Date(a + Math.round(((y - n) * (b - a)) / 864e5) * 864e5).toISOString().slice(0, 10); };

// ── Fig. 1 for print: the board, with the day that the reader chose ──
export function BoardPrint({ day }: { day: number }) {
  const x0 = 88, x1 = 398, x = (v: number) => x0 + ((v - FIRST) / (LAST - FIRST)) * (x1 - x0), P = 7.6, block = 4 * P + 9, top = 24, bottom = top + N * block - 5, bx = 424;
  const date = iso(day), key: [Axis, string][] = [["RECORDED", "Recorded"], ["SETTLED", "Settled"], ["CONTESTED", "Contested"], ["REVERSED", "Reversed"]];
  let left = 0;
  return (
    <svg viewBox={`0 0 ${FULL} ${bottom + 28}`} fontFamily={FONT} fontSize={7} fill={INK}>
      <Letter y={7}>a</Letter><Letter x={bx - 12} y={7}>b</Letter><text x={bx} y={7} fontWeight={700}>{when(date)}</text>
      {key.map(([a, t]) => { const g = <g key={t} transform={`translate(${x0 + left} 7)`} fontSize={6.5}><rect y={-4.6} width={9} height={4.8} fill={hue(a)} /><text x={12}>{t}</text></g>; left += 24 + widthOf(t, 6.5); return g; })}
      {BY_APPROVAL.map((d, i) => {
        const y = (k: number) => top + i * block + k * P + P / 2, say = answers(d, day);
        return (
          <g key={d.id}>
            <text x={0} y={y(0) + 2.6}>{d.brand}</text><text x={0} y={y(1) + 2.6} fontSize={6} fill={SOFT}>{d.name}</text>
            {LANES.map(({ key: k, name }, j) => <g key={k} fontSize={6}><text x={x0 - 5} y={y(j) + 2.1} textAnchor="end" fill={SOFT}>{name}</text>{say[k] && <><rect x={bx} y={y(j) - 2.3} width={4.6} height={4.6} fill={hue(say[k]!.axis)} /><text x={bx + 7.5} y={y(j) + 2.1}>{say[k]!.word}</text></>}</g>)}
            <Lanes d={d} x={(t) => x(at(t))} y={y} h={5} /><Dots d={d} x={(t) => x(at(t))} y={y} r={1.6} />
          </g>
        );
      })}
      <line x1={x(day)} x2={x(day)} y1={top - 5} y2={bottom + 3} stroke={INK} strokeWidth={0.8} />
      <XAxis y={bottom + 3} x={x} from={FIRST} to={LAST} ticks={range(FIRST, LAST, 5)} minor={range(FIRST, LAST, 1)} label="Year" size={7} />
    </svg>
  );
}

// ── Fig. 2: how the statuses are shared out over time ──
const share = (v: number[]) => { let p = 100; const pts: [number, number][] = [[0, 100]]; for (const t of [...v].sort((a, b) => a - b)) { pts.push([t, p]); p -= 100 / v.length; pts.push([t, p]); } return pts; };
/** When the share still holding falls below p percent. */
const falls = (v: number[], p: number) => [...v].sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(((100 - p) / 100) * v.length + 1e-9))];
export function Shares(wide: boolean) {
  const S = wide ? 7 : 9, W = wide ? 380 : SINGLE, x0 = 34, x1 = W - 8, y0 = 8, y1 = 172;
  const x = (v: number) => x0 + (v / AFTER) * (x1 - x0), y = (p: number) => y1 - (p / 100) * (y1 - y0);
  const calm = DRUGS.map(uncontested), sold = DRUGS.map(onMarket), paper = DRUGS.map(onPaper), zero = DRUGS.map(() => 0), end = DRUGS.map(() => AFTER);
  const line = (p: [number, number][]) => p.map(([a, b]) => `${x(a).toFixed(2)} ${y(b).toFixed(2)}`).join("L");
  const areas = [[zero, calm, "SETTLED", "Uncontested"], [calm, sold, "CONTESTED", wide ? "Contested, still on sale" : "Contested"], [sold, paper, "REVERSED", wide ? "Pulled, still approved" : "Pulled"]] as const;
  /** The row in which an area is widest has the most room for its name. */
  const spot = (from: number[], to: number[], text: string) => { const rows = range(100 / (2 * N), 100, 100 / N).map((p) => ({ p, a: falls(from, p + 1e-6), b: falls(to, p + 1e-6) })).sort((m, n) => n.b - n.a - (m.b - m.a)); const r = rows[0]; return <text x={(x(r.a) + x(r.b)) / 2} y={y(r.p) + S * 0.34} textAnchor="middle" fontSize={S}>{text}</text>; };
  const mid = [calm, sold, paper].map((v) => falls(v, 50));
  return (
    <svg viewBox={`0 0 ${W} ${y1 + 26}`} fontFamily={FONT} fontSize={S} fill={INK} role="img" aria-label={`Share of the ${N} drugs in each status, by years since approval. Half were contested after ${mid[0].toFixed(1)} years, off the market after ${mid[1].toFixed(1)} and no longer approved after ${mid[2].toFixed(1)}.`}>
      {areas.map(([a, b, axis]) => <path key={axis} d={`M${line(share([...b]))}L${line([...share([...a])].reverse())}Z`} fill={hue(axis)} fillOpacity={0.3} />)}
      {[...areas].reverse().map(([, b, axis]) => <path key={axis} d={`M${line(share([...b]))}`} fill="none" stroke={hue(axis)} strokeWidth={1.8} strokeLinejoin="round" />)}
      <line x1={x0} x2={x1} y1={y(50)} y2={y(50)} stroke={SOFT} strokeWidth={0.5} strokeDasharray="1.5 2.5" />
      {areas.map(([a, b, axis, text]) => <g key={axis}>{spot([...a], [...b], text)}</g>)}{spot(paper, end, "Approval ended")}
      {mid.map((v, i) => <g key={i}><circle cx={x(v)} cy={y(50)} r={2.6} fill={GROUND} stroke={INK} strokeWidth={0.9} /><text x={x(v) + 5} y={y(50) - 3.6} fontSize={S + 0.5} fontWeight={700}>{v.toFixed(1)}{wide && " years"}</text></g>)}
      <Tick x1={x0} x2={x0} y1={y0} y2={y1} />
      {range(0, 100, 25).map((p) => <g key={p}><Tick x1={x0 - 3} x2={x0} y1={y(p)} y2={y(p)} /><text x={x0 - 5} y={y(p) + S * 0.32} textAnchor="end" fontSize={S - 1}>{p}</text></g>)}
      <text transform={`translate(${x0 - S * 3} ${(y0 + y1) / 2}) rotate(-90)`} textAnchor="middle">Share of drugs (%)</text>
      <XAxis y={y1} x={x} from={0} to={AFTER} ticks={range(0, AFTER, 5)} minor={range(0, AFTER, 1)} label="Years since FDA approval" size={S} />
    </svg>
  );
}

// ── Fig. 3: the path of one drug, with a column for every receipt ──
export const Path = (d: Drug, day: number | null, setDay: (v: number | null) => void) => (wide: boolean, bind: Bind) => {
  const n = d.steps.length, t0 = Math.floor(at(d.steps[0].date) - 0.25), t1 = Math.ceil(at(d.steps[n - 1].date) + 0.25), len = t1 - t0, every = len > 36 ? 10 : len > 14 ? 5 : 2;
  const ticks = range(Math.ceil(t0 / every) * every, t1, every), small = range(t0, t1, 1), label = `Path of ${d.brand}: ${d.steps.map((s) => `${s.name}, ${when(s.date)}`).join("; ")}.`;
  const foot = (s: Step) => (s.key === "g" ? null : s.toAxis);
  if (wide) {
    const left = 46, right = 8, x = (v: number) => left + ((v - t0) / len) * (FULL - left - right), y = (k: number) => 28 + k * 12.5, h = 8.4, under = y(3) + h / 2, turn = under + 9, col = FULL / n, w = col - 6, top = under + 48, xs = d.steps.map((s) => x(at(s.date)));
    const cols = d.steps.map((s) => ({ s, name: wrap(s.name, w, 7), what: wrap(dayFirst(s.reason), w, 6) }));
    const nameH = Math.max(...cols.map((c) => c.name.length)) * 8.2, whatH = Math.max(...cols.map((c) => c.what.length)) * 7.4, end = top + 8 + nameH + 3 + whatH + 5, H = end + 18;
    const read = (e: PointerEvent<SVGRectElement>) => { const r = e.currentTarget.getBoundingClientRect(); setDay(Math.max(t0, Math.min(t1, t0 + ((e.clientX - r.left) / r.width) * len))); };
    return (
      <svg viewBox={`0 0 ${FULL} ${H}`} fontFamily={FONT} fontSize={7} fill={INK} role="group" aria-label={label}>
        <Tick x1={x(t0)} x2={x(t1)} y1={15} y2={15} />
        {small.map((t) => <Tick key={t} x1={x(t)} x2={x(t)} y1={13.4} y2={15} w={0.35} />)}
        {ticks.map((t) => <g key={t}><Tick x1={x(t)} x2={x(t)} y1={12} y2={15} /><text x={x(t)} y={9} textAnchor={x(t) > FULL - 9 ? "end" : "middle"} fontSize={6}>{t}</text></g>)}
        {LANES.map(({ key, name }, k) => <text key={key} x={left - 7} y={y(k) + 2.2} textAnchor="end" fontSize={6.5}>{name}</text>)}
        {d.steps.map((s, i) => <path key={s.id} d={`M${xs[i]} ${y(laneNo(s))}V${turn}L${i * col + 1.5} ${top - 14}V${end + 10}`} fill="none" stroke={INK} strokeWidth={0.45} data-line={s.id} />)}
        <Lanes d={d} x={(t) => x(at(t))} y={y} h={h} words={6} />
        <rect data-ui x={x(t0)} y={16} width={x(t1) - x(t0)} height={under - 12} fill="transparent" style={{ cursor: "crosshair", touchAction: "pan-y" }} onPointerMove={read} onPointerDown={read} onPointerLeave={(e) => { if (e.pointerType === "mouse") setDay(null); }} />
        {cols.map(({ s, name, what }, i) => {
          const cx = i * col + 1.5, f = foot(s);
          return (
            <g key={s.id} {...bind(`f-${s.id}`, "", stepCard(d, s))} className="mark fan">
              <g data-at>{s.key === "g" ? <Mark k="g" x={xs[i]} y={y(laneNo(s))} r={2} /> : <circle cx={xs[i]} cy={y(laneNo(s))} r={2} fill={GROUND} stroke={INK} strokeWidth={0.8} />}</g>
              <text x={cx + 3.5} y={top - 3} fontWeight={700}>{when(s.date, true)}</text>
              <Lines x={cx + 3.5} y={top + 6} lines={name} size={7} lead={8.2} />
              <Lines x={cx + 3.5} y={top + 6 + nameH + 3} lines={what} size={6} lead={7.4} fill={TEXT} />
              {f ? <><rect x={cx + 3.5} y={end - 4.4} width={4.6} height={4.6} fill={hue(f)} /><text x={cx + 10.5} y={end} fontSize={6}>{AXIS_WORD[f]}</text></> : <text x={cx + 3.5} y={end} fontSize={6}>Flags the paper</text>}
              <text x={cx + 3.5} y={end + 8} fontSize={6} fill={SOFT}>{COMMUNITY_LABEL[s.community]}</text>
              <rect data-ui x={i * col} y={top - 12} width={col} height={H - top + 12} fill="transparent" />
              <circle data-ui cx={xs[i]} cy={y(laneNo(s))} r={4.5} fill="transparent" />
            </g>
          );
        })}
        {day !== null && <g data-ui pointerEvents="none"><line x1={x(day)} x2={x(day)} y1={12} y2={under + 3} stroke="var(--accent)" strokeWidth={0.9} /><rect x={x(day) - 25} y={0.5} width={50} height={12} rx={6} fill="var(--accent)" /><text x={x(day)} y={8.9} textAnchor="middle" fontSize={6.5} fontWeight={500} fill="var(--on-accent)">{when(iso(day), true)}</text></g>}
      </svg>
    );
  }
  // On a phone time runs down, and the four lanes stand side by side.
  const S = 8.6, left = 96, w = SINGLE - left - 2, lx = (k: number) => 32 + k * 11, bw = 8;
  let yy = 24;
  const rows = d.steps.map((s) => { const name = wrap(s.name, w, S), what = wrap(dayFirst(s.reason), w, S - 0.6), y = yy; yy += S * 1.2 * (name.length + 1) + (S + 1.6) * what.length + S * 1.3 + 14; return { s, name, what, y }; });
  const y0 = 20, y1 = rows[n - 1].y + 4, y = (v: number) => y0 + ((v - t0) / len) * (y1 - y0);
  return (
    <svg viewBox={`0 0 ${SINGLE} ${yy}`} fontFamily={FONT} fontSize={S} fill={INK} role="group" aria-label={label}>
      {LANES.map(({ key, name }, k) => <text key={key} x={lx(k)} y={10} textAnchor="middle" fontSize={S - 1}>{name[0]}</text>)}
      <Tick x1={24} x2={24} y1={y0} y2={y1} />
      {ticks.map((t) => <g key={t}><Tick x1={21} x2={24} y1={y(t)} y2={y(t)} /><text x={19.5} y={y(t) + S * 0.33} textAnchor="end" fontSize={S - 1.2}>{t}</text></g>)}
      {LANES.map(({ key }, k) => spans(d)[key].map((s) => <rect key={key + s.word} x={lx(k) - bw / 2} y={y(at(s.from))} width={bw} height={Math.max(0.9, y(at(s.to)) - y(at(s.from)))} fill={hue(s.axis)} />))}
      {rows.map(({ s, name, what, y: ry }) => {
        const py = y(at(s.date)), k = laneNo(s), f = foot(s), ny = ry + S * 1.25, wy = ny + S * 1.2 * name.length, fy = wy + (S + 1.6) * what.length + 1;
        return (
          <g key={s.id} {...bind(`f-${s.id}`, "", stepCard(d, s))} className="mark fan">
            <path d={`M${lx(k)} ${py}H${lx(3) + bw / 2 + 4}L${left - 9} ${ry - 3}H${left - 3}`} fill="none" stroke={INK} strokeWidth={0.5} />
            <g data-at>{s.key === "g" ? <Mark k="g" x={lx(k)} y={py} r={2.2} /> : <circle cx={lx(k)} cy={py} r={2.2} fill={GROUND} stroke={INK} strokeWidth={0.8} />}</g>
            <text x={left} y={ry} fontWeight={700}>{when(s.date, true)}</text>
            <Lines x={left} y={ny} lines={name} size={S} lead={S * 1.2} />
            <Lines x={left} y={wy} lines={what} size={S - 0.6} lead={S + 1.6} fill={TEXT} />
            {f ? <><rect x={left} y={fy - 5.6} width={5.8} height={5.8} fill={hue(f)} /><text x={left + 9} y={fy} fontSize={S - 0.6}>{AXIS_WORD[f]}</text></> : <text x={left} y={fy} fontSize={S - 0.6}>Flags the paper</text>}
            <text x={SINGLE - 2} y={fy} textAnchor="end" fontSize={S - 0.6} fill={SOFT}>{COMMUNITY_LABEL[s.community]}</text>
            <rect data-ui x={left - 3} y={ry - S} width={w + 5} height={fy - ry + S + 4} fill="transparent" />
          </g>
        );
      })}
    </svg>
  );
};

/** The four lanes without words, for lists. All of them share one scale: years since the approval. */
export function Mini({ d, step }: { d: Drug; step?: Step }) {
  const W = 220, H = 50, b = at(stepOf(d, "b").date), x = (date: string) => 2 + ((at(date) - b - BEFORE) / (AFTER - BEFORE)) * (W - 4), y = (k: number) => 5.5 + k * 11;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mini" role="img" aria-label={LANES.map(({ key, name }) => `${name}: ${spans(d)[key].map((s) => `${s.word} for ${lasted(s.from, s.to)}`).join(", then ")}`).join(". ")}>
      <line x1={x(stepOf(d, "b").date)} x2={x(stepOf(d, "b").date)} y1={0} y2={H - 4} stroke="var(--line)" strokeWidth={0.8} />
      <line x1={2} x2={W - 2} y1={H - 4} y2={H - 4} stroke="var(--rule)" strokeWidth={0.8} />
      {range(BEFORE, AFTER, 5).map((t) => { const tx = 2 + ((t - BEFORE) / (AFTER - BEFORE)) * (W - 4); return <line key={t} x1={tx} x2={tx} y1={H - 4} y2={H - 1} stroke="var(--rule)" strokeWidth={0.8} />; })}
      <Lanes d={d} x={x} y={y} h={7} />
      {step && <circle cx={x(step.date)} cy={y(laneNo(step))} r={4.6} fill={GROUND} stroke={INK} strokeWidth={1.8} />}
    </svg>
  );
}

// ── Fig. 4: the blind check ──
const CELLS = GRID.flatMap((r) => r.cells), DATED = CELLS.filter((c) => c.table && c.blind);
const months = (c: Cell) => (at(c.blind) - at(c.table)) * 12;
export const apart = (c: Cell) => { const m = Math.abs(months(c)), days = Math.round(Math.abs(utc(c.blind).getTime() - utc(c.table).getTime()) / 864e5); return `${m >= 1 ? `${Math.round(m)} months` : `${days} days`} ${months(c) < 0 ? "earlier" : "later"}`; };
const SHORT: Record<string, string> = { a: "First trial", b: "Approval", c: "First evidence of harm", d: "First label warning", e: "Removal", f: "End of approval", g: "Journal notice" };
export const DATED_COUNT = DATED.length;
/** A date in dispute is contested, so it takes that color, with a black edge to stand out. */
const Dot = ({ c, x, y, r }: { c: Cell; x: number; y: number; r: number }) => <circle cx={x} cy={y} r={c.same ? r : r + 0.5} fill={!c.same ? hue("CONTESTED") : c.table ? INK : GROUND} stroke={c.same && c.table ? "none" : INK} strokeWidth={0.7} />;

export function Check(wide: boolean, bind: Bind) {
  const S = wide ? 7 : 8.6, W = wide ? FULL : SINGLE, ax0 = wide ? 38 : 34, ax1 = wide ? 262 : W - 6, ay0 = 14, ay1 = wide ? 112 : 128, LO = -20, HI = 5;
  const x = (v: number) => ax0 + ((v - FIRST) / (LAST - FIRST)) * (ax1 - ax0), y = (m: number) => ay1 - ((m - LO) / (HI - LO)) * (ay1 - ay0);
  const bx = wide ? 300 : 0, by = wide ? 0 : ay1 + 46, name = wide ? 82 : 96, cw = (W - bx - name - (wide ? 12 : 2)) / CHECKED_DRUGS.length, rh = wide ? 13.2 : 17, gy = by + 26;
  const cell = (c: Cell) => (c.same ? (c.table ? `both gave ${when(c.table)}` : "neither found a document") : `table ${when(c.table)}, blind check ${when(c.blind)}`);
  const body = (c: Cell) => (open: boolean) => <><p className="card-date">{c.brand}</p><p>{STEP_NAME[c.key]}</p><p className="card-what">{c.same ? (c.table ? `Both gave ${when(c.table)}.` : "Neither found a document.") : `Table: ${when(c.table)}. Blind check: ${when(c.blind)}, ${apart(c)}.`}</p>{open && c.found && <p className="card-ref"><a href={`#receipt-${c.id}`}>Open the receipt</a></p>}</>;
  return (
    <svg viewBox={`0 0 ${W} ${wide ? 142 : gy + 7 * rh + 34}`} fontFamily={FONT} fontSize={S} fill={INK} role="group" aria-label={`The blind check agreed on ${CHECK.same} of ${CHECK.compared} steps.`}>
      <Letter y={S}>a</Letter>
      <Tick x1={ax0} x2={ax0} y1={ay0} y2={ay1} />
      {range(LO, HI, 5).map((m) => <g key={m}><Tick x1={ax0 - 3} x2={ax0} y1={y(m)} y2={y(m)} /><text x={ax0 - 5} y={y(m) + S * 0.32} textAnchor="end" fontSize={S - 1}>{String(m).replace("-", "−")}</text></g>)}
      <text transform={`translate(${ax0 - S * 3.4} ${(ay0 + ay1) / 2}) rotate(-90)`} textAnchor="middle">Difference (months)</text>
      <XAxis y={ay1} x={x} from={FIRST} to={LAST} ticks={range(FIRST, LAST, 10)} minor={range(FIRST, LAST, 5)} label="Date in the table (year)" size={S} />
      <line x1={ax0} x2={ax1} y1={y(0)} y2={y(0)} stroke={GRAY} strokeWidth={0.5} />
      {[...DATED].sort((p, q) => Number(q.same) - Number(p.same)).map((c) => (
        <g key={c.id} {...bind(`d-${c.id}`, `${c.brand}, ${lower(STEP_NAME[c.key])}: ${cell(c)}`, body(c))} className="mark">
          <g data-at>{c.same ? <circle cx={x(at(c.table))} cy={y(months(c))} r={2} fill={GROUND} stroke={INK} strokeWidth={0.6} /> : <Dot c={c} x={x(at(c.table))} y={y(months(c))} r={2} />}</g>
          <circle data-ui cx={x(at(c.table))} cy={y(months(c))} r={5} fill="transparent" />
        </g>
      ))}
      {DATED.filter((c) => !c.same).map((c) => {
        const cx = x(at(c.table)), cy = y(months(c)), far = Math.abs(months(c)) > 3, ty = far ? cy : cy + 20;
        return <g key={c.id}>{!far && <Tick x1={cx} x2={cx} y1={cy + 3.4} y2={ty - S * 0.95} w={0.45} />}<Lines x={far ? cx + 5 : cx - 2} y={far ? ty + S * 0.33 : ty} size={S - 1} lead={S + 0.4} lines={[`${c.brand}, ${lower(SHORT[c.key])}`, apart(c)]} /></g>;
      })}
      <Letter x={bx} y={by + S}>b</Letter>
      {CHECKED_DRUGS.map((d, i) => <text key={d.id} x={bx + name + (i + 0.5) * cw} y={gy - 8} textAnchor="middle" fontSize={S - 0.6}>{d.brand}</text>)}
      {GRID.map((r, j) => (
        <g key={r.key}>
          <text x={bx + (wide ? 9 : 0)} y={gy + (j + 0.5) * rh + S * 0.32} fontSize={S - 0.4}>{SHORT[r.key]}</text>
          {r.cells.map((c, i) => {
            const cx = bx + name + (i + 0.5) * cw, cy = gy + (j + 0.5) * rh;
            return <g key={c.id} {...bind(`m-${c.id}`, `${c.brand}, ${lower(r.name)}: ${cell(c)}`, body(c))} className="mark"><g data-at><Dot c={c} x={cx} y={cy} r={2.9} /></g><rect data-ui x={cx - cw / 2} y={cy - rh / 2} width={cw} height={rh} fill="transparent" /></g>;
          })}
        </g>
      ))}
      <g transform={`translate(${bx + (wide ? 9 : 0)} ${gy + 7 * rh + (wide ? 12 : 18)})`} fontSize={S - 0.6}>
        {([[{ same: true, table: "x" }, "Same date"], [{ same: false, table: "x" }, "Different date"], [{ same: true, table: "" }, "Not found by either"]] as const).map(([c, t], i) => <g key={t} transform={`translate(${(wide ? [0, 52, 118] : [0, 62, 138])[i]} 0)`}><Dot c={c as Cell} x={3} y={-S * 0.32} r={2.6} /><text x={9}>{t}</text></g>)}
      </g>
    </svg>
  );
}
