// Dates as the export has them: a day, a month, a quarter or a year, with a minus sign before Christ. Nothing here makes one
// more exact than its source. A place in time is a year with a fraction, and -43.8 lies in 44 BCE. There is no year 0.
export const MONTHS = "January February March April May June July August September October November December".split(" ");
type Parts = { y: number; q?: number; m?: number; d?: number };
export function parse(date: string): Parts {
  const neg = date[0] === "-", [y, m, d] = date.slice(neg ? 1 : 0).split("-");
  return { y: neg ? -+y : +y, ...(m ? (m[0] === "Q" ? { q: +m[1] } : { m: +m }) : {}), ...(d ? { d: +d } : {}) };
}
export const yearWord = (y: number) => (y < 0 ? `${-y} BCE` : y < 1000 ? `${y} CE` : String(y));
/** "11 April 2002", or "11 Apr 2002" when short; "April 2002"; "third quarter of 1969"; "44 BCE". */
export function when(date: string, short = false) {
  const { y, q, m, d } = parse(date), name = m && MONTHS[m - 1];
  if (q) return short ? `Q${q} ${yearWord(y)}` : `${["first", "second", "third", "fourth"][q - 1]} quarter of ${yearWord(y)}`;
  return name ? `${d ? `${d} ` : ""}${short ? name.slice(0, 3) : name} ${yearWord(y)}` : yearWord(y);
}
/** For the middle of a sentence: "on 11 April 2002", "in April 2002", "in the third quarter of 1969". */
export const onDay = (date: string) => { const { q, d } = parse(date); return `${d ? "on" : "in"} ${q ? "the " : ""}${when(date)}`; };

const leap = (y: number) => y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0), SUM = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334, 365];
const part = (y: number, m: number, d: number) => (SUM[m - 1] + (leap(y) && m > 2 ? 1 : 0) + d - 1) / (leap(y) ? 366 : 365);
/** The first and the last moment that a date can mean. */
export function reach(date: string): [number, number] {
  const { y, q, m, d } = parse(date);
  if (q) return [y + (q - 1) / 4, y + q / 4];
  if (!m) return [y, y + 1];
  if (!d) return [y + part(y, m, 1), m < 12 ? y + part(y, m + 1, 1) : y + 1];
  const t = y + part(y, m, d); return [t, t];
}
/** The calendar day at a place in time. */
export function iso(v: number) {
  let y = Math.floor(v + 1e-9); if (y === 0) { y = 1; v = 1; }
  let n = Math.max(0, Math.min(leap(y) ? 365 : 364, Math.floor((v - y) * (leap(y) ? 366 : 365) + 1e-4))), m = 0;
  for (const len = (i: number) => SUM[i + 1] - SUM[i] + (i === 1 && leap(y) ? 1 : 0); n >= len(m); m++) n -= len(m);
  return `${y < 0 ? "-" : ""}${String(Math.abs(y)).padStart(4, "0")}-${String(m + 1).padStart(2, "0")}-${String(n + 1).padStart(2, "0")}`;
}
/** Years between two places in time, without a year 0. */
export const gap = (a: number, b: number) => b - a - (a < 0 && b > 0 ? 1 : 0);
export type Moment = { at: number; exact: boolean };
/** How long something lasted: days up to 100, months up to a year and a half, then years. Without a day at both ends it is rounded more. */
export function lasted(p: Moment, q: Moment) {
  const y = gap(p.at, q.at), exact = p.exact && q.exact, days = Math.round(y * 365.2425), many = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
  if (exact && days < 100) return days < 1 ? "the same day" : many(days, "day");
  if (y < 1.45) { const n = Math.round(y * 12); return exact ? many(n, "month") : n < 1 ? "under a month" : y < 0.95 ? "under a year" : "about a year"; }
  return exact && y < 20 ? `${(Math.round(y * 10) / 10).toString()} years` : `${Math.round(y).toLocaleString("en-US")} years`;
}

// ── The years of the board. Most changes are recent, so the early centuries are squeezed. ──
const CUTS: [number, number][] = [[-900, 0], [1500, 0.09], [1800, 0.22], [2027, 1]];
export const BREAKS = [0.09, 0.22];
const along = (v: number, i: 0 | 1, o: 0 | 1) => { const k = Math.max(1, Math.min(CUTS.length - 1, CUTS.findIndex((c) => v <= c[i]) === -1 ? CUTS.length - 1 : CUTS.findIndex((c) => v <= c[i]))), a = CUTS[k - 1], b = CUTS[k]; return a[o] + ((v - a[i]) / (b[i] - a[i])) * (b[o] - a[o]); };
/** Where a year stands on the board, from 0 to 1, and back. */
export const pos = (y: number) => along(y, 0, 1);
export const unpos = (p: number) => along(p, 1, 0);
