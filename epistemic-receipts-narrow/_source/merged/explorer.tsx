// The settling curve of one drug, large. The curve, the four lanes behind it and the receipts are one drawing on the same
// years: a line runs from each point of the curve through its lane down to its receipt. Press a point, a mark in a lane or
// a receipt, and its slip shows the exact words. Moving along the years reads any day.
import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { Dot, Line, even, spoken, trace } from "./curve";
import { COMMUNITY_LABEL, stepOf, type Axis, type Drug, type Step } from "./data";
import { PathPrint, Stripes, paint, saveFigure, widthOf } from "./figures";
import { hue } from "./lanes";
import { Flag, Linked, Slip, Status, dated } from "./parts";
import { AXES, AXIS_WORD, LANES, LANE_OF, at, dayFirst, firstDoubt, iso, lasted, lower, marks, range, sayDay, situation, spans, when } from "./path";

// ── The three stretches of a path ──
/** What can be said about the length of each stretch. `from` and `to` are there when the record shows the stretch. */
type Stretch = { axis: Axis; title: string; text: string; sub: string; from?: number; to?: number; open?: boolean };
function stretches(d: Drug): Stretch[] {
  const b = stepOf(d, "b")!, doubt = firstDoubt(d), e = stepOf(d, "e")!, f = stepOf(d, "f"), m = marks(d), yr = (s: Step) => s.date.slice(0, 4), years = (p: Step, q: Step) => `${yr(p)}${p.latest ? " or earlier" : ""} to ${yr(q)}${q.latest ? " at the latest" : ""}`;
  const long = (p: Step, q: Step) => (p.latest && q.latest ? "Not known" : `${p.latest ? "At least " : q.latest ? "At most " : ""}${lasted(p.date, q.date)}`), some = m.doubt !== undefined && doubt, from = some && at(doubt.date) > at(b.date) ? doubt : b, span = (p: Step, q: Step) => ({ from: at(p.date), to: at(q.date), open: q.latest });
  return [
    { axis: "SETTLED", title: "On sale, uncontested", ...(!some ? { text: long(b, e), sub: "no doubt on record before the end of the sale", ...span(b, e) } : at(doubt.date) <= at(b.date) + 1e-6 ? { text: "Never", sub: "in doubt from the first day on record" } : { text: long(b, doubt), sub: years(b, doubt), ...span(b, doubt) }) },
    { axis: "CONTESTED", title: "On sale, contested", ...(!some ? { text: "None", sub: "nothing on record before the end" } : at(from.date) >= at(e.date) - 1e-6 ? { text: "Not known", sub: `the first proofs are of ${yr(from)}` } : { text: long(from, e), sub: years(from, e), ...span(from, e) }) },
    { axis: "REVERSED", title: "Pulled, still approved", ...(!f ? { text: "No end found", sub: `since ${yr(e)}`, from: at(e.date), to: m.end, open: true } : at(f.date) < at(e.date) - 1e-6 ? { text: "None", sub: `an approval had ended in ${yr(f)}, before the sale did` } : at(f.date) - at(e.date) < 1e-6 ? { text: "None", sub: `both ended in ${yr(f)}` } : { text: long(e, f), sub: `${years(e, f)}${f.flags.has("partly") ? ", for some of the products" : ""}${d.back ? `, back for some from ${d.back.slice(0, 4)}` : ""}`, ...span(e, f), open: false }) },
  ];
}

// ── The drawing ──
/** Below this width of the figure the receipts stand in a list under the slip, and not in columns under the lanes. The sheet has 46 px
 * of padding and border on a wide screen and none on a narrow one, so its own width can't decide this: it would change with the answer. */
const NARROW = 746, EDGES = 46;
/** Marks closer than this lie on one another and count as one. */
const SPOT = 2.5;
/** Where the pointer is: a day, and the receipt whose mark it is on. */
type Aim = { day: number; x: number; mouse: boolean; hit: { id: string; x: number; y: number } | null };
function Chart({ d, W, small, parts, columns, on, shown, setAim, aim, pick }: { d: Drug; W: number; small: boolean; parts: Stretch[]; columns: number; on: string; shown: string; aim: Aim | null; setAim: (a: Aim | null) => void; pick: (id: string) => void }) {
  const id = `c${useId().replace(/\W/g, "")}`, L = small ? 70 : 86, R = small ? 6 : 14, lead = small ? 6 : 30, top = lead + (small ? 12 : 18), tall = small ? 150 : Math.round(Math.max(178, Math.min(226, W * 0.215)));
  const time = even(d, L + 10, W - L - R - 20), t = { ...time, ...trace(d, time, top, tall) }, names = L - 6, end = W - R, axis = t.base + 1, gap = small ? 21 : 23, lane = (k: number) => axis + 44 + k * gap, laneOf = (s: Step) => lane(LANES.findIndex((l) => l.key === LANE_OF[s.key])), low = lane(3) + 12, H = small ? low + 4 : low + 46, col = (i: number) => (i * W) / columns + 0.5;
  const per = (t.right - t.x(t.from)) / (t.to - t.from), every = [1, 2, 5, 10, 20, 25, 50].find((k) => k * per >= (small ? 46 : 64)) ?? 50, ticks = range(Math.ceil(t.from / every) * every, t.to, every);
  // Steps of one day with one status share a point. It says how many they are, and each has its own mark in its lane.
  const spots = t.main.reduce<{ x: number; y: number; ids: string[]; s: Step }[]>((v, p) => { const same = v.find((q) => Math.abs(q.x - p.x) < SPOT && q.y === p.y); if (same) same.ids.push(p.s.id); else v.push({ x: p.x, y: p.y, ids: [p.s.id], s: p.s }); return v; }, []);
  const place = (e: PointerEvent<SVGSVGElement>) => { const r = e.currentTarget.getBoundingClientRect(), k = W / r.width; return [(e.clientX - r.left) * k, (e.clientY - r.top) * k] as const; };
  /** The receipts under the pointer. Several can share a mark. */
  const near = (px: number, py: number) => {
    const v = t.points.flatMap((p) => [p.y, laneOf(p.s)].map((y) => ({ id: p.s.id, x: p.x, y, far: Math.hypot(p.x - px, y - py) }))), first = v.reduce((m, h) => (h.far < m.far ? h : m));
    return first.far > 17 ? [] : v.filter((h) => h.y === first.y && Math.abs(h.x - first.x) < SPOT);
  };
  const point = (e: PointerEvent<SVGSVGElement>, hit: Aim["hit"]) => { const [px] = place(e); setAim({ day: t.back(px), x: Math.max(L + 10, Math.min(t.right, px)), mouse: e.pointerType === "mouse", hit }); };
  const look = (e: PointerEvent<SVGSVGElement>) => { const v = near(...place(e)); point(e, v.find((h) => h.id === on) ?? v[0] ?? null); };
  /** Where several share a mark, each press takes the next. */
  const press = (e: PointerEvent<SVGSVGElement>) => { const v = near(...place(e)), h = v[(v.findIndex((x) => x.id === on) + 1) % v.length]; if (!h) return; pick(h.id); if (e.pointerType === "mouse") point(e, h); else setAim(null); };
  /** From the curve through its lane down to its receipt. A narrow screen has no room for the last part. */
  const thread = (i: number) => { const p = t.points[i]; return `M${p.x} ${p.y}V${small ? laneOf(p.s) : `${low}L${col(i)} ${H - 9}V${H}`}`; };
  const now = t.points.findIndex((p) => p.s.id === shown);
  return (
    <svg className={`big-curve${aim?.hit ? " hit" : ""}`} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={spoken(d)} onPointerMove={look} onPointerDown={look} onPointerUp={press} onPointerCancel={() => setAim(null)} onPointerLeave={(e) => { if (e.pointerType === "mouse") setAim(null); }}>
      <Stripes id={`${id}s`} />
      {/* the lengths on top, each joined to its stretch */}
      {parts.map((s, k) => {
        if (s.from === undefined || s.to === undefined) return null;
        const a = t.x(Math.max(t.from, s.from)), b = Math.max(a + 2, t.x(Math.min(t.to, s.to))), mid = (a + b) / 2, card = ((k + 0.5) * (W - 28)) / 3 + k * 14;
        return <g key={s.title} fill="none" stroke={hue(s.axis)} strokeWidth={1.5}>{!small && <path d={`M${card} 0V4L${mid} ${lead - 5}V${lead}`} strokeWidth={1} opacity={0.75} />}<path d={`M${a + 0.75} ${lead + 7}V${lead}H${b - 0.75}${s.open ? "" : "v7"}`} strokeDasharray={s.open ? "4 3" : undefined} /></g>;
      })}
      {AXES.map((a) => <g key={a}><line x1={L} x2={end} y1={t.level(a)} y2={t.level(a)} stroke={a === "SETTLED" ? "var(--settled)" : "var(--hair)"} strokeOpacity={a === "SETTLED" ? 0.5 : 1} strokeDasharray={a === "SETTLED" ? "3 5" : undefined} /><text x={names} y={t.level(a) + 4} textAnchor="end">{AXIS_WORD[a]}</text></g>)}
      {d.steps.map((s, i) => i !== now && <path key={s.id} className="thread" d={thread(i)} />)}
      <Line id={id} t={t} w={2.8} />
      {now >= 0 && <path className="thread now" d={thread(now)} />}
      <line x1={L} x2={end} y1={axis} y2={axis} stroke="var(--line)" />
      {ticks.map((y) => <g key={y}><line x1={t.x(y)} x2={t.x(y)} y1={axis} y2={axis + 5} stroke="var(--line)" /><text className="year" x={t.x(y)} y={axis + 18} textAnchor="middle">{y}</text></g>)}
      {LANES.map(({ key, name }, k) => (
        <g key={key}>
          <text x={names} y={lane(k) + 4} textAnchor="end">{name}</text>
          {spans(d)[key].map((s, i) => {
            const a = t.x(Math.max(t.from, s.from)), b = Math.max(a + 1, t.x(Math.min(t.to, s.to))), w = widthOf(s.word, 10.5), marks = t.points.filter((p) => LANE_OF[p.s.key] === key && p.x > a + 1 && p.x < b - 1).map((p) => p.x);
            // The word stands in the first place that is free of marks, and is left out where there is none.
            const at = [a, ...marks].find((x, n) => x + w + 23 < (marks[n] ?? b));
            return <g key={i}><rect x={a} y={lane(k) - 6.5} width={b - a} height={13} fill={paint(s, `${id}s`)} />{at !== undefined && s.open && <rect x={at + 9} y={lane(k) - 6.5} width={w + 6} height={13} fill="var(--board)" />}{at !== undefined && <text x={at + 12} y={lane(k) + 3.8} className={s.open ? "word" : "word full"}>{s.word}</text>}</g>;
          })}
        </g>
      ))}
      {t.points.map((p) => { const y = laneOf(p.s); return <g key={p.s.id} className={p.s.id === shown ? "mark-now" : undefined}>{p.s.id === shown && <circle cx={p.x} cy={y} r={8.5} fill="none" stroke="var(--accent)" strokeWidth={2} />}{p.s.key === "g" ? <Dot s={p.s} x={p.x} y={y} r={5} w={1.8} /> : p.s.latest ? <path d={`M${p.x + 4} ${y - 5}L${p.x - 5} ${y}L${p.x + 4} ${y + 5}Z`} fill="var(--board)" stroke="var(--ink)" strokeLinejoin="round" /> : <circle cx={p.x} cy={y} r={4} fill="var(--board)" stroke="var(--ink)" />}</g>; })}
      {spots.map((p, i) => <g key={p.s.id} className="curve-dot" style={{ "--i": i } as CSSProperties}>{p.ids.length > 1 ? <><circle cx={p.x} cy={p.y} r={9} fill={hue(p.s.toAxis)} stroke="var(--board)" strokeWidth={2.5} /><text className="twins" x={p.x} y={p.y + 4} textAnchor="middle">{p.ids.length}</text></> : <Dot s={p.s} x={p.x} y={p.y} r={7} w={2.5} />}</g>)}
      {t.points.filter((p) => p.s.key === "g").map((p) => <Dot key={p.s.id} s={p.s} x={p.x} y={p.y} r={6.5} w={2} />)}
      {now >= 0 && <circle cx={t.points[now].x} cy={t.points[now].y} r={12.5} fill="none" stroke="var(--accent)" strokeWidth={2} />}
      {aim && <line x1={aim.x} x2={aim.x} y1={lead - 6} y2={low} stroke="var(--accent)" strokeWidth={1.5} pointerEvents="none" />}
    </svg>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** `children` stand beside the slip. */
export function Explorer({ d, children }: { d: Drug; children: ReactNode }) {
  const [on, setOn] = useState(stepOf(d, "e")!.id), [over, setOver] = useState<string | null>(null), [aim, setAim] = useState<Aim | null>(null), [room, setRoom] = useState(1000), box = useRef<HTMLElement>(null), slip = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { const el = box.current!, fit = () => setRoom(el.clientWidth), o = new ResizeObserver(fit); fit(); o.observe(el); return () => o.disconnect(); }, []);
  const parts = stretches(d), hit = aim?.hit ?? null, shown = over ?? hit?.id ?? on, find = (id: string) => d.steps.find((x) => x.id === id), s = find(on), gaps = d.missing.filter((m) => m.key !== "g"), lost = gaps.find((m) => m.key === on), all = [...d.steps.map((x) => x.id), ...gaps.map((m) => m.key as string)], i = all.indexOf(on);
  /** On a narrow screen the list stands below the slip, which can be out of sight when a receipt is chosen from it. */
  const take = (id: string) => { setOn(id); requestAnimationFrame(() => { const r = slip.current!.getBoundingClientRect(); if (r.top < 90 && small) slip.current!.scrollIntoView({ block: "start" }); }); };
  const small = room < NARROW, W = Math.max(280, small ? room : room - EDGES), right = aim !== null && aim.x > W * 0.5, half = Math.min(155, W / 2), read = aim && <><b>{when(iso(aim.day), true)}</b><span>{sayDay(situation(d, aim.day))}</span></>;
  return (
    <figure id="fig-3" ref={box} className={`explorer${small ? " small" : ""}`}>
      <div className="sheet">
        <dl className="three">{parts.map((p) => <div key={p.title} className={`span ${p.axis.toLowerCase()}${p.from === undefined ? " bare" : ""}`}><dt>{p.title}</dt><dd className={p.text.length > 12 ? "small" : undefined}>{p.text}</dd><dd>{p.sub}</dd></div>)}</dl>
        <div className="field draw">
          <Chart d={d} W={W} small={small} parts={parts} columns={all.length} on={on} shown={shown} aim={aim} setAim={setAim} pick={setOn} />
          {small ? <p className="day-note" aria-hidden="true">{read ?? "Touch the years to read any day, or a point to read its receipt."}</p> : aim && !(hit && aim.mouse) && <p className={`aim${right ? " right" : ""}`} aria-hidden="true" style={right ? { right: W - aim.x } : { left: aim.x }}>{read}</p>}
          {hit && aim!.mouse && <div className="card" aria-hidden="true" style={{ left: Math.max(half, Math.min(W - half, hit.x)), top: hit.y - 16 }}><p className="card-date">{cap(dated(find(hit.id)!))}</p><p>{find(hit.id)!.name}</p><p className="card-quote">“{find(hit.id)!.quote}”</p></div>}
        </div>
      </div>
      <ol className="log" aria-label="Receipts" style={{ "--n": all.length } as CSSProperties}>
        {d.steps.map((x) => (
          <li key={x.id} className={x.id === shown ? "now" : undefined}><button type="button" aria-pressed={x.id === on} onClick={() => take(x.id)} onPointerEnter={(e) => { if (e.pointerType === "mouse") setOver(x.id); }} onPointerLeave={() => setOver(null)} onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) setOver(x.id); }} onBlur={() => setOver(null)}>
            <b>{cap(dated(x, true))}</b><span className="log-name">{x.name}</span>
            <span className="log-status">{x.key === "g" ? <Flag>Flags the paper</Flag> : <Status axis={x.toAxis} />}</span><span className="log-who">{COMMUNITY_LABEL[x.community]}</span>
          </button></li>
        ))}
        {gaps.map((m) => <li key={m.key} className={`lost${m.key === on ? " now" : ""}`}><button type="button" aria-pressed={m.key === on} onClick={() => take(m.key)}><b>Not found</b><span className="log-name">{m.name}</span></button></li>)}
      </ol>
      <div className="below-curve">
        <div ref={slip} className="shown-slip" aria-live="polite">
          {s ? <Slip d={d} s={s} /> : lost && <div className="slip" key={lost.key}><p className="slip-top"><span>No receipt</span><span>Not found</span></p><p className="slip-what"><b>{d.brand}</b>, {lower(lost.name)}</p><p className="slip-note"><Linked>{dayFirst(lost.note)}</Linked></p></div>}
          <p className="flip"><button type="button" disabled={i === 0} onClick={() => setOn(all[i - 1])}>Previous receipt</button><button type="button" disabled={i === all.length - 1} onClick={() => setOn(all[i + 1])}>Next receipt</button></p>
        </div>
        <div className="beside-slip">{children}</div>
      </div>
      <figcaption>
        <p><b>Fig. 3 | The settling curve of {d.brand}.</b> Each point is a dated document. Its height is the status that the drug had from that day on, and the line only joins the points. The four lanes say what lies behind the status, and a line leads from each point through its lane to its receipt.{d.steps.some((x) => x.latest) && <> A point shaped like an arrow is a step that had happened by that day.</>}{(stepOf(d, "e")!.latest || !stepOf(d, "f") || d.back) && <> Stripes mark a stretch whose end no document gives.</>}</p>
        <p className="files"><span>Figure at print size</span> <button type="button" onClick={() => saveFigure(<PathPrint d={d} />, `fig-3-${d.id}`, "svg")}>SVG</button> <button type="button" onClick={() => saveFigure(<PathPrint d={d} />, `fig-3-${d.id}`, "png")}>PNG</button></p>
      </figcaption>
    </figure>
  );
}
