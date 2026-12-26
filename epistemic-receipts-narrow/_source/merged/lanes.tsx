// The bars of the board, drawn with plain elements so that they stretch with the page. All of them share one scale (see
// `pos` in path.ts).
import { type Axis, type Drug, type Step } from "./data";
import { LANE_OF, at, lower, marks, pos, spans, when, type LaneKey, type Span } from "./path";

export const hue = (a: Axis) => `var(--${a.toLowerCase()})`;
const pct = (p: number) => `${(p * 100).toFixed(3)}%`;
export const Bar = ({ s }: { s: Span }) => <i className={`seg ${s.axis.toLowerCase()}${s.thin ? " thin" : ""}${s.open ? " open" : ""}`} style={{ left: pct(pos(s.from)), width: pct(pos(s.to) - pos(s.from)) }} />;
/** A step is a hole in its bar. On the thin line before the approval it is a dot instead. A latest day points left, because
    the step came on that day or before it. */
export const Hole = ({ d, s, thin = false }: { d: Drug; s: Step; thin?: boolean }) => <b className={`hole${s.key === "g" ? " flag" : ""}${s.latest ? " by" : ""}${thin && at(s.date) < marks(d).b - 1e-9 ? ` dot ${s.toAxis.toLowerCase()}` : ""}`} style={{ left: pct(pos(at(s.date))) }} title={`${d.brand}, ${lower(s.name)}, ${s.latest ? "by " : ""}${when(s.date)}`} />;
export const LaneBars = ({ d, lane }: { d: Drug; lane: LaneKey }) => <>{spans(d)[lane].map((s, i) => <Bar key={i} s={s} />)}{d.steps.filter((s) => LANE_OF[s.key] === lane).map((s) => <Hole key={s.id} d={d} s={s} />)}</>;
