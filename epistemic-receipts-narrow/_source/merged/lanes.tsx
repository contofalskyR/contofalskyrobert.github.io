// The bars of a path, drawn with plain elements so that they stretch with the page: used by the board, the cards of the
// drugs and the side of a receipt. All of them share one scale (see `pos` in path.ts).
import { stepOf, type Axis, type Drug, type Step } from "./data";
import { LANES, LANE_OF, at, lasted, lower, marks, pos, spans, when, type LaneKey, type Span } from "./path";

export const hue = (a: Axis) => `var(--${a.toLowerCase()})`;
const pct = (p: number) => `${(p * 100).toFixed(3)}%`;
export const Bar = ({ s }: { s: Span }) => <i className={`seg ${s.axis.toLowerCase()}${s.thin ? " thin" : ""}${s.open ? " open" : ""}`} style={{ left: pct(pos(s.from)), width: pct(pos(s.to) - pos(s.from)) }} />;
/** A step is a hole in its bar. On the thin line before the approval it is a dot instead. A latest day points left, because
    the step came on that day or before it. */
export const Hole = ({ d, s, here = false, thin = false }: { d: Drug; s: Step; here?: boolean; thin?: boolean }) => <b className={`hole${s.key === "g" ? " flag" : ""}${s.latest ? " by" : ""}${thin && at(s.date) < marks(d).b - 1e-9 ? ` dot ${s.toAxis.toLowerCase()}` : ""}${here ? " here" : ""}`} style={{ left: pct(pos(at(s.date))) }} title={`${d.brand}, ${lower(s.name)}, ${s.latest ? "by " : ""}${when(s.date)}`} />;
export const LaneBars = ({ d, lane, here }: { d: Drug; lane: LaneKey; here?: Step }) => <>{spans(d)[lane].map((s, i) => <Bar key={i} s={s} />)}{d.steps.filter((s) => LANE_OF[s.key] === lane).map((s) => <Hole key={s.id} d={d} s={s} here={s === here} />)}</>;

/** The four lanes without words, for lists. */
export function Mini({ d, step }: { d: Drug; step?: Step }) {
  const a = d.steps[0], e = stepOf(d, "e")!;
  return (
    <div className="mini" role="img" aria-label={`Four lanes from ${a.date.slice(0, 4)} to ${(stepOf(d, "f") ?? e).date.slice(0, 4)}. On the market for ${lasted(stepOf(d, "b")!.date, e.date)}.`}>
      {LANES.map(({ key }) => <div key={key} className="lane"><LaneBars d={d} lane={key} here={step} /></div>)}
    </div>
  );
}
