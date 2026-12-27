// Figures that only dated steps can give, and the page that holds them. They describe the claims that were collected, which
// is said on the page: the collection is no sample.
import { useMemo } from "react";
import { AXIS_WORD, CLAIMS, FALLS, FIELDS, NOW, WHO, hue, stood, wordOf, type Axis, type Claim, type Fall } from "./data";
import { FONT, FULL, Figure, GROUND, INK, Lines, SOFT, Tick, widthOf, wrap, type Bind } from "./figure";
import { Status, Table, num } from "./parts";
import { BREAKS, gap, lasted, pos, when } from "./time";

export const median = (v: number[]) => { const s = [...v].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export const long = (f: Fall) => gap(f.a, f.b);
/** What the card over a mark says about a claim that fell. */
const FallCard = ({ f, open }: { f: Fall; open: boolean }) => <><p className="card-quote">{f.c.held}</p><p className="card-what">Settled {when(f.from.date, true)}, {AXIS_WORD[f.to.axis].toLowerCase()} {when(f.to.date, true)}. It stood for {lasted(f.from, f.to)}.</p>{open && <p className="card-ref"><a href={`#curve-${f.c.id}`}>Open its settling curve</a></p>}</>;

// ── Fig. 3: every settled claim that fell, from the day it settled to the day it fell ──
const MARKS: [number, string][] = [[1, ""], [1000, ""], [1500, "1500"], [1700, "1700"], [1800, "1800"], [1850, "1850"], [1900, "1900"], [1950, "1950"], [2000, "2000"]];
export function Lives({ wide, bind, active, only }: { wide: boolean; bind?: Bind; active?: string | null; only: Fall[] }) {
  const W = wide ? FULL : 300, size = wide ? 6 : 8.4, room = wide ? 128 : 116, x1 = W - room, x = (y: number) => 2 + pos(y) * (x1 - 2), P = wide ? Math.max(2.35, Math.min(7.4, 480 / only.length)) : Math.max(2.5, Math.min(8, 510 / only.length)), top = wide ? 18 : 30, bottom = top + only.length * P + 4;
  // Labels stand right of the end of a line and above it, where only lines that ended earlier could be. The longest go first.
  const said = useMemo(() => { const taken: number[] = [], out = new Map<number, string>(); [...only.keys()].sort((p, q) => long(only[q]) - long(only[p])).forEach((i) => { const y = top + i * P + P / 2; if (taken.some((t) => Math.abs(t - y) < size + 0.9)) return; const free = W - x(only[i].b) - 5; let t = only[i].c.held!; if (widthOf(t, size) > free) { const w = t.split(" "); while (w.length > 1 && widthOf(`${w.join(" ")}…`, size) > free) w.pop(); if (w.length < 3) return; t = `${w.join(" ").replace(/[,;(]$/, "").replace(/ \($/, "")}…`; } taken.push(y); out.set(i, t); }); return out; }, [only, W]); // eslint-disable-line
  return (
    <svg viewBox={`0 0 ${W} ${bottom + 24}`} fontFamily={FONT} fontSize={size} fill={INK}>
      {only.map((f, i) => {
        const y = top + i * P + P / 2, v = f.c.steps.slice(f.c.steps.indexOf(f.from), f.c.steps.indexOf(f.to)), on = active === f.c.id;
        return (
          <g key={f.c.id} className="mark" {...bind?.(f.c.id, `${f.c.held}. Settled ${when(f.from.date)}, ${AXIS_WORD[f.to.axis].toLowerCase()} ${when(f.to.date)}`, (open) => <FallCard f={f} open={open} />)}>
            {bind && <rect data-ui="" x={x(f.a) - 1} y={y - P / 2} width={x(f.b) - x(f.a) + 5} height={P} fill="transparent" />}
            {v.map((s, k) => <line key={k} x1={x(s.at)} x2={x(v[k + 1]?.at ?? f.b)} y1={y} y2={y} stroke={on ? INK : hue(s.axis)} strokeWidth={Math.min(1.5, P * 0.46)} />)}
            <circle data-at="" cx={x(f.b)} cy={y} r={Math.min(1.8, P * 0.62)} fill={hue(f.to.axis)} />
            {said.has(i) && <text x={x(f.b) + 3.4} y={y + 0.8} fill={on ? INK : "var(--text)"}>{said.get(i)}</text>}
          </g>
        );
      })}
      <Tick x1={2} x2={x1} y1={bottom} y2={bottom} />
      {MARKS.filter(([t]) => wide || (t !== 1700 && t !== 1850)).map(([t, s]) => <g key={t}><Tick x1={x(t)} x2={x(t)} y1={bottom} y2={bottom + 3} /><text x={x(t)} y={bottom + 10} textAnchor="middle" fontSize={size}>{s}</text></g>)}
      {BREAKS.map((b) => <path key={b} d={`M${2 + b * (x1 - 2) - 1.6} ${bottom + 2.4}l2 -4.8m1.4 4.8l2 -4.8`} stroke={INK} strokeWidth={0.5} fill="none" />)}
      <text x={x1 / 2} y={bottom + 20} textAnchor="middle" fontSize={size + 0.6}>Year</text>
      {([["SETTLED", "settled"], ["CONTESTED", "standing, but contested"], ["REVERSED", "reversed"], ["ABANDONED", "abandoned"]] as [Axis, string][]).map(([a, t], i) => <g key={a} transform={wide ? `translate(${2 + [0, 40, 122, 162][i]} 6)` : `translate(${2 + (i % 2) * 70} ${7 + (i >> 1) * 11})`}>{i < 2 ? <line x2={8} y1={-2} y2={-2} stroke={hue(a)} strokeWidth={1.6} /> : <circle cx={4} cy={-2} r={1.8} fill={hue(a)} />}<text x={11}>{t}</text></g>)}
    </svg>
  );
}

// ── Fig. 4: how long they had stood, by field ──
const DECADES: [number, string][] = [[1 / 365, "1 day"], [1 / 12, "1 month"], [1, "1 year"], [10, "10 years"], [100, "100 years"], [1000, "1,000"]];
/** Stacks the dots so that none covers another: each takes the free row nearest to the middle. */
function swarm(v: Fall[], x: (n: number) => number, r: number) {
  const ends: Record<number, number> = {};
  return [...v].sort((p, q) => long(p) - long(q)).map((f) => { const cx = x(Math.max(1 / 365, long(f))); let k = 0; while (cx - (ends[k] ?? -1e9) < 2 * r + 0.4) k = k > 0 ? -k : -k + 1; ends[k] = cx; return { f, cx, k }; });
}
function Stood({ wide, bind, active }: { wide: boolean; bind: Bind; active: string | null }) {
  const W = wide ? FULL : 300, L = wide ? 62 : 50, r = wide ? 2.5 : 2.1, a = Math.log10(0.0026), b = Math.log10(1500), x = (y: number) => L + ((Math.log10(y) - a) / (b - a)) * (W - L - 6), size = wide ? 6.8 : 8.4;
  const rows = FIELDS.map((name, i) => ({ name, v: FALLS.filter((f) => f.c.field === i) })).filter((g) => g.v.length).sort((p, q) => q.v.length - p.v.length).map((g) => { const dots = swarm(g.v, x, r); return { ...g, dots, half: Math.max(...dots.map((d) => Math.abs(d.k))) * (2 * r + 0.3) + r }; });
  let y = 2; const at = rows.map((g) => { y += Math.max(10, g.half + 5) + (g.v.length > 4 ? 9 : 0); const mid = y; y += Math.max(10, g.half + 5); return mid; });
  return (
    <svg viewBox={`0 0 ${W} ${y + 24}`} fontFamily={FONT} fontSize={size} fill={INK}>
      {rows.map((g, i) => {
        const m = median(g.v.map(long));
        return (
          <g key={g.name}>
            <text x={0} y={at[i] - 1} fontWeight={600}>{g.name}</text><text x={0} y={at[i] + 7} fill={SOFT}>{g.v.length}</text>
            {g.dots.map(({ f, cx, k }) => <circle key={f.c.id} className="mark" {...bind(f.c.id, `${f.c.held}: ${lasted(f.from, f.to)}`, (open) => <FallCard f={f} open={open} />)} cx={cx} cy={at[i] + k * (2 * r + 0.3)} r={active === f.c.id ? r + 0.9 : r} fill={hue(f.to.axis)} stroke={GROUND} strokeWidth={0.4} />)}
            {g.v.length > 4 && <g pointerEvents="none"><line x1={x(m)} x2={x(m)} y1={at[i] - g.half - 3} y2={at[i] + g.half + 3} stroke={INK} strokeWidth={1} /><text x={x(m)} y={at[i] - g.half - 4.6} textAnchor="middle" fontSize={size - 0.6}>{m < 9.95 ? m.toFixed(1) : Math.round(m)} years</text></g>}
          </g>
        );
      })}
      <Tick x1={L} x2={W - 2} y1={y + 2} y2={y + 2} />
      {DECADES.map(([v, t]) => <g key={t}><Tick x1={x(v)} x2={x(v)} y1={y + 2} y2={y + 5} /><text x={x(v)} y={y + 12} textAnchor="middle" fontSize={size - 0.6}>{t}</text></g>)}
      <text x={(L + W) / 2} y={y + 22} textAnchor="middle">Time as settled before the fall</text>
    </svg>
  );
}

// ── Fig. 5: hindsight ──
/** For each day, the claims standing as settled, and those among them that have been overturned since. */
function hindsight() {
  const stands = CLAIMS.flatMap(stood);
  return Array.from({ length: 908 }, (_, i) => 1800 + i / 4).filter((y) => y < NOW).concat(NOW).map((y) => { const all = stands.filter(([a, b]) => a <= y && b > y).length, later = FALLS.filter((f) => f.a <= y && f.b > y).length; return { y, all, later, p: (100 * later) / all }; });
}
function Hindsight({ wide, v }: { wide: boolean; v: ReturnType<typeof hindsight> }) {
  const W = wide ? FULL : 300, H = wide ? 182 : 184, L = wide ? 20 : 22, R = W - 6, size = wide ? 6.8 : 8.4, top = 22, base = H - 26, x = (y: number) => L + ((y - 1800) / (NOW - 1800)) * (R - L), y = (p: number) => base - (p / 4) * (base - top), high = v.reduce((m, q) => (q.p > m.p ? q : m)), line = v.map((q, i) => `${i ? "L" : "M"}${x(q.y).toFixed(2)} ${y(q.p).toFixed(2)}`).join("");
  const note = wrap("Zero today, because nobody knows yet what will fall", wide ? 66 : 84, size), low = y(3.5) + (note.length - 1) * (size + 1.6);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} fontFamily={FONT} fontSize={size} fill={INK}>
      <text x={0} y={7}>Share of the settled claims that has been overturned since</text>
      <path d={`${line}V${y(0)}H${x(1800)}Z`} fill="var(--reversed)" opacity={0.16} /><path d={line} fill="none" stroke="var(--reversed)" strokeWidth={1.3} />
      <Tick x1={L} x2={R} y1={y(0)} y2={y(0)} /><Tick x1={L} x2={L} y1={y(0)} y2={y(4)} />
      {[0, 1, 2, 3, 4].map((p) => <g key={p}><Tick x1={L - 3} x2={L} y1={y(p)} y2={y(p)} /><text x={L - 5} y={y(p) + 2.3} textAnchor="end">{p}%</text></g>)}
      {[1800, 1850, 1900, 1950, 2000].map((t) => <g key={t}><Tick x1={x(t)} x2={x(t)} y1={y(0)} y2={y(0) + 3} /><text x={x(t)} y={y(0) + 10.5} textAnchor="middle">{t}</text></g>)}
      <circle cx={x(high.y)} cy={y(high.p)} r={2.2} fill="var(--reversed)" /><text x={x(high.y)} y={y(high.p) - 5} textAnchor="middle">{high.later} of {num(high.all)} in {Math.floor(high.y)}</text>
      <circle cx={x(NOW)} cy={y(0)} r={2.2} fill="var(--reversed)" />
      <Lines x={R} y={y(3.5)} lines={note} size={size} lead={size + 1.6} textAnchor="end" />
      <path d={`M${x(NOW)} ${low + 4}V${y(0) - 4.5}`} stroke={INK} strokeWidth={0.5} fill="none" />
      <text x={(L + R) / 2} y={H - 3} textAnchor="middle">Year in which the record is read</text>
    </svg>
  );
}

// ── The page ──
const PERIODS: [string, number, number][] = [["Before 1500", -1e9, 1500], ["1500 to 1799", 1500, 1800], ["1800 to 1899", 1800, 1900], ["1900 to 1945", 1900, 1946], ["1946 to 1989", 1946, 1990], ["Since 1990", 1990, 1e9]];
const waitOf = (c: Claim) => { const s = c.steps.find((x, i) => x.axis === "SETTLED" && wordOf(c, i) === "Settled"); return s && c.steps[0].axis !== "SETTLED" ? gap(c.steps[0].at, s.at) : null; };
const ROWS: Axis[] = ["RECORDED", "OPEN", "CONTESTED", "SETTLED", "REVERSED", "ABANDONED", "UNRESOLVABLE"];
export function Patterns() {
  const v = useMemo(hindsight, []), high = v.reduce((m, q) => (q.p > m.p ? q : m)), field = (n: string) => FIELDS.indexOf(n), med = (n: string) => median(FALLS.filter((f) => f.c.field === field(n)).map(long));
  const cell = (i: number, [, a, b]: [string, number, number]) => { const w = CLAIMS.filter((c) => c.field === i && c.steps[0].at >= a && c.steps[0].at < b).map(waitOf).filter((x): x is number => x !== null); return w.length < 5 ? null : { m: median(w), n: w.length }; };
  const count = (w: number, a: Axis) => CLAIMS.reduce((n, c) => n + c.steps.filter((s) => s.who === w && s.axis === a).length, 0), shown = [0, 1, 2].filter((i) => PERIODS.some((p) => cell(i, p))), old = cell(field("History"), PERIODS[0])!;
  return (
    <>
      <div className="head plain"><h1>Patterns in the dates</h1><p className="lead">When every status has a date, the changes themselves can be counted. These figures describe the {num(CLAIMS.length)} claims that were collected. They are a selection and not a sample, so they do not say how often claims fall in general.</p></div>
      <Figure n={4} file="fig-4-time-as-settled" title="How long settled claims had stood before they fell." caption={<>One dot is one of the {FALLS.length} claims that had settled and were later reversed (red) or abandoned (gray). The bar is the median of its field, given for five claims or more. The axis is logarithmic. In medicine half of them had fallen within {med("Medicine").toFixed(1)} years, and in law within {Math.round(med("Law"))}. Press a dot to see the claim.</>} draw={(wide, bind, active) => <Stood wide={wide} bind={bind} active={active} />} />
      <Figure n={5} file="fig-5-hindsight" title="What a reader of the record could not know." caption={<>For each year since 1800: of the claims that stood as settled then, the share that has been overturned since. It was highest in {Math.floor(high.y)}, with {high.later} of {num(high.all)} claims. The fall to zero at the right is no progress. It is the part of the future that has not happened yet, and every earlier year had it too.</>} draw={(wide) => <Hindsight wide={wide} v={v} />} />
      <Table n={3} title="Who moved the claims" className="who" note="Each number counts steps. A step belongs to the community that made or recorded the change.">
        <thead><tr><th scope="col">Community</th>{ROWS.map((a) => <th key={a} scope="col"><Status axis={a} /></th>)}<th scope="col">All steps</th></tr></thead>
        <tbody>{WHO.map((w, i) => <tr key={w}><th scope="row">{w}</th>{ROWS.map((a) => <td key={a}>{num(count(i, a))}</td>)}<td>{num(ROWS.reduce((n, a) => n + count(i, a), 0))}</td></tr>)}</tbody>
      </Table>
      <Table n={4} title="Median years from the first record to settled, by the time of the first record" className="waits" note={<>In brackets is the number of claims that were recorded first and settled later. Fields with fewer than five claims in every period are left out. The long waits of early events are no sign of slow knowledge: for an event before 1500, the settled step is mostly the date of a modern book or excavation, so the median is {num(Math.round(old.m))} years.</>}>
        <thead><tr><th scope="col">First recorded</th>{shown.map((i) => <th key={i} scope="col">{FIELDS[i]}</th>)}</tr></thead>
        <tbody>{PERIODS.map((p) => <tr key={p[0]}><th scope="row">{p[0]}</th>{shown.map((i) => { const c = cell(i, p); return <td key={i}>{c ? <>{c.m < 20 ? c.m.toFixed(1) : num(Math.round(c.m))} <span className="soft">({num(c.n)})</span></> : <span className="soft">fewer than 5</span>}</td>; })}</tr>)}</tbody>
      </Table>
    </>
  );
}
