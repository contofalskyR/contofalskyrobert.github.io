// The settling curve of the original site, for every drug. Each receipt is a point, and its height is the status the drug
// had from that day on: settled at the top, contested and reversed below. The line joins the points and takes the color of
// each status it passes. The small curve is for the cards, the list beside a drug and the side of a receipt. The large one
// is in explorer.tsx, the one for print in figures.tsx, and an open row of the board has one on the years of the board.
// All of them are laid out by `trace`.
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { stepOf, type Axis, type Drug, type Step } from "./data";
import { hue } from "./lanes";
import { AXIS_WORD, TODAY, at, pos } from "./path";

/** The heights of the original. */
const LEVEL: Record<Axis, number> = { SETTLED: 0.92, RECORDED: 0.48, CONTESTED: 0.36, REVERSED: 0.16 };
export type Point = { s: Step; x: number; y: number };
export type Trace = ReturnType<typeof trace>;

/** The years of one drug, evenly spaced from its first receipt to its last. Where no end of the approval was found, they run
 *  up to today. */
export function even(d: Drug, left: number, width: number) {
  const from = at(d.steps[0].date), to = stepOf(d, "f") ? at(d.steps[d.steps.length - 1].date) : at(TODAY);
  return { from, to, right: left + width, x: (v: number) => left + ((v - from) / (to - from)) * width, back: (px: number) => from + Math.max(0, Math.min(1, (px - left) / width)) * (to - from) };
}
/** Lays the curve of a drug on a scale of years. Without an end of the approval the rest of the line is dashed. */
export function trace(d: Drug, { x, right }: { x: (v: number) => number; right: number }, top: number, height: number) {
  const base = top + height, level = (a: Axis) => top + (1 - LEVEL[a]) * height;
  const main: Point[] = d.steps.filter((s) => s.key !== "g").map((s) => ({ s, x: x(at(s.date)), y: level(s.toAxis) })), end = main[main.length - 1];
  // A notice about a paper leaves the status alone, so its mark lies on the line and doesn't bend it.
  const on = (px: number) => { const i = main.findIndex((p) => p.x >= px), q = main[i], p = main[i - 1]; return i < 0 ? end.y : p ? p.y + ((px - p.x) / (q.x - p.x)) * (q.y - p.y) : q.y; };
  const points = d.steps.map((s): Point => main.find((p) => p.s === s) ?? { s, x: x(at(s.date)), y: on(x(at(s.date))) });
  const line = main.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("");
  return { level, main, points, line, area: `${line}V${base}H${main[0].x.toFixed(1)}Z`, tail: stepOf(d, "f") ? "" : `M${end.x.toFixed(1)} ${end.y.toFixed(1)}H${right}`, right, base };
}

/** The line in the colors of the statuses, and the green below it that fades out. */
export function Line({ id, t, w }: { id: string; t: Trace; w: number }) {
  const a = t.main[0].x, b = t.main[t.main.length - 1].x;
  return (
    <>
      <defs>
        <linearGradient id={`${id}l`} gradientUnits="userSpaceOnUse" x1={a} x2={b} y1={0} y2={0}>{t.main.map((p) => <stop key={p.s.id} offset={((p.x - a) / (b - a)).toFixed(4)} stopColor={hue(p.s.toAxis)} />)}</linearGradient>
        <linearGradient id={`${id}a`} x1={0} x2={0} y1={0} y2={1}><stop offset={0} stopColor="var(--settled)" stopOpacity={0.26} /><stop offset={1} stopColor="var(--settled)" stopOpacity={0} /></linearGradient>
      </defs>
      <path className="curve-area" d={t.area} fill={`url(#${id}a)`} />
      {t.tail && <path className="curve-tail" d={t.tail} fill="none" stroke="var(--reversed)" strokeWidth={w * 0.8} strokeDasharray={`${w * 1.5} ${w * 1.9}`} />}
      <path className="curve-line" d={t.line} pathLength={1} fill="none" stroke={`url(#${id}l)`} strokeWidth={w} strokeLinejoin="round" strokeLinecap="round" />
    </>
  );
}

/** A dated document is a dot. A latest day points left, because the step had happened by then. A notice is an open diamond. */
export const Dot = ({ s, x, y, r, w, ground = "var(--board)" }: { s: Step; x: number; y: number; r: number; w: number; ground?: string }) =>
  s.key === "g" ? <path d={`M${x} ${y - r}L${x + r} ${y}L${x} ${y + r}L${x - r} ${y}Z`} fill={ground} stroke="var(--ink)" strokeWidth={w * 0.7} />
    : s.latest ? <path d={`M${x + r * 0.95} ${y - r * 1.2}L${x - r * 1.25} ${y}L${x + r * 0.95} ${y + r * 1.2}Z`} fill={hue(s.toAxis)} stroke={ground} strokeWidth={w} strokeLinejoin="round" />
      : <circle cx={x} cy={y} r={r} fill={hue(s.toAxis)} stroke={ground} strokeWidth={w} />;

const yearOf = (s: Step) => s.date.slice(0, 4);
/** The path in words, for a reader who doesn't see it. */
export const spoken = (d: Drug) => `Settling curve of ${d.brand}: ${d.steps.filter((s) => s.key !== "g").map((s) => `${AXIS_WORD[s.toAxis].toLowerCase()} ${s.latest ? "by " : "in "}${yearOf(s)}`).join(", ")}${stepOf(d, "f") ? "" : ", and no end of the approval found"}.`;

/** Years under the points, as many as have room. The first and the last one always stand there. */
function under(t: Trace, gap: number) {
  const v = t.main.map((p) => ({ x: p.x, text: yearOf(p.s) })), end = t.tail ? { x: t.right, text: "today" } : v.pop()!, out = [v.shift()!];
  for (const m of v) { const was = out[out.length - 1]; if (m.x - was.x >= gap && end.x - m.x >= gap && m.text !== was.text && m.text !== end.text) out.push(m); }
  return [...out, end];
}

/** `here` is the receipt that the page shows. `plain` leaves the words out. */
export function SmallCurve({ d, here, plain = false }: { d: Drug; here?: Step; plain?: boolean }) {
  const id = useId().replace(/\W/g, ""), t = trace(d, even(d, 14, 272), plain ? 3 : 7, plain ? 58 : 68), settled = t.level("SETTLED"), at = here && t.points.find((p) => p.s === here);
  const peak = Math.max(...t.main.filter((p) => p.s.toAxis === "SETTLED").map((p) => p.x)), end = t.main[t.main.length - 1], before = t.main.filter((p) => p.x < end.x - 1).pop()!;
  return (
    <svg className="curve" viewBox={`0 0 300 ${plain ? 64 : 93}`} role="img" aria-label={spoken(d)}>
      <line x1={2} x2={298} y1={settled} y2={settled} stroke="var(--settled)" strokeOpacity={0.4} strokeDasharray="2 4" />
      <Line id={id} t={t} w={2.2} />
      {t.points.map((p, i) => <g key={p.s.id} className="curve-dot" style={{ "--i": i } as CSSProperties}><Dot s={p.s} x={p.x} y={p.y} r={3.8} w={1.5} /></g>)}
      {at && <circle cx={at.x} cy={at.y} r={8} fill="none" stroke="var(--accent)" strokeWidth={2} />}
      {!plain && (
        <g className="curve-words">
          {peak < 225 ? <text x={298} y={settled - 4} textAnchor="end">settled</text> : <text x={2} y={settled - 4}>settled</text>}
          {t.tail ? t.right - end.x > 76 && <text x={t.right} y={end.y - 7} textAnchor="end">no end found</text> : before.y === end.y && end.x - before.x > 64 && <text x={t.right + 4} y={end.y - 8} textAnchor="end">reversed</text>}
          {under(t, 32).map((m) => <text key={m.x} x={m.x} y={91} textAnchor="middle">{m.text}</text>)}
        </g>
      )}
    </svg>
  );
}

/** The curve in an open row of the board, on the years of the board. */
export function BoardCurve({ d, W }: { d: Drug; W: number }) {
  const id = useId().replace(/\W/g, ""), t = trace(d, { x: (v) => pos(v) * W, right: W }, 6, 62);
  return (
    <svg className="curve" viewBox={`0 0 ${W} 72`} style={{ height: 72 }} aria-hidden="true">
      <line x1={0} x2={W} y1={t.level("SETTLED")} y2={t.level("SETTLED")} stroke="var(--settled)" strokeOpacity={0.4} strokeDasharray="2 4" />
      <Line id={id} t={t} w={2} />
      {t.points.map((p, i) => <g key={p.s.id} className="curve-dot" style={{ "--i": i } as CSSProperties}><Dot s={p.s} x={p.x} y={p.y} r={3.8} w={1.5} /></g>)}
    </svg>
  );
}

/** Its curve draws itself when it comes into view for the first time. */
export function Drawn({ children }: { children: ReactNode }) {
  const box = useRef<HTMLSpanElement>(null), [seen, setSeen] = useState(false);
  useEffect(() => {
    const o = new IntersectionObserver((v) => { if (v.some((e) => e.isIntersecting)) { setSeen(true); o.disconnect(); } }, { rootMargin: "0px 0px -6% 0px" });
    o.observe(box.current!); return () => o.disconnect();
  }, []);
  return <span ref={box} className={seen ? "draw" : "undrawn"}>{children}</span>;
}
