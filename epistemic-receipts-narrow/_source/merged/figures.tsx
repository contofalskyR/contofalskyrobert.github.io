// The figures, drawn in points at a journal's double-column width (183 mm): text of 6 to 8 pt, tick marks, units, no
// gridlines, no colored text. Color is always the status: recorded, settled, contested, reversed. On the screen a figure
// takes the colors and the font of the site. A saved one gets print colors and Helvetica or Arial.
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactElement, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { CELLS, GAPS, count, gap, type Cell, type Gap } from "./check";
import { COMMUNITY_LABEL, DRUGS, STEP_NAME, median, stepOf, type Axis, type Drug, type Step, type StepKey } from "./data";
import { hue } from "./lanes";
import { SHAPE, layerPath } from "./shape";
import { AXIS_WORD, KEYS, LANES, LANE_OF, N, OLD, STRIP, TODAY, answers, at, dayFirst, firstDoubt, iso, lasted, line, lower, marks, pos, situation, spans, tally, waits, when, years, type Situation, type Span } from "./path";

const FULL = 519, SINGLE = 252;
const PRINT: Record<string, string> = { ground: "#fff", board: "#fff", ink: "#000", text: "#222", soft: "#5B6368", rule: "#C8CDD0", on: "#000", accent: "#000", recorded: "#8A8F93", settled: "#009E73", contested: "#E69F00", reversed: "#D55E00", fig: "Helvetica, Arial, sans-serif" };
const FONT = "var(--fig)", GROUND = "var(--ground)", INK = "var(--ink)", TEXT = "var(--text)", SOFT = "var(--soft)", GRAY = "var(--recorded)", ON = "var(--on)";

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
  const put = (piece: string, glued: boolean) => { const next = line ? `${line}${glued ? "" : " "}${piece}` : piece; if (line && widthOf(next, size) > width) { lines.push(line); line = piece; } else line = next; };
  for (const word of text.split(" ")) {
    if (widthOf(word, size) <= width) { put(word, false); continue; }
    // A word wider than its column breaks after a hyphen, and a chemical name wherever it has to.
    word.split(/(?<=[-/])/).forEach((part, i) => {
      let rest = part, first = i === 0;
      while (widthOf(rest, size) > width) { let n = rest.length - 1; while (n > 3 && widthOf(`${rest.slice(0, n)}-`, size) > width) n--; put(`${rest.slice(0, n)}-`, !first); first = false; lines.push(line); line = ""; rest = rest.slice(n); }
      put(rest, !first);
    });
  }
  return [...lines, line];
}
const Lines = ({ x, y, lines, size, lead, ...rest }: { x: number; y: number; lines: string[]; size: number; lead: number; fill?: string }) => (
  <text x={x} y={y} fontSize={size} {...rest}>{lines.map((l, i) => <tspan key={i} x={x} dy={i ? lead : 0}>{i < lines.length - 1 ? `${l} ` : l}</tspan>)}</text>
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
    <p className="card-date">{s.latest && "By "}{when(s.date)}</p>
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

/** Stripes for a stretch whose end no document gives. Every drawing defines its own, so a saved file stands alone. */
const Stripes = ({ id }: { id: string }) => <defs>{(["RECORDED", "SETTLED", "CONTESTED", "REVERSED"] as Axis[]).map((a) => <pattern key={a} id={`${id}-${a}`} width={3} height={3} patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width={3} height={3} fill={hue(a)} fillOpacity={0.2} /><rect width={1.2} height={3} fill={hue(a)} /></pattern>)}</defs>;
const paint = (s: Span, id: string) => (s.open ? `url(#${id}-${s.axis})` : hue(s.axis));
const laneNo = (s: Step) => LANES.findIndex((l) => l.key === LANE_OF[s.key]);
/** A dated document is a dot. A latest day is half a dot that points left. */
const Dot = ({ s, x, y, r }: { s: Step; x: number; y: number; r: number }) => s.key === "g" ? <Mark k="g" x={x} y={y} r={r} /> : s.latest ? <path d={`M${x + r * 0.9} ${y - r * 1.15}L${x - r * 1.1} ${y}L${x + r * 0.9} ${y + r * 1.15}Z`} fill={GROUND} stroke={INK} strokeWidth={0.7} strokeLinejoin="round" /> : <circle cx={x} cy={y} r={r} fill={GROUND} stroke={INK} strokeWidth={0.7} />;

// ── Fig. 1 for print: the board, with the day that the reader chose ──
const BRIEF: Record<Situation, [string, Axis | null]> = { evidence: ["on sale, harm in print", "CONTESTED"], warned: ["on sale, label warns", "CONTESTED"], back: ["back for some patients", "CONTESTED"], calm: ["on sale, no doubt on record", "SETTLED"], loose: ["on sale or already gone", "CONTESTED"], pulled: ["gone, still approved", "REVERSED"], noend: ["gone, no end found", "REVERSED"], before: ["not approved yet", null], partly: ["approval ended in part", null], ended: ["approval ended", null] };
export function BoardPrint({ day }: { day: number }) {
  const x0 = 98, x1 = 410, x = (v: number) => x0 + pos(v) * (x1 - x0), k = 1.35, base = 14 + SHAPE.TOP * k, low = base + SHAPE.LOW * k, P = 8.15, top = low + 14, bottom = top + N * P, bx = 419, n = tally(day);
  const rows = [...DRUGS].sort((a, b) => marks(b).e - marks(a).e || a.brand.localeCompare(b.brand)), sum = (v: Situation[]) => v.reduce((t, s) => t + n[s], 0);
  const key: [string, string][] = [[hue("SETTLED"), "On sale, no doubt on record"], [hue("CONTESTED"), "On sale, in doubt"], [hue("REVERSED"), "Gone, still approved"], ["url(#b-CONTESTED)", "End not announced or not found"]];
  let left = 0;
  return (
    <svg viewBox={`0 0 ${FULL} ${bottom + 40}`} fontFamily={FONT} fontSize={6.2} fill={INK}>
      <Stripes id="b" />
      <Letter y={7}>a</Letter><Letter y={top - 3}>b</Letter><text x={bx} y={top - 4} fontWeight={700} fontSize={7}>{when(iso(day))}</text>
      {SHAPE.UP.map((l, i) => <path key={`u${i}`} d={layerPath(SHAPE.UP, i, x, (v) => base - v * k)} fill={l.open ? `url(#b-${l.axis})` : hue(l.axis)} />)}
      {SHAPE.DOWN.map((l, i) => <path key={`d${i}`} d={layerPath(SHAPE.DOWN, i, x, (v) => base + v * k)} fill={l.open ? `url(#b-${l.axis})` : hue(l.axis)} />)}
      <Tick x1={x0} x2={x1} y1={base} y2={base} />
      {[10, 20].filter((v) => v <= SHAPE.TOP + 2).map((v) => <g key={v}><Tick x1={x0 - 2} x2={x0} y1={base - v * k} y2={base - v * k} />{v <= SHAPE.LOW + 2 && <Tick x1={x0 - 2} x2={x0} y1={base + v * k} y2={base + v * k} />}<text x={x0 - 4} y={base - v * k + 2.1} textAnchor="end" fontSize={5.5}>{v}</text>{v <= SHAPE.LOW + 2 && <text x={x0 - 4} y={base + v * k + 2.1} textAnchor="end" fontSize={5.5}>{v}</text>}</g>)}
      <text x={12} y={base - SHAPE.TOP * k * 0.45}>On sale</text><text x={12} y={base + SHAPE.LOW * k * 0.55}>Gone, still approved</text>
      <text x={bx} y={base - 11}><tspan fontWeight={700}>{sum(["evidence", "warned", "back", "calm"])}</tspan> drugs on sale</text>{n.loose > 0 && <text x={bx} y={base - 3} fill={SOFT}>{n.loose} more on sale or gone</text>}<text x={bx} y={base + 9}><tspan fontWeight={700}>{n.pulled}</tspan> gone, still approved</text>{n.noend > 0 && <text x={bx} y={base + 17} fill={SOFT}>{n.noend} more with no end found</text>}
      {rows.map((d, i) => {
        const y = top + i * P + P / 2, [say, axis] = BRIEF[situation(d, day)];
        return (
          <g key={d.id}>
            <text x={x0 - 6} y={y + 2.1} textAnchor="end">{d.brand}</text>
            {line(d).map((s, j) => <rect key={j} x={x(s.from)} y={y - (s.thin ? 0.55 : 2.2)} width={Math.max(0.6, x(s.to) - x(s.from))} height={s.thin ? 1.1 : 4.4} fill={paint(s, "b")} />)}
            {d.steps.map((s) => <circle key={s.id} cx={x(at(s.date))} cy={y} r={0.95} fill={GROUND} stroke={INK} strokeWidth={0.35} />)}
            <rect x={bx} y={y - 2} width={4} height={4} fill={axis ? hue(axis) : "none"} stroke={axis ? "none" : SOFT} strokeWidth={0.4} /><text x={bx + 7} y={y + 2.1} fill={axis ? INK : SOFT}>{say}</text>
          </g>
        );
      })}
      <line x1={x(day)} x2={x(day)} y1={8} y2={bottom + 3} stroke={INK} strokeWidth={0.8} />
      <Tick x1={x0} x2={x1} y1={bottom + 3} y2={bottom + 3} />
      {range(1950, 2020, 10).map((t) => <g key={t}><Tick x1={x(t)} x2={x(t)} y1={bottom + 3} y2={bottom + 6} /><text x={x(t)} y={bottom + 12.5} textAnchor="middle">{t}</text></g>)}
      <Tick x1={x0} x2={x0} y1={bottom + 3} y2={bottom + 6} /><text x={x0 - 2} y={bottom + 12.5} textAnchor="middle">{OLD}</text>
      <path d={`M${x0 + STRIP * (x1 - x0) - 1.6} ${bottom + 5.4}l2 -4.8m1.4 4.8l2 -4.8`} stroke={INK} strokeWidth={0.5} fill="none" />
      <text x={(x0 + x1) / 2} y={bottom + 21} textAnchor="middle" fontSize={7}>Year</text>
      {key.map(([fill, t]) => { const g = <g key={t} transform={`translate(${x0 + left} ${bottom + 34})`}><rect y={-4.4} width={8} height={4.6} fill={fill} /><text x={11}>{t}</text></g>; left += 21 + widthOf(t, 6.2); return g; })}
    </svg>
  );
}

// ── Fig. 2: how long each stage lasted ──
type Point = { d: Drug; v: number; from: string; to: string };
const exactDoubt = (): Point[] => DRUGS.flatMap((d) => { const b = stepOf(d, "b")!, s = firstDoubt(d); return s && !s.latest && !b.latest ? [{ d, v: at(s.date) - at(b.date), from: b.date, to: s.date }] : []; });
const between = (a: StepKey, b: StepKey): Point[] => waits(a, b).filter((w) => w.exact).map((w) => ({ d: w.d, v: w.y, from: w.from, to: w.to }));
export const STAGES: { key: string; title: string; axis: Axis; v: Point[] }[] = [
  { key: "doubt", title: "Approval to first doubt", axis: "SETTLED", v: exactDoubt() },
  { key: "sale", title: "First evidence of harm to end of sale", axis: "CONTESTED", v: between("c", "e") },
  { key: "paper", title: "End of sale to end of approval", axis: "REVERSED", v: between("e", "f") },
];
export const mid = (key: string) => median(STAGES.find((s) => s.key === key)!.v.map((p) => p.v));
const FAR = 33, NEAR = -10;
/** Stacks the dots so that none covers another: each takes the lowest row that is free at its place. */
function swarm(v: Point[], x: (n: number) => number, r: number) {
  const ends: number[] = [];
  return [...v].filter((p) => p.v <= FAR).sort((a, b) => a.v - b.v).map((p) => { const cx = x(p.v); let row = ends.findIndex((e) => cx - e >= 2 * r + 0.5); if (row < 0) row = ends.length; ends[row] = cx; return { p, cx, row }; });
}
export function Stages(wide: boolean, bind: Bind) {
  const S = wide ? 7 : 9, W = wide ? 430 : SINGLE, x0 = wide ? 98 : 8, x1 = W - (wide ? 32 : 30), r = wide ? 2.6 : 2.5, step = 2 * r + 0.4, x = (n: number) => x0 + ((n - NEAR) / (FAR - NEAR)) * (x1 - x0);
  let top = 6;
  const rows = STAGES.map((s) => { const dots = swarm(s.v, x, r), far = s.v.filter((p) => p.v > FAR).sort((a, b) => b.v - a.v), high = Math.max(...dots.map((q) => q.row)) + 1, up = wide ? 12 : 30, base = top + up + Math.max(high * step, wide ? 26 : 20); top = base + 13; return { ...s, dots, far, base, up: base - high * step }; });
  const end = top - 4;
  const body = (p: Point) => (open: boolean) => <><p className="card-date">{p.d.brand}</p><p>{p.v < 0 ? `${lasted(p.to, p.from)} before` : lasted(p.from, p.to)}</p><p className="card-what">{when(p.from)} to {when(p.to)}</p>{open && <p className="card-ref"><a href={`#drug-${p.d.id}`}>Open the page of {p.d.brand}</a></p>}</>;
  return (
    <svg viewBox={`0 0 ${W} ${end + S * 3}`} fontFamily={FONT} fontSize={S} fill={INK} role="group" aria-label={rows.map((s) => `${s.title}: median ${median(s.v.map((p) => p.v)).toFixed(1)} years, ${s.v.length} drugs`).join(". ")}>
      <line x1={x(0)} x2={x(0)} y1={wide ? 6 : 24} y2={end} stroke={SOFT} strokeWidth={0.5} strokeDasharray="1.5 2.5" />
      {rows.map((s) => {
        const m = median(s.v.map((p) => p.v)), title = wide ? wrap(s.title, 84, S) : [s.title];
        return (
          <g key={s.key}>
            <g stroke={wide ? "none" : GROUND} strokeWidth={3} paintOrder="stroke"><Lines x={0} y={wide ? s.base - 17 : s.up - 22} lines={title} size={S} lead={S + 1.6} /><text x={0} y={wide ? s.base - 17 + title.length * (S + 1.6) : s.up - 22 + S + 2} fontSize={S - 1} fill={SOFT}>{s.v.length} drugs with exact dates</text></g>
            <Tick x1={x0} x2={x1} y1={s.base + 2} y2={s.base + 2} w={0.35} />
            {s.dots.map(({ p, cx, row }) => <g key={p.d.id} {...bind(`${s.key}-${p.d.id}`, `${p.d.brand}: ${p.v < 0 ? `${lasted(p.to, p.from)} before` : lasted(p.from, p.to)}`, body(p))} className="mark"><circle data-at cx={cx} cy={s.base - r - row * step} r={r} fill={hue(s.axis)} /><circle data-ui cx={cx} cy={s.base - r - row * step} r={r + 1.4} fill="transparent" /></g>)}
            {s.far.map((p, i) => <g key={p.d.id} {...bind(`${s.key}-${p.d.id}`, `${p.d.brand}: ${lasted(p.from, p.to)}`, body(p))} className="mark"><circle data-at cx={x1 + 8} cy={s.base - r - i * (S + 2)} r={r} fill={hue(s.axis)} /><text x={x1 + 8 + r + 2.5} y={s.base - r - i * (S + 2) + S * 0.33} fontSize={S - 1}>{Math.round(p.v)}</text><rect data-ui x={x1 + 4} y={s.base - r - i * (S + 2) - S / 2} width={28} height={S + 1} fill="transparent" /></g>)}
            <line x1={x(m)} x2={x(m)} y1={s.up - 7} y2={s.base + 2} stroke={INK} strokeWidth={1.1} /><text x={x(m) + 4} y={s.up - 3} fontWeight={700}>{m.toFixed(1)} years <tspan fontWeight={400} fontSize={S - 1}>median</tspan></text>
          </g>
        );
      })}
      <XAxis y={end} x={x} from={NEAR} to={FAR} ticks={range(NEAR, 30, 10)} minor={range(NEAR, FAR, 5)} label="Years" size={S} />
      {rows.some((s) => s.far.length) && <text x={x1 + 14} y={end + 3 + S} textAnchor="middle" fontSize={S - 1}>later</text>}
    </svg>
  );
}

// ── Fig. 3: the path of one drug, with a column for every receipt ──
const brief = (s: string) => { if (s.length <= 118) return s; const cutAt = s.lastIndexOf(" ", 112); return `${s.slice(0, cutAt).replace(/[,;:.]$/, "")}…${s.endsWith("”") ? "”" : ""}`; };
export const Path = (d: Drug, day: number | null, setDay: (v: number | null) => void) => (wide: boolean, bind: Bind) => {
  const n = d.steps.length, m = marks(d), t0 = Math.floor(at(d.steps[0].date) - 0.25), t1 = m.f === undefined ? at(TODAY) : Math.ceil(Math.max(m.end, at(d.steps[n - 1].date)) + 0.25), early = t0 < 1930, turn0 = 1945;
  /** The years before 1945 take a tenth of the width where a drug is that old. */
  const part = (v: number) => (!early ? (v - t0) / (t1 - t0) : v < turn0 ? ((v - t0) / (turn0 - t0)) * 0.1 : 0.1 + ((v - turn0) / (t1 - turn0)) * 0.9), back = (p: number) => (!early ? t0 + p * (t1 - t0) : p < 0.1 ? t0 + (p / 0.1) * (turn0 - t0) : turn0 + ((p - 0.1) / 0.9) * (t1 - turn0));
  const from = early ? turn0 : t0, len = t1 - from, every = len > 36 ? 10 : len > 14 ? 5 : 2, ticks = range(Math.ceil((from + (early ? 1 : 0)) / every) * every, t1, every), small = range(Math.ceil(from), t1, 1), label = `Path of ${d.brand}: ${d.steps.map((s) => `${s.name}, ${s.latest ? "by " : ""}${when(s.date)}`).join("; ")}.`;
  const foot = (s: Step) => (s.key === "g" ? null : s.toAxis), dated = (s: Step) => `${s.latest ? "By " : ""}${when(s.date, true)}`;
  if (wide) {
    const left = 46, right = 8, x = (v: number) => left + part(v) * (FULL - left - right), y = (k: number) => 28 + k * 12.5, h = 8.4, under = y(3) + h / 2, turn = under + 9, col = FULL / n, w = col - 6, top = under + 48, xs = d.steps.map((s) => x(at(s.date)));
    const cols = d.steps.map((s) => ({ s, name: wrap(s.name, w, 7), what: wrap(brief(dayFirst(s.reason)), w, 6) }));
    const nameH = Math.max(...cols.map((c) => c.name.length)) * 8.2, whatH = Math.max(...cols.map((c) => c.what.length)) * 7.4, end = top + 8 + nameH + 3 + whatH + 5, H = end + 18;
    const read = (e: PointerEvent<SVGRectElement>) => { const r = e.currentTarget.getBoundingClientRect(); setDay(back(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)))); };
    return (
      <svg viewBox={`0 0 ${FULL} ${H}`} fontFamily={FONT} fontSize={7} fill={INK} role="group" aria-label={label}>
        <Stripes id="p" />
        <Tick x1={x(t0)} x2={x(t1)} y1={15} y2={15} />
        {small.map((t) => <Tick key={t} x1={x(t)} x2={x(t)} y1={13.4} y2={15} w={0.35} />)}
        {ticks.map((t) => <g key={t}><Tick x1={x(t)} x2={x(t)} y1={12} y2={15} /><text x={x(t)} y={9} textAnchor={x(t) > FULL - 9 ? "end" : "middle"} fontSize={6}>{t}</text></g>)}
        {early && <><Tick x1={x(t0)} x2={x(t0)} y1={12} y2={15} /><text x={x(t0)} y={9} textAnchor="middle" fontSize={6}>{t0}</text><path d={`M${x(turn0) - 2.2} 17.2l1.8 -4.4m1.2 4.4l1.8 -4.4`} stroke={INK} strokeWidth={0.5} fill="none" /></>}
        {LANES.map(({ key, name }, k) => <text key={key} x={left - 7} y={y(k) + 2.2} textAnchor="end" fontSize={6.5}>{name}</text>)}
        {d.steps.map((s, i) => <path key={s.id} d={`M${xs[i]} ${y(laneNo(s))}V${turn}L${i * col + 1.5} ${top - 14}V${end + 10}`} fill="none" stroke={INK} strokeWidth={0.45} data-line={s.id} />)}
        {LANES.map(({ key }, k) => spans(d)[key].map((s, i) => { const a = x(s.from), wide = Math.max(0.9, x(s.to) - a), own = widthOf(s.word, 6) + 7 < wide; return <g key={key + i}><rect x={a} y={y(k) - h / 2} width={wide} height={h} fill={paint(s, "p")} />{own && s.open && <rect x={a + 3} y={y(k) - 3.1} width={widthOf(s.word, 6) + 4} height={6.2} fill={GROUND} />}{own && <text x={a + 5} y={y(k) + 2.05} fontSize={6} fill={s.open ? INK : ON}>{s.word}</text>}</g>; }))}
        <rect data-ui x={x(t0)} y={16} width={x(t1) - x(t0)} height={under - 12} fill="transparent" style={{ cursor: "crosshair", touchAction: "pan-y" }} onPointerMove={read} onPointerDown={read} onPointerLeave={(e) => { if (e.pointerType === "mouse") setDay(null); }} />
        {cols.map(({ s, name, what }, i) => {
          const cx = i * col + 1.5, f = foot(s);
          return (
            <g key={s.id} {...bind(`f-${s.id}`, "", stepCard(d, s))} className="mark fan">
              <g data-at><Dot s={s} x={xs[i]} y={y(laneNo(s))} r={2} /></g>
              <text x={cx + 3.5} y={top - 3} fontWeight={700}>{dated(s)}</text>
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
  const rows = d.steps.map((s) => { const name = wrap(s.name, w, S), what = wrap(brief(dayFirst(s.reason)), w, S - 0.6), y = yy; yy += S * 1.2 * (name.length + 1) + (S + 1.6) * what.length + S * 1.3 + 14; return { s, name, what, y }; });
  const y0 = 20, y1 = rows[n - 1].y + 4, y = (v: number) => y0 + part(v) * (y1 - y0);
  return (
    <svg viewBox={`0 0 ${SINGLE} ${yy}`} fontFamily={FONT} fontSize={S} fill={INK} role="group" aria-label={label}>
      <Stripes id="p" />
      {LANES.map(({ key, name }, k) => <text key={key} x={lx(k)} y={10} textAnchor="middle" fontSize={S - 1}>{name[0]}</text>)}
      <Tick x1={24} x2={24} y1={y0} y2={y1} />
      {ticks.map((t) => <g key={t}><Tick x1={21} x2={24} y1={y(t)} y2={y(t)} /><text x={19.5} y={y(t) + S * 0.33} textAnchor="end" fontSize={S - 1.2}>{t}</text></g>)}
      {early && <><Tick x1={21} x2={24} y1={y0} y2={y0} /><text x={19.5} y={y0 + S * 0.33} textAnchor="end" fontSize={S - 1.2}>{t0}</text></>}
      {LANES.map(({ key }, k) => spans(d)[key].map((s, i) => <rect key={key + i} x={lx(k) - bw / 2} y={y(s.from)} width={bw} height={Math.max(0.9, y(s.to) - y(s.from))} fill={paint(s, "p")} />))}
      {rows.map(({ s, name, what, y: ry }) => {
        const py = y(at(s.date)), k = laneNo(s), f = foot(s), ny = ry + S * 1.25, wy = ny + S * 1.2 * name.length, fy = wy + (S + 1.6) * what.length + 1;
        return (
          <g key={s.id} {...bind(`f-${s.id}`, "", stepCard(d, s))} className="mark fan">
            <path d={`M${lx(k)} ${py}H${lx(3) + bw / 2 + 4}L${left - 9} ${ry - 3}H${left - 3}`} fill="none" stroke={INK} strokeWidth={0.5} />
            <g data-at><Dot s={s} x={lx(k)} y={py} r={2.2} /></g>
            <text x={left} y={ry} fontWeight={700}>{dated(s)}</text>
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

// ── Fig. 4: the blind check ──
const SHORT: Record<string, string> = { a: "First trial", b: "Approval", c: "First evidence of harm", d: "First label warning", e: "Removal", f: "End of approval", g: "Journal notice" };
const amount = (c: Cell) => { const y = Math.abs(at(c.helper) - at(c.before)), days = Math.round(y * 365.25); return `${days < 60 ? `${days} days` : y < 1.45 ? `${Math.round(y * 12)} months` : years(y)} ${at(c.helper) < at(c.before) ? "earlier" : "later"}`; };
const said = (v: string) => (v ? when(v) : "not found");
/** From the same date to a date that only one of them found: from gray to the color of a dispute. */
const SHADE: Record<Gap, { fill: string; opacity: number }> = { same: { fill: SOFT, opacity: 0.38 }, month: { fill: hue("CONTESTED"), opacity: 0.32 }, year: { fill: hue("CONTESTED"), opacity: 0.62 }, more: { fill: hue("CONTESTED"), opacity: 1 }, one: { fill: "url(#c-CONTESTED)", opacity: 1 } };
export function Check(wide: boolean, bind: Bind) {
  const S = wide ? 7 : 8.6, W = wide ? FULL : SINGLE, name = wide ? 92 : 100, bw = wide ? 300 : W - name - 20, rh = wide ? 11.5 : 15, all = 39, ay = 12;
  const order = [...DRUGS], cw = wide ? (W - name - 13) / N : 17, my = ay + 7 * rh + (wide ? 22 : 58), nameH = wide ? 66 : 14, ch = wide ? 9.2 : 11.5, gy = my + nameH;
  const cell = (c: Cell) => (c.same ? (c.before ? `both gave ${when(c.before)}` : "neither found a document") : `table ${said(c.before)}, blind check ${said(c.helper)}`);
  const body = (c: Cell) => (open: boolean) => <><p className="card-date">{c.d.brand}</p><p>{STEP_NAME[c.key]}</p><p className="card-what">{c.same ? (c.before ? `Both gave ${when(c.before)}.` : "Neither found a document.") : <>Table: {said(c.before)}. Blind check: {said(c.helper)}{c.before && c.helper ? `, ${amount(c)}` : ""}. Now: {said(c.now)}.</>}</p>{open && c.now && <p className="card-ref"><a href={`#receipt-${c.id}`}>Open the receipt</a></p>}</>;
  const mark = (c: Cell, x: number, y: number, w: number, h: number) => { const g = SHADE[gap(c)]; return c.same ? (c.before ? <circle cx={x + w / 2} cy={y + h / 2} r={1.5} fill={SOFT} fillOpacity={0.75} /> : <circle cx={x + w / 2} cy={y + h / 2} r={1.3} fill="none" stroke={SOFT} strokeOpacity={0.7} strokeWidth={0.45} />) : <rect x={x + 0.8} y={y + 0.8} width={w - 1.6} height={h - 1.6} rx={1} fill={g.fill} fillOpacity={g.opacity} stroke={hue("CONTESTED")} strokeWidth={0.5} />; };
  return (
    <svg viewBox={`0 0 ${W} ${wide ? gy + 7 * ch + 18 : gy + N * ch + 6}`} fontFamily={FONT} fontSize={S} fill={INK} role="group" aria-label={`Blind check of ${CELLS.length} steps. For the ${all} drugs dated under fixed rules, the two models gave the same date in ${count((c) => c.group === 2 && c.same)} of ${count((c) => c.group === 2)} steps.`}>
      <Stripes id="c" />
      <Letter y={S}>a</Letter>
      {KEYS.map((k, j) => {
        let at0 = name;
        return <g key={k}><text x={name - 6} y={ay + (j + 0.5) * rh + S * 0.33} textAnchor="end" fontSize={S - 0.4}>{SHORT[k]}</text>{GAPS.map((g) => { const v = count((c) => c.group === 2 && c.key === k && gap(c) === g.key), w = (v / all) * bw, x = at0; at0 += w; return v ? <g key={g.key}><rect x={x} y={ay + j * rh + 1} width={Math.max(0, w - 0.8)} height={rh - 2} fill={SHADE[g.key].fill} fillOpacity={SHADE[g.key].opacity} />{w > 9 && <text x={x + w / 2 - 0.4} y={ay + (j + 0.5) * rh + S * 0.3} textAnchor="middle" fontSize={S - 1.2} {...(g.key === "one" ? { stroke: GROUND, strokeWidth: 2, paintOrder: "stroke" } : {})}>{v}</text>}</g> : null; })}</g>;
      })}
      {GAPS.map((g, i) => { const x = wide ? name + bw + 14 : (i % 2) * 124, y = wide ? ay + 9 + i * 12 : ay + 7 * rh + 12 + Math.floor(i / 2) * 13; return <g key={g.key}><rect x={x} y={y - 5.4} width={8} height={6.4} fill={SHADE[g.key].fill} fillOpacity={SHADE[g.key].opacity} /><text x={x + 11.5} y={y} fontSize={S - 0.6}>{g.text}</text></g>; })}
      <Letter y={my + 2}>b</Letter>
      {wide ? <>
        {order.map((d, i) => <text key={d.id} transform={`translate(${name + (i + 0.5) * cw + 2} ${gy - 4}) rotate(-60)`} fontSize={5.4}>{d.brand}</text>)}
        {KEYS.map((k, j) => <text key={k} x={name - 6} y={gy + (j + 0.5) * ch + S * 0.33} textAnchor="end" fontSize={S - 0.4}>{SHORT[k]}</text>)}
        {CELLS.map((c, n) => { const i = Math.floor(n / 7), j = n % 7, x = name + i * cw, y = gy + j * ch; return <g key={c.id} {...bind(`m-${c.id}`, `${c.d.brand}, ${lower(STEP_NAME[c.key])}: ${cell(c)}`, body(c))} className="mark"><g data-at>{mark(c, x, y, cw, ch)}</g><rect data-ui x={x} y={y} width={cw} height={ch} fill="transparent" /></g>; })}
        {[5, 15].map((i) => <Tick key={i} x1={name + i * cw} x2={name + i * cw} y1={gy - 1} y2={gy + 7 * ch + 3} w={0.4} />)}
        {([[0, 5, "First five"], [5, 15, "Next ten"], [15, N, "The other 39, under fixed rules"]] as const).map(([a, b, t]) => <text key={t} x={name + ((a + b) / 2) * cw} y={gy + 7 * ch + 11} textAnchor="middle" fontSize={S - 0.8} fill={SOFT}>{t}</text>)}
      </> : <>
        {KEYS.map((k, j) => <text key={k} x={name + 18 + (j + 0.5) * cw} y={gy - 5} textAnchor="middle" fontSize={S - 0.6} fontWeight={700}>{k}</text>)}
        {order.map((d, i) => <text key={d.id} x={name + 12} y={gy + (i + 0.5) * ch + S * 0.3} textAnchor="end" fontSize={S - 0.8}>{d.brand}</text>)}
        {CELLS.map((c, n) => { const i = Math.floor(n / 7), j = n % 7, x = name + 18 + j * cw, y = gy + i * ch; return <g key={c.id} {...bind(`m-${c.id}`, `${c.d.brand}, ${lower(STEP_NAME[c.key])}: ${cell(c)}`, body(c))} className="mark"><g data-at>{mark(c, x, y, cw, ch)}</g><rect data-ui x={x} y={y} width={cw} height={ch} fill="transparent" /></g>; })}
      </>}
    </svg>
  );
}
