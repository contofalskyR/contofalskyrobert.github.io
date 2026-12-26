// The shape on top of the board: how many drugs were on sale, and how many were gone but still approved, on every day.
import { DRUGS, type Axis } from "./data";
import { GONE, SOLD, TODAY, at, marks, tally, type Situation } from "./path";

const END = at(TODAY);
const CUTS = [...new Set(DRUGS.flatMap((d) => { const m = marks(d); return [m.b, m.c, m.d, m.e, m.f, m.back, m.sure].filter((v): v is number => v !== undefined && v < END); }))].sort((p, q) => p - q);
const COUNTED = CUTS.map((y) => ({ y, n: tally(y) }));
type Layer = { axis: Axis; keys: Situation[]; open?: boolean };
const UP: Layer[] = [{ axis: "SETTLED", keys: ["calm"] }, { axis: "CONTESTED", keys: ["evidence", "warned", "back"] }, { axis: "CONTESTED", keys: ["loose"], open: true }], DOWN: Layer[] = [{ axis: "REVERSED", keys: ["pulled"] }, { axis: "REVERSED", keys: ["noend"], open: true }];
const sum = (n: Record<Situation, number>, keys: Situation[]) => keys.reduce((t, k) => t + n[k], 0);
const TOP = Math.max(...COUNTED.map(({ n }) => sum(n, SOLD))), LOW = Math.max(...COUNTED.map(({ n }) => sum(n, GONE)));
/** One layer of the shape as a stepped area. `x` and `y` place a day and a count. */
export function layerPath(layers: Layer[], i: number, x: (day: number) => number, y: (n: number) => number) {
  const under = layers.slice(0, i).flatMap((l) => l.keys), over = [...under, ...layers[i].keys], edge = (keys: Situation[]) => COUNTED.flatMap(({ y: day, n }, k) => { const to = COUNTED[k + 1]?.y ?? END, v = y(sum(n, keys)).toFixed(2); return [`${x(day).toFixed(2)} ${v}`, `${x(to).toFixed(2)} ${v}`]; });
  return `M${edge(over).join("L")}L${edge(under).reverse().join("L")}Z`;
}
export const SHAPE = { UP, DOWN, TOP, LOW };

