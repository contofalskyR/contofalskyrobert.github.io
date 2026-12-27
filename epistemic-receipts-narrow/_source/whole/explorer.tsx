// The settling curve of one claim, large. On top the length of each status, then the curve, then one lane for each community
// that moved the claim, and below them the receipts: a line runs from each point through its lane down to its receipt.
// Press a point, a mark in a lane or a receipt, and its slip shows what changed and where that is written. Moving along the
// years reads any day.
import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { Dot, Line, scaleOf, spoken, trace, type Scale } from "./curve";
import { AXIS_WORD, FIELDS, NOW, WHO, ended, hue, undatedAxis, useReceipts, wordOf, type Axis, type Claim, type Step } from "./data";
import { FONT, FULL, Files, GROUND, INK, Letter, Lines, SOFT, Tick, widthOf, wrap } from "./figure";
import { Slip, Status, many } from "./parts";
import { MONTHS, iso, lasted, parse, when, yearWord } from "./time";

const SHORT = ["Literature", "Institutions", "Courts", "Market", "Public"], today = () => ({ at: NOW, exact: true });
/** The steps with the lane that each belongs to, and how long each status lasted. */
const lanesOf = (c: Claim) => [...new Set(c.steps.map((s) => s.who))].sort((a, b) => a - b);
/** What each community last said, from each of its steps to its next one. */
const spansOf = (c: Claim, who: number) => { const v = c.steps.filter((s) => s.who === who); return v.map((s, i) => ({ axis: s.axis, from: s.at, to: v[i + 1]?.at ?? NOW })); };

type Mark = { x: number; text: string };
/** Marks for the years, or for months where the steps lie close together. */
function ticksOf(c: Claim, s: Scale, room: number): Mark[] {
  const from = c.steps[0].at, to = s.cut === null ? NOW : c.steps[c.steps.length - 1].at, years = to - from, per = (s.x(to) - s.x(from)) / Math.max(1e-6, years), out: Mark[] = [];
  if (years >= 3) {
    const every = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].find((k) => k * per >= room) ?? 1000;
    for (let y = Math.ceil(from / every) * every; y <= to; y += every) if (y) out.push({ x: s.x(y), text: yearWord(y) });
  } else if (years * 12 >= 2) {
    const k = [1, 2, 3, 6].find((n) => (n * per) / 12 >= room * 0.8) ?? 12, a = Math.floor(from);
    for (let m = 0, first = true; m <= 48; m += k) { const y = a + Math.floor(m / 12), at = y + (m % 12) / 12; if (at < from || at > to) continue; out.push({ x: s.x(at), text: first || m % 12 === 0 ? `${MONTHS[m % 12].slice(0, 3)} ${yearWord(y)}` : MONTHS[m % 12].slice(0, 3) }); first = false; }
  }
  if (out.length < 2 && years < 3) { out.length = 0; for (const st of c.steps) { const x = s.x(st.at); if (!out.length || x - out[out.length - 1].x > room * 1.6) out.push({ x, text: when(st.date, true) }); } }
  return out;
}

/** Below this width of the figure the receipts stand in a list under the slip, and not in columns under the lanes. The sheet has 46 px
 * of padding and border on a wide screen and none on a narrow one, so its own width can't decide this: it would change with the answer. */
const NARROW = 746, EDGES = 46, SPOT = 2.5;
type Aim = { day: number; x: number; mouse: boolean; hit: number | null };
function Chart({ c, W, small, on, shown, aim, setAim, pick }: { c: Claim; W: number; small: boolean; on: number; shown: number; aim: Aim | null; setAim: (a: Aim | null) => void; pick: (i: number) => void }) {
  const id = `c${useId().replace(/\W/g, "")}`, L = small ? 78 : 118, R = small ? 8 : 16, n = c.steps.length, lead = small ? 8 : 30, top = lead + (small ? 12 : 18), tall = small ? 150 : Math.round(Math.max(170, Math.min(220, W * 0.2))), columns = n + c.undated;
  const scale = scaleOf(c, L + 12, W - L - R - 12, small ? 56 : Math.max(96, W * 0.12)), t = trace(c, scale, top, tall), lanes = lanesOf(c), names = L - 6, end = W - R, axis = t.base + 1, step = small ? 21 : 23, lane = (k: number) => axis + 44 + k * step, laneOf = (s: Step) => lane(lanes.indexOf(s.who)), low = lane(lanes.length - 1) + 13, H = small ? low + 3 : low + 44, col = (i: number) => (i * W) / columns + 0.5;
  const ticks = ticksOf(c, scale, small ? 46 : 62).filter((m) => m.x < end - 40 && (scale.cut === null || m.x < scale.cut + 1)), levels = [...new Set<Axis>(["SETTLED", ...c.steps.map((s) => s.axis)])];
  const place = (e: PointerEvent<SVGSVGElement>) => { const r = e.currentTarget.getBoundingClientRect(), k = W / r.width; return [(e.clientX - r.left) * k, (e.clientY - r.top) * k] as const; };
  /** The steps under the pointer. Two can share a mark, and then each press takes the next. */
  const near = (px: number, py: number) => { const v = t.points.flatMap((p) => [p.y, laneOf(p.s)].map((y) => ({ i: p.i, x: p.x, y, far: Math.hypot(p.x - px, y - py) }))), first = v.reduce((m, h) => (h.far < m.far ? h : m)); return first.far > 18 ? [] : v.filter((h) => h.y === first.y && Math.abs(h.x - first.x) < SPOT); };
  const point = (e: PointerEvent<SVGSVGElement>, hit: number | null) => { const [px] = place(e); setAim({ day: scale.back(px), x: Math.max(L + 12, Math.min(scale.right, px)), mouse: e.pointerType === "mouse", hit }); };
  const look = (e: PointerEvent<SVGSVGElement>) => { const v = near(...place(e)); point(e, (v.find((h) => h.i === on) ?? v[0])?.i ?? null); };
  const press = (e: PointerEvent<SVGSVGElement>) => { const v = near(...place(e)), h = v[(v.findIndex((x) => x.i === on) + 1) % v.length]; if (!h) return; pick(h.i); if (e.pointerType === "mouse") point(e, h.i); else setAim(null); };
  const thread = (i: number) => { const p = t.points[i]; return `M${p.x} ${p.y}V${small ? laneOf(p.s) : `${low}L${col(i)} ${H - 9}V${H}`}`; };
  return (
    <svg className={`big-curve${aim && aim.hit !== null ? " hit" : ""}`} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={spoken(c)} onPointerMove={look} onPointerDown={look} onPointerUp={press} onPointerCancel={() => setAim(null)} onPointerLeave={(e) => { if (e.pointerType === "mouse") setAim(null); }}>
      {/* the lengths on top, each joined to its stretch */}
      {t.points.map((p, k) => {
        const last = k === n - 1, a = p.x, b = Math.max(a + 3, last ? t.right : t.points[k + 1].x), mid = (a + b) / 2, box = ((k + 0.5) * (W - (n - 1) * 14)) / n + k * 14;
        return <g key={k} fill="none" stroke={hue(p.s.axis)} strokeWidth={1.5}>{!small && <path d={`M${box} 0V4L${mid} ${lead - 5}V${lead}`} strokeWidth={1} opacity={0.75} />}<path d={`M${a + 0.75} ${lead + 7}V${lead}H${b - 0.75}${last ? "" : "v7"}`} strokeDasharray={last ? "4 3" : undefined} /></g>;
      })}
      {levels.map((a) => <g key={a}><line x1={L} x2={end} y1={t.level(a)} y2={t.level(a)} stroke={a === "SETTLED" ? "var(--settled)" : "var(--hair)"} strokeOpacity={a === "SETTLED" ? 0.5 : 1} strokeDasharray={a === "SETTLED" ? "3 5" : undefined} /><text x={names} y={t.level(a) + 4} textAnchor="end">{AXIS_WORD[a]}</text></g>)}
      {c.steps.map((_, i) => i !== shown && <path key={i} className="thread" d={thread(i)} />)}
      <Line id={id} t={t} w={2.8} />
      {shown < n && <path className="thread now" d={thread(shown)} />}
      <line x1={L} x2={end} y1={axis} y2={axis} stroke="var(--line)" />
      {scale.cut !== null && <path className="cut" d={`M${scale.cut + 8} ${axis + 5}l5 -10m3 10l5 -10`} />}
      {ticks.map((m) => <g key={m.x}><line x1={m.x} x2={m.x} y1={axis} y2={axis + 5} stroke="var(--line)" /><text className="year" x={m.x} y={axis + 18} textAnchor="middle">{m.text}</text></g>)}
      <line x1={t.right} x2={t.right} y1={axis} y2={axis + 5} stroke="var(--line)" /><text className="year" x={end} y={axis + 18} textAnchor="end">today</text>
      {lanes.map((who, k) => (
        <g key={who}>
          <text x={names} y={lane(k) + 4} textAnchor="end">{(small ? SHORT : WHO)[who]}</text>
          {spansOf(c, who).map((s, i) => { const a = t.points.find((p) => p.s.at === s.from && p.s.who === who)!.x, b = Math.max(a + 1, scale.x(s.to)), word = AXIS_WORD[s.axis].toLowerCase(); return <g key={i}><rect x={a} y={lane(k) - 6.5} width={b - a} height={13} fill={hue(s.axis)} />{widthOf(word, 10.5) + 24 < b - a && <text x={a + 13} y={lane(k) + 3.8} className={`word ${s.axis.toLowerCase()}`}>{word}</text>}</g>; })}
        </g>
      ))}
      {t.points.map((p) => { const y = laneOf(p.s); return <g key={p.i} className={p.i === shown ? "mark-now" : undefined}>{p.i === shown && <circle cx={p.x} cy={y} r={8.5} fill="none" stroke="var(--accent)" strokeWidth={2} />}<circle cx={p.x} cy={y} r={4} fill="var(--board)" stroke="var(--ink)" /></g>; })}
      {t.points.map((p) => <g key={p.i} className="curve-dot" style={{ "--i": p.i } as CSSProperties}><Dot s={p.s} x={p.x} y={p.y} r={7} w={2.5} /></g>)}
      {shown < n && <circle cx={t.points[shown].x} cy={t.points[shown].y} r={12.5} fill="none" stroke="var(--accent)" strokeWidth={2} />}
      {aim && <line x1={aim.x} x2={aim.x} y1={lead - 6} y2={low} stroke="var(--accent)" strokeWidth={1.5} pointerEvents="none" />}
    </svg>
  );
}

/** What was the case on a day, in all and by community. */
function sayDay(c: Claim, y: number) {
  const on = c.steps.filter((s) => s.at <= y + 1e-7).pop(), v = lanesOf(c).map((w) => ({ w, s: c.steps.filter((s) => s.who === w && s.at <= y + 1e-7).pop() })).filter((x) => x.s);
  return on ? `${AXIS_WORD[on.axis].toLowerCase()}${v.length > 1 ? `; ${v.map(({ w, s }) => `${WHO[w].toLowerCase()}: ${AXIS_WORD[s!.axis].toLowerCase()}`).join(", ")}` : ""}` : "not on record yet";
}

/** `children` stand beside the slip. */
export function Explorer({ c, children }: { c: Claim; children: ReactNode }) {
  const fall = c.steps.findIndex((s) => ended(s.axis)), n = c.steps.length, total = n + c.undated;
  const [on, setOn] = useState(fall < 0 ? n - 1 : fall), [over, setOver] = useState<number | null>(null), [aim, setAim] = useState<Aim | null>(null), [room, setRoom] = useState(1000), box = useRef<HTMLElement>(null), slip = useRef<HTMLDivElement>(null), [all] = useReceipts(c);
  useLayoutEffect(() => { const el = box.current!, fit = () => setRoom(el.clientWidth), o = new ResizeObserver(fit); fit(); o.observe(el); return () => o.disconnect(); }, []);
  const small = room < NARROW, W = Math.max(280, small ? room : room - EDGES), hit = aim?.hit ?? null, shown = over ?? hit ?? on, right = aim !== null && aim.x > W * 0.5, read = aim && <><b>{when(iso(aim.day), true)}</b><span>{sayDay(c, aim.day)}</span></>;
  /** On a narrow screen the list stands below the slip, which can be out of sight when a receipt is chosen from it. */
  const take = (i: number) => { setOn(i); requestAnimationFrame(() => { if (small && slip.current!.getBoundingClientRect().top < 90) slip.current!.scrollIntoView({ block: "start" }); }); };
  const source = (i: number) => (all && all !== "failed" ? (all.r[i] ?? all.u[i - n])?.[1] : null);
  return (
    <figure id="fig-2" ref={box} className={`explorer${small ? " small" : ""}`}>
      <div className="sheet">
        <dl className="three" style={{ "--k": n } as CSSProperties}>{c.steps.map((s, i) => { const to = c.steps[i + 1], long = lasted(s, to ?? today()); return <div key={i} className={`span ${s.axis.toLowerCase()}`}><dt>{wordOf(c, i)}{to ? "" : ", until today"}</dt><dd className={long.length > 12 ? "small" : undefined}>{long}</dd><dd>{to ? `${when(s.date, true)} to ${when(to.date, true)}` : `since ${when(s.date, true)}`}</dd></div>; })}</dl>
        <div className="field draw">
          <Chart c={c} W={W} small={small} on={on} shown={shown} aim={aim} setAim={setAim} pick={setOn} />
          {small ? <p className="day-note" aria-hidden="true">{read ?? "Touch the years to read any day, or a point to read its receipt."}</p> : aim && <p className={`aim${right ? " right" : ""}`} aria-hidden="true" style={right ? { right: W - aim.x } : { left: aim.x }}>{read}</p>}
        </div>
      </div>
      <ol className="log" aria-label="Receipts" style={{ "--n": total } as CSSProperties}>
        {Array.from({ length: total }, (_, i) => { const s = c.steps[i], u = !s && all && all !== "failed" ? all.u[i - n] : null; return (
          <li key={i} className={`${i === shown ? "now" : ""}${s ? "" : " lost"}`}><button type="button" aria-pressed={i === on} onClick={() => take(i)} onPointerEnter={(e) => { if (e.pointerType === "mouse") setOver(i); }} onPointerLeave={() => setOver(null)} onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) setOver(i); }} onBlur={() => setOver(null)}>
            <b>{s ? when(s.date, true) : "No date"}</b><span className="log-status">{s ? <Status axis={s.axis}>{wordOf(c, i)}</Status> : u && <Status axis={undatedAxis(u[3])} />}</span><span className="log-who">{s ? WHO[s.who] : u && WHO[u[4]]}</span><span className="log-name">{source(i)}</span>
          </button></li>
        ); })}
      </ol>
      <div className="below-curve">
        <div ref={slip} className="shown-slip" aria-live="polite">
          <Slip c={c} i={on} />
          {total > 1 && <p className="flip"><button type="button" disabled={on === 0} onClick={() => setOn(on - 1)}>Previous receipt</button><button type="button" disabled={on === total - 1} onClick={() => setOn(on + 1)}>Next receipt</button></p>}
        </div>
        <div className="beside-slip">{children}</div>
      </div>
      <figcaption>
        <p><b>Fig. 2 | The settling curve of this claim.</b> Each point is a dated step. Its height is the status that the claim had from that day on, and the line only joins the points. A lane shows what one community last said, from each of its steps to its next. {c.steps.some((s) => !s.exact) && "A date known only to its month or year stands in the middle of it. "}{scaleOf(c, 0, 100, 10).cut !== null && "The time since the last step, after the mark on the axis, has a scale of its own."}</p>
        <Files draw={() => <CurvePrint c={c} sources={c.steps.map((_, i) => source(i) ?? "")} />} name={() => `settling-curve-${c.id}`} />
      </figcaption>
    </figure>
  );
}

/** The curve for a journal page, with its receipts below. */
function CurvePrint({ c, sources }: { c: Claim; sources: string[] }) {
  const L = 78, n = c.steps.length, scale = scaleOf(c, L + 8, FULL - L - 14, 52), t = trace(c, scale, 14, 120), lanes = lanesOf(c), axis = t.base + 1, lane = (k: number) => axis + 32 + k * 14, low = lane(lanes.length - 1) + 8, col = (i: number) => (i * FULL) / n, w = FULL / n - 12, ticks = ticksOf(c, scale, 44).filter((m) => m.x < FULL - 34 && (scale.cut === null || m.x < scale.cut + 1));
  const text = c.steps.map((s, i) => wrap(sources[i], w, 6.2).slice(0, 5)), H = low + 44 + Math.max(...text.map((v) => v.length)) * 7.6;
  return (
    <svg viewBox={`0 0 ${FULL} ${H}`} fontFamily={FONT} fontSize={6.6} fill={INK}>
      <Letter y={7}>a</Letter><Letter y={axis + 27}>b</Letter><Letter y={low + 19}>c</Letter>
      {[...new Set<Axis>(["SETTLED", ...c.steps.map((s) => s.axis)])].map((a) => <g key={a}><line x1={L} x2={FULL} y1={t.level(a)} y2={t.level(a)} stroke="var(--hair)" strokeWidth={0.4} /><text x={L - 5} y={t.level(a) + 2.2} textAnchor="end">{AXIS_WORD[a]}</text></g>)}
      {t.points.map((p, i) => <path key={i} d={`M${p.x} ${p.y}V${low}L${col(i) + (n > 1 ? 0.3 : 14)} ${low + 12}`} fill="none" stroke="var(--line)" strokeWidth={0.4} />)}
      {t.points.slice(1).map((p, i) => <line key={i} x1={t.points[i].x} y1={t.points[i].y} x2={p.x} y2={p.y} stroke={hue(t.points[i].s.axis)} strokeWidth={1.4} strokeLinecap="round" />)}
      <path d={t.tail} fill="none" stroke={hue(t.end.s.axis)} strokeWidth={1.2} strokeDasharray="0.2 2.4" strokeLinecap="round" />
      <Tick x1={L} x2={FULL} y1={axis} y2={axis} />{scale.cut !== null && <path d={`M${scale.cut + 4} ${axis + 2.6}l2.4 -5.2m1.6 5.2l2.4 -5.2`} stroke={INK} strokeWidth={0.5} />}
      {ticks.map((m) => <g key={m.x}><Tick x1={m.x} x2={m.x} y1={axis} y2={axis + 3} /><text x={m.x} y={axis + 10} textAnchor="middle">{m.text}</text></g>)}<Tick x1={t.right} x2={t.right} y1={axis} y2={axis + 3} /><text x={FULL} y={axis + 10} textAnchor="end">today</text>
      {lanes.map((who, k) => <g key={who}><text x={L - 5} y={lane(k) + 2.2} textAnchor="end">{WHO[who]}</text>{spansOf(c, who).map((s, i) => <rect key={i} x={scale.x(s.from)} y={lane(k) - 3.4} width={Math.max(0.6, scale.x(s.to) - scale.x(s.from))} height={6.8} fill={hue(s.axis)} />)}</g>)}
      {t.points.map((p) => <g key={p.i}><circle cx={p.x} cy={lane(lanes.indexOf(p.s.who))} r={1.9} fill={GROUND} stroke={INK} strokeWidth={0.5} /><circle cx={p.x} cy={p.y} r={3} fill={hue(p.s.axis)} stroke={GROUND} strokeWidth={0.8} /></g>)}
      {c.steps.map((s, i) => <g key={i}><text x={col(i) + (n > 1 && i ? 4 : 14)} y={low + 19} fontWeight={700}>{when(s.date)}</text><rect x={col(i) + (n > 1 && i ? 4 : 14)} y={low + 22.6} width={4.4} height={4.4} fill={hue(s.axis)} /><text x={col(i) + (n > 1 && i ? 11 : 21)} y={low + 27}>{wordOf(c, i)}, {WHO[s.who].toLowerCase()}</text><Lines x={col(i) + (n > 1 && i ? 4 : 14)} y={low + 36} lines={text[i]} size={6.2} lead={7.6} fill={SOFT} /></g>)}
    </svg>
  );
}

export const about = (c: Claim) => `${FIELDS[c.field]}. ${many(c.steps.length + c.undated, "receipt")}, the first ${parse(c.steps[0].date).d ? "of" : "from"} ${when(c.steps[0].date)}.`;
