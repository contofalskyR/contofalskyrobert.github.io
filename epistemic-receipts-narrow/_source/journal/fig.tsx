// The figures, drawn in points at the journal's double-column width (183 mm): text of 6 and 7 pt in Helvetica or
// Arial, bold 8 pt panel letters, tick marks, no gridlines and no colored text. On a phone the same data is drawn
// in a single column with larger text. Every number comes from the rows.
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { CHECK, CHECKED_DRUGS, GRID } from "../drugs/check";
import { DRUGS, STEP_NAME, onMarket, onPaper, stepOf, utc, type Axis, type Drug, type Step } from "../drugs/data";
import { refNo } from "./refs";

export const FONT = "Helvetica, Arial, sans-serif";
const BLUE = "#0072B2", VERM = "#D55E00", GRAY = "#8A8F93", SOFT = "#5B6368";
const STATUS: Record<Axis, [string, string]> = { RECORDED: [GRAY, "Recorded"], SETTLED: [BLUE, "Settled"], CONTESTED: ["#E69F00", "Contested"], REVERSED: [VERM, "Reversed"] };
const FULL = 519, SINGLE = 252;

// ── Dates and text ──
const MONTHS = "January February March April May June July August September October November December".split(" ");
export const when = (date: string, short = false) => {
  const [y, m, d] = date.split("-"), name = MONTHS[+m - 1];
  return `${d ? `${+d} ` : ""}${short ? name.slice(0, 3) : name} ${y}`;
};
/** The date as a year with a fraction. A date known to the month only is drawn in the middle of that month. */
const at = (date: string) => { const y = +date.slice(0, 4), t = utc(date).getTime() + (date.length === 7 ? 14 * 864e5 : 0), a = Date.UTC(y, 0, 1); return y + (t - a) / (Date.UTC(y + 1, 0, 1) - a); };
export const years = (n: number) => { const r = Math.round(n * 10) / 10; return `${r} ${r === 1 ? "year" : "years"}`; };
/** The rows write dates the American way; this page puts the day first, as journals do. Quoted words are left alone. */
export const dayFirst = (s: string) => s.replace(/\b(January|February|March|April|May|June|July|August|September|October|November|December) (\d{1,2}), (\d{4})/g, "$2 $1 $3");
export const lower = (s: string) => (/^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);

let pen: CanvasRenderingContext2D | null = null;
function wrap(text: string, width: number, size: number, bold = false): string[] {
  pen ??= document.createElement("canvas").getContext("2d");
  if (!pen) return [text];
  pen.font = `${bold ? "bold " : ""}${size * 10}px ${FONT}`;
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (line && pen.measureText(next).width / 10 > width) { lines.push(line); line = word; } else line = next;
  }
  return [...lines, line];
}
const Lines = ({ x, y, lines, size, lead, ...rest }: { x: number; y: number; lines: string[]; size: number; lead: number; fill?: string; fontWeight?: number }) => (
  <text x={x} y={y} fontSize={size} {...rest}>{lines.map((l, i) => <tspan key={i} x={x} dy={i ? lead : 0}>{l}</tspan>)}</text>
);

// ── The frame of a figure: caption, the card over a mark, and the two downloads ──
type Bind = (id: string, label: string, body: (open: boolean) => ReactNode) => Record<string, unknown>;
type Card = { id: string; x: number; y: number; below: boolean; body: (open: boolean) => ReactNode; open: boolean };

function save(svg: SVGSVGElement, name: string, type: "svg" | "png") {
  const copy = svg.cloneNode(true) as SVGSVGElement, [, , w, h] = svg.getAttribute("viewBox")!.split(" ").map(Number), mm = (v: number) => (v * 25.4) / 72;
  copy.querySelectorAll("[data-ui]").forEach((n) => n.remove());
  copy.querySelectorAll("[tabindex]").forEach((n) => { n.removeAttribute("tabindex"); n.removeAttribute("role"); });
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg"); copy.setAttribute("width", `${mm(w).toFixed(2)}mm`); copy.setAttribute("height", `${mm(h).toFixed(2)}mm`); copy.removeAttribute("class");
  const give = (url: string) => { const a = document.createElement("a"); a.href = url; a.download = `${name}.${type}`; document.body.append(a); a.click(); a.remove(); };
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: "image/svg+xml" }));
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
  useEffect(() => {
    if (!card?.open) return;
    const off = (e: MouseEvent) => { if (!(e.target as Element).closest?.(".card,[data-mark]")) setCard(null); };
    const esc = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape") setCard(null); };
    document.addEventListener("click", off); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("click", off); document.removeEventListener("keydown", esc); };
  }, [card?.open]);
  const bind: Bind = (id, label, body) => {
    const put = (el: Element, open: boolean) => {
      const a = (el.querySelector("[data-at]") ?? el).getBoundingClientRect(), b = box.current!.getBoundingClientRect(), half = Math.min(150, b.width / 2);
      const y = a.top - b.top;
      setCard({ id, body, open, below: a.top < 250, x: Math.max(half, Math.min(b.width - half, a.left + a.width / 2 - b.left)), y: a.top < 250 ? y + a.height + 8 : y - 8 });
    };
    const close = () => setCard((c) => (c?.open ? c : null));
    return {
      "data-mark": id, tabIndex: 0, role: "button", "aria-label": label,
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

/** What a card says about one step. Opened with a click, it also links to the document. */
const stepCard = (d: Drug, s: Step) => (open: boolean) => (
  <>
    <p className="card-date">{when(s.date)}</p>
    <p>{d.brand}, {lower(s.name)}</p>
    <p className="card-what">{dayFirst(s.reason)}</p>
    {s.quote && <p className="card-quote">“{s.quote}”</p>}
    <p className="card-ref">{open ? <><a href={s.url}>Open the document</a> <a href={`#ref-${refNo(s)}`}>Reference {refNo(s)}</a></> : `Reference ${refNo(s)}. Click to open.`}</p>
  </>
);
const spanCard = (d: Drug, from: Step, to: Step, what: string, n: number) => () => (
  <><p className="card-date">{years(n)}</p><p>{d.brand}, {what}</p><p className="card-what">{when(from.date)} to {when(to.date)}</p></>
);

// ── Marks and axes ──
function Mark({ k, x, y, r = 2.3 }: { k: "a" | "c" | "d" | "g"; x: number; y: number; r?: number }) {
  if (k === "a") return <circle cx={x} cy={y} r={r - 0.2} fill="#fff" stroke="#000" strokeWidth={0.8} />;
  if (k === "c") return <circle cx={x} cy={y} r={r} fill="#000" stroke="#fff" strokeWidth={0.6} />;
  if (k === "d") return <path d={`M${x} ${y - r * 1.05}L${x + r * 1.12} ${y + r * 0.9}H${x - r * 1.12}Z`} fill="#000" stroke="#fff" strokeWidth={0.5} />;
  return <path d={`M${x} ${y - r * 1.25}L${x + r * 1.1} ${y}L${x} ${y + r * 1.25}L${x - r * 1.1} ${y}Z`} fill="#fff" stroke="#000" strokeWidth={0.8} />;
}
const Letter = ({ x = 0, y, children, size = 8 }: { x?: number; y: number; children: string; size?: number }) => <text x={x} y={y} fontSize={size} fontWeight={700}>{children}</text>;

function XAxis({ y, x, from, to, ticks, minor = [], label, size }: { y: number; x: (v: number) => number; from: number; to: number; ticks: number[]; minor?: number[]; label: string; size: number }) {
  return (
    <g fontSize={size - 1}>
      <line x1={x(from)} x2={x(to)} y1={y} y2={y} stroke="#000" strokeWidth={0.5} />
      {minor.map((t) => <line key={`m${t}`} x1={x(t)} x2={x(t)} y1={y} y2={y + 1.6} stroke="#000" strokeWidth={0.35} />)}
      {ticks.map((t) => <g key={t}><line x1={x(t)} x2={x(t)} y1={y} y2={y + 3} stroke="#000" strokeWidth={0.5} /><text x={x(t)} y={y + 3 + size} textAnchor="middle">{String(t).replace("-", "−")}</text></g>)}
      <text x={(x(from) + x(to)) / 2} y={y + 5 + size * 2.15} textAnchor="middle" fontSize={size}>{label}</text>
    </g>
  );
}
const range = (a: number, b: number, step: number) => Array.from({ length: Math.floor((b - a) / step + 1e-9) + 1 }, (_, i) => a + i * step);

/** One drug as one bar: evidence above it, the label's warning below it. */
function Lane({ d, y, x, h, bind, dim, panel }: { d: Drug; y: number; x: (date: string) => number; h: number; bind: Bind; dim: boolean; panel: string }) {
  const a = stepOf(d, "a"), b = stepOf(d, "b"), e = stepOf(d, "e"), f = stepOf(d, "f");
  const seg = (from: Step, to: Step, fill: string, what: string, n: number, gap: number) => {
    const x0 = x(from.date) + gap, w = Math.max(0.9, x(to.date) - x0);
    return (
      <g {...bind(`${panel}-${d.id}-${to.key}`, `${d.brand}, ${what}: ${years(n)}`, spanCard(d, from, to, what, n))} className="mark">
        <rect data-at x={x0} y={y - h / 2} width={w} height={h} fill={fill} /><rect data-ui x={x0} y={y - h / 2 - 1.5} width={w} height={h + 3} fill="transparent" />
      </g>
    );
  };
  return (
    <g opacity={dim ? 0.28 : 1} style={{ transition: "opacity .15s" }}>
      <line x1={x(a.date)} x2={x(b.date)} y1={y} y2={y} stroke={GRAY} strokeWidth={0.9} />
      {seg(b, e, BLUE, "approved and on the market", onMarket(d), 0)}
      {seg(e, f, VERM, "pulled, still approved", onPaper(d) - onMarket(d), 0.8)}
      {d.steps.filter((s) => "acdg".includes(s.key)).map((s) => {
        const cx = x(s.date), cy = s.key === "a" ? y : s.key === "d" ? y + h / 2 + 3.9 : y - h / 2 - 3.6;
        return <g key={s.id} {...bind(`${panel}-${s.id}`, `${d.brand}, ${lower(s.name)}, ${when(s.date)}`, stepCard(d, s))} className="mark"><g data-at><Mark k={s.key as "a"} x={cx} y={cy} /></g><circle data-ui cx={cx} cy={cy} r={5} fill="transparent" /></g>;
      })}
    </g>
  );
}

function Key({ x, y, size, cols }: { x: number; y: number; size: number; cols: number[] }) {
  const bar = (c: string, w = 13) => <rect x={0} y={-size * 0.62} width={w} height={size * 0.62} fill={c} />;
  const items: [ReactNode, string][] = [
    [<line x1={0} x2={13} y1={-size * 0.32} y2={-size * 0.32} stroke={GRAY} strokeWidth={0.9} />, "Before approval"],
    [bar(BLUE), "Approved and on the market"], [bar(VERM), "Pulled, still approved"],
    [<Mark k="a" x={6.5} y={-size * 0.32} />, "First published trial"], [<Mark k="c" x={6.5} y={-size * 0.32} />, "First published evidence of the harm"],
    [<Mark k="d" x={6.5} y={-size * 0.32} />, "First label warning"], [<Mark k="g" x={6.5} y={-size * 0.32} />, "Journal notice on a key paper"],
  ];
  // One row for the bars, one for the marks; on a phone, one item under the other.
  const spots = cols.length ? items.map((_, i) => [cols[i], i < 3 ? 0 : 1] as const) : items.map((_, i) => [0, i] as const);
  return <g fontSize={size}>{items.map(([mark, text], i) => <g key={text} transform={`translate(${x + spots[i][0]} ${y + spots[i][1] * size * 1.62})`}>{mark}<text x={17}>{text}</text></g>)}</g>;
}

// ── Fig. 1 ──
const N = DRUGS.length;
const share = (v: number[]) => { let p = 100; const pts: [number, number][] = [[0, 100]]; for (const t of [...v].sort((a, b) => a - b)) { pts.push([t, p]); p -= 100 / v.length; pts.push([t, p]); } return pts; };
const BY_APPROVAL = [...DRUGS].sort((a, b) => at(stepOf(a, "b").date) - at(stepOf(b, "b").date)), BY_TIME = [...DRUGS].sort((a, b) => onMarket(a) - onMarket(b));
const FIRST = Math.floor((Math.min(...DRUGS.map((d) => at(stepOf(d, "a").date))) - 0.5) / 5) * 5, LAST = Math.ceil((Math.max(...DRUGS.map((d) => at(stepOf(d, "f").date))) + 0.5) / 5) * 5;
const since = (d: Drug) => (date: string) => at(date) - at(stepOf(d, "b").date);
const BEFORE = Math.floor((Math.min(...DRUGS.map((d) => since(d)(stepOf(d, "a").date))) - 0.3) / 5) * 5, AFTER = Math.ceil(Math.max(...DRUGS.map(onPaper)) / 5) * 5;

function Curves({ x0, x1, y0, y1, size, letterX }: { x0: number; x1: number; y0: number; y1: number; size: number; letterX: number }) {
  const x = (v: number) => x0 + (v / AFTER) * (x1 - x0), y = (p: number) => y1 - (p / 100) * (y1 - y0);
  const line = (pts: [number, number][]) => pts.map(([a, b], i) => `${i ? "L" : "M"}${x(a).toFixed(2)} ${y(b).toFixed(2)}`).join("");
  const market = share(DRUGS.map(onMarket)), paper = share(DRUGS.map(onPaper)), sets = [[paper, VERM, "Approved"], [market, BLUE, "On the market"]] as const, kx = x1 - size * 8.4;
  return (
    <g>
      <Letter x={letterX} y={y0 - 8} size={size + 1}>c</Letter>
      <line x1={x0} x2={x0} y1={y0} y2={y1} stroke="#000" strokeWidth={0.5} />
      {range(0, 100, 20).map((p) => <g key={p}><line x1={x0 - 3} x2={x0} y1={y(p)} y2={y(p)} stroke="#000" strokeWidth={0.5} /><text x={x0 - 5} y={y(p) + size * 0.32} textAnchor="end" fontSize={size - 1}>{p}</text></g>)}
      <text transform={`translate(${x0 - size * 3.1} ${(y0 + y1) / 2}) rotate(-90)`} textAnchor="middle" fontSize={size}>Drugs (%)</text>
      <XAxis y={y1} x={x} from={0} to={AFTER} ticks={range(0, AFTER, 5)} label="Time since approval (years)" size={size} />
      {sets.map(([pts, c, name], i) => {
        const ky = y0 + size * (1.5 + i * 1.5);
        return <g key={name}><path d={line(pts)} fill="none" stroke={c} strokeWidth={1.4} strokeLinejoin="round" /><line x1={kx} x2={kx + 9} y1={ky} y2={ky} stroke={c} strokeWidth={1.4} /><text x={kx + 12.5} y={ky + size * 0.33} fontSize={size - 0.5}>{name}</text></g>;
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
    const names = (d: Drug, y: number) => <g opacity={dim(d) ? 0.28 : 1} style={{ transition: "opacity .15s" }}><text x={9} y={y + 0.2} fontSize={7}>{d.brand}</text><text x={9} y={y + 7} fontSize={6} fill={SOFT}>{d.name}</text></g>;
    return (
      <svg viewBox={`0 0 ${FULL} ${H}`} fontFamily={FONT} fontSize={7} role="group" aria-label={label}>
        <Letter y={7}>a</Letter>
        <Key x={x0} y={7} size={6.5} cols={[0, 78, 190, 0, 78, 210, 290]} />
        {BY_APPROVAL.map((d, i) => { const y = ya + (i + 0.5) * la; return <g key={d.id}>{names(d, y)}<Lane d={d} y={y} h={5} panel="a" bind={bind} dim={dim(d)} x={(t) => xa(at(t))} /></g>; })}
        <XAxis y={ea + 3} x={xa} from={FIRST} to={LAST} ticks={range(FIRST, LAST, 5)} minor={range(FIRST, LAST, 1)} label="Year" size={7} />
        <Letter y={yb - 5}>b</Letter>
        <line x1={xb(0)} x2={xb(0)} y1={yb - 1} y2={eb + 3} stroke={GRAY} strokeWidth={0.4} />
        {BY_TIME.map((d, i) => { const y = yb + (i + 0.5) * lb; return <g key={d.id}>{names(d, y)}<Lane d={d} y={y} h={5} panel="b" bind={bind} dim={dim(d)} x={(t) => xb(since(d)(t))} /></g>; })}
        <XAxis y={eb + 3} x={xb} from={BEFORE} to={AFTER} ticks={range(BEFORE, AFTER, 5)} minor={range(BEFORE, AFTER, 1)} label="Time since approval (years)" size={7} />
        <Curves x0={372} x1={x1} y0={yb + 3} y1={eb + 3} size={7} letterX={341} />
      </svg>
    );
  }
  const x0 = 8, x1 = SINGLE - 9, xa = (v: number) => x0 + ((v - FIRST) / (LAST - FIRST)) * (x1 - x0), xb = (v: number) => x0 + ((v - BEFORE) / (AFTER - BEFORE)) * (x1 - x0);
  const S = 8.6, L = 33, ya = 122, ea = ya + N * L, yb = ea + 52, eb = yb + N * L, yc = eb + 60, ec = yc + 110;
  const lane = (d: Drug, y: number, panel: string, x: (t: string) => number) => <g key={d.id}><text x={x0} y={y + 8} fontSize={S} opacity={dim(d) ? 0.28 : 1}>{d.brand}<tspan fill={SOFT} dx={4}>{d.name}</tspan></text><Lane d={d} y={y + 21} h={6} panel={panel} bind={bind} dim={dim(d)} x={x} /></g>;
  return (
    <svg viewBox={`0 0 ${SINGLE} ${ec + 28}`} fontFamily={FONT} fontSize={S} role="group" aria-label={label}>
      <Key x={x0} y={8} size={S} cols={[]} />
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

// ── Fig. 2: one path, fanned out from its place in time to one column per step ──
export const Fan = (d: Drug) => (wide: boolean, bind: Bind) => {
  const t0 = Math.floor(at(d.steps[0].date) - 0.25), t1 = Math.ceil(at(d.steps[d.steps.length - 1].date) + 0.25), len = t1 - t0, every = len > 36 ? 10 : len > 14 ? 5 : 2;
  const ticks = range(Math.ceil(t0 / every) * every, t1, every), small = range(t0, t1, 1), n = d.steps.length;
  const b = stepOf(d, "b"), e = stepOf(d, "e"), f = stepOf(d, "f"), label = `Path of ${d.brand}: ${d.steps.map((s) => `${s.name}, ${when(s.date)}`).join("; ")}.`;
  const state = (s: Step) => (s.key === "g" ? null : STATUS[s.toAxis]);
  if (wide) {
    const x = (v: number) => 4 + ((v - t0) / len) * (FULL - 12), y = 30, h = 6, col = FULL / n, w = col - 6, top = 84;
    const cols = d.steps.map((s) => ({ s, name: wrap(s.name, w, 7), what: wrap(dayFirst(s.reason), w, 6) }));
    const nameH = Math.max(...cols.map((c) => c.name.length)) * 8.2, whatH = Math.max(...cols.map((c) => c.what.length)) * 7.4, H = top + 8 + nameH + 3 + whatH + 18;
    return (
      <svg viewBox={`0 0 ${FULL} ${H}`} fontFamily={FONT} fontSize={7} role="group" aria-label={label}>
        <line x1={x(t0)} x2={x(t1)} y1={15} y2={15} stroke="#000" strokeWidth={0.5} />
        {small.map((t) => <line key={t} x1={x(t)} x2={x(t)} y1={13.4} y2={15} stroke="#000" strokeWidth={0.35} />)}
        {ticks.map((t) => <g key={t}><line x1={x(t)} x2={x(t)} y1={12} y2={15} stroke="#000" strokeWidth={0.5} /><text x={x(t)} y={9} textAnchor={x(t) < 12 ? "start" : x(t) > FULL - 14 ? "end" : "middle"} fontSize={6}>{t}</text></g>)}
        <line x1={x(at(d.steps[0].date))} x2={x(at(b.date))} y1={y} y2={y} stroke={GRAY} strokeWidth={0.9} />
        <rect x={x(at(b.date))} y={y - h / 2} width={x(at(e.date)) - x(at(b.date))} height={h} fill={BLUE} /><rect x={x(at(e.date)) + 0.8} y={y - h / 2} width={Math.max(0.9, x(at(f.date)) - x(at(e.date)) - 0.8)} height={h} fill={VERM} />
        {cols.map(({ s, name, what }, i) => {
          const px = x(at(s.date)), cx = i * col + 1.5, st = state(s), foot = top + 8 + nameH + 3 + whatH + 5;
          return (
            <g key={s.id} {...bind(`f-${s.id}`, `${s.name}, ${when(s.date)}`, stepCard(d, s))} className="mark fan">
              <path d={`M${px} ${y - h / 2}V${y + h / 2 + 5}L${cx} ${top - 16}V${top + 8 + nameH + 3 + whatH + 7}`} fill="none" stroke="#000" strokeWidth={0.45} />
              <g data-at><circle cx={px} cy={y} r={1.5} fill="#fff" stroke="#000" strokeWidth={0.6} /></g>
              <text x={cx + 3.5} y={top - 3} fontWeight={700}>{when(s.date, true)}</text>
              <Lines x={cx + 3.5} y={top + 6} lines={name} size={7} lead={8.2} />
              <Lines x={cx + 3.5} y={top + 6 + nameH + 3} lines={what} size={6} lead={7.4} fill="#222" />
              {st ? <><rect x={cx + 3.5} y={foot - 4.4} width={4.6} height={4.6} fill={st[0]} /><text x={cx + 10.5} y={foot} fontSize={6}>{st[1]}</text></> : <text x={cx + 3.5} y={foot} fontSize={6}>Flags the paper</text>}
              <text x={cx + 3.5} y={foot + 8} fontSize={6} fill={SOFT}>Reference {refNo(s)}</text>
              <rect data-ui x={i * col} y={top - 14} width={col} height={H - top + 14} fill="transparent" />
            </g>
          );
        })}
      </svg>
    );
  }
  const S = 8.6, left = 74, w = SINGLE - left - 4, bar = 40;
  let yy = 10;
  const rows = d.steps.map((s) => { const name = wrap(s.name, w, S), what = wrap(dayFirst(s.reason), w, S - 0.6), y = yy; yy += S * 1.2 * (name.length + 1) + (S + 1.6) * what.length + S * 1.3 + 14; return { s, name, what, y }; });
  const y0 = 6, y1 = rows[rows.length - 1].y + 4, y = (v: number) => y0 + ((v - t0) / len) * (y1 - y0);
  return (
    <svg viewBox={`0 0 ${SINGLE} ${yy}`} fontFamily={FONT} fontSize={S} role="group" aria-label={label}>
      <line x1={26} x2={26} y1={y0} y2={y1} stroke="#000" strokeWidth={0.5} />
      {ticks.map((t) => <g key={t}><line x1={23} x2={26} y1={y(t)} y2={y(t)} stroke="#000" strokeWidth={0.5} /><text x={21} y={y(t) + S * 0.33} textAnchor="end" fontSize={S - 0.6}>{t}</text></g>)}
      <line x1={bar} x2={bar} y1={y(at(d.steps[0].date))} y2={y(at(b.date))} stroke={GRAY} strokeWidth={0.9} />
      <rect x={bar - 3} y={y(at(b.date))} width={6} height={y(at(e.date)) - y(at(b.date))} fill={BLUE} /><rect x={bar - 3} y={y(at(e.date)) + 0.8} width={6} height={Math.max(0.9, y(at(f.date)) - y(at(e.date)) - 0.8)} fill={VERM} />
      {rows.map(({ s, name, what, y: ry }) => {
        const py = y(at(s.date)), st = state(s), ny = ry + S * 1.25, wy = ny + S * 1.2 * name.length, fy = wy + (S + 1.6) * what.length + 1;
        return (
          <g key={s.id} {...bind(`f-${s.id}`, `${s.name}, ${when(s.date)}`, stepCard(d, s))} className="mark fan">
            <path d={`M${bar - 3} ${py}H${bar + 8}L${left - 9} ${ry - 3}H${left - 3}`} fill="none" stroke="#000" strokeWidth={0.5} />
            <g data-at><circle cx={bar} cy={py} r={1.8} fill="#fff" stroke="#000" strokeWidth={0.7} /></g>
            <text x={left} y={ry} fontWeight={700}>{when(s.date, true)}</text>
            <Lines x={left} y={ny} lines={name} size={S} lead={S * 1.2} />
            <Lines x={left} y={wy} lines={what} size={S - 0.6} lead={S + 1.6} fill="#222" />
            {st ? <><rect x={left} y={fy - 5.6} width={5.8} height={5.8} fill={st[0]} /><text x={left + 9} y={fy} fontSize={S - 0.6}>{st[1]}</text></> : <text x={left} y={fy} fontSize={S - 0.6}>Flags the paper</text>}
            <text x={SINGLE - 4} y={fy} textAnchor="end" fontSize={S - 0.6} fill={SOFT}>Reference {refNo(s)}</text>
            <rect data-ui x={left - 3} y={ry - S} width={w + 6} height={fy - ry + S + 4} fill="transparent" />
          </g>
        );
      })}
    </svg>
  );
};

// ── Fig. 3 ──
const CELLS = GRID.flatMap((r) => r.cells), DATED = CELLS.filter((c) => c.table && c.blind);
const months = (c: { table: string; blind: string }) => (at(c.blind) - at(c.table)) * 12;
const apart = (c: { table: string; blind: string }) => { const m = Math.abs(months(c)), days = Math.round(Math.abs(utc(c.blind).getTime() - utc(c.table).getTime()) / 864e5); return `${m >= 1 ? `${Math.round(m)} months` : `${days} days`} ${months(c) < 0 ? "earlier" : "later"}`; };
const SHORT: Record<string, string> = { a: "First trial", b: "Approval", c: "First evidence of harm", d: "First label warning", e: "Removal", f: "End of approval", g: "Journal notice" };
export const DATED_COUNT = DATED.length;

export function Check(wide: boolean, bind: Bind) {
  const S = wide ? 7 : 8.6, W = wide ? FULL : SINGLE, ax0 = wide ? 38 : 34, ax1 = wide ? 262 : W - 6, ay0 = 14, ay1 = wide ? 112 : 128, LO = -20, HI = 5;
  const x = (v: number) => ax0 + ((v - FIRST) / (LAST - FIRST)) * (ax1 - ax0), y = (m: number) => ay1 - ((m - LO) / (HI - LO)) * (ay1 - ay0);
  const bx = wide ? 300 : 0, by = wide ? 0 : ay1 + 46, name = wide ? 82 : 96, cw = (W - bx - name - (wide ? 12 : 2)) / CHECKED_DRUGS.length, rh = wide ? 13.2 : 17, gy = by + 26;
  const cell = (c: (typeof CELLS)[number]) => (c.same ? (c.table ? `both gave ${when(c.table)}` : "neither found a document") : `table ${when(c.table)}, blind check ${when(c.blind)}`);
  const body = (c: (typeof CELLS)[number]) => () => <><p className="card-date">{c.brand}</p><p>{STEP_NAME[c.key]}</p><p className="card-what">{c.same ? (c.table ? `Both gave ${when(c.table)}.` : "Neither found a document.") : `Table: ${when(c.table)}. Blind check: ${when(c.blind)}, ${apart(c)}.`}</p></>;
  return (
    <svg viewBox={`0 0 ${W} ${wide ? 142 : gy + 7 * rh + 34}`} fontFamily={FONT} fontSize={S} role="group" aria-label={`The blind check agreed on ${CHECK.same} of ${CHECK.compared} steps.`}>
      <Letter y={S}>a</Letter>
      <line x1={ax0} x2={ax0} y1={ay0} y2={ay1} stroke="#000" strokeWidth={0.5} />
      {range(LO, HI, 5).map((m) => <g key={m}><line x1={ax0 - 3} x2={ax0} y1={y(m)} y2={y(m)} stroke="#000" strokeWidth={0.5} /><text x={ax0 - 5} y={y(m) + S * 0.32} textAnchor="end" fontSize={S - 1}>{String(m).replace("-", "−")}</text></g>)}
      <text transform={`translate(${ax0 - S * 3.4} ${(ay0 + ay1) / 2}) rotate(-90)`} textAnchor="middle">Difference (months)</text>
      <XAxis y={ay1} x={x} from={FIRST} to={LAST} ticks={range(FIRST, LAST, 10)} minor={range(FIRST, LAST, 5)} label="Date in the table (year)" size={S} />
      <line x1={ax0} x2={ax1} y1={y(0)} y2={y(0)} stroke={GRAY} strokeWidth={0.5} />
      {[...DATED].sort((p, q) => Number(q.same) - Number(p.same)).map((c) => (
        <g key={c.id} {...bind(`d-${c.id}`, `${c.brand}, ${lower(STEP_NAME[c.key])}: ${cell(c)}`, body(c))} className="mark">
          <g data-at><circle cx={x(at(c.table))} cy={y(months(c))} r={c.same ? 2 : 2.4} fill={c.same ? "#fff" : VERM} stroke={c.same ? "#000" : "#fff"} strokeWidth={c.same ? 0.6 : 0.5} /></g>
          <circle data-ui cx={x(at(c.table))} cy={y(months(c))} r={5} fill="transparent" />
        </g>
      ))}
      {DATED.filter((c) => !c.same).map((c) => {
        const cx = x(at(c.table)), cy = y(months(c)), far = Math.abs(months(c)) > 3, ty = far ? cy : cy + 20;
        return <g key={c.id}>{!far && <line x1={cx} x2={cx} y1={cy + 3.4} y2={ty - S * 0.95} stroke="#000" strokeWidth={0.45} />}<Lines x={far ? cx + 5 : cx - 2} y={far ? ty + S * 0.33 : ty} size={S - 1} lead={S + 0.4} lines={[`${c.brand}, ${lower(SHORT[c.key])}`, apart(c)]} /></g>;
      })}
      <Letter x={bx} y={by + S}>b</Letter>
      {CHECKED_DRUGS.map((d, i) => <text key={d.id} x={bx + name + (i + 0.5) * cw} y={gy - 8} textAnchor="middle" fontSize={S - 0.6}>{d.brand}</text>)}
      {GRID.map((r, j) => (
        <g key={r.key}>
          <text x={bx + (wide ? 9 : 0)} y={gy + (j + 0.5) * rh + S * 0.32} fontSize={S - 0.4}>{SHORT[r.key]}</text>
          {r.cells.map((c, i) => {
            const cx = bx + name + (i + 0.5) * cw, cy = gy + (j + 0.5) * rh;
            return <g key={c.id} {...bind(`m-${c.id}`, `${c.brand}, ${lower(r.name)}: ${cell(c)}`, body(c))} className="mark"><g data-at><circle cx={cx} cy={cy} r={3} fill={!c.same ? VERM : c.table ? "#000" : "#fff"} stroke={c.same && !c.table ? "#000" : "none"} strokeWidth={0.7} /></g><rect data-ui x={cx - cw / 2} y={cy - rh / 2} width={cw} height={rh} fill="transparent" /></g>;
          })}
        </g>
      ))}
      <g transform={`translate(${bx + (wide ? 9 : 0)} ${gy + 7 * rh + (wide ? 12 : 18)})`} fontSize={S - 0.6}>
        {([["#000", "none", "Same date"], [VERM, "none", "Different date"], ["#fff", "#000", "Not found by either"]] as const).map(([fill, stroke, t], i) => <g key={t} transform={`translate(${(wide ? [0, 52, 118] : [0, 62, 138])[i]} 0)`}><circle cx={3} cy={-S * 0.32} r={2.8} fill={fill} stroke={stroke} strokeWidth={0.7} /><text x={9}>{t}</text></g>)}
      </g>
    </svg>
  );
}
