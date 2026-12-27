// The pages: the start with the board, one curve, the reversals, the methods.
import { useMemo, useState } from "react";
import { Board } from "./board";
import { AXIS_WORD, CLAIMS, FALLS, FIELDS, FIRST, FROM, KINDS, TODAY, WHO, byId, standing, statusOn, textOf, useReceipts, useTexts, type Axis, type Claim, type Fall, type Kind } from "./data";
import { Explorer } from "./explorer";
import { Figure } from "./figure";
import { Aside, claimOf, listHash, useNeighbors } from "./lists";
import { Card, Status, Table, csvLine, give, many, num } from "./parts";
import { Lives, long, median } from "./patterns";
import { type Route } from "./route";
import { lasted, reach, when } from "./time";

export const NotFound = () => <div className="head plain"><h1>This page is not here</h1><p className="lead">The address may have a typing error. Every claim can be found in the <a href="#curves">list of settling curves</a> or by <a href="#search">search</a>.</p></div>;
const slugOf = (s: string) => s.toLowerCase().replace(/ /g, "-");

// ── Start ──
export function Home({ r }: { r: Route }) {
  const texts = useTexts(), pluto = FALLS.find((f) => f.c.id === "pluto-discovery-1930")!, plessy = FALLS.find((f) => f.c.id === "plessy-brown")!, then = standing(reach("1950-01-01")[0]).length;
  const count = (i: number, k: Kind) => CLAIMS.filter((c) => (i < 0 || c.field === i) && c.kind === k).length;
  return (
    <>
      <div className="hero">
        <h1>What had settled by any day, and what has fallen since</h1>
        <p className="lead">A list keeps the last status of a claim. Its receipts keep every day on which the status changed, so the record can be read as it stood on any of them. Here are {num(CLAIMS.length)} claims from history, medicine, law and three smaller fields.</p>
      </div>
      <Board r={r} />
      <section id="start">
        <h2>Curves to start with</h2>
        <p className="intro">A settling curve is the path of one claim. It rises when the claim settles, and drops when it is contested, reversed or abandoned.</p>
        <div className="claims">{FIRST.slice(0, 8).map((c) => <Card key={c.id} c={c} text={texts && texts[c.n]} />)}</div>
        <p className="more-rows"><a className="big-button" href="#curves">See all {num(CLAIMS.length)} curves</a></p>
      </section>
      <section>
        <h2>What a date adds</h2>
        <div className="cols three">
          <p><b>A last status forgets.</b> Pluto is a dwarf planet, and segregated schools are illegal. A list that says so has no room for the {lasted(pluto.from, pluto.to)} in which <a href="#curve-pluto-discovery-1930">Pluto was a planet</a>, or the {lasted(plessy.from, plessy.to)} in which <a href="#curve-plessy-brown">segregation was the law</a>.</p>
          <p><b>Each change can be checked.</b> A step names what changed, the day, who made the change and where it is written. Of the {num(CLAIMS.reduce((n, c) => n + c.steps.length, 0))} dated steps here, {num(FROM.linked)} have a link to their source.</p>
          <p><b>Every day has its blind spot.</b> On 1 January 1950, {then} claims stood as settled that have been overturned since. For today that number is zero. It was zero on that day too, for those who lived then.</p>
        </div>
      </section>
      <section>
        <Table n={1} title="The claims by field, and what became of them" className="fields" note="Every claim is counted once. A number opens its curves.">
          <thead><tr><th scope="col">Field</th>{KINDS.map(([k, t]) => <th key={k} scope="col">{t}</th>)}<th scope="col">All</th></tr></thead>
          <tbody>
            {FIELDS.map((f, i) => <tr key={f}><th scope="row"><a href={`#curves?field=${slugOf(f)}`}>{f}</a></th>{KINDS.map(([k]) => { const n = count(i, k); return <td key={k}>{n ? <a href={`#curves?field=${slugOf(f)}&kind=${k}`}>{num(n)}</a> : <span className="soft">0</span>}</td>; })}<td><a href={`#curves?field=${slugOf(f)}`}>{num(CLAIMS.filter((c) => c.field === i).length)}</a></td></tr>)}
            <tr className="sum"><th scope="row">All fields</th>{KINDS.map(([k]) => <td key={k}><a href={`#curves?kind=${k}`}>{num(count(-1, k))}</a></td>)}<td><a href="#curves">{num(CLAIMS.length)}</a></td></tr>
          </tbody>
        </Table>
      </section>
    </>
  );
}

// ── One curve ──
export function CurvePage({ id }: { id: string }) { const c = claimOf(id); return c ? <One c={c} key="one" /> : <NotFound />; }
function One({ c }: { c: Claim }) {
  useTexts();
  const { prev, next } = useNeighbors(c), [all] = useReceipts(c), more = all && all !== "failed" ? all.m : [], told = all && all !== "failed" ? all.t : 1, kind = KINDS.find((k) => k[0] === c.kind)!, fall = FALLS.find((f) => f.c === c), text = textOf(c), [open, setOpen] = useState(false);
  return (
    <>
      <Aside c={c} />
      <div className="one-curve" key={c.id}>
        <p className="way-back"><a href={listHash()}>All settling curves</a></p>
        <div className="head plain"><h1>{c.name}</h1><p className="lead claim-lead"><span className="soft">The claim:</span> {text ?? <span className="wait" />}</p></div>
        <Explorer c={c}>
          <dl className="facts">
            {fall && <div><dt>What had settled</dt><dd>{c.held}</dd></div>}
            <div><dt>Outcome</dt><dd><a href={`#curves?kind=${c.kind}`}>{kind[1]}</a></dd></div>
            <div><dt>Field</dt><dd><a href={`#curves?field=${slugOf(FIELDS[c.field])}`}>{FIELDS[c.field]}</a></dd></div>
            <div><dt>Checked</dt><dd>{c.reviewed ? "A person has reviewed this curve." : "Drafted with a language model from the linked sources. No person has reviewed it yet."}</dd></div>
            {told > 1 && <div><dt>Repeats</dt><dd>The data tell this story {told} times. This is {c.reviewed ? "the version that a person reviewed" : "the version with the most steps"}.</dd></div>}
          </dl>
          {c.after && <p className="hint">{c.after === "claim" ? "“Settled” after the reversal is about the claim itself, which holds today." : "“Settled” after the reversal is about the reversal, which is beyond dispute. The claim did not come back."}</p>}
          {more.length > 0 && <div className="more-sources"><h2>More sources</h2><ul>{more.slice(0, open ? more.length : 5).map(([n, u], i) => <li key={i}>{u ? <a href={u}>{n}</a> : n}</li>)}</ul>{more.length > 5 && !open && <button type="button" onClick={() => setOpen(true)}>Show all {more.length}</button>}</div>}
        </Explorer>
        <p className="turn"><span>{prev && <a href={`#curve-${prev.id}`}>Previous: {prev.name}</a>}</span><span>{next && <a href={`#curve-${next.id}`}>Next: {next.name}</a>}</span></p>
      </div>
    </>
  );
}

// ── Reversals ──
type Sort = "long" | "late" | "early";
const SORTS: [Sort, string, (p: Fall, q: Fall) => number][] = [["long", "Stood longest first", (p, q) => long(q) - long(p)], ["late", "Latest fall first", (p, q) => q.b - p.b], ["early", "Earliest fall first", (p, q) => p.b - q.b]];
export function Reversals() {
  const [field, setField] = useState(-1), [sort, setSort] = useState<Sort>("long"), only = useMemo(() => FALLS.filter((f) => field < 0 || f.c.field === field), [field]), rows = useMemo(() => [...only].sort(SORTS.find((s) => s[0] === sort)![2]), [only, sort]), top = FALLS.reduce((m, f) => (long(f) > long(m) ? f : m)), failed = CLAIMS.filter((c) => c.kind === "failed").length;
  const pick = <div className="sort" role="group" aria-label="Field"><button type="button" aria-pressed={field < 0} onClick={() => setField(-1)}>All fields</button>{FIELDS.map((f, i) => FALLS.some((x) => x.c.field === i) && <button key={f} type="button" aria-pressed={field === i} onClick={() => setField(i)}>{f}</button>)}</div>;
  return (
    <>
      <div className="head plain"><h1>Settled once, overturned later</h1><p className="lead">{FALLS.length} claims had settled before they were reversed or abandoned. Half of them had stood for more than {Math.floor(median(FALLS.map(long)))} years. The longest was the Julian calendar, which kept time in the Latin West for {lasted(top.from, top.to)}.</p></div>
      {pick}
      <Figure n={3} file="fig-3-settled-then-overturned" title="Every settled claim that fell." caption={<>Each line runs from the day a claim settled to the day it was reversed (red dot) or abandoned (gray dot), in the order in which they fell. Names stand where there is room, the longest-lived first. The years before 1800 are squeezed, and those before 1500 more. Press a line to see the claim.</>} draw={(wide, bind, active) => <Lives wide={wide} bind={bind} active={active} only={only} />} />
      <Table n={2} title="What had settled, and how long it stood" className="fallen" note={<>A language model wrote the sentences for this page from the claims and their receipts, to say in a few words what was held at the time. Another {many(failed, "claim")} <a href="#curves?kind=failed">fell before they had settled</a>. In two more, the settled step already speaks for the new view, so they are not listed.</>}>
        <thead><tr><th scope="col">Settled at the time <label className="table-sort"><span className="sr">Order</span><select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>{SORTS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label></th><th scope="col">Field</th><th scope="col">Settled</th><th scope="col">Fell</th><th scope="col">Stood for</th></tr></thead>
        <tbody>{rows.map((f) => <tr key={f.c.id}><th scope="row"><a href={`#curve-${f.c.id}`}>{f.c.held}</a></th><td>{FIELDS[f.c.field]}</td><td className="when">{when(f.from.date, true)}<small>{WHO[f.from.who]}</small></td><td className="when">{when(f.to.date, true)}<small>{f.to.axis === "ABANDONED" ? "Abandoned, " : ""}{f.to.axis === "ABANDONED" ? WHO[f.to.who].toLowerCase() : WHO[f.to.who]}</small></td><td className="when">{lasted(f.from, f.to)}</td></tr>)}</tbody>
      </Table>
    </>
  );
}

// ── Methods ──
const MEANS: [Axis, string][] = [
  ["RECORDED", "It is on record: an event took place, a paper came out, a law was passed. Nobody has weighed it yet."],
  ["OPEN", "It is on record, and the question it asks waits for an answer."],
  ["CONTESTED", "Informed people disagree on it, or evidence speaks against it."],
  ["SETTLED", "The community that judges it accepts it. That can change."],
  ["REVERSED", "It was overturned: a finding refuted, a ruling overruled, a drug withdrawn, a law revoked."],
  ["ABANDONED", "It was given up without a refutation."],
  ["UNRESOLVABLE", "No available evidence can settle it."],
];
function download() {
  const texts = CLAIMS.map((c) => textOf(c) ?? ""), rows = [["claim id", "name", "field", "claim", "step", "date", "status from this day", "community", "what had settled", "settled after a reversal is about the", "reviewed by a person"]] as (string | number)[][];
  for (const c of CLAIMS) c.steps.forEach((s, i) => rows.push([c.id, c.name, FIELDS[c.field], texts[c.n], i + 1, s.date, AXIS_WORD[s.axis].toLowerCase(), WHO[s.who], c.held ?? "", c.after ?? "", c.reviewed ? "yes" : ""]));
  give("epistemic-receipts-curated-steps.csv", "text/csv", `\ufeff${rows.map(csvLine).join("\n")}\n`);
}
export function Methods() {
  const texts = useTexts(), steps = CLAIMS.reduce((n, c) => n + c.steps.length, 0), undated = CLAIMS.reduce((n, c) => n + c.undated, 0), reviewed = CLAIMS.filter((c) => c.reviewed).length, now = (a: Axis) => CLAIMS.filter((c) => statusOn(c, Infinity)!.axis === a).length;
  return (
    <>
      <div className="head plain"><h1>Methods</h1><p className="lead">Where the claims come from, what the statuses mean, how the dates are read, and what to be careful with.</p></div>
      <div className="cols methods">
        <h2>The claims</h2>
        <p>They are the curated part of <a href="https://epistemic-receipts.vercel.app/">Epistemic Receipts</a>, a database of {num(FROM.claims)} claims from public records, of which {num(FROM.changed)} have a documented change of status. These pages use its export of {when(TODAY)}. A language model drafted {num(FROM.curated)} histories, each with a claim, its steps, their dates and a source for each step.</p>
        <p>Some stories were drafted twice or more. Claims with the same first date and mostly the same words were joined by a rule, and further ones by a language model that read them. That leaves the {num(CLAIMS.length)} claims shown here, with {num(steps)} dated steps. Of several versions, these pages show the one that a person reviewed, or else the one with the most steps.</p>
        <h2>Be careful with</h2>
        <ul className="points">
          <li><b>Unchecked drafts.</b> A person has reviewed {reviewed} of the curves shown here. For all others, nobody has compared the dates with their sources yet.</li>
          <li><b>Secondary sources.</b> {num(FROM.wiki)} of the {num(steps)} steps link to Wikipedia, and not to the document itself.</li>
          <li><b>A selection.</b> The subjects were picked, with recent centuries, American law and new drugs in the lead. Counts describe the collection and not the world.</li>
          <li><b>Settled after a reversal.</b> The database has one word for two things: the claim came back, as <a href="#curve-continental-drift">continental drift</a> did, or its reversal is beyond dispute, as with <a href="#curve-pluto-discovery-1930">Pluto</a>. A language model read the receipts of all {CLAIMS.filter((c) => c.after).length} such claims to tell the two apart.</li>
        </ul>
        <h2>The curves</h2>
        <p>A point stands as high as its status: settled on top, then recorded, contested, unresolvable, open, reversed and abandoned. The heights are those of the live site, and they only put the statuses in an order. The line joins the points. It does not say that a claim changed little by little between them.</p>
        <h2>The communities</h2>
        <p>Each step belongs to the community that made or recorded it: the expert literature, institutions, courts, the market, or the public. The lanes under a large curve show what each of them last said, so a lag between them can be seen.</p>
        <h2>The dates</h2>
        <p>A date is as exact as the export has it: a day, a month, a quarter or a year. A month is drawn at its middle, and a year in the middle of the year. Where such a date could stand before or after another step of the same year, recorded comes first, and settled before reversed.</p>
        <p>The export stores years before Christ without a sign. They get it back here where the claim, the step or its source names the year as BCE, and in six cases after reading. For {num(undated)} steps the export has only a placeholder. They are listed with their curve, but not drawn.</p>
        <h2>The words on the board</h2>
        <p>The short names of the claims are made from their addresses in the database. The sentences on the <a href="#home">board</a> and under <a href="#reversals">Reversals</a>, such as “Pluto is the ninth planet”, were written by a language model for these pages, because the claim itself often tells the whole story with its end.</p>
      </div>
      <Table n={5} title="The statuses" className="statuses">
        <thead><tr><th scope="col">Status</th><th scope="col">What it says about a claim</th><th scope="col">Claims with it today</th></tr></thead>
        <tbody>{MEANS.map(([a, t]) => <tr key={a}><th scope="row"><Status axis={a} /></th><td>{t}</td><td>{num(now(a))}</td></tr>)}</tbody>
      </Table>
      <section id="data">
        <h2>The data</h2>
        <p className="intro">The table has one row for each dated step, with its claim, date, status and community. The database is licensed under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. The texts behind the links belong to their publishers.</p>
        <p><button type="button" className="big-button" disabled={!texts} onClick={download}>Download all steps (CSV)</button></p>
        <p className="intro after">Not here yet: the retracted papers, votes, court opinions and other records of the full database. They are on the <a href="https://epistemic-receipts.vercel.app/">live site</a>.</p>
      </section>
    </>
  );
}
export const titleOf = (id: string) => byId.get(id)?.name ?? "Not found";
