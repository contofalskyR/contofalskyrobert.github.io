// The settling curve of the original site. Each step is a point, and its height is the status that the claim had from that
// day on: settled at the top, contested, open, reversed and abandoned below. The line joins the points and takes the color
// of each status it passes. The time since the last step follows on a scale of its own where it would press the rest together.
// The small curve is for the cards and the lists, the large one is in explorer.tsx, and the board has one on its own years.
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { AXIS_WORD, NOW, hue, wordOf, type Axis, type Claim, type Step } from "./data";
import { parse, pos, yearWord } from "./time";

/** The heights of the original. They only put the statuses in an order. */
export const LEVEL: Record<Axis, number> = { SETTLED: 0.92, RECORDED: 0.48, CONTESTED: 0.36, UNRESOLVABLE: 0.3, OPEN: 0.24, REVERSED: 0.16, ABANDONED: 0.1 };
export type Point = { s: Step; i: number; x: number; y: number };
export type Trace = ReturnType<typeof trace>;
/** `cut` is where the scale changes, if it does. */
export type Scale = { x: (y: number) => number; back: (px: number) => number; right: number; cut: number | null };

export function scaleOf(c: Claim, left: number, width: number, stub: number): Scale {
  const a = c.steps[0].at, b = c.steps[c.steps.length - 1].at, span = b - a, rest = Math.max(1e-6, NOW - b), right = left + width, clamp = (p: number) => Math.max(0, Math.min(1, p));
  if (span < 1e-6 || rest <= span * 0.3) return { x: (v) => left + ((v - a) / (NOW - a)) * width, back: (px) => a + clamp((px - left) / width) * (NOW - a), right, cut: null };
  const main = width - stub;
  return { x: (v) => (v <= b ? left + ((v - a) / span) * main : left + main + ((v - b) / rest) * stub), back: (px) => (px <= left + main ? a + clamp((px - left) / main) * span : b + clamp((px - left - main) / stub) * rest), right, cut: left + main };
}
/** Lays the curve of a claim on a scale of years. */
export function trace(c: Claim, { x, right }: { x: (y: number) => number; right: number }, top: number, height: number) {
  const base = top + height, level = (a: Axis) => top + (1 - LEVEL[a]) * height, points = c.steps.map((s, i): Point => ({ s, i, x: x(s.at), y: level(s.axis) })), end = points[points.length - 1];
  const line = points.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("");
  return { level, points, line, area: `${line}H${right}V${base}H${points[0].x.toFixed(1)}Z`, tail: `M${end.x.toFixed(1)} ${end.y.toFixed(1)}H${right}`, end, right, base };
}

/** The line in the colors of the statuses, the status since the last step, and the color below that fades out. That color is
 * the one of the highest status, so it is green only under a claim that has settled at some time. */
export function Line({ id, t, w }: { id: string; t: Trace; w: number }) {
  const a = t.points[0].x, b = t.end.x, tone = hue(t.points.reduce((m, p) => (p.y < m.y ? p : m)).s.axis);
  return (
    <>
      <defs>
        <linearGradient id={`${id}l`} gradientUnits="userSpaceOnUse" x1={a} x2={b} y1={0} y2={0}>{t.points.map((p) => <stop key={p.i} offset={b > a ? ((p.x - a) / (b - a)).toFixed(4) : 1} stopColor={hue(p.s.axis)} />)}</linearGradient>
        <linearGradient id={`${id}a`} x1={0} x2={0} y1={0} y2={1}><stop offset={0} stopColor={tone} stopOpacity={0.26} /><stop offset={1} stopColor={tone} stopOpacity={0} /></linearGradient>
      </defs>
      <path className="curve-area" d={t.area} fill={`url(#${id}a)`} />
      <path className="curve-tail" d={t.tail} fill="none" stroke={hue(t.end.s.axis)} strokeWidth={w * 0.8} strokeDasharray={`${w * 0.1} ${w * 1.7}`} strokeLinecap="round" />
      {t.points.length > 1 && <path className="curve-line" d={t.line} pathLength={1} fill="none" stroke={b > a ? `url(#${id}l)` : hue(t.end.s.axis)} strokeWidth={w} strokeLinejoin="round" strokeLinecap="round" />}
    </>
  );
}
export const Dot = ({ s, x, y, r, w, ground = "var(--board)" }: { s: Step; x: number; y: number; r: number; w: number; ground?: string }) => <circle cx={x} cy={y} r={r} fill={hue(s.axis)} stroke={ground} strokeWidth={w} />;

export const yearOf = (s: Step) => yearWord(parse(s.date).y);
/** "1950 to 1998", or "1950" where all steps fall into one year. */
export const yearsOf = (c: Claim) => { const a = yearOf(c.steps[0]), b = yearOf(c.steps[c.steps.length - 1]); return a === b ? a : `${a} to ${b}`; };
/** The path in words, for a reader who doesn't see it. */
export const spoken = (c: Claim) => `Settling curve of ${c.name}: ${c.steps.map((s, i) => `${wordOf(c, i).toLowerCase()} in ${yearOf(s)}`).join(", ")}, and so until today.`;

/** Years under the points, as many as have room. The first and the last one always stand there. */
function under(t: Trace) {
  const wide = (text: string) => text.length * 6, v = t.points.map((p) => ({ x: p.x, text: yearOf(p.s) })), end = v.pop()!, out = v.length ? [v.shift()!] : [], fits = (p: { x: number; text: string }, q: { x: number; text: string }) => q.x - p.x >= (wide(p.text) + wide(q.text)) / 2 + 6;
  for (const m of v) if (fits(out[out.length - 1], m) && fits(m, end) && m.text !== out[out.length - 1].text && m.text !== end.text) out.push(m);
  const both = !out.length || fits(out[out.length - 1], end) ? [...out, end] : out[out.length - 1].text === end.text || out.length === 1 ? out : [...out.slice(0, -1), end], today = { x: t.right, text: "today" };
  return fits(both[both.length - 1], today) ? [...both, today] : both;
}

/** `plain` leaves the words out. */
export function SmallCurve({ c, plain = false }: { c: Claim; plain?: boolean }) {
  const id = useId().replace(/\W/g, ""), s = scaleOf(c, 16, 268, 40), t = trace(c, s, plain ? 3 : 7, plain ? 58 : 68), settled = t.level("SETTLED"), high = t.points.filter((p) => p.s.axis === "SETTLED").map((p) => p.x), last = t.end.s.axis === "SETTLED";
  const left = !high.length || Math.min(...high) > 78;
  return (
    <svg className="curve" viewBox={`0 0 300 ${plain ? 64 : 93}`} role="img" aria-label={spoken(c)}>
      <line x1={2} x2={298} y1={settled} y2={settled} stroke="var(--settled)" strokeOpacity={0.4} strokeDasharray="2 4" />
      <Line id={id} t={t} w={2.2} />
      {t.points.map((p) => <g key={p.i} className="curve-dot" style={{ "--i": p.i } as CSSProperties}><Dot s={p.s} x={p.x} y={p.y} r={3.8} w={1.5} /></g>)}
      {!plain && (
        <g className="curve-words">
          {left ? <text x={2} y={settled - 4}>settled</text> : !last && Math.max(...high) < 225 && <text x={298} y={settled - 4} textAnchor="end">settled</text>}
          {!last && t.right - t.end.x > 62 && <text x={298} y={t.end.y - 7} textAnchor="end">{AXIS_WORD[t.end.s.axis].toLowerCase()}</text>}
          {under(t).map((m) => <text key={m.text + m.x} x={m.x} y={91} textAnchor="middle">{m.text}</text>)}
        </g>
      )}
    </svg>
  );
}

/** The curve in an open row of the board, on the years of the board. */
export function BoardCurve({ c, W }: { c: Claim; W: number }) {
  const id = useId().replace(/\W/g, ""), t = trace(c, { x: (v) => pos(v) * W, right: pos(NOW) * W }, 6, 62);
  return (
    <svg className="curve" viewBox={`0 0 ${W} 72`} style={{ height: 72 }} aria-hidden="true">
      <line x1={0} x2={W} y1={t.level("SETTLED")} y2={t.level("SETTLED")} stroke="var(--settled)" strokeOpacity={0.4} strokeDasharray="2 4" />
      <Line id={id} t={t} w={2} />
      {t.points.map((p) => <g key={p.i} className="curve-dot" style={{ "--i": p.i } as CSSProperties}><Dot s={p.s} x={p.x} y={p.y} r={4} w={1.5} /></g>)}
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
