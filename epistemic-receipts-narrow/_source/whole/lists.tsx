// The pages with many claims: all settling curves with their filters, the list beside an open curve, and the search.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { SmallCurve, yearsOf } from "./curve";
import { CLAIMS, FALLS, FIELDS, FIRST, KINDS, WHO, byId, textOf, useTexts, wordOf, wordsBy, type Claim } from "./data";
import { Card, Status, many, num } from "./parts";
import { stay, type Route } from "./route";
import { gap, when } from "./time";

// ── Words ──
const plain = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").replace(/[’‘]/g, "'").toLowerCase();
const wordsOf = (q: string) => plain(q).split(/[\s,.;:]+/).filter(Boolean);
const hays = new Map<number, string>();
/** Name, held sentence, claim and sources of one claim, ready to be searched. */
function hay(c: Claim) {
  const was = hays.get(c.n), t = textOf(c); if (was !== undefined) return was;
  const v = plain(`${c.name} ${c.held ?? ""} ${t ?? ""} ${c.id.replace(/-/g, " ")} ${wordsBy(c)}`); if (t !== null) hays.set(c.n, v); return v;
}
/** Whether the words are in what the search shows of a claim. */
const inSight = (c: Claim, words: string[]) => { const h = plain(`${c.name} ${textOf(c) ?? ""}`); return words.every((w) => h.includes(w)); };
const matches = (c: Claim, words: string[]) => { const h = hay(c); return words.every((w) => h.includes(w)); };
/** Marks the searched words in a text. */
function Marked({ text, words }: { text: string; words: string[] }) {
  if (!words.length) return <>{text}</>;
  const low = plain(text); if (low.length !== text.length) return <>{text}</>;
  const cuts: [number, number][] = []; for (const w of words) for (let i = low.indexOf(w); i >= 0; i = low.indexOf(w, i + w.length)) cuts.push([i, i + w.length]);
  cuts.sort((a, b) => a[0] - b[0]); const out: ReactNode[] = []; let at = 0;
  cuts.forEach(([a, b], k) => { if (b <= at) return; const from = Math.max(a, at); out.push(text.slice(at, from), <mark key={k}>{text.slice(from, b)}</mark>); at = b; });
  return <>{out}{text.slice(at)}</>;
}

// ── Filters ──
const ERAS: [string, string, number, number][] = [["before-500", "Before 500", -1e9, 500], ["500-1500", "500 to 1500", 500, 1500], ["1500-1800", "1500 to 1800", 1500, 1800], ["1800s", "The 1800s", 1800, 1900], ["1900-1945", "1900 to 1945", 1900, 1946], ["1946-1989", "1946 to 1989", 1946, 1990], ["since-1990", "Since 1990", 1990, 1e9]];
const slugOf = (s: string) => s.toLowerCase().replace(/ /g, "-");
const longest = new Map<number, number>();
const heldFor = (c: Claim) => { if (!longest.size) FALLS.forEach((f) => longest.set(f.c.n, gap(f.a, f.b))); return longest.get(c.n) ?? -1; };
const turns = (c: Claim) => new Set(c.steps.map((s) => s.axis)).size * 10 + c.steps.length;
let rank: Map<number, number> | null = null;
const known = (c: Claim) => (rank ??= new Map(FIRST.map((f, i) => [f.n, i]))).get(c.n) ?? 1e4 - turns(c);
const SORTS: [string, string, (a: Claim, b: Claim) => number][] = [
  ["known", "Best known first", (a, b) => known(a) - known(b) || b.steps[0].at - a.steps[0].at],
  ["held", "Settled longest before it fell", (a, b) => heldFor(b) - heldFor(a) || a.n - b.n],
  ["old", "Oldest first", (a, b) => a.steps[0].at - b.steps[0].at || a.n - b.n],
  ["new", "Latest change first", (a, b) => b.steps[b.steps.length - 1].at - a.steps[a.steps.length - 1].at || b.n - a.n],
  ["name", "A to Z", (a, b) => a.name.localeCompare(b.name)],
];
type Filter = { q: string; field: string; kind: string; who: string; era: string; sort: string };
const NONE: Filter = { q: "", field: "", kind: "", who: "", era: "", sort: "known" }, PAGE = 24;
/** The list that the reader left, for the curve pages and for the way back. */
let kept: Filter = NONE, room = PAGE;
function ranked(f: Filter): Claim[] {
  const words = wordsOf(f.q), field = FIELDS.findIndex((x) => slugOf(x) === f.field), who = WHO.findIndex((x) => slugOf(x) === f.who), era = ERAS.find((e) => e[0] === f.era);
  return CLAIMS.filter((c) => (field < 0 || c.field === field) && (!f.kind || c.kind === f.kind) && (who < 0 || c.steps.some((s) => s.who === who)) && (!era || (c.steps[0].at >= era[2] && c.steps[0].at < era[3])) && matches(c, words)).sort((SORTS.find((s) => s[0] === f.sort) ?? SORTS[0])[2]);
}
const askOf = (f: Filter) => { const p = new URLSearchParams(); (Object.keys(NONE) as (keyof Filter)[]).forEach((k) => { if (f[k] && f[k] !== NONE[k]) p.set(k, f[k]); }); const s = p.toString(); return s ? `#curves?${s}` : "#curves"; };
export const listHash = () => askOf(kept);
const Menu = ({ label, value, all, options, set }: { label: string; value: string; all?: string; options: [string, string][]; set: (v: string) => void }) => <label className="menu"><span>{label}</span><select value={value} onChange={(e) => set(e.target.value)}>{all && <option value="">{all}</option>}{options.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>;

export function Curves({ r }: { r: Route }) {
  const given = [...r.ask.keys()].length ? { ...NONE, ...Object.fromEntries([...r.ask].filter(([k]) => k in NONE)) } as Filter : null;
  const [f, setF] = useState<Filter>(() => given ?? kept), [shown, setShown] = useState(() => (r.back !== null ? room : PAGE)), texts = useTexts(), rows = useMemo(() => ranked(f), [f, texts]);
  useEffect(() => { if (given && askOf(given) !== askOf(f)) { setF(given); setShown(PAGE); } }, [r]); // eslint-disable-line
  useEffect(() => { kept = f; room = shown; }, [f, shown]);
  const put = (v: Partial<Filter>) => { const n = { ...f, ...v }; setF(n); setShown(PAGE); stay(askOf(n)); }, kind = KINDS.find((k) => k[0] === f.kind), set = (Object.keys(NONE) as (keyof Filter)[]).some((k) => k !== "sort" && f[k]);
  return (
    <>
      <div className="head plain">
        <h1>Settling curves</h1>
        <p className="lead">Every claim has a curve that shows how it settled, and whether it came apart. Each point is a dated step with a source, and its height is the status of the claim from that day on. Open a curve to read its receipts.</p>
      </div>
      <div className="find listing">
        <input type="search" value={f.q} onChange={(e) => put({ q: e.target.value })} placeholder="Search the claims" aria-label="Search the claims" />
        <Menu label="Field" value={f.field} all="All fields" options={FIELDS.map((x) => [slugOf(x), x])} set={(v) => put({ field: v })} />
        <Menu label="What became of it" value={f.kind} all="Anything" options={KINDS.map(([k, t]) => [k, t])} set={(v) => put({ kind: v })} />
        <Menu label="Moved by" value={f.who} all="Anyone" options={WHO.map((x) => [slugOf(x), x])} set={(v) => put({ who: v })} />
        <Menu label="First recorded" value={f.era} all="Any time" options={ERAS.map(([k, t]) => [k, t])} set={(v) => put({ era: v })} />
        <Menu label="Order" value={f.sort} options={SORTS.map(([k, t]) => [k, t])} set={(v) => put({ sort: v })} />
      </div>
      <p className="count" role="status">{rows.length === CLAIMS.length ? `All ${num(CLAIMS.length)} curves` : `${num(rows.length)} of ${num(CLAIMS.length)} curves`}{set && <> <button type="button" onClick={() => put({ ...NONE, sort: f.sort })}>Clear the filters</button></>}{kind && <span className="count-note">{kind[2]}</span>}</p>
      <div className="claims">{rows.slice(0, shown).map((c) => <Card key={c.id} c={c} text={texts && texts[c.n]} />)}</div>
      {!rows.length && <p className="none">No curve fits. Clear a filter or search for another word.</p>}
      {rows.length > shown && <p className="more-rows"><button type="button" className="big-button" onClick={() => setShown(shown + PAGE)}>Show {Math.min(PAGE, rows.length - shown)} more</button></p>}
    </>
  );
}

/** The neighbors of a claim in the list that the reader came from, or in the whole one. */
export function useNeighbors(c: Claim) {
  const texts = useTexts();
  return useMemo(() => { let v = ranked(kept), all = false; if (!v.includes(c)) { v = ranked(NONE); all = true; } const i = v.indexOf(c); return { v, i, all, prev: v[i - 1] as Claim | undefined, next: v[i + 1] as Claim | undefined }; }, [c.id, texts]); // eslint-disable-line
}
/** The curves beside the one that is open. */
export function Aside({ c }: { c: Claim }) {
  const box = useRef<HTMLDivElement>(null), { v, i, all } = useNeighbors(c), from = Math.max(0, Math.min(i - 14, v.length - 40)), rows = v.slice(from, from + 40);
  // Keeps the open one in view, without moving the page.
  useLayoutEffect(() => { const b = box.current!, el = b.querySelector<HTMLElement>("[aria-current]"); if (!el) return; b.scrollTop = el.offsetTop - b.clientHeight / 3; if (b.contains(document.activeElement)) el.focus({ preventScroll: true }); }, [c.id]);
  /** The arrow keys go from curve to curve. */
  const keys = (e: KeyboardEvent) => { const to = e.key === "ArrowDown" ? v[i + 1] : e.key === "ArrowUp" ? v[i - 1] : null; if (!to) return; e.preventDefault(); window.location.hash = `curve-${to.id}`; };
  return (
    <aside className="curves" aria-label="More settling curves">
      <div className="curves-top"><p><a href={all ? "#curves" : listHash()}>All settling curves</a><span>{num(i + 1)} of {num(v.length)}</span></p></div>
      <div className="curves-list" ref={box} onKeyDown={keys}><ul>{rows.map((x) => <li key={x.id}><a href={`#curve-${x.id}`} aria-current={x === c ? "page" : undefined}><span className="claim-top"><b>{x.name}</b></span><SmallCurve c={x} plain /><span className="years-of">{yearsOf(x)}</span></a></li>)}</ul></div>
    </aside>
  );
}

// ── Search ──
let asked = "";
/** "1954", "May 1954" or "17 May 1954" is a day that the board can show. */
function dayOf(q: string): string | null {
  const m = /^(?:(\d{1,2})\s+)?(?:([a-z]{3,9})\.?\s+)?(\d{3,4})$/i.exec(q.trim()), i = m?.[2] ? "jan feb mar apr may jun jul aug sep oct nov dec".split(" ").indexOf(m[2].slice(0, 3).toLowerCase()) : -1;
  if (!m || (m[2] && i < 0) || (m[1] && i < 0) || +m[3] > 2026) return null;
  return `${m[3].padStart(4, "0")}${i >= 0 ? `-${String(i + 1).padStart(2, "0")}` : ""}${m[1] ? `-${m[1].padStart(2, "0")}` : ""}`;
}
export function Search({ r }: { r: Route }) {
  const [q, setQ] = useState(() => r.ask.get("q") ?? asked), [shown, setShown] = useState(30), texts = useTexts(), words = wordsOf(q), input = useRef<HTMLInputElement>(null);
  const hits = useMemo(() => (words.length && q.trim().length > 1 ? CLAIMS.filter((c) => matches(c, words)).sort((a, b) => { const n = (c: Claim) => (words.every((w) => plain(c.name).includes(w)) ? 0 : 1); return n(a) - n(b) || known(a) - known(b); }) : []), [q, texts]); // eslint-disable-line
  useEffect(() => { asked = q; stay(q ? `#search?q=${encodeURIComponent(q)}` : "#search"); setShown(30); }, [q]);
  useEffect(() => { if (!q) input.current?.focus({ preventScroll: true }); }, []); // eslint-disable-line
  const day = dayOf(q);
  return (
    <>
      <h1>Search</h1>
      <div className="find"><input ref={input} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="A subject, a name or a day" aria-label="Search the claims" /></div>
      {q.trim().length > 1 ? (
        <>
          {day && <p className="to-day"><a href={`#day-${day}`}>See {day.length === 10 ? when(day) : `the middle of ${when(day)}`} on the board</a></p>}
          <p className="count" role="status">{texts || hits.length ? many(hits.length, "claim") : "Loading the claims…"}</p>
          <ul className="hits">{hits.slice(0, shown).map((c) => { const t = texts?.[c.n]; return <li key={c.id}><a href={`#curve-${c.id}`}><span className="hit-top"><span><b><Marked text={c.name} words={words} /></b></span><span>{yearsOf(c)}</span></span>{t && <span className="hit-text"><Marked text={t} words={words} /></span>}<span className="hit-path">{c.steps.map((s, i) => <Status key={i} axis={s.axis}>{wordOf(c, i)}</Status>)}<span>{!inSight(c, words) && "Found in its sources. "}{FIELDS[c.field]}</span></span></a></li>; })}</ul>
          {!hits.length && texts && <p className="none">No claim has {words.length > 1 ? "all of these words" : "this word"}.</p>}
          {hits.length > shown && <p className="more-rows"><button type="button" className="big-button" onClick={() => setShown(shown + 30)}>Show more</button></p>}
        </>
      ) : <p className="none">The search looks through all {num(CLAIMS.length)} claims and the names of their sources. A year such as 1954 also leads to that day on the board.</p>}
    </>
  );
}
export const claimOf = (id: string) => byId.get(id) ?? null;
