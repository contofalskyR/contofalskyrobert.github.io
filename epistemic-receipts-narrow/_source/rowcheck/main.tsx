// The row check. The 300 rows of the drug table that have a date come up one at a time. A person opens the document and says
// whether the row is right. The settling curve of each drug fills with color as its rows are checked.
import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode, type Ref } from "react";
import { createRoot } from "react-dom/client";
import { DRUGS, curl, type Drug, type Step } from "../merged/data";
import { Dot, Line, even, trace } from "../merged/curve";
import { when } from "../merged/dates";
import { Linked } from "../merged/parts";
import { PICS, type Pic } from "./pics";
import type { Wrong } from "./planted";
import { COUNTS, ENGLISH, LOOK, PLANTS, ROWS, SIGN, address, asking, dayOf, first, mistaken, renewed, tip, why, type Row } from "./rows";
import { asked, change, count, download, keeps, next, pace, take, useSaved, type Answer, type Saved, type Say } from "./store";

/** See rows.ts: the page that asks only for the changed rows. */
declare const CHANGED_ONLY: boolean;
const N = ROWS.length;
const go = (id: string) => { window.location.hash = id; };
const useHash = () => useSyncExternalStore((f) => { window.addEventListener("hashchange", f); return () => window.removeEventListener("hashchange", f); }, () => window.location.hash.slice(1));
const rows = (n: number) => `${n} ${n === 1 ? "row" : "rows"}`;
const dated = (r: Row) => `${r.flags.includes("latest") ? "By " : ""}${when(r.date)}`;

// ── The curve of a drug, in color as far as it has been checked ──
/** Not checked yet: hollow. Yes: the mark of the drug pages. No: a cross. Not sure: a ring with a dot. Couldn't be opened: a broken ring. */
function Mark({ s, x, y, a }: { s: Step; x: number; y: number; a?: Say }) {
  if (a === "yes") return <Dot s={s} x={x} y={y} r={4.2} w={1.5} />;
  if (a === "no") return <g><circle cx={x} cy={y} r={5} fill="var(--board)" stroke="var(--reversed)" strokeWidth={1.6} /><path d={`M${x - 2} ${y - 2}L${x + 2} ${y + 2}M${x + 2} ${y - 2}L${x - 2} ${y + 2}`} stroke="var(--reversed)" strokeWidth={1.6} strokeLinecap="round" /></g>;
  if (a === "unsure") return <g><circle cx={x} cy={y} r={5} fill="var(--board)" stroke="var(--contested)" strokeWidth={1.6} /><circle cx={x} cy={y} r={1.5} fill="var(--contested)" /></g>;
  return <circle cx={x} cy={y} r={a ? 4.6 : 3.9} fill="var(--board)" stroke={a ? "var(--ink)" : "var(--line)"} strokeWidth={1.6} strokeDasharray={a ? "2.2 2.2" : undefined} />;
}
function CheckCurve({ d, saved, here }: { d: Drug; saved: Saved; here?: string }) {
  const id = useId().replace(/\W/g, ""), t = trace(d, even(d, 14, 272), 8, 66), said = (s: Step) => saved.rows[s.id]?.a, n = d.steps.filter(said).length, at = here ? t.points.find((p) => p.s.id === here) : undefined;
  let lead = 0; while (lead < t.main.length && said(t.main[lead].s)) lead++;
  const to = n === d.steps.length ? 300 : lead ? t.main[lead - 1].x : 0;
  return (
    <svg className="curve filling" viewBox="0 0 300 82" role="img" aria-label={`Settling curve of ${d.brand}: ${n} of ${rows(d.steps.length)} checked`}>
      <path d={t.line} fill="none" stroke="var(--line)" strokeOpacity={0.65} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      {t.tail && <path d={t.tail} fill="none" stroke="var(--line)" strokeOpacity={0.65} strokeWidth={1.7} strokeDasharray="3 4" />}
      <defs><clipPath id={`${id}c`}><rect className="reach" x={0} y={-10} width={300} height={104} style={{ transform: `scaleX(${to / 300})` }} /></clipPath></defs>
      <g clipPath={`url(#${id}c)`}><Line id={id} t={t} w={2.2} /></g>
      {t.points.map((p) => <Mark key={p.s.id} s={p.s} x={p.x} y={p.y} a={said(p.s)} />)}
      {at && <circle cx={at.x} cy={at.y} r={8.5} fill="none" stroke="var(--accent)" strokeWidth={2} />}
    </svg>
  );
}

const WORD: Record<Say, string> = { yes: "right", no: "wrong", unsure: "not sure", cant: "not opened" };
const State = ({ a }: { a?: Say }) => <span className={`state ${a ?? "todo"}`}><span aria-hidden="true">{a === "yes" ? "✓" : a === "no" ? "✕" : a === "unsure" ? "?" : a ? "–" : ""}</span><span className="said">{a ? WORD[a] : "not checked yet"}</span></span>;

const SAID: Record<Say, string> = { yes: "Yes", no: "No", unsure: "Not sure", cant: "Can’t open it" };

// ── The first page ──
function Files({ saved }: { saved: Saved }) {
  const pick = useRef<HTMLInputElement>(null), [note, setNote] = useState(""), n = count(saved);
  const load = async (f?: File) => { if (!f) return; try { setNote(`${rows(take(await f.text()))} loaded.`); } catch { setNote("This file doesn’t come from this page."); } };
  return (
    <section className="files-box">
      <h2>Your answers</h2>
      <p>They are saved in this browser only. Download a copy when you stop, and drop the last one into the chat when you’re done.{!keeps && <b> This browser keeps nothing after the page is closed, so download them before you leave.</b>}</p>
      <p className="acts"><button type="button" className="quiet" disabled={!n} onClick={() => download(saved)}>Download my answers</button><button type="button" className="quiet" onClick={() => pick.current!.click()}>Load a copy</button><input ref={pick} type="file" accept=".csv,text/csv" hidden onChange={(e) => { load(e.target.files?.[0]); e.target.value = ""; }} /></p>
      <p className="soft" role="status">{note || (n && n === saved.filed ? "Your last copy has all of them." : n ? `${rows(n - Math.min(n, saved.filed))} answered since your last copy.` : "")}</p>
    </section>
  );
}
function Back({ title, list }: { title: string; list: Row[] }) {
  return list.length ? <section className="again"><h2>{title}</h2><ul>{list.map((r) => <li key={r.id}><a href={`#${r.id}`}>{r.d.brand}, {r.s.name.charAt(0).toLowerCase() === "f" && r.s.name.startsWith("FDA") ? r.s.name : r.s.name.charAt(0).toLowerCase() + r.s.name.slice(1)}</a></li>)}</ul></section> : null;
}
/** The first page of the four changed rows, which comes up once there is an answer. */
function Four({ saved }: { saved: Saved }) {
  const left = N - count(saved), to = next(saved), said = (a: Say) => ROWS.filter((r) => saved.rows[r.id]?.a === a), fine = said("yes").length === N;
  useEffect(() => { document.title = "Four rows | Epistemic Receipts for drugs"; window.scrollTo({ top: 0, behavior: "instant" }); }, []);
  return (
    <main className="start">
      <div className="head">
        <h1>{left ? `${left} of ${N} rows to go` : fine ? `All ${N} rows are right` : `All ${N} rows have an answer`}</h1>
        <p className="lead">{left ? "These rows changed after your check, so they need a new answer." : "That’s it. Download your answers and drop the file into the chat, so that the paper can count them."}</p>
        <p className="acts">{to ? <a className="go" href={`#${to.id}`}>Go on with {to.d.brand}</a> : <button type="button" className="go" onClick={() => download(saved)}>Download my answers</button>}</p>
      </div>
      <Back title="Not sure" list={said("unsure")} /><Back title="Couldn’t be opened" list={said("cant")} /><Back title="Answered with no" list={said("no")} /><Back title="Answered with yes" list={said("yes")} />
    </main>
  );
}
function Start({ saved, lost }: { saved: Saved; lost: boolean }) {
  const n = count(saved), left = N - n, to = next(saved), each = pace(saved), hours = each ? (each * left) / 3600 : 0, said = (a: Say) => ROWS.filter((r) => saved.rows[r.id]?.a === a), found = Object.values(saved.planted), doubts = found.filter((x) => x.a === "unsure").length;
  useEffect(() => { document.title = "Row check | Epistemic Receipts for drugs"; window.scrollTo({ top: 0, behavior: "instant" }); }, []);
  return (
    <main className="start">
      <div className="head">
        {lost && <div className="told doubted"><p><b>Your answers aren’t in this browser.</b> Open the link in the browser you answered in, or load your copy below.</p></div>}
        <h1>{n === 0 ? `Check the ${N} rows` : left ? `${left} of ${N} rows to go` : `All ${N} rows have an answer`}</h1>
        <p className="lead">{saved.again.length > 0 && <b>{rows(saved.again.length)} for a second look {saved.again.length === 1 ? "comes" : "come"} up first. </b>}{left ? "Each row says that something happened to a drug on a certain day, and quotes the document that shows it. Open the document and say whether the row is right." : "Download your answers and drop the file into the chat."}</p>
        <p className="acts">{to ? <a className="go" href={`#${to.id}`}>{n ? `Go on with ${to.d.brand}` : `Start with ${to.d.brand}`}</a> : <button type="button" className="go" onClick={() => download(saved)}>Download my answers</button>}{each && left > 0 && <span className="soft">About {hours < 0.75 ? `${Math.max(5, Math.round((hours * 60) / 5) * 5)} minutes` : hours < 1.25 ? "an hour" : `${Math.round(hours)} hours`} left at your pace.</span>}</p>
      </div>
      {n === 0 && <ol className="how">
        <li><b>Open the document.</b> Where the site allows it, the quoted words are marked on the page. Everywhere else they’re copied, ready to paste into the search.</li>
        <li><b>Check one thing at a time:</b> first the date, then the words and whether they show what the row says.</li>
        <li><b>Answer.</b> Press <kbd>Y</kbd> for yes, <kbd>N</kbd> for no, <kbd>S</kbd> if you’re not sure, or <kbd>C</kbd> if you can’t open it. Only a wrong yes does harm, so say yes only to what you’ve seen.</li>
      </ol>}
      <div className="mix">
        <div><h2>Planted mistakes</h2><p>{PLANTS} rows first show up with a wrong date or a wrong word that was put there on purpose. You’re told right after your answer, and then the real row comes up. Since you check alone, this shows a reader how much your check catches.{found.length > 0 && <b> So far you caught {found.filter((x) => x.caught).length} of {found.length}{doubts > 0 && ` and weren’t sure about ${doubts}`}.</b>}</p></div>
        <div className="switch" role="group" aria-label="Planted mistakes">{([[true, "On"], [false, "Off"]] as const).map(([v, t]) => <button key={t} type="button" aria-pressed={saved.mix === v} onClick={() => change((s) => ({ ...s, mix: v }))}>{t}</button>)}</div>
      </div>
      <Back title="For a second look" list={saved.again.map(([x]) => ROWS.find((r) => r.id === x)!)} /><Back title="Not sure" list={said("unsure")} /><Back title="Couldn’t be opened" list={said("cant")} /><Back title="Answered with no" list={said("no")} />
      <Files saved={saved} />
      <section>
        <h2>The {DRUGS.length} drugs</h2>
        <div className="claims">{DRUGS.map((d) => {
          const mine = ROWS.filter((r) => r.d === d), k = mine.filter((r) => saved.rows[r.id]).length;
          return <a key={d.id} className={`claim${k === mine.length ? " done" : ""}`} href={`#${(mine.find((r) => !saved.rows[r.id]) ?? mine[0]).id}`}><span className="claim-top"><span><b>{d.brand}</b> {d.name}</span><span>{k} of {mine.length}</span></span><CheckCurve d={d} saved={saved} /></a>;
        })}</div>
      </section>
    </main>
  );
}

// ── One row ──
/** The two questions about a row, one after the other. A second look may ask only one of them. */
type Part = "date" | "words";
const PARTS: Part[] = ["date", "words"];
const WHICH: [Wrong, string][] = [["words", "The words are different"], ["step", "They don’t show this"]];
/** Documents opened since the page was loaded. A second row from the same document needs no second look at the button. */
const opened = new Set<string>();
const lower = (s: string) => (s.startsWith("FDA") ? s : s.charAt(0).toLowerCase() + s.slice(1));
/** Questions whose pictures were on the page: they count like a document that was opened. */
const pictured = new Set<string>();
/** The pictures of the next rows are loaded early, because the servers of the archives are slow. */
const early = new Map<string, HTMLImageElement>();
function load(rows: string[]) { for (const p of rows.flatMap((id) => (PICS[id] ? [...PICS[id].date, ...PICS[id].words] : []))) if (!early.has(p.src)) { const i = new Image(); i.src = p.src; early.set(p.src, i); } }

/** The pieces of the page that answer the question, with the place marked. */
function Cuts({ list, part, whole, box }: { list: Pic[]; part: Part; whole: () => void; box: Ref<HTMLElement> }) {
  const [got, setGot] = useState<Record<string, boolean>>({}), pc = (n: number, of: number) => `${(n / of) * 100}%`;
  useEffect(() => { if (list.every((p) => got[p.src])) whole(); });
  return (
    <figure className="cuts" ref={box}>
      {list.map((p) => { const [x, y, w, h] = p.cut; return (
        <div key={p.src}>
          <div className="cut" style={{ aspectRatio: `${w} / ${h}` }}>
            {!got[p.src] && <span role="status">{p.src in got ? "The picture didn’t load. Please open the document." : "Loading the page…"}</span>}
            <img src={p.src} alt={`The place on the page with ${part === "date" ? "the date" : "the quoted words"}`} style={got[p.src] === false ? { visibility: "hidden" } : undefined} onLoad={() => setGot((v) => ({ ...v, [p.src]: true }))} onError={() => setGot((v) => ({ ...v, [p.src]: false }))} />
            {got[p.src] && p.marks.map(([a, b, c, d]) => <i key={`${a} ${b}`} style={{ left: pc(a - x, w), top: pc(b - y, h), width: pc(c, w), height: pc(d, h) }} />)}
          </div>
          <figcaption>{p.says} <a href={p.at} target="_blank" rel="noopener noreferrer">Whole page</a></figcaption>
        </div>
      ); })}
    </figure>
  );
}

function RowPage({ row, saved, done }: { row: Row; saved: Saved; done: string }) {
  // A row that couldn’t be opened counts as not looked at: a planted mistake in it is still to be found.
  const before: Answer | undefined = saved.rows[row.id], seen = !!before && before.a !== "cant", found = saved.planted[row.id], hides = !!row.plant && saved.mix && !found && !seen, r = hides ? mistaken(row) : row, doc = row.url.replace(/#.*$/, "");
  const look = saved.again.find(([x]) => x === row.id), only: Part | null = look?.[1] === "d" ? "date" : look && "wi".includes(look[1]) ? "words" : null, asks = only ? [only] : PARTS;
  const [at, setAt] = useState(0), part = asks[at], [no, setNo] = useState(false), [wrong, setWrong] = useState<Wrong[]>(only && before ? before.wrong.filter((w) => (w === "date") !== (only === "date")) : []), [pick, setPick] = useState<Wrong[]>([]), [sure, setSure] = useState(false);
  const [says, setSays] = useState<Record<string, string>>(before?.says ? { [before.wrong.includes("date") ? "date" : "words"]: before.says } : {});
  const since = useRef(Date.now()), shown = useRef(Date.now()), link = useRef<HTMLAnchorElement>(null), top = useRef<HTMLHeadingElement>(null), field = useRef<HTMLInputElement>(null), cuts = useRef<HTMLElement>(null), way = useRef<HTMLParagraphElement>(null), bar = useRef<HTMLDivElement>(null);
  const pics = PICS[row.id], sees = opened.has(doc) || pictured.has(`${row.id} ${part}`);
  const mine = ROWS.filter((x) => x.d === row.d), prev = ROWS[row.n - 2], after = look ? next(saved, row.n) : ROWS[row.n], twins = mine.filter((x) => x.id !== row.id && x.url.replace(/#.*$/, "") === doc);
  useLayoutEffect(() => { document.title = `${row.d.brand}, row ${row.n} of ${N} | Row check`; window.scrollTo({ top: 0, behavior: "instant" }); top.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => { if (no) field.current?.focus({ preventScroll: true }); }, [no]);
  // The pictures, or the button of a second look, must not hide behind the questions at the bottom of the window.
  useLayoutEffect(() => { const el = cuts.current ?? (look ? way.current : null); if (!el) return; const over = el.getBoundingClientRect().bottom + 16 - bar.current!.getBoundingClientRect().top; if (over > 0) window.scrollBy({ top: over, behavior: "instant" }); }, [at, no]);
  useEffect(() => { load([row.id, ...saved.again.slice(0, 5).map(([x]) => x)]); }, []);

  const file = (a: Say, parts: Wrong[]) => {
    const x: Answer = { a, wrong: a === "no" || a === "unsure" ? parts : [], says: a === "no" ? PARTS.map((p) => (says[p] ?? "").trim()).filter(Boolean).join("; ") : "", at: new Date().toISOString(), secs: Math.min(600, Math.round((Date.now() - since.current) / 1000)), opened: opened.has(doc), pic: (!opened.has(doc) && !!pics && asks.every((p) => pictured.has(`${row.id} ${p}`))) || undefined, print: row.print };
    if (hides && a !== "cant") return change((s) => ({ ...s, planted: { ...s.planted, [row.id]: { ...x, caught: a === "no" && parts.some((w) => row.plant!.is.includes(w)) } } }));
    const to = next(saved, row.n);
    change((s) => ({ ...s, rows: { ...s.rows, [row.id]: x }, again: s.again.filter(([y]) => y !== row.id) }));
    go(to ? to.id : "");
  };
  const ask = (n: number) => { shown.current = Date.now(); setNo(false); setPick([]); setAt(n); };
  /** One question has its answer: `bad` is what is wrong with this part of the row. */
  const settle = (bad: Wrong[]) => {
    const all = [...wrong.filter((w) => (part === "date" ? w !== "date" : w === "date")), ...bad];
    setWrong(all); if (at + 1 < asks.length) ask(at + 1); else file(all.length ? "no" : "yes", all);
  };
  const say = (a: Say) => {
    if (Date.now() - shown.current < 400) return; // a key held too long must not answer the next question as well
    if (a === "no") return setNo(true);
    if (a !== "yes") return file(a, [part]);
    if (!opened.has(doc) && !pictured.has(`${row.id} ${part}`) && !sure) return setSure(true);
    settle([]);
  };
  const flip = (w: Wrong) => setPick((v) => (v.includes(w) ? v.filter((x) => x !== w) : [...v, w]));
  const open = () => { opened.add(doc); setSure(false); copy(first(r)); link.current?.focus({ preventScroll: true }); };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (e.key === "Escape") return no ? setNo(false) : at ? ask(at - 1) : undefined;
      const el = e.target as Element, k = e.key.toLowerCase();
      if (el.closest?.("input, textarea, select") || no) return;
      if (k === "y") say("yes"); else if (k === "n") { e.preventDefault(); say("no"); } else if (k === "s") say("unsure"); else if (k === "c") say("cant"); else if (k === "o") link.current?.click();
      else if (e.key === "ArrowLeft" && prev) go(prev.id); else if (e.key === "ArrowRight" && after) go(after.id);
    };
    window.addEventListener("keydown", key); return () => window.removeEventListener("keydown", key);
  });

  const harm = "cd".includes(row.key), english = ENGLISH[row.d.g]?.[row.key], same = /^First published/i.test(r.what) || r.what.toLowerCase() === row.s.name.toLowerCase(), [head, tail] = asking(r);
  /** The answer that this question had before. */
  const was: Say | undefined = before && before.a !== "no" ? before.a : before && (before.wrong.some((w) => (w === "date") === (part === "date")) ? "no" : "yes");
  return (
    <main className={`row-page on-${part}`}>
      <article>
        {CHANGED_ONLY && <div className="told doubted" role="status"><p><b>Changed after your check.</b> {why(row)}</p></div>}
        {done && !look && !CHANGED_ONLY && <p className="done-note"><b>{done}</b> is done.</p>}
        {found && !seen && <div className={`told ${found.caught ? "caught" : found.a === "unsure" ? "doubted" : "missed"}`} role="status"><p><b>That was a planted mistake, and {found.caught ? "you caught it." : found.a === "unsure" ? "you were right to doubt it." : "it got past you."}</b> {told(row)}</p><p>Below is the same row without the mistake. Is it right now?</p></div>}
        {!look && !before && renewed(row) && <div className="told doubted" role="status"><p><b>This row has a better document now.</b> The old one could only be borrowed. This is FDA’s own copy, with pictures of the place below.</p></div>}
        {look && <div className="told doubted" role="status"><p><b>Second look{saved.again.length > 1 && `, ${saved.again.length} to go`}.</b> {before && <>You said “{SAID[before.a]}{before.says && `: ${before.says}`}”. </>}{LOOK[look[1]]}</p></div>}
        <p className="which"><b>{row.d.brand}</b> <span>{row.d.name}</span></p>
        <h1 ref={top} tabIndex={-1}><span className="day"><span className="pen">{dated(r)}</span></span> <span className="what">{curl(r.what)}</span></h1>
        <p className="step-name">{!same && <b>{row.s.name}. </b>}{!row.flags.includes("latest") && `${dayOf(row)} `}{row.flags.map((f) => <span key={f}>{SIGN[f]} </span>)}</p>
        <div className="slip">
          <p className="slip-top"><span>{r.kind.charAt(0).toUpperCase() + r.kind.slice(1)}</span><span>{new URL(r.url).hostname.replace(/^www\./, "")}</span></p>
          <q><span className="pen">{curl(r.words)}</span></q>
          {english && <p className="in-english"><b>{english[0]}.</b> In English, translated by Claude: “{english[1]}”</p>}
          <p className="slip-title">{r.title}{r.where && <> <b>Where: {r.where}</b></>}</p>
        </div>
        {pics && <Cuts key={part} list={pics[part]} part={part} box={cuts} whole={() => pictured.add(`${row.id} ${part}`)} />}
        <p className="open" ref={way}><a ref={link} className="go" href={address(r)} target="_blank" rel="noopener noreferrer" onClick={open} onAuxClick={open}>Open the document <kbd>O</kbd></a><span>{twins.length > 0 && <b>It also proves the {twins.length > 1 ? "steps" : "step"} {twins.map((x) => `“${lower(x.s.name)}”`).join(" and ")}, so it comes up more than once. </b>}{tip(r)}</span></p>
        <dl className="help">
          <div><dt>What counts</dt><dd>{COUNTS[row.key]}</dd></div>
          {harm && <div><dt>The harm</dt><dd>{row.d.harm}</dd></div>}
          {r.note && <div><dt>Note in the table</dt><dd><Linked>{r.note}</Linked></dd></div>}
        </dl>
      </article>
      <aside>
        <CheckCurve d={row.d} saved={saved} here={row.id} />
        <ol className="steps">{mine.map((x) => <li key={x.id}><a href={`#${x.id}`} aria-current={x.id === row.id ? "step" : undefined}><State a={saved.rows[x.id]?.a} />{x.s.name}</a></li>)}</ol>
        {!CHANGED_ONLY && <p className="to-all"><a href="#">All {DRUGS.length} drugs</a></p>}
      </aside>
      <div className="answer" ref={bar}>
        <div className="answer-in">
          {no ? (
            <form className="why" onSubmit={(e) => { e.preventDefault(); if (part === "date") settle(["date"]); else if (pick.length) settle(pick); }}>
              {part === "date" ? <p className="ask"><b>Which day does the document give for this?</b> {"bde".includes(row.key) && <span>The day the document itself came out doesn’t count here. If that’s the only difference, press Cancel and then Yes.</span>}</p>
                : <fieldset><legend>What is wrong?</legend>{WHICH.map(([w, t]) => <button key={w} type="button" aria-pressed={pick.includes(w)} onClick={() => flip(w)}>{t}</button>)}</fieldset>}
              <input ref={field} type="text" value={says[part] ?? ""} onChange={(e) => setSays({ ...says, [part]: e.target.value })} placeholder={part === "date" ? "The date in the document (optional)" : "What does the document say? (optional)"} aria-label={part === "date" ? "The date in the document" : "What does the document say?"} />
              <p><button type="submit" className="go" disabled={part === "words" && !pick.length}>{at + 1 < asks.length ? "Go on to the words" : "Save and go on"}</button><button type="button" className="quiet" onClick={() => setNo(false)}>Cancel</button></p>
            </form>
          ) : (
            <>
              <p className="ask" role="status">{sure && !sees ? <><b>You haven’t opened this document yet.</b> Press yes again if you’ve seen it.</> : part === "date" ? <><b>{!only && "1. "}The date.</b> {head} <b className="asked">{when(r.date)}</b>{/^\W/.test(tail) ? tail : ` ${tail}`}</> : <><b>{!only && "2. "}The words.</b> Does the document say exactly this, word for word? And does it show what the headline says?</>}</p>
              <div className="says-row">
                {([["yes", "Yes", "Y"], ["no", "No", "N"], ["unsure", "Not sure", "S"], ["cant", "Can’t open it", "C"]] as [Say, string, string][]).map(([a, t, k]) => <button key={a} type="button" className={`say ${a}`} aria-pressed={was === a} onClick={() => say(a)}>{t} <kbd>{k}</kbd></button>)}
              </div>
              <p className="turns">{at ? <button type="button" onClick={() => ask(at - 1)}>Back to the date</button> : prev ? <a href={`#${prev.id}`}>Back</a> : <span />}{after ? <a href={`#${after.id}`}>Skip</a> : <a href="#">{CHANGED_ONLY ? "All four rows" : "All drugs"}</a>}</p>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
/** Copies at once, because the new tab takes the focus away before the newer way of copying is done. */
function copy(text: string) {
  const t = document.createElement("textarea"); t.value = text; t.style.cssText = "position:fixed;top:0;opacity:0"; document.body.append(t); t.select();
  let ok = false; try { ok = document.execCommand("copy"); } catch { /* the newer way may still work */ }
  t.remove(); if (!ok) navigator.clipboard?.writeText(text).catch(() => {});
}
/** What the mistake was. */
function told(row: Row): ReactNode {
  const bad = mistaken(row), w = row.plant!.words;
  return row.plant!.date ? <>The page said {when(bad.date)}, and the table says {when(row.date)}.</> : <>The page said “{curl(w![1])}”, and the table says “{curl(w![0])}”.</>;
}

// ── The frame ──
function Look() {
  const root = document.documentElement, [look, setLook] = useState(root.dataset.look ?? "dark");
  const choose = (v: string) => { root.dataset.look = v; setLook(v); try { localStorage.setItem("er-drugs-look", v); } catch { /* the choice lasts for this visit */ } };
  return <div className="look" role="group" aria-label="Look">{[["dark", "Dark"], ["paper", "Paper"]].map(([v, t]) => <button key={v} type="button" aria-pressed={look === v} onClick={() => choose(v)}>{t}</button>)}</div>;
}
function App() {
  const saved = useSaved(), id = useHash(), n = count(saved), row = ROWS.find((r) => r.id === id) ?? (CHANGED_ONLY && !n ? ROWS[0] : null), was = useRef<Row | null>(null);
  // The drug that the last answer finished, named once at the top of the next row.
  const last = was.current, done = row && last && last.d !== row.d && ROWS.every((r) => r.d !== last.d || saved.rows[r.id]) ? last.d.brand : "";
  useEffect(() => { was.current = row; }, [row]);
  const link = id.startsWith("again=");
  useEffect(() => { if (!link || !n) return; const list = asked(id, saved); change((s) => ({ ...s, again: list })); window.location.replace(`#${list[0]?.[0] ?? ""}`); }, [id, link, !n]);
  return (
    <>
      <header className="bar">
        <a className="brand" href="#">Epistemic Receipts <span>row check</span></a>
        <p className="tally"><b>{n}</b> of {N}</p>
        <Look />
        <p className="gauge" aria-hidden="true">{(["yes", "no", "unsure", "cant"] as Say[]).map((a) => <i key={a} className={a} style={{ width: `${(count(saved, a) / N) * 100}%` }} />)}</p>
      </header>
      {row ? <RowPage key={`${row.id}${saved.planted[row.id] ? "+" : ""}`} row={row} saved={saved} done={done} /> : CHANGED_ONLY ? <Four saved={saved} /> : <Start saved={saved} lost={link && !n} />}
    </>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
