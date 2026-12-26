// Dates as the table has them: a day, a month or a year. Nothing here makes one more exact than its document.
export const MONTHS = "January February March April May June July August September October November December".split(" ");
/** "11 April 2002", or "11 Apr 2002" when short. A date known to the month has no day, one known to the year no month. */
export const when = (date: string, short = false) => {
  const [y, m, d] = date.split("-");
  if (!m) return y;
  const name = MONTHS[+m - 1];
  return `${d ? `${+d} ` : ""}${short ? name.slice(0, 3) : name} ${y}`;
};
/** For the middle of a sentence: "on 11 April 2002", "in April 2002", "in 1975". */
export const onDay = (date: string) => `${date.length === 10 ? "on" : "in"} ${when(date)}`;
const ms = (date: string) => { const [y, m, d] = date.split("-").map(Number); return Date.UTC(y, (m ?? 7) - 1, d ?? (m ? 15 : 1)); };
/** The date as a year with a fraction. A month counts as its middle, and a year as its middle. */
export const at = (date: string) => { const y = +date.slice(0, 4), a = Date.UTC(y, 0, 1); return y + (ms(date) - a) / (Date.UTC(y + 1, 0, 1) - a); };
/** The calendar day of a year with a fraction. */
export const iso = (y: number) => { const n = Math.floor(y), a = Date.UTC(n, 0, 1), b = Date.UTC(n + 1, 0, 1); return new Date(a + Math.round(((y - n) * (b - a)) / 864e5) * 864e5).toISOString().slice(0, 10); };
/** The rows write some dates the American way; these pages put the day first, as journals do. Quoted words are left alone. */
export const dayFirst = (s: string) => s.replace(/\b(January|February|March|April|May|June|July|August|September|October|November|December) (\d{1,2}), (\d{4})/g, "$2 $1 $3");
export const years = (n: number) => { const r = Math.round(n * 10) / 10; return `${r} ${r === 1 ? "year" : "years"}`; };
/** How long something lasted: days up to 100, months up to a year and a half, then years. */
export function lasted(from: string, to: string) {
  const y = at(to) - at(from), days = Math.round((ms(to) - ms(from)) / 864e5), exact = from.length === 10 && to.length === 10;
  if (exact && days < 100) return `${days} ${days === 1 ? "day" : "days"}`;
  const months = Math.round(y * 12);
  if (y < 1.45) return months < 1 ? "under a month" : `${months} ${months === 1 ? "month" : "months"}`;
  return y >= 20 ? `${Math.round(y)} years` : years(y);
}
