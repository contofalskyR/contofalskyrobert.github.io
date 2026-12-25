// The figures, drawn in points at the journal's double-column width (183 mm): 6 and 7 pt Helvetica or Arial, bold 8 pt
// panel letters, tick marks, no gridlines, no colored text. Color is the status of the drug, in every figure.
// On the screen the colors belong to the look of the page (merged.css). A saved figure always gets the print colors.
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { CHECK, CHECKED_DRUGS, GRID, type Cell } from "../drugs/check";
import { COMMUNITY_LABEL, DRUGS, STEP_NAME, onMarket, onPaper, stepOf, utc, type Axis, type Drug, type Step } from "../drugs/data";
import { refNo } from "../journal/refs";
import { AXIS_WORD, N, at, dayFirst, lasted, lower, phases, uncontested, when, years, type Phase } from "./path";

const FONT = "Helvetica, Arial, sans-serif", FULL = 519, SINGLE = 252;
const PRINT: Record<string, string> = { ground: "#fff", ink: "#000", text: "#222", soft: "#5B6368", recorded: "#8A8F93", settled: "#0072B2", contested: "#E69F00", reversed: "#D55E00" };
const GROUND = "var(--ground)", INK = "var(--ink)", TEXT = "var(--text)", SOFT = "var(--soft)", GRAY = "var(--recorded)";
export const hue = (a: Axis) => `var(--${a.toLowerCase()})`;

// ── Text ──
let pen: CanvasRenderingContext2D | null = null;
function widthOf(text: string, size: number, bold = false) {
  pen ??= document.createElement("canvas").getContext("2d");
  if (!pen) return text.length * size * 0.5;
  pen.font = `${bold ? "bold " : ""}${size * 10}px ${FONT}`;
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

export function Figure({ n, title, caption, file, long = false, draw }: { n: number; title: string; caption: ReactNode; file: string; long?: boolean; draw: (wide: boolean, bind: Bind, active: string | null) => ReactNode }) {
  const box = useRef<HTMLDivElement>(null), [wide, setWide] = useState(true), [card, setCard] = useState<Card | null>(null);
  useLayoutEffect(() => {
    const el = box.current!, fit = () => setWide(el.clientWidth >= 760), o = new ResizeObserver(fit);
    fit(); o.observe(el); return () => o.disconnect();
  }, []);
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
const phaseCard = (d: Drug, p: Phase) => () => (
  <><p className="card-date">{lasted(p.from.date, p.to.date)}</p><p>{d.brand}, {AXIS_WORD[p.axis].toLowerCase()}</p><p className="card-what">{when(p.from.date)} to {when(p.to.date)}</p></>
);

// ── Marks and axes ──
function Mark({ k, x, y, r = 2.3 }: { k: "a" | "c" | "d" | "g"; x: number; y: number; r?: number }) {
  if (k === "a") return <circle cx={x} cy={y} r={r - 0.2} fill={GROUND} stroke={INK} strokeWidth={0.8} />;
  if (k === "c") return <circle cx={x} cy={y} r={r} fill={INK} stroke={GROUND} strokeWidth={0.6} />;
  if (k === "d") return <path d={`M${x} ${y - r * 1.05}L${x + r * 1.12} ${y + r * 0.9}H${x - r * 1.12}Z`} fill={INK} stroke={GROUND} strokeWidth={0.5} />;
  return <path d={`M${x} ${y - r * 1.25}L${x + r * 1.1} ${y}L${x} ${y + r * 1.25}L${x - r * 1.1} ${y}Z`} fill={GROUND} stroke={INK} strokeWidth={0.8} />;
}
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

/** One drug as one bar in the colors of its status: evidence above it, the label's warning below it. */
function Lane({ d, y, x, h, bind, dim, panel }: { d: Drug; y: number; x: (date: string) => number; h: number; bind: Bind; dim: boolean; panel: string }) {
  const start = x(stepOf(d, "b").date);
  return (
    <g opacity={dim ? 0.28 : 1} style={{ transition: "opacity .15s" }}>
      {phases(d).filter((p) => p.years > 0).map((p) => {
        const x0 = x(p.from.date), x1 = x(p.to.date);
        // Before the approval there is nothing on sale, so the status is a line and not a bar.
        if (x1 <= start + 0.01) return <line key={p.from.id} x1={x0} x2={x1} y1={y} y2={y} stroke={hue(p.axis)} strokeWidth={0.9} />;
        const left = x0 + (x0 > start + 0.01 ? 0.8 : 0), w = Math.max(0.9, x1 - left);
        return (
          <g key={p.from.id} {...bind(`${panel}-${d.id}-${p.axis}`, `${d.brand}, ${AXIS_WORD[p.axis].toLowerCase()}: ${lasted(p.from.date, p.to.date)}`, phaseCard(d, p))} className="mark">
            <rect data-at x={left} y={y - h / 2} width={w} height={h} fill={hue(p.axis)} /><rect data-ui x={left} y={y - h / 2 - 1.5} width={w} height={h + 3} fill="transparent" />
          </g>
        );
      })}
      {d.steps.filter((s) => "acdg".includes(s.key)).map((s) => {
        const cx = x(s.date), cy = s.key === "a" ? y : s.key === "d" ? y + h / 2 + 3.9 : y - h / 2 - 3.6;
        return <g key={s.id} {...bind(`${panel}-${s.id}`, `${d.brand}, ${lower(s.name)}, ${when(s.date)}`, stepCard(d, s))} className="mark"><g data-at><Mark k={s.key as "a"} x={cx} y={cy} /></g><circle data-ui cx={cx} cy={cy} r={5} fill="transparent" /></g>;
      })}
    </g>
  );
}

const PHASE_WORDS: [Axis, string][] = [["RECORDED", "Recorded, before approval"], ["SETTLED", "Settled, approved"], ["CONTESTED", "Contested, harm reported"], ["REVERSED", "Reversed, pulled but still approved"]];
const MARK_WORDS: ["a" | "c" | "d" | "g", string][] = [["a", "First published trial"], ["c", "First published evidence of the harm"], ["d", "First label warning"], ["g", "Journal notice on a key paper"]];
/** One row for the statuses and one for the marks; on a phone, one item under the other. */
function Key({ x, y, size, stacked = false }: { x: number; y: number; size: number; stacked?: boolean }) {
  const mid = -size * 0.32, rows: [ReactNode, string][][] = [
    PHASE_WORDS.map(([a, t]) => [a === "RECORDED" ? <line x1={0} x2={13} y1={mid} y2={mid} stroke={GRAY} strokeWidth={0.9} /> : <rect x={0} y={-size * 0.62} width={13} height={size * 0.62} fill={hue(a)} />, t]),
    MARK_WORDS.map(([k, t]) => [<Mark k={k} x={6.5} y={mid} />, t]),
  ];
  let line = 0;
  return (
    <g fontSize={size}>
      {rows.map((row, r) => { let left = 0; return row.map(([mark, text]) => {
        const g = <g key={text} transform={`translate(${x + (stacked ? 0 : left)} ${y + (stacked ? line : r) * size * 1.62})`}>{mark}<text x={17}>{text}</text></g>;
        left += 17 + widthOf(text, size) + 13; line++; return g;
      }); })}
    </g>
  );
}

// ── Fig. 1: every path ──
const share = (v: number[]) => { let p = 100; const pts: [number, number][] = [[0, 100]]; for (const t of [...v].sort((a, b) => a - b)) { pts.push([t, p]); p -= 100 / v.length; pts.push([t, p]); } return pts; };
const BY_APPROVAL = [...DRUGS].sort((a, b) => at(stepOf(a, "b").date) - at(stepOf(b, "b").date)), BY_TIME = [...DRUGS].sort((a, b) => onMarket(a) - onMarket(b));
const FIRST = Math.floor((Math.min(...DRUGS.map((d) => at(stepOf(d, "a").date))) - 0.5) / 5) * 5, LAST = Math.ceil((Math.max(...DRUGS.map((d) => at(stepOf(d, "f").date))) + 0.5) / 5) * 5;
const since = (d: Drug) => (date: string) => at(date) - at(stepOf(d, "b").date);
export const BEFORE = Math.floor((Math.min(...DRUGS.map((d) => since(d)(stepOf(d, "a").date))) - 0.3) / 5) * 5, AFTER = Math.ceil(Math.max(...DRUGS.map(onPaper)) / 5) * 5;

/** Three ways an approval can end, each in the color of the status that ends there. */
function Curves({ x0, x1, y0, y1, size, letterX }: { x0: number; x1: number; y0: number; y1: number; size: number; letterX: number }) {
  const x = (v: number) => x0 + (v / AFTER) * (x1 - x0), y = (p: number) => y1 - (p / 100) * (y1 - y0), kx = x1 - size * 8.4;
  const line = (pts: [number, number][]) => pts.map(([a, b], i) => `${i ? "L" : "M"}${x(a).toFixed(2)} ${y(b).toFixed(2)}`).join("");
  const sets = [[DRUGS.map(onPaper), "REVERSED", "Approved"], [DRUGS.map(onMarket), "CONTESTED", "On the market"], [DRUGS.map(uncontested), "SETTLED", "Uncontested"]] as const;
  return (
    <g>
      <Letter x={letterX} y={y0 - 8} size={size + 1}>c</Letter>
      <Tick x1={x0} x2={x0} y1={y0} y2={y1} />
      {range(0, 100, 20).map((p) => <g key={p}><Tick x1={x0 - 3} x2={x0} y1={y(p)} y2={y(p)} /><text x={x0 - 5} y={y(p) + size * 0.32} textAnchor="end" fontSize={size - 1}>{p}</text></g>)}
      <text transform={`translate(${x0 - size * 3.1} ${(y0 + y1) / 2}) rotate(-90)`} textAnchor="middle" fontSize={size}>Drugs (%)</text>
      <XAxis y={y1} x={x} from={0} to={AFTER} ticks={range(0, AFTER, 5)} label="Time since approval (years)" size={size} />
      {sets.map(([v, axis, name], i) => {
        const ky = y0 + size * (1.5 + i * 1.5);
        return <g key={name}><path d={line(share([...v]))} fill="none" stroke={hue(axis)} strokeWidth={1.4} strokeLinejoin="round" /><line x1={kx} x2={kx + 9} y1={ky} y2={ky} stroke={hue(axis)} strokeWidth={1.4} /><text x={kx + 12.5} y={ky + size * 0.33} fontSize={size - 0.5}>{name}</text></g>;
      })}
      <text x={kx} y={y0 + size * 0.3} fontSize={size - 0.5}><tspan fontStyle="italic">n</tspan> = {N} drugs</text>
    </g>
  );
}

export function Paths(wide: boolean, bind: Bind, active: string | null) {
  const on = active?.split("-")[1] ?? null, dim = (d: Drug) => on !== null && on !== d.id;
  const label = `Paths of ${N} drugs. ${DRUGS.map((d) => `${d.brand}: approved ${when(stepOf(d, "b").date)}, pulled ${when(stepOf(d, "e").date)}, approval ended ${when(stepOf(d, "f").date)}`).join(". ")}.`;
  if (wide) {
    const x0 = 66, x1 = 511, xa = (v: number) => x0 + ((v - FIRST) / (LAST - FIRST)) * (x1 - x0), la = 22, ya = 36, ea = ya + N * la;
    const b1 = 316, xb = (v: number) => x0 + ((v - BEFORE) / (AFTER - BEFORE)) * (b1 - x0), lb = 21, yb = ea + 50, eb = yb + N * lb, H = eb + 26;
    const names = (d: Drug, y: number) => <a href={`#drug-${d.id}`} className="name" aria-label={`${d.brand} ${d.name}`}><g opacity={dim(d) ? 0.28 : 1} style={{ transition: "opacity .15s" }}><text x={9} y={y + 0.2} fontSize={7}>{d.brand}</text><text x={9} y={y + 7} fontSize={6} fill={SOFT}>{d.name}</text><rect data-ui x={6} y={y - 8} width={56} height={18} fill="transparent" /></g></a>;
    return (
      <svg viewBox={`0 0 ${FULL} ${H}`} fontFamily={FONT} fontSize={7} fill={INK} role="group" aria-label={label}>
        <Letter y={7}>a</Letter>
        <Key x={x0} y={7} size={6.5} />
        {BY_APPROVAL.map((d, i) => { const y = ya + (i + 0.5) * la; return <g key={d.id}>{names(d, y)}<Lane d={d} y={y} h={5} panel="a" bind={bind} dim={dim(d)} x={(t) => xa(at(t))} /></g>; })}
        <XAxis y={ea + 3} x={xa} from={FIRST} to={LAST} ticks={range(FIRST, LAST, 5)} minor={range(FIRST, LAST, 1)} label="Year" size={7} />
        <Letter y={yb - 5}>b</Letter>
        <line x1={xb(0)} x2={xb(0)} y1={yb - 1} y2={eb + 3} stroke={GRAY} strokeWidth={0.4} />
        {BY_TIME.map((d, i) => { const y = yb + (i + 0.5) * lb; return <g key={d.id}>{names(d, y)}<Lane d={d} y={y} h={5} panel="b" bind={bind} dim={dim(d)} x={(t) => xb(since(d)(t))} /></g>; })}
        <XAxis y={eb + 3} x={xb} from={BEFORE} to={AFTER} ticks={range(BEFORE, AFTER, 5)} minor={range(BEFORE, AFTER, 1)} label="Time since approval (years)" size={7} />
        <Curves x0={372} x1={x1} y0={yb + 3} y1={Math.min(eb, yb + 126) + 3} size={7} letterX={341} />
      </svg>
    );
  }
  const x0 = 8, x1 = SINGLE - 9, xa = (v: number) => x0 + ((v - FIRST) / (LAST - FIRST)) * (x1 - x0), xb = (v: number) => x0 + ((v - BEFORE) / (AFTER - BEFORE)) * (x1 - x0);
  const S = 8.6, L = 33, ya = 137, ea = ya + N * L, yb = ea + 52, eb = yb + N * L, yc = eb + 60, ec = yc + 110;
  const lane = (d: Drug, y: number, panel: string, x: (t: string) => number) => <g key={d.id}><a href={`#drug-${d.id}`} className="name" aria-label={`${d.brand} ${d.name}`}><text x={x0} y={y + 8} fontSize={S} opacity={dim(d) ? 0.28 : 1}>{d.brand}<tspan fill={SOFT} dx={4}>{d.name}</tspan></text></a><Lane d={d} y={y + 21} h={6} panel={panel} bind={bind} dim={dim(d)} x={x} /></g>;
  return (
    <svg viewBox={`0 0 ${SINGLE} ${ec + 28}`} fontFamily={FONT} fontSize={S} fill={INK} role="group" aria-label={label}>
      <Key x={x0} y={8} size={S} stacked />
      <Letter y={ya - 5} size={S + 1.5}>a</Letter>
      {BY_APPROVAL.map((d, i) => lane(d, ya + i * L, "a", (t) => xa(at(t))))}
      <XAxis y={ea + 2} x={xa} from={FIRST} to={LAST} ticks={range(FIRST, LAST, 10)} minor={range(FIRST, LAST, 5)} label="Year" size={S} />
      <Letter y={yb - 5} size={S + 1.5}>b</Letter>
      {BY_TIME.map((d, i) => lane(d, yb + i * L, "b", (t) => xb(since(d)(t))))}
      <XAxis y={eb + 2} x={xb} from={BEFORE} to={AFTER} ticks={range(BEFORE, AFTER, 5)} label="Time since approval (years)" size={S} />
      <Curves x0={34} x1={x1} y0={yc} y1={ec} size={S} letterX={0} />
    </svg>
  );
}

// ── Fig. 2: the settling curve of one drug, with a column for every step on it ──
const LEVELS: Axis[] = ["SETTLED", "RECORDED", "CONTESTED", "REVERSED"];
export const Settling = (d: Drug) => (wide: boolean, bind: Bind) => {
  const n = d.steps.length, P = phases(d), t0 = Math.floor(at(d.steps[0].date) - 0.25), t1 = Math.ceil(at(d.steps[n - 1].date) + 0.25), len = t1 - t0, every = len > 36 ? 10 : len > 14 ? 5 : 2;
  const ticks = range(Math.ceil(t0 / every) * every, t1, every), small = range(t0, t1, 1);
  const label = `Settling curve of ${d.brand}: ${d.steps.map((s) => `${s.name}, ${when(s.date)}`).join("; ")}.`;
  // The status that holds on the day of a step. A notice leaves it as it was.
  const held: Axis[] = [];
  d.steps.forEach((s, i) => { held.push(s.key === "g" ? held[i - 1] : s.toAxis); });
  if (wide) {
    const left = 45, tail = P[P.length - 1], tailText = lasted(tail.from.date, tail.to.date), short = (tail.years / len) * (FULL - left - 8) < widthOf(tailText, 6) + 3;
    const right = short ? widthOf(tailText, 6) + 9 : 8, x = (v: number) => left + ((v - t0) / len) * (FULL - left - right), lvl = (a: Axis) => 33 + LEVELS.indexOf(a) * 14;
    const turn = 86, col = FULL / n, w = col - 6, top = 126, xs = d.steps.map((s) => x(at(s.date)));
    const cols = d.steps.map((s) => ({ s, name: wrap(s.name, w, 7), what: wrap(dayFirst(s.reason), w, 6) }));
    const nameH = Math.max(...cols.map((c) => c.name.length)) * 8.2, whatH = Math.max(...cols.map((c) => c.what.length)) * 7.4, foot = top + 8 + nameH + 3 + whatH + 5, H = foot + 18;
    return (
      <svg viewBox={`0 0 ${FULL} ${H}`} fontFamily={FONT} fontSize={7} fill={INK} role="group" aria-label={label}>
        <Tick x1={x(t0)} x2={x(t1)} y1={15} y2={15} />
        {small.map((t) => <Tick key={t} x1={x(t)} x2={x(t)} y1={13.4} y2={15} w={0.35} />)}
        {ticks.map((t) => <g key={t}><Tick x1={x(t)} x2={x(t)} y1={12} y2={15} /><text x={x(t)} y={9} textAnchor={x(t) > FULL - 9 ? "end" : "middle"} fontSize={6}>{t}</text></g>)}
        <Tick x1={left - 6} x2={left - 6} y1={lvl("SETTLED") - 6} y2={lvl("REVERSED") + 6} />
        {LEVELS.map((a) => <g key={a}><Tick x1={left - 9} x2={left - 6} y1={lvl(a)} y2={lvl(a)} /><text x={left - 11} y={lvl(a) + 2.2} textAnchor="end" fontSize={6.5}>{AXIS_WORD[a]}</text></g>)}
        {P.slice(1).map((p, i) => <line key={p.from.id} x1={x(at(p.from.date))} x2={x(at(p.from.date))} y1={lvl(P[i].axis)} y2={lvl(p.axis)} stroke={SOFT} strokeWidth={0.5} />)}
        {cols.map(({ s }, i) => <path key={s.id} d={`M${xs[i]} ${lvl(held[i])}V${turn}L${i * col + 1.5} ${top - 14}V${foot + 10}`} fill="none" stroke={INK} strokeWidth={0.45} data-line={s.id} />)}
        {P.map((p) => {
          const a = x(at(p.from.date)), b = x(at(p.to.date)), y = lvl(p.axis), text = lasted(p.from.date, p.to.date), tw = widthOf(text, 6);
          const next = Math.min(FULL + 2, ...xs.filter((v) => v > b + 0.1)), before = Math.max(left - 4, ...xs.filter((v) => v < a - 0.1));
          const spot = b - a > tw + 3 ? { x: (a + b) / 2, y: y - 4.2, textAnchor: "middle" as const } : next - b > tw + 7 ? { x: b + 4.5, y: y + 2.1, textAnchor: "start" as const } : a - before > tw + 7 ? { x: a - 4.5, y: y + 2.1, textAnchor: "end" as const } : null;
          return p.years > 0 && <g key={p.from.id}><rect x={a} y={y - 1.9} width={Math.max(0.9, b - a)} height={3.8} fill={hue(p.axis)} />{spot && <text {...spot} fontSize={6}>{text}</text>}</g>;
        })}
        {cols.map(({ s, name, what }, i) => {
          const cx = i * col + 1.5;
          return (
            <g key={s.id} {...bind(`f-${s.id}`, "", stepCard(d, s))} className="mark fan">
              <g data-at>{s.key === "g" ? <Mark k="g" x={xs[i]} y={lvl(held[i])} r={2} /> : <circle cx={xs[i]} cy={lvl(held[i])} r={1.9} fill={GROUND} stroke={INK} strokeWidth={0.7} />}</g>
              <text x={cx + 3.5} y={top - 3} fontWeight={700}>{when(s.date, true)}</text>
              <Lines x={cx + 3.5} y={top + 6} lines={name} size={7} lead={8.2} />
              <Lines x={cx + 3.5} y={top + 6 + nameH + 3} lines={what} size={6} lead={7.4} fill={TEXT} />
              {s.key === "g" ? <text x={cx + 3.5} y={foot} fontSize={6}>Flags the paper</text> : <><rect x={cx + 3.5} y={foot - 4.4} width={4.6} height={4.6} fill={hue(s.toAxis)} /><text x={cx + 10.5} y={foot} fontSize={6}>{AXIS_WORD[s.toAxis]}</text></>}
              <text x={cx + 3.5} y={foot + 8} fontSize={6} fill={SOFT}>{COMMUNITY_LABEL[s.community]}</text>
              <rect data-ui x={i * col} y={top - 12} width={col} height={H - top + 12} fill="transparent" />
              <circle data-ui cx={xs[i]} cy={lvl(held[i])} r={4.5} fill="transparent" />
            </g>
          );
        })}
      </svg>
    );
  }
  const S = 8.6, left = 74, w = SINGLE - left - 4, bar = 40;
  let yy = 10;
  const rows = d.steps.map((s) => { const name = wrap(s.name, w, S), what = wrap(dayFirst(s.reason), w, S - 0.6), y = yy; yy += S * 1.2 * (name.length + 1) + (S + 1.6) * what.length + S * 1.3 + 14; return { s, name, what, y }; });
  const y0 = 6, y1 = rows[n - 1].y + 4, y = (v: number) => y0 + ((v - t0) / len) * (y1 - y0);
  return (
    <svg viewBox={`0 0 ${SINGLE} ${yy}`} fontFamily={FONT} fontSize={S} fill={INK} role="group" aria-label={label}>
      <Tick x1={26} x2={26} y1={y0} y2={y1} />
      {ticks.map((t) => <g key={t}><Tick x1={23} x2={26} y1={y(t)} y2={y(t)} /><text x={21} y={y(t) + S * 0.33} textAnchor="end" fontSize={S - 0.6}>{t}</text></g>)}
      {P.map((p, i) => p.years > 0 && <rect key={p.from.id} x={bar - 3} y={y(at(p.from.date)) + (i ? 0.8 : 0)} width={6} height={Math.max(0.9, y(at(p.to.date)) - y(at(p.from.date)) - (i ? 0.8 : 0))} fill={hue(p.axis)} />)}
      {rows.map(({ s, name, what, y: ry }) => {
        const py = y(at(s.date)), ny = ry + S * 1.25, wy = ny + S * 1.2 * name.length, fy = wy + (S + 1.6) * what.length + 1;
        return (
          <g key={s.id} {...bind(`f-${s.id}`, "", stepCard(d, s))} className="mark fan">
            <path d={`M${bar - 3} ${py}H${bar + 8}L${left - 9} ${ry - 3}H${left - 3}`} fill="none" stroke={INK} strokeWidth={0.5} />
            <g data-at><circle cx={bar} cy={py} r={1.8} fill={GROUND} stroke={INK} strokeWidth={0.7} /></g>
            <text x={left} y={ry} fontWeight={700}>{when(s.date, true)}</text>
            <Lines x={left} y={ny} lines={name} size={S} lead={S * 1.2} />
            <Lines x={left} y={wy} lines={what} size={S - 0.6} lead={S + 1.6} fill={TEXT} />
            {s.key === "g" ? <text x={left} y={fy} fontSize={S - 0.6}>Flags the paper</text> : <><rect x={left} y={fy - 5.6} width={5.8} height={5.8} fill={hue(s.toAxis)} /><text x={left + 9} y={fy} fontSize={S - 0.6}>{AXIS_WORD[s.toAxis]}</text></>}
            <text x={SINGLE - 4} y={fy} textAnchor="end" fontSize={S - 0.6} fill={SOFT}>{COMMUNITY_LABEL[s.community]}</text>
            <rect data-ui x={left - 3} y={ry - S} width={w + 6} height={fy - ry + S + 4} fill="transparent" />
          </g>
        );
      })}
    </svg>
  );
};

/** The same curve without words, for lists. All of them share one scale: years since the approval. */
export function Mini({ d, step }: { d: Drug; step?: Step }) {
  const W = 200, H = 74, x = (date: string) => 3 + ((since(d)(date) - BEFORE) / (AFTER - BEFORE)) * (W - 6), lvl = (a: Axis) => 8 + LEVELS.indexOf(a) * 17.5, P = phases(d);
  const held = step && (step.key === "g" ? d.steps.slice(0, d.steps.indexOf(step)).reverse().find((s) => s.key !== "g")!.toAxis : step.toAxis);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mini" role="img" aria-label={`Settling curve of ${d.brand}: ${P.map((p) => `${AXIS_WORD[p.axis].toLowerCase()} ${lasted(p.from.date, p.to.date)}`).join(", ")}`}>
      <line x1={x(stepOf(d, "b").date)} x2={x(stepOf(d, "b").date)} y1={0} y2={H - 4} stroke="var(--rule)" strokeWidth={0.75} />
      <line x1={3} x2={W - 3} y1={H - 4} y2={H - 4} stroke="var(--rule)" strokeWidth={0.75} />
      {range(BEFORE, AFTER, 5).map((t) => { const tx = 3 + ((t - BEFORE) / (AFTER - BEFORE)) * (W - 6); return <line key={t} x1={tx} x2={tx} y1={H - 4} y2={H - (t ? 1.5 : 0)} stroke="var(--rule)" strokeWidth={0.75} />; })}
      {P.slice(1).map((p, i) => <line key={p.from.id} x1={x(p.from.date)} x2={x(p.from.date)} y1={lvl(P[i].axis)} y2={lvl(p.axis)} stroke={SOFT} strokeWidth={0.75} />)}
      {P.map((p) => <rect key={p.from.id} x={x(p.from.date)} y={lvl(p.axis) - 2} width={Math.max(p.years > 0 ? 1.5 : 0.9, x(p.to.date) - x(p.from.date))} height={4} fill={hue(p.axis)} />)}
      {step && held && <circle cx={x(step.date)} cy={lvl(held)} r={3.6} fill={GROUND} stroke={INK} strokeWidth={1.4} />}
    </svg>
  );
}

// ── Fig. 3: the blind check ──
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
