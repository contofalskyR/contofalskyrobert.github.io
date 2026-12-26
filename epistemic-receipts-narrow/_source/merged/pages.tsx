// The pages. The home page opens on the board; the rest holds what a paper needs: figures, tables, numbered references,
// the blind check and the methods. Every number in the text is counted from the rows.
import { useState, type ReactNode } from "react";
import { Board } from "./board";
import { CELLS, CHECK, GROUPS, count, outcome, share, type Cell, type Outcome } from "./check";
import { ALL_STEPS, COMMUNITY_LABEL, COUNTS, DRUGS, LEFT, STEP_NAME, byId, stepOf, type Axis, type Community, type Drug, type Step, type StepKey } from "./data";
import { Check, Figure, Path, STAGES, Stages, mid } from "./figures";
import { Mini } from "./lanes";
import { Flag, Linked, Status, Table, csv, dated } from "./parts";
import { AXES, AXIS_WORD, KEYS, N, at, dayFirst, firstDoubt, iso, lasted, lower, marks, num, sayOne, situation, wait, when } from "./path";
import { Cite, REFS, refNo } from "./refs";

const Doc = ({ href, children }: { href: string; children: ReactNode }) => <a href={href}>{children}</a>;
const Csv = ({ children }: { children: ReactNode }) => <button type="button" onClick={csv}>{children}</button>;
const Receipt = ({ s, children }: { s: Step; children: ReactNode }) => <a href={`#receipt-${s.id}`}>{children}</a>;
const SHORT: Record<StepKey, string> = { a: "first trial", b: "FDA approval", c: "first evidence", d: "first label warning", e: "removal", f: "end of approval", g: "journal notice" };
/** One drug's row for one step, named and cited. */
const Row = ({ d, k }: { d: Drug; k: StepKey }) => { const s = stepOf(d, k); return s ? <><Receipt s={s}>{d.brand}, {SHORT[k]}</Receipt><Cite s={s} /></> : <a href={`#drug-${d.id}`}>{d.brand}, {SHORT[k]}</a>; };
const LIST = "https://www.ecfr.gov/current/title-21/chapter-I/subchapter-C/part-216/subpart-B/section-216.24";

/** The menu of the drugs on top of a drug's page. */
const Choose = ({ id }: { id: string }) => (
  <nav className="choose" aria-label="Drugs">
    <label>Drug <select value={id} onChange={(e) => { window.location.hash = `drug-${e.target.value}`; }}>{[...DRUGS].sort((a, b) => a.brand.localeCompare(b.brand)).map((d) => <option key={d.id} value={d.id}>{d.brand} ({d.name})</option>)}</select></label>
    <a href="#drugs">All {N} drugs</a>
  </nav>
);

// ── Home ──
/** The two receipts at the ends of the time from the first doubt to the removal. */
function Doubt() {
  const [all, setAll] = useState(false);
  const rows = DRUGS.flatMap((d) => { const from = firstDoubt(d), to = stepOf(d, "e")!; return from && at(to.date) > at(from.date) + 1e-6 ? [{ d, from, to, y: at(to.date) - at(from.date), exact: !from.latest && !to.latest }] : []; }).sort((a, b) => Number(b.exact) - Number(a.exact) || b.y - a.y);
  const max = Math.max(...rows.map((r) => r.y)), said = (s: Step, side: string) => <a className={`said ${side}`} href={`#receipt-${s.id}`}><q>{s.quote}</q><span>{dated(s)}, {lower(s.kind)}</span></a>;
  return (
    <section id="doubt">
      <h2>From the first doubt to removal</h2>
      <p className="intro">The words that first put each drug in question, and the words that ended its sale. {all ? "Where nobody announced the end, the time is an upper limit." : "These are the five longest waits with exact dates."}</p>
      <ol className="spans">
        {(all ? rows : rows.slice(0, 5)).map(({ d, from, to, y, exact }) => (
          <li key={d.id}>
            <a className="who" href={`#drug-${d.id}`}><b>{d.brand}</b><span>{d.harm}</span></a>
            {said(from, "from")}
            <p className="gap"><b>{!exact && <small>at most </small>}{lasted(from.date, to.date)}</b><span aria-hidden="true"><i style={{ width: `${Math.max(1, (y / max) * 100)}%` }} /></span></p>
            {said(to, "to")}
          </li>
        ))}
      </ol>
      <p className="acts more-rows"><button type="button" onClick={() => setAll(!all)}>{all ? "Show only the five longest" : `Show all ${rows.length} drugs`}</button></p>
    </section>
  );
}

export function Home({ day }: { day: string }) {
  const paper = STAGES.find((s) => s.key === "paper")!.v, long = [...paper].sort((a, b) => b.v - a.v)[0], before = DRUGS.filter((d) => { const b = stepOf(d, "b")!, c = stepOf(d, "c"); return c && !b.latest && at(c.date) < at(b.date) - 1e-6; }).length, silent = DRUGS.filter((d) => !stepOf(d, "d")).length;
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
          <h2>How long each stage lasted</h2>
          <p>The approval outlived the drug. After the sale had ended it stayed on the books for a median of {mid("paper").toFixed(1)} years, and for more than ten years in {paper.filter((p) => p.v > 10).length} of {paper.length} drugs. The longest wait was {Math.round(long.v)} years, for <a href={`#drug-${long.d.id}`}>{long.d.brand}</a>.</p>
          <p>The first published evidence of harm came a median of {mid("sale").toFixed(1)} years before the end of the sale. For {num(before)} drugs it was in print before the FDA approved them.</p>
          <p>For {silent} of the {N} drugs no label with a warning was found.</p>
        </div>
        <Figure n={2} title="Time between the steps." file="fig-2-stages" from={540} draw={Stages}
          caption={<>Each dot is a drug, and the line is the median. Left of zero, the second step came first. Only steps with an exact date are counted. A date known to the month or the year stands in the middle of it.</>} />
      </section>

      <Doubt />

      <section className="corpus">
        <h2>The record</h2>
        <p className="counts">{[[N, "drugs"], [COUNTS.steps, "dated steps"], [COUNTS.documents, "documents"], [COUNTS.missing, "steps not found"]].map(([n, t]) => <span key={t}><b>{n}</b> {t}</span>)}<span><b>{CHECK.same} of {CHECK.rest}</b> the same in a <a href="#research-report">blind check</a></span></p>
        <p className="author">Robert Contofalsky<span>Department of Psychology, Rutgers University, New Brunswick, NJ, USA. <a href="https://orcid.org/0009-0005-4907-4144">ORCID 0009-0005-4907-4144</a></span></p>
        <p className="acts"><a className="main-act" href="#drugs">See all {N} drugs</a><a href="#dates">See all dates</a><Csv>Download the rows (CSV)</Csv></p>
      </section>
    </>
  );
}

// ── All drugs and all dates ──
type Order = "removal" | "approval" | "after" | "name";
const after = (d: Drug) => { const w = wait(d, "e", "f"); return w && w.exact ? w.y : -1; };
const ORDERS: [Order, string, (a: Drug, b: Drug) => number][] = [
  ["name", "A to Z", (a, b) => a.brand.localeCompare(b.brand)],
  ["removal", "Last to leave the market", (a, b) => marks(b).e - marks(a).e || a.brand.localeCompare(b.brand)],
  ["approval", "Last to be approved", (a, b) => marks(b).b - marks(a).b || a.brand.localeCompare(b.brand)],
  ["after", "Longest approved after removal", (a, b) => after(b) - after(a)],
];
const fits = (d: Drug, q: string) => !q || [d.brand, d.g, d.name, d.maker, d.use, d.harm, d.nda, d.entry].join(" ").toLowerCase().includes(q.toLowerCase());
/** A filter and an order for a page that lists every drug. */
function useList(first: Order) {
  const [order, setOrder] = useState<Order>(first), [q, setQ] = useState(""), rows = DRUGS.filter((d) => fits(d, q.trim())).sort(ORDERS.find(([k]) => k === order)![2]);
  const bar = (
    <div className="find listing">
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by drug, maker, use or harm" aria-label="Filter the drugs" />
      <div className="sort" role="group" aria-label="Sort the drugs"><span>Sort by</span>{ORDERS.map(([k, t]) => <button key={k} type="button" aria-pressed={k === order} onClick={() => setOrder(k)}>{t}</button>)}</div>
      <p className="count" role="status">{rows.length === N ? `All ${N} drugs` : `${rows.length} of ${N} drugs`}</p>
    </div>
  );
  return { rows, bar };
}

export function Drugs() {
  const { rows, bar } = useList("removal");
  return (
    <>
      <div className="head plain"><h1>The {N} claims</h1><p className="lead">Each drug is one claim with a path of its own. Its four lanes are the evidence, the label, the market and the approval, on the time scale of the board.</p></div>
      {bar}
      <div className="claims">
        {rows.map((d) => (
          <a key={d.id} className="claim" href={`#drug-${d.id}`}>
            <span className="claim-top"><b>{d.brand}</b><span>{d.steps[0].date.slice(0, 4)} to {d.steps[d.steps.length - 1].date.slice(0, 4)}</span></span>
            <span className="claim-text">{dayFirst(d.claim)}</span>
            <Mini d={d} />
            <span className="claim-foot"><span>{d.steps.length} receipts</span><span>Open the path</span></span>
          </a>
        ))}
      </div>
      {!rows.length && <p className="none">No drug fits.</p>}
    </>
  );
}

export function Dates() {
  const { rows, bar } = useList("name");
  return (
    <>
      <div className="head plain"><h1>The dates</h1><p className="lead">Seven steps for each of the {N} drugs. A date opens its receipt, and the small number is the document in the <a href="#references">reference list</a>.</p></div>
      {bar}
      <Table n={1} title="Dates of the seven steps" className="dates" note={<>“By” marks a step without a day of its own: it had happened by then, and no earlier proof was found. A date given as a month or a year is as exact as its document.</>}>
        <thead><tr><th scope="col">Drug</th>{KEYS.map((k) => <th key={k} scope="col">{STEP_NAME[k]}</th>)}</tr></thead>
        <tbody>
          {rows.map((d) => (
            <tr key={d.id}>
              <th scope="row"><a href={`#drug-${d.id}`}>{d.brand}</a><span>{d.name}</span></th>
              {KEYS.map((k) => { const s = d.steps.filter((x) => x.key === k); return <td key={k}>{s.length ? s.map((x) => <span key={x.id} className="when"><Receipt s={x}>{dated(x, true)}</Receipt><Cite s={x} /></span>) : <span className="none">Not found</span>}</td>; })}
            </tr>
          ))}
        </tbody>
      </Table>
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
/** What stands out in the path of a drug, said from its dates. */
function tell(d: Drug): string {
  const b = stepOf(d, "b")!, c = stepOf(d, "c"), t = stepOf(d, "d"), e = stepOf(d, "e")!, f = stepOf(d, "f"), v: string[] = [];
  if (c && at(c.date) < at(b.date) - 1e-6) v.push(b.latest ? `The harm was in print ${lasted(c.date, b.date)} before the first proof of an approval.` : `The harm had been in print for ${lasted(c.date, b.date)} when the FDA approved it.`);
  else if (t && t.date === b.date) v.push("Its first approved label already warned of the harm.");
  else if (c && c.date === e.date && c.url === e.url) v.push("The notice that ended its sale was also the first public report of the harm.");
  if (!c) v.push("No report of the harm in a person who took it was found.");
  if (!t) v.push(`No label with a warning was found${!c || at(c.date) >= at(e.date) || e.latest ? "" : `, and it stayed on sale for ${b.latest && at(c.date) < at(b.date) ? "at least " : ""}${lasted(at(c.date) < at(b.date) ? b.date : c.date, e.date)} with the harm in print`}.`);
  if (!f) v.push("No notice that ends its approval was found.");
  else if (!e.latest && at(f.date) - at(e.date) > 5) v.push(`Its approval stayed on the books for ${lasted(e.date, f.date)} after the sale ended.`);
  if (f?.flags.has("partly")) v.push(`The notice that ended the approval covers only some of the products. ${d.rest ? `The last of the others ended in ${when(d.rest.slice(0, 7))}.` : "None was found for the others."}`);
  if (d.back) v.push(`In ${when(d.back.slice(0, 7))} the FDA let it come back for a smaller group of patients.`);
  return v.join(" ");
}
/** The three stretches of a path, each with what can be said about its length. */
function stretches(d: Drug): { axis: Axis; title: string; text: string; sub: string }[] {
  const b = stepOf(d, "b")!, doubt = firstDoubt(d), e = stepOf(d, "e")!, f = stepOf(d, "f"), m = marks(d), yr = (s: Step) => s.date.slice(0, 4), years = (p: Step, q: Step) => `${yr(p)}${p.latest ? " or earlier" : ""} to ${yr(q)}${q.latest ? " at the latest" : ""}`;
  const long = (p: Step, q: Step) => (p.latest && q.latest ? "Not known" : `${p.latest ? "At least " : q.latest ? "At most " : ""}${lasted(p.date, q.date)}`), some = m.doubt !== undefined && doubt, from = some && at(doubt.date) > at(b.date) ? doubt : b;
  return [
    { axis: "SETTLED", title: "On sale, uncontested", ...(!some ? { text: long(b, e), sub: "no doubt on record before the end of the sale" } : at(doubt.date) <= at(b.date) + 1e-6 ? { text: "Never", sub: "in doubt from the first day on record" } : { text: long(b, doubt), sub: years(b, doubt) }) },
    { axis: "CONTESTED", title: "On sale, contested", ...(!some ? { text: "None", sub: "nothing on record before the end" } : at(from.date) >= at(e.date) - 1e-6 ? { text: "Not known", sub: `the first proofs are of ${yr(from)}` } : { text: long(from, e), sub: years(from, e) }) },
    { axis: "REVERSED", title: "Pulled, still approved", ...(!f ? { text: "No end found", sub: `since ${e.date.slice(0, 4)}` } : at(f.date) < at(e.date) - 1e-6 ? { text: "None", sub: `an approval had ended in ${f.date.slice(0, 4)}, before the sale did` } : at(f.date) - at(e.date) < 1e-6 ? { text: "None", sub: `both ended in ${f.date.slice(0, 4)}` } : { text: long(e, f), sub: `${years(e, f)}${f.flags.has("partly") ? ", for some of the products" : ""}${d.back ? `, back for some from ${d.back.slice(0, 4)}` : ""}` }) },
  ];
}
export function DrugPage({ id }: { id: string }) {
  const d = byId(id), [day, setDay] = useState<number | null>(null);
  if (!d) return <NotFound />;
  const order = [...DRUGS].sort((a, b) => a.brand.localeCompare(b.brand)), i = order.indexOf(d), prev = order[i - 1], next = order[i + 1];
  return (
    <>
      <Choose id={d.id} />
      <div className="head drug-head">
        <h1>{d.brand} <span>{d.name}</span></h1>
        <div>
          <p className="lead">{dayFirst(d.claim)}</p>
          <p className="more">{STORY[d.id] ?? tell(d)}</p>
        </div>
        <dl className="facts">
          <div><dt>Used for</dt><dd>{d.use}</dd></div>
          <div><dt>Harm</dt><dd>{d.harm}</dd></div>
          <div><dt>Maker</dt><dd>{d.maker}</dd></div>
          <div><dt>Application</dt><dd>{d.nda}</dd></div>
          <div><dt>FDA’s list</dt><dd>{d.law}</dd></div>
        </dl>
      </div>
      <dl className="three">{stretches(d).map((s) => <div key={s.title} className={`span ${s.axis.toLowerCase()}`}><dt>{s.title}</dt><dd className={s.text.length > 12 ? "small" : undefined}>{s.text}</dd><dd>{s.sub}</dd></div>)}</dl>
      <p className="readout" aria-hidden="true">{day === null ? "Move along the lanes to read any day." : <><b>{when(iso(day))}</b> {sayOne(d, situation(d, day))}</>}</p>
      <Figure n={3} title={`The path of ${d.brand}.`} file={`fig-3-${d.id}`} long draw={Path(d, day, setDay)}
        caption={<>Four lanes: what the published evidence, the label, the market and the approval said, from when to when. Every receipt has a column, joined to its place in its lane. The last line of a column says who moved: the expert literature, an institution or the market.{d.steps.some((s) => s.latest) && <> A dot that points left is a step that had happened by that day.</>}{(stepOf(d, "e")!.latest || !stepOf(d, "f") || d.back) && <> Stripes mark a stretch whose end no document gives.</>}</>} />
      <Table n={2} title={`Words and documents for ${d.brand}`} className="words">
        <thead><tr><th scope="col">Step</th><th scope="col">Date</th><th scope="col">Status after it</th><th scope="col">Words that show it</th><th scope="col">Document</th></tr></thead>
        <tbody>
          {d.steps.map((s) => (
            <tr key={s.id}>
              <th scope="row"><Receipt s={s}>{s.name}</Receipt></th><td className="when">{dated(s, true)}</td><td>{s.key === "g" ? "No change" : <Status axis={s.toAxis} />}</td><td><q>{s.quote}</q></td>
              <td><Doc href={s.url}>{s.kind}</Doc><Cite s={s} />{s.note && <details className="note"><summary>Notes</summary><Linked>{dayFirst(s.note)}</Linked></details>}</td>
            </tr>
          ))}
          {d.missing.map((m) => <tr key={m.name}><th scope="row">{m.name}</th><td className="none">Not found</td><td colSpan={3} className="none"><Linked>{dayFirst(m.note)}</Linked></td></tr>)}
        </tbody>
      </Table>
      <nav className="turn" aria-label="Next and previous drug"><span>{prev && <a href={`#drug-${prev.id}`}>Previous: {prev.brand}</a>}</span><span>{next && <a href={`#drug-${next.id}`}>Next: {next.brand}</a>}</span></nav>
    </>
  );
}

// ── One receipt ──
const COUNTS_AS: Record<StepKey, [string, Axis | null, Community]> = {
  a: ["The earliest paper found about a study in which several people were given the drug, with or without a comparison group. A report on one patient or on a lab method does not count.", "RECORDED", "EXPERT_LITERATURE"],
  b: ["The day the FDA first approved a product with the drug. Before October 1962 an application took effect instead of being approved, and that day counts.", "SETTLED", "INSTITUTIONAL"],
  c: ["The earliest paper, trial report or safety notice found whose authors tie the harm to the drug. The drug itself must have harmed somebody, as badly as the FDA’s own words say. A label does not count, nor does a text that only counts reports sent to a regulator. Where the FDA’s words are about animals, an animal study counts.", "CONTESTED", "EXPERT_LITERATURE"],
  d: ["The day the FDA approved the first label that warns of the harm, or the day the FDA or the company announced that label change, whichever came first. The words must stand under warnings, precautions or contraindications. A line in a list of side effects does not count.", "CONTESTED", "INSTITUTIONAL"],
  e: ["The day the company or the FDA made public that US sales of every product with the drug would stop. Where nobody did, the first official document that shows the end counts.", "REVERSED", "MARKET"],
  f: ["The Federal Register notice that withdraws the approval. Where it covers only some of the products, the record says so.", "REVERSED", "INSTITUTIONAL"],
  g: ["The journal’s notice on a key paper. It flags the paper and leaves the status of the drug as it is.", null, "EXPERT_LITERATURE"],
};
/** What the signs at the start of a note mean. */
function Firm({ s }: { s: Step }) {
  const v: ReactNode[] = [];
  if (s.latest) v.push("The step had happened by this day. No document gives its own day.");
  if (s.flags.has("animals")) v.push("The harm was shown in animals, which counts because the FDA’s own words are about animals.");
  if (s.flags.has("partly")) v.push("The document covers only some of the products.");
  if (s.flags.has("rule")) v.push("How the rules apply here was still open when this draft was made.");
  v.push(s.hand ? `A program could not read the page, so a person has to open it: ${lower(s.hand)}.` : "A program found the quoted words in the document.");
  return <>{v.map((t, i) => <span key={i}>{i > 0 && " "}{t}</span>)}</>;
}
const signed = ({ signed: { me, second } }: Step) => (me === "no" || second === "no" ? "No one. A person found something wrong with this row" : me && second ? "The author and a second person" : me ? "The author" : second ? "A second person" : "No one yet");
const say = (v: string) => (v ? when(v) : "not found");
function BlindCheck({ s }: { s: Step }) {
  const c = CELLS.find((x) => x.id === s.id);
  if (!c) return <>Not compared. The check gave one date for each kind of step.</>;
  if (c.decided) return <>{c.same ? <>Both models gave {say(c.before)}.</> : <>{c.helper ? <>The second model gave {say(c.helper)}</> : <>The second model found nothing</>}, and the table had {say(c.before)}.</>} The author decided the row later. {c.decided} {!c.same && <a href="#table-4">See all differences</a>}</>;
  if (c.same) return c.now === c.before ? <>The second model gave the same date.</> : <>Both gave {say(c.before)} at first. The date was changed when a better document turned up.</>;
  const o = outcome(c), gave = c.helper ? <>The second model gave {say(c.helper)}.</> : <>The second model found nothing.</>;
  return <>{gave} {o === "kept" ? "The date in the table was kept." : o === "open" ? "The rules did not decide between the two, so the table was left as it was." : o === "corrected" ? `The table had ${say(c.before)} and was corrected.` : `The table had ${say(c.before)}. A third date was found.`} {c.reason && o !== "open" && c.reason} <a href="#table-4">See all differences</a></>;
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
        <p className="stamp"><b>{s.latest && "By "}{when(s.date)}</b>{s.key === "g" ? <span>The status of the drug stays as it was</span> : s.fromAxis && s.fromAxis !== s.toAxis ? <span>from <Status axis={s.fromAxis}>{AXIS_WORD[s.fromAxis].toLowerCase()}</Status> to <Status axis={s.toAxis}>{AXIS_WORD[s.toAxis].toLowerCase()}</Status></span> : <span><Status axis={s.toAxis} />{s.fromAxis && ", as before"}</span>}</p>
        <p className="lead">{dayFirst(s.reason)}</p>
        <dl>
          <div><dt>Exact words</dt><dd><q>{s.quote}</q></dd></div>
          <div><dt>Document</dt><dd>{ref.text} <span className="links"><Doc href={s.url}>Open the document</Doc> <a href={`#ref-${ref.n}`}>Reference {ref.n}</a></span></dd></div>
          {s.note && <div><dt>Notes</dt><dd><Linked>{dayFirst(s.note)}</Linked></dd></div>}
          <div><dt>What counts</dt><dd>{COUNTS_AS[s.key][0]}</dd></div>
          <div><dt>Who moved</dt><dd>{COMMUNITY_LABEL[s.community]}</dd></div>
          <div><dt>How firm</dt><dd><Firm s={s} /></dd></div>
          <div><dt>Blind check</dt><dd><BlindCheck s={s} /></dd></div>
          <div><dt>Signed off by</dt><dd>{signed(s)}</dd></div>
        </dl>
        </div>
        <nav className="turn" aria-label="Next and previous receipt"><span>{prev && <Receipt s={prev}>Previous: {lower(prev.name)}</Receipt>}</span><span>{next && <Receipt s={next}>Next: {lower(next.name)}</Receipt>}</span></nav>
      </article>
      <aside className="side" aria-label={`All receipts for ${d.brand}`}>
        <Mini d={d} step={s} />
        <ol>{d.steps.map((x) => <li key={x.id}><a href={`#receipt-${x.id}`} aria-current={x.id === s.id ? "true" : undefined}><span>{dated(x, true)}</span>{x.name}</a></li>)}</ol>
      </aside>
    </div>
  );
}

// ── Search ──
const TRY = ["heart attack", "jaundice", "ketoconazole", "Senate hearing", "expression of concern"];
function Hit({ text, q }: { text: string; q: string }) {
  if (q.length < 2) return <>{text}</>;
  return <>{text.split(new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi")).map((p, i) => (p.toLowerCase() === q.toLowerCase() ? <mark key={i}>{p}</mark> : p))}</>;
}
const MOST = 60;
export function Search() {
  const [text, setText] = useState(""), [axis, setAxis] = useState<Axis | null>(null), [all, setAll] = useState(false), q = text.trim(), t = q.toLowerCase();
  const has = (...v: string[]) => t.length < 2 || v.map(dayFirst).join(" ").toLowerCase().includes(t);
  const drugs = t.length < 2 ? [] : DRUGS.filter((d) => has(d.brand, d.g, d.name, d.maker, d.use, d.harm, d.nda));
  const found = ALL_STEPS.filter(({ d, s }) => (!axis || (s.key !== "g" && s.toAxis === axis)) && has(`${d.brand}, ${s.name}`, d.g, d.name, s.reason, s.quote, s.title, s.kind, s.note, when(s.date)));
  const on = t.length >= 2 || axis !== null, hits = on ? found : [], shown = all ? hits : hits.slice(0, MOST);
  const write = (v: string) => { setText(v); setAll(false); };
  return (
    <>
      <h1>Search the receipts</h1>
      <div className="find">
        <input type="search" value={text} onChange={(e) => write(e.target.value)} placeholder="A drug, a harm or any other word" aria-label="Search the receipts" />
        <div className="sort" role="group" aria-label="Show one status"><span>Status</span><button type="button" aria-pressed={!axis} onClick={() => setAxis(null)}>All</button>{AXES.map((a) => <button key={a} type="button" aria-pressed={axis === a} onClick={() => { setAxis(axis === a ? null : a); setAll(false); }}><Status axis={a} /></button>)}</div>
        {!on && <div className="sort"><span>Try</span>{TRY.map((v) => <button key={v} type="button" onClick={() => write(v)}>{v}</button>)}</div>}
      </div>
      <p className="count" role="status">{on ? `${drugs.length ? `${drugs.length} ${drugs.length === 1 ? "drug" : "drugs"} and ` : ""}${found.length} of ${COUNTS.steps} receipts` : `${N} drugs with ${COUNTS.steps} receipts`}</p>
      {drugs.length > 0 && <ul className="drug-hits">{drugs.map((d) => <li key={d.id}><a href={`#drug-${d.id}`}><b><Hit text={d.brand} q={q} /></b> <Hit text={d.name} q={q} /></a> <span className="soft"><Hit text={`${d.maker}. ${d.use}. Harm on the FDA’s list: ${lower(d.harm)}. ${d.nda}.`} q={q} /></span></li>)}</ul>}
      {on && found.length + drugs.length === 0 && <p className="none">Nothing found{q && <> for “{q}”</>}.</p>}
      <ul className="hits">
        {shown.map(({ d, s }) => (
          <li key={s.id}><a href={`#receipt-${s.id}`}>
            <span className="hit-top">{s.key === "g" ? <Flag><b><Hit text={`${d.brand}, ${lower(s.name)}`} q={q} /></b></Flag> : <Status axis={s.toAxis}><b><Hit text={`${d.brand}, ${lower(s.name)}`} q={q} /></b></Status>}<span>{dated(s)}</span></span>
            <span><Hit text={dayFirst(s.reason)} q={q} /></span>
            {s.quote && <q><Hit text={s.quote} q={q} /></q>}
            <span className="soft"><Hit text={s.title} q={q} /> ({lower(s.kind)})</span>
          </a></li>
        ))}
      </ul>
      {hits.length > shown.length && <p className="acts more-rows"><button type="button" onClick={() => setAll(true)}>Show all {hits.length} receipts</button></p>}
    </>
  );
}

// ── Research Report ──
const FLAGGED = [
  ["seldane", "c", "In 1992 the FDA wrote of a company letter to doctors in August 1990, four months before the first paper in the table. No copy of the letter has been found."],
  ["seldane", "d", "The month comes from that 1992 release. The 1990 label has not been seen. The first warning that can be read in full is the boxed one of 7 July 1992."],
  ["baycol", "d", "The date is the day the FDA approved the new label. The maker had filed it in July 1998 as a change it could use at once, so the label may have been in use earlier."],
  ["meridia", "c", "A one-page item in Prescrire International from August 2002 has not been read. It counts only if it describes a patient of its own."],
] as const;
/** Version 3.1 of the rules: what the author decided after the check. */
const AFTER: [string, string][] = [
  ["Reports to the FDA.", "A company’s report that it no longer sells the drug counts once the FDA has published its date."],
  ["Older drugs as a group.", "A statement about all of them does not prove an approval, unless the FDA names the application."],
  ["Somebody harmed.", "A study that only measures an interaction does not count as evidence of the harm."],
  ["The drug itself.", "A case in which it only made another drug too strong does not count, unless the FDA’s words name interactions."],
  ["Every entry for itself.", "Cases with a related form of the drug go in the notes."],
  ["Precautions.", "A warning under precautions counts, even if it reads like a list."],
  ["Some of the products.", "Where a document covers only some of them, its date counts and the record says so."],
];
const CHANGED: [string, string][] = [
  ["Latest days.", "An old approval may have no date, and a sale can end without a word. The table then has the earliest day by which the step had happened, marked “by”."],
  ["Several patients.", "A report on several patients who were given the drug counts as a study, with or without a comparison group. A report on one patient does not."],
  ["Harm in animals.", "Where the FDA’s own words are about animals, or about cancer without saying in whom, the first animal study counts."],
  ["As bad as the FDA says.", "The first case has to be as bad as the FDA’s words. Milder cases go in the notes."],
  ["High doses.", "A case or a warning that is only about doses above the recommended one does not count, unless the FDA names overdose."],
  ["Lost labels.", "A court decision or a report of Congress that dates a label change and quotes its words may stand in for the label."],
];
type Tab = "fixed" | "kept" | "decided" | "open";
const tabOf = (c: Cell): Tab => { const o = outcome(c); return o === "corrected" || o === "third" ? "fixed" : (o as Tab); };
function Differences() {
  const all = CELLS.filter((c) => !c.same), [show, setShow] = useState<Tab>("fixed"), tabs: [Tab, string][] = [["fixed", "Table corrected"], ["kept", "Table kept"], ["decided", "Decided later by the author"], ["open", "Left open"]];
  return (
    <>
      <div className="sort tabs" role="group" aria-label="Which differences to show"><span>Show</span>{tabs.map(([v, t]) => { const n = all.filter((c) => tabOf(c) === v).length; return n > 0 && <button key={v} type="button" aria-pressed={show === v} onClick={() => setShow(v)}>{t} ({n})</button>; })}</div>
      <Table n={4} title="The differences and how they were settled" className="disputes">
        <thead><tr><th scope="col">Row</th><th scope="col">Table</th><th scope="col">Blind check</th><th scope="col">Now</th><th scope="col">Reason</th></tr></thead>
        <tbody>{all.filter((c) => tabOf(c) === show).map((c) => <tr key={c.id}><th scope="row"><Row d={c.d} k={c.key} /></th><td>{say(c.before)}</td><td>{say(c.helper)}</td><td>{say(c.now)}</td><td>{outcome(c) === "third" && "Corrected to a third date. "}{c.decided || c.reason}</td></tr>)}</tbody>
      </Table>
    </>
  );
}
export function Report() {
  const all = CELLS.filter((c) => !c.same), n = (o: Outcome) => all.filter((c) => outcome(c) === o).length, of = [5, 10, 39], hand = ALL_STEPS.filter(({ s }) => s.hand).length, first = (k: StepKey) => count((c) => c.group === 2 && c.key === k && c.same);
  const cell = (g: number, k?: StepKey) => count((c) => c.group === g && c.same && (!k || c.key === k)), size = (g: number, k?: StepKey) => of[g] * (k ? 1 : 7);
  return (
    <>
      <div className="head plain">
        <h1>The blind check of all {N} drugs</h1>
        <p className="byline">Research Report, 26 December 2026</p>
        <p className="lead">One AI model, Claude Opus 5.6, found the documents and filled in the table. A second one, Claude Fable 5.2, was given only the rules and the names of the drugs, and dated every step itself without seeing the table. For the {of[2]} drugs that were dated under fixed rules it gave the same date in {CHECK.same} of {CHECK.rest} steps ({share(CHECK.same, CHECK.rest)}).</p>
      </div>
      <Figure n={4} title={`Blind check of ${CHECK.all} steps.`} file="fig-4-blind-check" draw={Check}
        caption={<><b>a</b>, How far apart the two dates were, for the {of[2]} drugs dated under fixed rules. <b>b</b>, Every step of every drug. A dot is the same date and a ring is a step that neither model found. The squares are the {CHECK.differ} differences, stronger in color the further apart.</>} />
      <section className="text">
        <h2>How close the two came</h2>
        <div className="cols">
          <p>Many differences are small. {CHECK.month} of the {CHECK.rest} dates ({share(CHECK.month, CHECK.rest)}) agree to within a month, and {CHECK.year} ({share(CHECK.year, CHECK.rest)}) to within a year.</p>
          <p>The first published evidence of the harm was the hardest step, with the same date for {first("c")} of {of[2]} drugs. The earliest paper is easy to miss. “First” in this record therefore always means the first one found.</p>
          <p>Only the {of[2]} are a fair test. The rules changed ten times while the first five drugs were filled in, and once more after the next ten. Both models dated the {of[2]} after that, under the same version.</p>
        </div>
      </section>
      <Table n={3} title="Same date from both models, by step" className="agree" note="A match means the same date to the same precision. For journal notices, nearly every match is a step that neither model could find.">
        <thead><tr><th scope="col">Step</th>{GROUPS.map((g) => <th key={g} scope="col">{g}</th>)}</tr></thead>
        <tbody>{KEYS.map((k) => <tr key={k}><th scope="row">{STEP_NAME[k]}</th>{of.map((_, g) => <td key={g}>{cell(g, k)} of {size(g, k)}</td>)}</tr>)}
          <tr className="sum"><th scope="row">All steps</th>{of.map((_, g) => <td key={g}>{cell(g)} of {size(g)} ({share(cell(g), size(g))})</td>)}</tr></tbody>
      </Table>
      <section className="text">
        <h2>How the differences were settled</h2>
        <div className="cols">
          <p>Each of the {CHECK.differ} differences was settled with the documents open. The table was corrected in {n("corrected") + n("third")} rows and stayed as it was in {n("kept") + n("open")}. In {num(n("third"))} of the corrected rows the search turned up a date that neither model had.</p>
          <p>{n("decided") > 0 && <>The author decided the other {num(n("decided"))} later, because the rules had left them open or could be read in two ways. </>}{n("open") > 0 && <>For {num(n("open"))} rows the rules did not decide between the two dates. </>}An AI model did the settling{n("decided") > 0 && " of the rest"}, so a person still has to confirm it.</p>
        </div>
        <Differences />
      </section>
      <section className="text">
        <h2>What a person should look at</h2>
        <p className="intro">For {hand} of the {COUNTS.steps} dated steps a program could not read the page, so a person has to read the words there. In the first five drugs the check also flagged four dates that agreed, because something about the proof is thin.</p>
        <ul className="cols points">{FLAGGED.map(([id, k, t]) => <li key={id + k}><b><Row d={byId(id)!} k={k} />.</b> {t}</li>)}</ul>
      </section>
      <section className="text">
        <h2>What changed in the rules</h2>
        <p className="intro">The check showed where a rule was unclear or could be read in two ways. These are the main changes before the last {of[2]} drugs were dated.</p>
        <ul className="cols points">{CHANGED.map(([b, t]) => <li key={b}><b>{b}</b> {t}</li>)}</ul>
        {n("decided") > 0 && <>
          <p className="intro">After the check the author settled what these rules had still left open. The agreement above was measured before that and was not counted again.</p>
          <ul className="cols points">{AFTER.map(([b, t]) => <li key={b}><b>{b}</b> {t}</li>)}</ul>
        </>}
      </section>
      <section className="text">
        <h2>What this check cannot show</h2>
        <div className="cols">
          <p>Both models come from the same company, so they can share a blind spot. A match between them is weaker evidence than a match between two people.</p>
          <p>The second model is not the truth either. Where the two differ, sometimes one of them missed a document, and sometimes a rule can be read in two ways. Most papers were read only as abstracts.</p>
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
      <Table n={5} title="The seven steps" className="steps">
        <thead><tr><th scope="col">Step</th><th scope="col">What counts</th><th scope="col">Who moves</th><th scope="col">Status after it</th></tr></thead>
        <tbody>{KEYS.map((k) => { const [t, a, c] = COUNTS_AS[k]; return <tr key={k}><th scope="row">{STEP_NAME[k]}</th><td>{t}</td><td>{COMMUNITY_LABEL[c]}</td><td>{a ? <Status axis={a} /> : "No change"}</td></tr>; })}</tbody>
      </Table>
      <section className="text">
        <div className="cols three small">
          <p><b>Drugs.</b> The <a href={LIST}>FDA’s list</a> of drug products withdrawn or removed from the market for reasons of safety or effectiveness (21 CFR 216.24) has {N + LEFT.length} entries. The {N} here cover a whole drug that the FDA had approved. <a href="#table-6">Table 6</a> has the other {LEFT.length}, with the reason. The harm recorded for each drug is the one the FDA gave when it proposed the drug for that list.</p>
          <p><b>Proof.</b> The original or official document has to show the step. The document gives the date, and the quoted words are exact. “First” means the earliest document found. A step that could not be proved is listed as not found, and no date is guessed.</p>
          <p><b>By this day.</b> For {COUNTS.latest} steps no document gives the day itself. They have the earliest day by which the step had happened, with the word “by”. Times that start or end on such a day are only limits, and the medians leave them out.</p>
          <p><b>State and path.</b> A state says what holds now. A path says what was held on each day, by whom, and which document changed it. The seven steps change four things: the published evidence, the label, the market and the approval. Each keeps its answer until a step changes it, so the days between two steps have an answer too. Sales are counted from the approval, because the launch is not one of the steps.</p>
          <p><b>Use of AI.</b> Claude Opus 5.6 searched for the documents and filled in the table. Claude Fable 5.2 carried out the <a href="#research-report">blind check</a>. These pages and figures were made with Claude. Only a person can sign off a row.</p>
          <p><b>Limits.</b> Most papers were read only as abstracts. Both models come from the same company and can share a blind spot. The dataset covers the United States, and a drug can have left other markets earlier.</p>
          <p><b>Data.</b> <Csv>Download the rows</Csv> as a CSV file. This is a draft, and the table is still being checked.</p>
        </div>
      </section>
      <Table n={6} title={`The ${LEFT.length} entries of the FDA’s list that are not here`} className="left-out">
        <thead><tr><th scope="col">Entry</th><th scope="col">The FDA’s words</th><th scope="col">Why it is left out</th></tr></thead>
        <tbody>{LEFT.map(([entry, law, why]) => <tr key={entry}><th scope="row">{entry}</th><td>{law}</td><td><Linked>{why.charAt(0).toUpperCase() + why.slice(1).replace(/""/g, "”").replace(/"([^"]*)"/g, "“$1”").replace(/'/g, "’") + (/[.)]$/.test(why) ? "" : ".")}</Linked></td></tr>)}</tbody>
      </Table>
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
      <div className="head plain"><h1>References</h1><p className="lead">One entry for each of the {COUNTS.steps} dated steps, numbered in the order of the table. They come from {COUNTS.documents} documents, because one notice can prove several steps.</p></div>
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
