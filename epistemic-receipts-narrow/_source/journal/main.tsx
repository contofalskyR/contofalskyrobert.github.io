// The same rows as the main section, laid out like a journal article. One page, one build, one set of rows.
import { useEffect, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { CHECK } from "../drugs/check";
import { COUNTS, DRUGS, STEP_NAME, byId, median, onMarket, onPaper, stepOf, utc, type Drug, type StepKey } from "../drugs/data";
import { Check, DATED_COUNT, Fan, Figure, Paths, dayFirst, lower, when } from "./fig";
import { Cite, REFS } from "./refs";

// ── Numbers in words, and counts that stay right when drugs are added ──
const WORDS = "no one two three four five six seven eight nine".split(" ");
const num = (n: number) => WORDS[n] ?? String(n);
const N = DRUGS.length, ofAll = (n: number) => (n === N ? `all ${num(N)} drugs` : `${num(n)} of the ${num(N)} drugs`);
const list = (v: string[]) => (v.length < 2 ? v.join("") : `${v.slice(0, -1).join(", ")} and ${v[v.length - 1]}`);
const day = (d: Drug, k: StepKey) => utc(stepOf(d, k).date).getTime();
const KEYS = Object.keys(STEP_NAME) as StepKey[];
const onSale = DRUGS.filter((d) => (["c", "d"] as const).every((k) => day(d, k) >= day(d, "b") && day(d, k) <= day(d, "e")));
const warnedFirst = DRUGS.filter((d) => day(d, "d") < day(d, "c"));
const gaps = [...DRUGS].sort((a, b) => day(a, "f") - day(a, "e") - (day(b, "f") - day(b, "e")));
const gap = (d: Drug) => { const n = Math.round((day(d, "f") - day(d, "e")) / 864e5); return n < 365 ? `${n} days` : `${Math.round(n / 365.25)} years`; };

function csv() {
  const q = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const rows = [["drug", "brand", "step", "date", "what changed", "exact words", "document", "kind of record", "link", "notes"]];
  for (const d of DRUGS) {
    for (const s of d.steps) rows.push([d.name, d.brand, s.name, s.date, s.reason, s.quote, s.title, s.kind, s.url, s.note]);
    for (const m of d.missing) rows.push([d.name, d.brand, m.name, "not found", "", "", "", "", "", m.note]);
  }
  const url = URL.createObjectURL(new Blob(["\ufeff" + rows.map((r) => r.map(q).join(",")).join("\n") + "\n"], { type: "text/csv" })), a = document.createElement("a");
  a.href = url; a.download = "epistemic-receipts-drugs.csv"; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const Table = ({ n, title, note, children, className = "" }: { n: number; title: string; note?: ReactNode; children: ReactNode; className?: string }) => (
  <div className={`table ${className}`} id={`table-${n}`}>
    <p className="table-title"><b>Table {n} | {title}</b></p>
    <div className="scroll"><table>{children}</table></div>
    {note && <p className="table-note">{note}</p>}
  </div>
);

function Dates() {
  return (
    <Table n={1} title="Dates of the seven steps" className="dates" note="Numbers lead to the document in the reference list. A date given as a month is as exact as its document.">
      <thead><tr><th scope="col">Drug</th>{KEYS.map((k) => <th key={k} scope="col">{STEP_NAME[k]}</th>)}</tr></thead>
      <tbody>
        {DRUGS.map((d) => (
          <tr key={d.id}>
            <th scope="row"><a href={`#drug-${d.id}`}>{d.brand}</a><span>{d.name}</span></th>
            {KEYS.map((k) => { const s = d.steps.filter((x) => x.key === k); return <td key={k}>{s.length ? s.map((x) => <span key={x.id} className="when">{when(x.date, true)}<Cite s={x} /></span>) : <span className="none">Not found</span>}</td>; })}
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

function OnePath() {
  const pick = () => { const id = window.location.hash.replace("#drug-", ""); return byId(id) ? id : null; };
  const [id, setId] = useState(() => pick() ?? DRUGS[0].id), d = byId(id)!;
  useEffect(() => {
    const go = (first: boolean) => { const p = pick(); if (!p) return; setId(p); document.getElementById("documents")?.scrollIntoView({ block: "start", behavior: first ? "auto" : "smooth" }); };
    const f = () => go(false); go(true); window.addEventListener("hashchange", f); return () => window.removeEventListener("hashchange", f);
  }, []);
  const choose = (v: string) => { setId(v); window.history.replaceState(null, "", `#drug-${v}`); };
  return (
    <section id="documents">
      <h2>The documents behind one path</h2>
      <div className="choose" role="group" aria-label="Choose a drug">
        {N <= 8 ? DRUGS.map((x) => <button key={x.id} type="button" aria-pressed={x.id === id} onClick={() => choose(x.id)}>{x.brand}</button>)
          : <label>Drug <select value={id} onChange={(e) => choose(e.target.value)}>{DRUGS.map((x) => <option key={x.id} value={x.id}>{x.brand} ({x.name})</option>)}</select></label>}
      </div>
      <Figure n={2} title={`The path of ${d.brand}.`} file={`fig-2-${d.id}`} long draw={Fan(d)}
        caption={<>Each dated step has a column, joined to its place in time. The small square gives the status of the drug after the step. {d.brand} is {d.name}, made by {d.maker} and used for {lower(d.use)}. The harm on the FDA’s list is {lower(d.harm)}.</>} />
      <Table n={2} title={`Words and documents for ${d.brand}`} className="words">
        <thead><tr><th scope="col">Step</th><th scope="col">Date</th><th scope="col">Words that show it</th><th scope="col">Document</th></tr></thead>
        <tbody>
          {d.steps.map((s) => (
            <tr key={s.id}>
              <th scope="row">{s.name}</th><td className="when">{when(s.date, true)}</td><td><q>{s.quote}</q></td>
              <td><a href={s.url}>{s.kind}</a><Cite s={s} />{s.note && <span className="note">{dayFirst(s.note)}</span>}</td>
            </tr>
          ))}
          {d.missing.map((m) => <tr key={m.name}><th scope="row">{m.name}</th><td className="none">Not found</td><td colSpan={2} className="none">{m.note}</td></tr>)}
        </tbody>
      </Table>
    </section>
  );
}

const DISPUTES = [
  ["rezulin", "d", "31 January 1997", "29 January 1997", "29 January 1997", "The maker filed the printed label on 31 January. The FDA’s reviewer compared it with the label approved two days earlier and listed no change to the liver paragraph."],
  ["vioxx", "d", "11 April 2002", "11 April 2002", "Same date, new quote", "The first quote said who needs caution. The 2002 label says that serious cardiovascular events were more common on Vioxx than on naproxen."],
  ["baycol", "a", "March 1995", "November 1993", "March 1995", "The 1993 paper is about a way to measure the drug in blood, so it was not counted as a trial."],
] as const;
const OPEN = [
  ["seldane", "c", "In 1992 the FDA wrote of a company letter to doctors in August 1990, four months before the first paper in the table. No copy of the letter has been found."],
  ["seldane", "d", "The month comes from that 1992 release. The 1990 label has not been seen. The first warning that can be read in full is the boxed one of 7 July 1992."],
  ["baycol", "d", "The date is the day the FDA approved the new label. The maker had filed it in July 1998 as a change it could use at once, so the label may have been in use earlier."],
  ["meridia", "c", "A one-page item in Prescrire International from August 2002 has not been read. It counts only if it describes a patient of its own."],
] as const;
const COUNTS_AS: [StepKey, string, string][] = [
  ["a", "The earliest paper found about a study in which people took the drug.", "Recorded"],
  ["b", "The day the FDA first approved a product with the drug.", "Settled"],
  ["c", "The earliest paper, trial report or safety notice found whose authors tie the harm to the drug. A label does not count here.", "Contested"],
  ["d", "The day the FDA approved the first label that names the harm, or the day that label change was announced, whichever came first.", "Contested"],
  ["e", "The day it was made public that US sales of every product with the drug would stop.", "Reversed"],
  ["f", "The Federal Register notice that withdraws the approval.", "Reversed"],
  ["g", "The journal’s notice on a key paper.", "No change"],
];
const NAV = [["#fig-1", "Paths"], ["#table-1", "Dates"], ["#documents", "Documents"], ["#check", "Blind check"], ["#methods", "Methods"], ["#references", "References"]];

function Page() {
  const row = (id: string, k: StepKey) => { const d = byId(id)!, s = stepOf(d, k); return <>{d.brand}, {lower(s.name)}<Cite s={s} /></>; };
  return (
    <>
      <header className="running"><div><a className="brand" href="#top">Epistemic Receipts</a><nav aria-label="Sections">{NAV.map(([h, t]) => <a key={h} href={h}>{t}</a>)}</nav></div></header>
      <main id="top">
        <div className="head">
          <h1>Dated and sourced histories of {num(N)} drugs removed from the United States market</h1>
          <div>
            <p className="author">Robert Contofalsky<span>Department of Psychology, Rutgers University, New Brunswick, NJ, USA. <a href="https://orcid.org/0009-0005-4907-4144">ORCID 0009-0005-4907-4144</a></span></p>
            <p className="lead">This dataset follows {num(N)} drugs that the US Food and Drug Administration (FDA) approved and that were later removed from the market. For each drug it looks for the same seven steps, from the first published trial in people to the formal end of approval, and records the date, the document and the exact words that show each one. It does not decide what is true. It shows what was held, when, on what authority, and what changed.</p>
          </div>
          <dl className="facts">
            <div><dt>Status</dt><dd>Draft of 25 December 2026. Not peer reviewed, and no row signed off by a person yet.</dd></div>
            <div><dt>Steps</dt><dd>{COUNTS.steps} dated, {COUNTS.missing} not found</dd></div>
            <div><dt>Blind check</dt><dd>{CHECK.same} of {CHECK.compared} steps the same</dd></div>
            <div><dt>Rows</dt><dd><button type="button" onClick={csv}>Download (CSV)</button></dd></div>
          </dl>
        </div>

        <Figure n={1} title={`Recorded paths of ${num(N)} drugs removed from the US market.`} file="fig-1-paths" long draw={Paths}
          caption={<><b>a</b>, Each drug on the calendar, in the order of approval. <b>b</b>, The same paths counted from the day of approval, in the order of time on the market. <b>c</b>, Share of the {num(N)} drugs still on the market and still formally approved. Evidence and journal notices are marked above the bar, the first label warning below it. Time on the market is counted from the approval, because the launch is not one of the seven steps. A date known only to the month is drawn in the middle of that month.</>} />

        <section className="text">
          <h2>Paths of the {num(N)} drugs</h2>
          <div className="cols">
            <p>Figure 1 draws each drug as one bar. The bar begins with the approval, changes when sales stopped, and ends when a notice in the Federal Register withdrew the approval.</p>
            <p>In {ofAll(onSale.length)}, the first published evidence of the harm and the first label warning date from the time on the market. In {num(warnedFirst.length)} of them ({list(warnedFirst.map((d) => d.brand))}) the label warned before the earliest published evidence that was found. Rezulin’s first label, approved on 29 January 1997, already had a paragraph on liver injury<Cite s={stepOf(byId("rezulin")!, "d")} />.</p>
            <p>The median time from approval to removal was {median(DRUGS.map(onMarket)).toFixed(1)} years, and the median time from approval to its formal end was {median(DRUGS.map(onPaper)).toFixed(1)} years. The time between removal and the formal end ran from {gap(gaps[0])} for {gaps[0].brand} to {gap(gaps[N - 1])} for {gaps[N - 1].brand}.</p>
          </div>
        </section>

        <Dates />
        <OnePath />

        <section id="check" className="text">
          <h2>Blind check of the dates</h2>
          <div className="cols">
            <p>A second AI model was given only the rules and dated all {CHECK.compared} steps itself before it saw the table. It gave the same answer for {CHECK.same} of them: {CHECK.sameDates} dates, and {num(CHECK.neither)} steps that neither model could find (Fig. 3). The {num(CHECK.different)} dates that differed were 16 months and two days apart.</p>
            <p>In a third row the date was right, but the quoted words did not name the harm. All three rows were settled with the documents open (Table 3). An AI model did that too, so a person still has to confirm it.</p>
            <p>The rules were changed ten times while these {num(N)} drugs were filled in. Drugs that had no part in shaping them will be a fairer test.</p>
          </div>
        </section>
        <Figure n={3} title={`Blind check of ${CHECK.compared} steps.`} file="fig-3-blind-check" draw={Check}
          caption={<><b>a</b>, Date from the blind check minus the date in the table, for the {DATED_COUNT} steps that both dated. <b>b</b>, Result for each step of each drug.</>} />
        <Table n={3} title="Rows in dispute" className="disputes">
          <thead><tr><th scope="col">Row</th><th scope="col">Table</th><th scope="col">Blind check</th><th scope="col">Now</th><th scope="col">Reason</th></tr></thead>
          <tbody>{DISPUTES.map(([id, k, a, b, now, why]) => <tr key={id}><th scope="row">{row(id, k)}</th><td>{a}</td><td>{b}</td><td>{now}</td><td>{why}</td></tr>)}</tbody>
        </Table>
        <section className="text">
          <h2>Open points</h2>
          <ul className="cols points">{OPEN.map(([id, k, t]) => <li key={id + k}><b>{row(id, k)}.</b> {t}</li>)}</ul>
        </section>

        <section id="methods" className="text methods">
          <h2>Methods</h2>
          <div className="cols">
            <p><b>Drugs.</b> All {num(N)} are on the <a href="https://www.ecfr.gov/current/title-21/chapter-I/subchapter-C/part-216/subpart-B/section-216.24">FDA’s list</a> of drug products withdrawn or removed from the market for reasons of safety or effectiveness (21 CFR 216.24). The harm recorded for each drug is the one the FDA gave when it proposed the drug for that list.</p>
            <p><b>Proof.</b> The original or official document has to show the step. The document gives the date, and the quoted words are exact. “First” means the earliest document found. A step that could not be proved is listed as not found, and no date is guessed.</p>
            <p><b>Status.</b> Each step gives the drug a status: recorded, settled, contested or reversed (Table 4). A journal notice flags a paper and leaves the status of the drug as it is.</p>
            <p><b>Use of AI.</b> Claude Opus 5.6 searched for the documents and filled in the table. Claude Fable 5.2 carried out the blind check. This page and its figures were made with Claude. The sign-off columns are for people only.</p>
            <p><b>Limits.</b> Most papers were read only as abstracts. Both models come from the same company and can share a blind spot. The dataset covers the United States, and a drug can have left other markets earlier.</p>
            <p><b>Data.</b> The rows on this page can be <button type="button" onClick={csv}>downloaded as a CSV file</button>. The full table, with a second copy of each archived page, is not public yet. The same rows are also shown <a href="../epistemic-receipts-narrow/">in the design of the main site</a>.</p>
          </div>
          <Table n={4} title="The seven steps" className="steps">
            <thead><tr><th scope="col">Step</th><th scope="col">What counts</th><th scope="col">Status after it</th></tr></thead>
            <tbody>{COUNTS_AS.map(([k, t, s]) => <tr key={k}><th scope="row">{STEP_NAME[k]}</th><td>{t}</td><td>{s}</td></tr>)}</tbody>
          </Table>
        </section>

        <section id="references" className="text">
          <h2>References</h2>
          <ol className="refs">{REFS.map((r) => <li key={r.id} id={`ref-${r.n}`}>{r.text} <a href={r.url}>Open</a></li>)}</ol>
        </section>
      </main>
      <footer><p>Epistemic Receipts, 2026. A draft set out like a journal article. No journal has reviewed or published it.</p></footer>
    </>
  );
}

// A link to a reference or a figure has to work on the first load too, when the page is not drawn yet.
createRoot(document.getElementById("root")!).render(<Page />);
requestAnimationFrame(() => setTimeout(() => { const h = window.location.hash; if (h.length > 1 && !h.startsWith("#drug-")) document.getElementById(h.slice(1))?.scrollIntoView(); }, 60));
