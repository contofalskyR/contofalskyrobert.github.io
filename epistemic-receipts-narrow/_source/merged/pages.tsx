// The pages. The home page opens on the board; the rest holds what a paper needs: figures, tables, numbered references,
// the blind check and the methods. Every number in the text is counted from the rows.
import { useState, type ReactNode } from "react";
import { CHECK, GRID } from "../drugs/check";
import { ALL_STEPS, COMMUNITY_LABEL, COUNTS, DRUGS, STEP_NAME, byId, median, onMarket, onPaper, stepOf, type Axis, type Community, type Drug, type Step, type StepKey } from "../drugs/data";
import { Cite, REFS, refNo } from "../journal/refs";
import { Board } from "./board";
import { AFTER, BEFORE, Check, DATED_COUNT, Figure, Mini, Path, Shares, iso } from "./figures";
import { Flag, Status, Table, csv } from "./parts";
import { AXES, AXIS_WORD, KEYS, N, afterRemoval, at, contested, dayFirst, firstDoubt, lasted, lower, num, sayOne, uncontested, when } from "./path";

const Doc = ({ href, children }: { href: string; children: ReactNode }) => <a href={href}>{children}</a>;
const Csv = ({ children }: { children: ReactNode }) => <button type="button" onClick={csv}>{children}</button>;
const Receipt = ({ s, children }: { s: Step; children: ReactNode }) => <a href={`#receipt-${s.id}`}>{children}</a>;
/** One drug's row for one step, named and cited. */
const Row = ({ id, k }: { id: string; k: StepKey }) => { const d = byId(id)!, s = stepOf(d, k); return <><Receipt s={s}>{d.brand}, {lower(s.name)}</Receipt><Cite s={s} /></>; };
const sold = (d: Drug) => lasted(stepOf(d, "b").date, stepOf(d, "e").date), left = (d: Drug) => lasted(stepOf(d, "e").date, stepOf(d, "f").date);

/** A list of drugs to choose from: names while they fit on a line, a menu after that. */
const Choose = ({ id }: { id: string }) => (
  <nav className="choose" aria-label="Drugs">
    {N <= 8 ? DRUGS.map((d) => <a key={d.id} href={`#drug-${d.id}`} aria-current={d.id === id ? "true" : undefined}>{d.brand}</a>)
      : <label>Drug <select value={id} onChange={(e) => { window.location.hash = `drug-${e.target.value}`; }}>{[...DRUGS].sort((a, b) => a.brand.localeCompare(b.brand)).map((d) => <option key={d.id} value={d.id}>{d.brand} ({d.name})</option>)}</select></label>}
  </nav>
);

// ── Home ──
/** The two receipts at the ends of the time in which a drug was contested and still sold. */
function Doubt() {
  const rows = [...DRUGS].sort((a, b) => contested(b) - contested(a)), max = contested(rows[0]), total = rows.reduce((n, d) => n + contested(d), 0);
  const said = (s: Step, side: string) => <a className={`said ${side}`} href={`#receipt-${s.id}`}><q>{s.quote}</q><span>{when(s.date)}, {lower(s.kind)}</span></a>;
  return (
    <section id="doubt">
      <h2>From the first doubt to removal</h2>
      <p className="intro">The words that first put each approval in question, and the words that ended the sales. In between, the {num(N)} drugs were on sale for {Math.round(total)} years in all.</p>
      <ol className="spans">
        {rows.map((d) => { const from = firstDoubt(d), to = stepOf(d, "e"); return (
          <li key={d.id}>
            <a className="who" href={`#drug-${d.id}`}><b>{d.brand}</b><span>{d.harm}</span></a>
            {said(from, "from")}
            <p className="gap"><b>{lasted(from.date, to.date)}</b><span aria-hidden="true"><i style={{ width: `${(contested(d) / max) * 100}%` }} /></span></p>
            {said(to, "to")}
          </li>
        ); })}
      </ol>
    </section>
  );
}

type Order = "approval" | "calm" | "market" | "after";
const ORDERS: [Order, string, (a: Drug, b: Drug) => number][] = [
  ["approval", "Date of approval", (a, b) => at(stepOf(a, "b").date) - at(stepOf(b, "b").date)],
  ["calm", "Time uncontested", (a, b) => uncontested(b) - uncontested(a)],
  ["market", "Time on the market", (a, b) => onMarket(b) - onMarket(a)],
  ["after", "Time approved after removal", (a, b) => afterRemoval(b) - afterRemoval(a)],
];
function Claims() {
  const [order, setOrder] = useState<Order>("approval"), sort = ORDERS.find(([k]) => k === order)![2];
  return (
    <section id="drugs">
      <h2>The {num(N)} claims</h2>
      <p className="intro">Each drug is one claim with a path of its own. The four lanes are the evidence, the label, the market and the approval, from {-BEFORE} years before the approval to {AFTER} years after it.</p>
      <div className="sort" role="group" aria-label="Sort the drugs"><span>Sort by</span>{ORDERS.map(([k, t]) => <button key={k} type="button" aria-pressed={k === order} onClick={() => setOrder(k)}>{t}</button>)}</div>
      <div className="claims">
        {[...DRUGS].sort(sort).map((d) => (
          <a key={d.id} className="claim" href={`#drug-${d.id}`}>
            <span className="claim-top"><b>{d.brand}</b><span>{d.steps[0].date.slice(0, 4)} to {d.steps[d.steps.length - 1].date.slice(0, 4)}</span></span>
            <span className="claim-text">{dayFirst(d.claim)}</span>
            <Mini d={d} />
            <span className="claim-foot"><span>{d.steps.length} receipts</span><span>Open the path</span></span>
          </a>
        ))}
        <div className="claim next"><span className="claim-top"><b>Coming next</b></span><span className="claim-text">The rest of the FDA’s list. The same seven steps for every whole drug that was pulled for safety or effectiveness.</span></div>
      </div>
    </section>
  );
}

function Dates() {
  return (
    <section id="dates">
      <Table n={1} title="Dates of the seven steps" className="dates" note="A date opens its receipt, and the small number is the document in the reference list. A date given as a month is as exact as its document.">
        <thead><tr><th scope="col">Drug</th>{KEYS.map((k) => <th key={k} scope="col">{STEP_NAME[k]}</th>)}</tr></thead>
        <tbody>
          {DRUGS.map((d) => (
            <tr key={d.id}>
              <th scope="row"><a href={`#drug-${d.id}`}>{d.brand}</a><span>{d.name}</span></th>
              {KEYS.map((k) => { const s = d.steps.filter((x) => x.key === k); return <td key={k}>{s.length ? s.map((x) => <span key={x.id} className="when"><Receipt s={x}>{when(x.date, true)}</Receipt><Cite s={x} /></span>) : <span className="none">Not found</span>}</td>; })}
            </tr>
          ))}
        </tbody>
      </Table>
    </section>
  );
}

export function Home({ day }: { day: string }) {
  const mid = (f: (d: Drug) => number) => `${median(DRUGS.map(f)).toFixed(1)} years`, gaps = [...DRUGS].sort((a, b) => afterRemoval(a) - afterRemoval(b));
  return (
    <>
      <div className="hero">
        <p className="eyebrow">A research observatory · {N} drugs</p>
        <h1>How long does “approved” stay approved?</h1>
        <p className="lead">A list stores the status of a drug as a state: withdrawn. Epistemic Receipts stores it as a path, so any day can be read: what the evidence, the label, the market and the approval each said, with the document behind it.</p>
      </div>
      <Board key={day} day={day} />

      <section className="beside">
        <div>
          <h2>How long each status lasted</h2>
          <p>Half of the drugs were contested {mid(uncontested)} after their approval, in print or on the label. They stayed on sale for a median of {mid(onMarket)}.</p>
          <p>The approval outlived the drug every time. It took a median of {mid(onPaper)} to end, and the wait after the removal ran from {left(gaps[0])} for {gaps[0].brand} to {left(gaps[N - 1])} for {gaps[N - 1].brand}.</p>
        </div>
        <Figure n={2} title={`Status of the ${num(N)} drugs over time.`} file="fig-2-status" from={540} draw={Shares}
          caption={<>Share of the drugs in each status, by years since the approval. The dots mark the medians. Contested means that evidence of the harm had been published or that the label named it, and pulled means off the market and still approved.</>} />
      </section>

      <Doubt />
      <Claims />
      <Dates />

      <section className="corpus">
        <h2>The record</h2>
        <p className="counts">{[[N, "drugs"], [COUNTS.steps, "dated steps"], [REFS.length, "documents"], [COUNTS.missing, "steps not found"]].map(([n, t]) => <span key={t}><b>{n}</b> {t}</span>)}<span><b>{CHECK.same} of {CHECK.compared}</b> the same in a <a href="#research-report">blind check</a></span></p>
        <p className="author">Robert Contofalsky<span>Department of Psychology, Rutgers University, New Brunswick, NJ, USA. <a href="https://orcid.org/0009-0005-4907-4144">ORCID 0009-0005-4907-4144</a></span></p>
        <p className="acts"><Csv>Download the rows (CSV)</Csv><a href="#methods">Read the methods</a></p>
      </section>
    </>
  );
}

// ── One drug ──
const STORY: Record<string, string> = {
  vioxx: "A trial had reported more heart attacks in November 2000, and the label changed in April 2002. The approval itself stayed on the books until September 2022.",
  baycol: "The label had tied it to a breakdown of muscle in January 1999, before the first paper that was found. The approval stayed on the books for sixteen more years.",
  rezulin: "Its first label already had a paragraph on liver injury, and in October 1997 the company told doctors of 35 cases.",
  meridia: "A letter in November 2007 had reported a heart attack in a 24-year-old woman who took it. The approval formally ended 74 days after the removal.",
  seldane: "Doctors had been warned in August 1990 about taking it with ketoconazole, and a case was published that December. The approval ended seven months after the removal.",
};
export function DrugPage({ id }: { id: string }) {
  const d = byId(id), [day, setDay] = useState<number | null>(null);
  if (!d) return <NotFound />;
  const i = DRUGS.indexOf(d), prev = DRUGS[i - 1], next = DRUGS[i + 1], b = stepOf(d, "b"), doubt = firstDoubt(d), e = stepOf(d, "e"), f = stepOf(d, "f"), yr = (s: Step) => s.date.slice(0, 4);
  const box = (axis: Axis, title: string, from: Step, to: Step, none = "") => <div className={`span ${axis.toLowerCase()}`}><dt>{title}</dt><dd>{none || lasted(from.date, to.date)}</dd><dd>{none ? "in doubt from the first day" : `${yr(from)} to ${yr(to)}`}</dd></div>;
  return (
    <>
      <Choose id={d.id} />
      <div className="head drug-head">
        <h1>{d.brand} <span>{d.name}</span></h1>
        <div>
          <p className="lead">{dayFirst(d.claim)}</p>
          {STORY[d.id] && <p className="more">{STORY[d.id]}</p>}
        </div>
        <dl className="facts">
          <div><dt>Used for</dt><dd>{d.use}</dd></div>
          <div><dt>Harm</dt><dd>{d.harm}</dd></div>
          <div><dt>Maker</dt><dd>{d.maker}</dd></div>
          <div><dt>Application</dt><dd>{d.nda}</dd></div>
        </dl>
      </div>
      <dl className="three">
        {box("SETTLED", "Uncontested", b, doubt, uncontested(d) > 0 ? "" : "Never")}
        {box("CONTESTED", "Contested, still on sale", doubt, e)}
        {box("REVERSED", "Pulled, still approved", e, f)}
      </dl>
      <p className="readout" aria-hidden="true">{day === null ? "Move along the lanes to read any day." : <><b>{when(iso(day))}</b> {sayOne(d, day)}</>}</p>
      <Figure n={3} title={`The path of ${d.brand}.`} file={`fig-3-${d.id}`} long draw={Path(d, day, setDay)}
        caption={<>Four lanes: what the published evidence, the label, the market and the approval said, from when to when. Every receipt has a column, joined to its place in its lane. The last line of a column says who moved: the expert literature, an institution or the market.</>} />
      <Table n={2} title={`Words and documents for ${d.brand}`} className="words">
        <thead><tr><th scope="col">Step</th><th scope="col">Date</th><th scope="col">Status after it</th><th scope="col">Words that show it</th><th scope="col">Document</th></tr></thead>
        <tbody>
          {d.steps.map((s) => (
            <tr key={s.id}>
              <th scope="row"><Receipt s={s}>{s.name}</Receipt></th><td className="when">{when(s.date, true)}</td><td>{s.key === "g" ? "No change" : <Status axis={s.toAxis} />}</td><td><q>{s.quote}</q></td>
              <td><Doc href={s.url}>{s.kind}</Doc><Cite s={s} />{s.note && <span className="note">{dayFirst(s.note)}</span>}</td>
            </tr>
          ))}
          {d.missing.map((m) => <tr key={m.name}><th scope="row">{m.name}</th><td className="none">Not found</td><td colSpan={3} className="none">{m.note}</td></tr>)}
        </tbody>
      </Table>
      <nav className="turn" aria-label="Next and previous drug"><span>{prev && <a href={`#drug-${prev.id}`}>Previous: {prev.brand}</a>}</span><span>{next && <a href={`#drug-${next.id}`}>Next: {next.brand}</a>}</span></nav>
    </>
  );
}

// ── One receipt ──
const COUNTS_AS: Record<StepKey, [string, Axis | null, Community]> = {
  a: ["The earliest paper found about a study in which people took the drug. A paper about a lab method does not count.", "RECORDED", "EXPERT_LITERATURE"],
  b: ["The day the FDA first approved a product with the drug.", "SETTLED", "INSTITUTIONAL"],
  c: ["The earliest paper, trial report or safety notice found whose authors tie the harm to the drug. A label does not count here, nor does a petition or an alert that only counts reports sent to a regulator.", "CONTESTED", "EXPERT_LITERATURE"],
  d: ["The day the FDA approved the first label that names the harm, or the day the FDA or the company announced that label change, whichever came first.", "CONTESTED", "INSTITUTIONAL"],
  e: ["The day the company or the FDA made public that US sales of every product with the drug would stop.", "REVERSED", "MARKET"],
  f: ["The Federal Register notice that withdraws the approval.", "REVERSED", "INSTITUTIONAL"],
  g: ["The journal’s notice on a key paper. It flags the paper and leaves the status of the drug as it is.", null, "EXPERT_LITERATURE"],
};
function BlindCheck({ s }: { s: Step }) {
  const c = GRID.flatMap((r) => r.cells).find((x) => x.id === s.id);
  if (!c) return <>Not compared. The check gave one date for each kind of step.</>;
  if (c.same) return <>The same date.</>;
  return <>It gave {when(c.blind)}. {s.date === c.blind ? `The table had ${when(c.table)} and was corrected.` : "The date in the table was kept."} <a href="#table-3">See why</a></>;
}
export function ReceiptPage({ id }: { id: string }) {
  const hit = ALL_STEPS.find((x) => x.s.id === id);
  if (!hit) return <NotFound />;
  const { d, s } = hit, i = d.steps.indexOf(s), prev = d.steps[i - 1], next = d.steps[i + 1], ref = REFS[refNo(s) - 1];
  return (
    <div className="receipt">
      <article>
        <div className="slip">
        <p className="where"><span>Epistemic Receipt</span><span><a href={`#drug-${d.id}`}>{d.brand}</a>, {i + 1} of {d.steps.length}</span></p>
        <h1>{s.name}</h1>
        <p className="stamp"><b>{when(s.date)}</b>{s.key === "g" ? <span>The status of the drug stays as it was</span> : s.fromAxis && s.fromAxis !== s.toAxis ? <span>from <Status axis={s.fromAxis}>{AXIS_WORD[s.fromAxis].toLowerCase()}</Status> to <Status axis={s.toAxis}>{AXIS_WORD[s.toAxis].toLowerCase()}</Status></span> : <span><Status axis={s.toAxis} />{s.fromAxis && ", as before"}</span>}</p>
        <p className="lead">{dayFirst(s.reason)}</p>
        <dl>
          <div><dt>Exact words</dt><dd><q>{s.quote}</q></dd></div>
          <div><dt>Document</dt><dd>{ref.text} <span className="links"><Doc href={s.url}>Open the document</Doc> <a href={`#ref-${ref.n}`}>Reference {ref.n}</a></span></dd></div>
          {s.note && <div><dt>Notes</dt><dd>{dayFirst(s.note)}</dd></div>}
          <div><dt>What counts</dt><dd>{COUNTS_AS[s.key][0]}</dd></div>
          <div><dt>Who moved</dt><dd>{COMMUNITY_LABEL[s.community]}</dd></div>
          <div><dt>Blind check</dt><dd><BlindCheck s={s} /></dd></div>
          <div><dt>Signed off by</dt><dd>No one yet</dd></div>
        </dl>
        </div>
        <nav className="turn" aria-label="Next and previous receipt"><span>{prev && <Receipt s={prev}>Previous: {lower(prev.name)}</Receipt>}</span><span>{next && <Receipt s={next}>Next: {lower(next.name)}</Receipt>}</span></nav>
      </article>
      <aside className="side" aria-label={`All receipts for ${d.brand}`}>
        <Mini d={d} step={s} />
        <ol>{d.steps.map((x) => <li key={x.id}><a href={`#receipt-${x.id}`} aria-current={x.id === s.id ? "true" : undefined}><span>{when(x.date, true)}</span>{x.name}</a></li>)}</ol>
      </aside>
    </div>
  );
}

// ── Search ──
const TRY = ["heart attack", "liver", "ketoconazole", "Federal Register", "expression of concern"];
function Hit({ text, q }: { text: string; q: string }) {
  if (q.length < 2) return <>{text}</>;
  return <>{text.split(new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi")).map((p, i) => (p.toLowerCase() === q.toLowerCase() ? <mark key={i}>{p}</mark> : p))}</>;
}
export function Search() {
  const [text, setText] = useState(""), [axis, setAxis] = useState<Axis | null>(null), q = text.trim(), t = q.toLowerCase();
  const has = (...v: string[]) => t.length < 2 || v.map(dayFirst).join(" ").toLowerCase().includes(t);
  const drugs = t.length < 2 ? [] : DRUGS.filter((d) => has(d.brand, d.name, d.maker, d.use, d.harm, d.nda));
  const found = ALL_STEPS.filter(({ d, s }) => (!axis || (s.key !== "g" && s.toAxis === axis)) && has(`${d.brand}, ${s.name}`, d.name, s.reason, s.quote, s.title, s.kind, s.note, when(s.date)));
  const on = t.length >= 2 || axis !== null, shown = on || N <= 8 ? found : [];
  return (
    <>
      <h1>Search the receipts</h1>
      <div className="find">
        <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="A drug, a harm or any other word" aria-label="Search the receipts" />
        <div className="sort" role="group" aria-label="Show one status"><span>Status</span><button type="button" aria-pressed={!axis} onClick={() => setAxis(null)}>All</button>{AXES.map((a) => <button key={a} type="button" aria-pressed={axis === a} onClick={() => setAxis(axis === a ? null : a)}><Status axis={a} /></button>)}</div>
        {!on && <div className="sort"><span>Try</span>{TRY.map((v) => <button key={v} type="button" onClick={() => setText(v)}>{v}</button>)}</div>}
      </div>
      <p className="count" role="status">{on ? `${drugs.length ? `${drugs.length} ${drugs.length === 1 ? "drug" : "drugs"} and ` : ""}${found.length} of ${COUNTS.steps} receipts` : `All ${COUNTS.steps} receipts`}</p>
      {drugs.length > 0 && <ul className="drug-hits">{drugs.map((d) => <li key={d.id}><a href={`#drug-${d.id}`}><b><Hit text={d.brand} q={q} /></b> <Hit text={d.name} q={q} /></a> <span className="soft"><Hit text={`${d.maker}. For ${lower(d.use)}. Harm on the FDA’s list: ${lower(d.harm)}. ${d.nda}.`} q={q} /></span></li>)}</ul>}
      {found.length + drugs.length === 0 && <p className="none">Nothing found{q && <> for “{q}”</>}. Only {num(N)} drugs are in here so far.</p>}
      <ul className="hits">
        {shown.map(({ d, s }) => (
          <li key={s.id}><a href={`#receipt-${s.id}`}>
            <span className="hit-top">{s.key === "g" ? <Flag><b><Hit text={`${d.brand}, ${lower(s.name)}`} q={q} /></b></Flag> : <Status axis={s.toAxis}><b><Hit text={`${d.brand}, ${lower(s.name)}`} q={q} /></b></Status>}<span>{when(s.date)}</span></span>
            <span><Hit text={dayFirst(s.reason)} q={q} /></span>
            {s.quote && <q><Hit text={s.quote} q={q} /></q>}
            <span className="soft"><Hit text={s.title} q={q} /> ({lower(s.kind)})</span>
          </a></li>
        ))}
      </ul>
    </>
  );
}

// ── Research Report ──
const DISPUTES = [
  ["rezulin", "d", "31 January 1997", "29 January 1997", "29 January 1997", "The maker filed the printed label on 31 January. The FDA’s reviewer compared it with the label approved two days earlier and listed no change to the liver paragraph."],
  ["vioxx", "d", "11 April 2002", "11 April 2002", "Same date, new quote", "The first quote said who needs caution. The 2002 label says that serious cardiovascular events were more common on Vioxx than on naproxen."],
  ["baycol", "a", "March 1995", "November 1993", "March 1995", "The 1993 paper is about a way to measure the drug in blood, so it was not counted as a trial."],
] as const;
const FLAGGED = [
  ["seldane", "c", "In 1992 the FDA wrote of a company letter to doctors in August 1990, four months before the first paper in the table. No copy of the letter has been found."],
  ["seldane", "d", "The month comes from that 1992 release. The 1990 label has not been seen. The first warning that can be read in full is the boxed one of 7 July 1992."],
  ["baycol", "d", "The date is the day the FDA approved the new label. The maker had filed it in July 1998 as a change it could use at once, so the label may have been in use earlier."],
  ["meridia", "c", "A one-page item in Prescrire International from August 2002 has not been read. It counts only if it describes a patient of its own."],
] as const;
const CHANGED: [string, string][] = [
  ["First trial.", "The paper has to be about a study in which people took the drug."],
  ["First evidence.", "The authors have to tie the harm to the drug. An event in a results table is not enough, and neither is an internal FDA review."],
  ["First warning.", "It is dated by the approval of the label or by the public notice of the change, whichever came first. The day a company filed it goes in the notes."],
  ["Quotes.", "For the harm and the warning, the quoted words have to name the harm. Three more quotes were replaced for this, two for Meridia and one for Seldane."],
  ["Removal.", "It is dated by the first notice that covers every US product with the drug, generics included."],
  ["Documents nobody can open.", "An earlier report that is known but cannot be opened is named in the notes. It does not get a date."],
];
export function Report() {
  return (
    <>
      <div className="head plain">
        <h1>The blind check of the first five drugs</h1>
        <p className="byline">Research Report, 25 December 2026</p>
        <p className="lead">One AI model, Claude Opus 5.6, found the documents and filled in the table. A second one, Claude Fable 5.2, was given only the rules and dated all {CHECK.compared} steps itself before it saw the table. It gave the same answer for {CHECK.same} of them.</p>
      </div>
      <Figure n={4} title={`Blind check of ${CHECK.compared} steps.`} file="fig-4-blind-check" draw={Check}
        caption={<><b>a</b>, Date from the blind check minus the date in the table, for the {DATED_COUNT} steps that both dated. <b>b</b>, Result for each step of each drug.</>} />
      <section className="text">
        <h2>Where the two differed</h2>
        <div className="cols">
          <p>The {CHECK.same} matching answers are {CHECK.sameDates} dates and {num(CHECK.neither)} steps that neither model could find. Two dates differed, one by 16 months and one by two days.</p>
          <p>In a third row the date was right, but the quoted words did not name the harm. All three rows were decided with the documents open. An AI model did that too, so a person still has to confirm it.</p>
        </div>
      </section>
      <Table n={3} title="Rows in dispute" className="disputes">
        <thead><tr><th scope="col">Row</th><th scope="col">Table</th><th scope="col">Blind check</th><th scope="col">Now</th><th scope="col">Reason</th></tr></thead>
        <tbody>{DISPUTES.map(([id, k, a, b, now, why]) => <tr key={id}><th scope="row"><Row id={id} k={k} /></th><td>{a}</td><td>{b}</td><td>{now}</td><td>{why}</td></tr>)}</tbody>
      </Table>
      <section className="text">
        <h2>What a person should look at</h2>
        <p className="intro">These dates agreed, but the check flagged them because something about the proof is thin.</p>
        <ul className="cols points">{FLAGGED.map(([id, k, t]) => <li key={id + k}><b><Row id={id} k={k} />.</b> {t}</li>)}</ul>
        <p className="intro after">A fifth row is no longer open. Only the title of the Baycol case report had been read. The journal’s page has been opened since, it describes the patient, and <Receipt s={stepOf(byId("baycol")!, "c")}>the receipt</Receipt> now quotes it.</p>
      </section>
      <section className="text">
        <h2>What changed in the rules</h2>
        <p className="intro">The check listed 13 places where a rule was unclear, read in two ways or applied unevenly. These are the main ones, as they stand now.</p>
        <ul className="cols points">{CHANGED.map(([b, t]) => <li key={b}><b>{b}</b> {t}</li>)}</ul>
      </section>
      <section className="text">
        <h2>What this check cannot show</h2>
        <div className="cols">
          <p>Both models come from the same company, so they can share a blind spot. Most papers were read only as abstracts.</p>
          <p>The rules were changed ten times while these five drugs were filled in, which made agreement on them easier. Drugs that had no part in shaping the rules will be a fairer test.</p>
        </div>
      </section>
    </>
  );
}

// ── Methods ──
export function Methods() {
  return (
    <>
      <div className="head plain">
        <h1>Methods</h1>
        <p className="lead">Every drug goes through the same seven steps, from its first published trial in people to the formal end of its approval. The record does not decide what is true. It shows what was held, when, on what authority, and what changed.</p>
      </div>
      <Table n={4} title="The seven steps" className="steps">
        <thead><tr><th scope="col">Step</th><th scope="col">What counts</th><th scope="col">Who moves</th><th scope="col">Status after it</th></tr></thead>
        <tbody>{KEYS.map((k) => { const [t, a, c] = COUNTS_AS[k]; return <tr key={k}><th scope="row">{STEP_NAME[k]}</th><td>{t}</td><td>{COMMUNITY_LABEL[c]}</td><td>{a ? <Status axis={a} /> : "No change"}</td></tr>; })}</tbody>
      </Table>
      <section className="text">
        <div className="cols three small">
          <p><b>Drugs.</b> All {num(N)} are on the <a href="https://www.ecfr.gov/current/title-21/chapter-I/subchapter-C/part-216/subpart-B/section-216.24">FDA’s list</a> of drug products withdrawn or removed from the market for reasons of safety or effectiveness (21 CFR 216.24). The harm recorded for each drug is the one the FDA gave when it proposed the drug for that list.</p>
          <p><b>Proof.</b> The original or official document has to show the step. The document gives the date, and the quoted words are exact. “First” means the earliest document found. A step that could not be proved is listed as not found, and no date is guessed.</p>
          <p><b>State and path.</b> A state says what holds now. A path says what was held on each day, by whom, and which document changed it. The seven steps change four things: the published evidence, the label, the market and the approval. Each keeps its answer until a step changes it, so the days between two steps have an answer too.</p>
          <p><b>Use of AI.</b> Claude Opus 5.6 searched for the documents and filled in the table. Claude Fable 5.2 carried out the <a href="#research-report">blind check</a>. These pages and figures were made with Claude. Only a person can sign off a row.</p>
          <p><b>Limits.</b> Most papers were read only as abstracts. Both models come from the same company and can share a blind spot. The dataset covers the United States, and a drug can have left other markets earlier.</p>
          <p><b>Data.</b> <Csv>Download the rows</Csv> as a CSV file. The full table, with a second copy of each archived page, is not public yet.</p>
        </div>
      </section>
      <section className="text">
        <h2>Earlier work it builds on</h2>
        <ul className="points plain-list">
          <li><a href="https://doi.org/10.1001/jama.287.17.2215">Lasser and colleagues, 2002</a>, on warnings and withdrawals in the United States</li>
          <li><a href="https://www.ncbi.nlm.nih.gov/pmc/articles/PMC4085091/">Lexchin, 2014</a>, on withdrawals in Canada</li>
          <li><a href="https://doi.org/10.1186/s12916-016-0553-2">Onakpoya and colleagues, 2016</a>, on withdrawals worldwide</li>
        </ul>
      </section>
    </>
  );
}

// ── References ──
export function References({ at: here }: { at: string | null }) {
  return (
    <>
      <div className="head plain"><h1>References</h1><p className="lead">One document for each of the {COUNTS.steps} dated steps, numbered in the order of the drugs and their steps.</p></div>
      {DRUGS.map((d) => (
        <section key={d.id} className="ref-group">
          <h2><a href={`#drug-${d.id}`}>{d.brand}</a></h2>
          <ol className="refs" start={refNo(d.steps[0])}>{d.steps.map((s) => { const r = REFS[refNo(s) - 1]; return <li key={r.id} id={`ref-${r.n}`} value={r.n} className={here === `ref-${r.n}` ? "here" : ""}><span className="n">{r.n}.</span> {r.text} <span className="links"><Doc href={r.url}>Open</Doc> <a href={`#receipt-${r.id}`}>Receipt</a></span></li>; })}</ol>
        </section>
      ))}
    </>
  );
}

export const NotFound = () => <div className="head plain"><h1>Nothing here under that name</h1><p className="lead"><a href="#drugs">See all drugs</a></p></div>;
