// The two checks after the blind one, each on its own page: a second search for older papers, and the years of a list that
// people made. Every number in the text is counted from the rows.
import { useState, type ReactNode } from "react";
import { LIBRARY, MOVED, SEARCH, stepOf, type Paper } from "./data";
import { Apart, Figure } from "./figures";
import { BOTH, ONLY_HERE, ONLY_THERE, PAIRS, older, same, younger, type Pair } from "./lists";
import { Checks, Row, Table, dated } from "./parts";
import { N, at, lasted, list, num, when } from "./path";

const thousands = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, ",");
const Byline = () => <p className="byline">Research Report, 26 December 2026</p>;

// ── The second search ──
/** The papers by how far they could move a date back. Those that would put it later come last. */
const PAPERS = LIBRARY.map((p) => { const now = stepOf(p.d, p.key)?.date ?? ""; return { ...p, now, back: now ? at(now) - at(p.would) : Infinity }; }).sort((a, b) => b.back - a.back);
/** Where the paper itself is nowhere on the web, its link opens one that cites it. */
const VIA = / \((the link opens a paper that cites it|cited at the link)\)$/;
/** What the web shows about a paper that nobody here has read, by a piece of its link. Take a hint out once the paper is read. */
const HINTS: Record<string, ReactNode> = {
  "0003-4819-73-4-575": <>Probably a no: the journal’s own <a href="https://www.acpjournals.org/doi/10.7326/0003-4819-73-4-575">abstract</a>, open to all, says that five patients were treated without untoward effects.</>,
  "nlm.nih.gov/6970895": <>Probably a yes: a <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC2213249/">later article</a> says that this letter reported anaphylactic shock.</>,
  "nlm.nih.gov/2900995": <>Probably a no: a <a href="https://www.mayoclinicproceedings.org/article/S0025-6196(12)62252-6/fulltext">later review</a> lists her among the overdoses, with the dose unknown.</>,
  "978-3-642-68023-6_80": <>The publisher’s page shows one patient, a woman of 19 who took the drug for 140 days. It does not show how the pregnancy ended.</>,
  "S0140-6736(95)90595-2": <>A letter that only counts reports sent to the FDA would not count.</>,
};
const hint = (link: string) => Object.entries(HINTS).find(([k]) => link.includes(k))?.[1];
const shift = ({ now, would, back }: Paper & { now: string; back: number }) => (!now ? "No date was found so far" : back > 0 ? `${lasted(would, now)} earlier` : `${lasted(now, would)} later`);
export function Second() {
  const all = SEARCH.a[0] + SEARCH.c[0], opened = SEARCH.a[1] + SEARCH.c[1], rows = new Set(LIBRARY.map((p) => p.d.id + p.key)).size;
  return (
    <>
      <div className="head plain">
        <Checks here="second-search" />
        <h1>Looking for older papers</h1>
        <Byline />
        <p className="lead">“First” is the easiest word to get wrong. Most papers here were found through PubMed, and PubMed does not have everything. So the first trial and the first evidence of harm of all {N} drugs were searched for a second time. {MOVED.length ? `${MOVED.length === 1 ? "One date" : `${MOVED.length} dates`} moved.` : "No date moved."} {LIBRARY.length} papers that could still move one wait for a library.</p>
      </div>
      <section className="text">
        <h2>What was searched</h2>
        <div className="cols">
          <p>An AI model collected {SEARCH.names} names of the {N} drugs: generic names, brands, research codes, and older and foreign names. It asked Crossref for titles with any of these names that are older than the date here. It also went through the reference lists of later papers about the drug and the harm.</p>
          <p>That gave {thousands(all)} works, repeats included: {thousands(SEARCH.a[0])} for the first trial and {thousands(SEARCH.c[0])} for the first evidence of harm. {opened} of them were opened and turned out not to count. Titles were sorted by rules on words first, so a harm that no title names can have been missed.</p>
        </div>
      </section>
      <Table n={5} title={`${LIBRARY.length} papers for the library`} className="papers" note={<>These papers belong to {rows} rows. A yes would move the date, unless the line says otherwise.</>}>
        <thead><tr><th scope="col">Row</th><th scope="col">Paper</th><th scope="col">Date now</th><th scope="col">Could become</th><th scope="col">What the paper has to show</th></tr></thead>
        <tbody>{PAPERS.map((p) => (
          <tr key={p.link + p.key + p.d.id}>
            <th scope="row"><Row d={p.d} k={p.key} /></th>
            <td><a href={p.link}>{p.paper.replace(VIA, "")}</a>{VIA.test(p.paper) && <small>No copy was found. The link opens a paper that cites it.</small>}</td>
            <td>{p.now ? when(p.now) : "not found"}</td>
            <td>{when(p.would)}<small>{shift(p)}</small></td>
            <td>{p.question}{p.answer === "no" && <small>Here a no would move the date.</small>}{hint(p.link) && <small>{hint(p.link)}</small>}</td>
          </tr>
        ))}</tbody>
      </Table>
    </>
  );
}

// ── Two lists ──
const span = (n: number) => `${Math.abs(n)} ${Math.abs(n) === 1 ? "year" : "years"}`;
type Tab = "older" | "younger" | "sale";
function Differences() {
  const [show, setShow] = useState<Tab>("older"), rows: Record<Tab, Pair[]> = { older: older("c"), younger: younger("c"), sale: [...older("e"), ...younger("e")] };
  const tabs: [Tab, string][] = [["older", "First evidence, older here"], ["younger", "First evidence, older on their list"], ["sale", "Removal"]];
  return (
    <>
      <div className="sort tabs" role="group" aria-label="Which differences to show"><span>Show</span>{tabs.map(([v, t]) => <button key={v} type="button" aria-pressed={show === v} onClick={() => setShow(v)}>{t} ({rows[v].length})</button>)}</div>
      <Table n={6} title="Where the two lists give different years, and why" className="apart">
        <thead><tr><th scope="col">Row</th><th scope="col">Their list</th><th scope="col">Here</th><th scope="col">Apart</th><th scope="col">Why they differ</th></tr></thead>
        <tbody>{rows[show].map((p) => <tr key={p.d.id + p.key}><th scope="row"><Row d={p.d} k={p.key} /></th><td>{p.theirs}</td><td>{dated(p.ours)}</td><td>{span(p.apart)}<small>{p.apart < 0 ? "older here" : "older there"}</small></td><td>{p.why}</td></tr>)}</tbody>
      </Table>
    </>
  );
}
export function TwoLists() {
  const c = PAIRS.c.length, e = PAIRS.e.length, late = younger("e"), quiet = late.filter((p) => p.ours.latest).length, first = older("c")[0], close = PAIRS.c.filter((p) => Math.abs(p.apart) <= 1).length;
  return (
    <>
      <div className="head plain">
        <Checks here="two-lists" />
        <h1>Next to a list made by people</h1>
        <Byline />
        <p className="lead">Onakpoya, Heneghan and Aronson at Oxford listed 462 withdrawn medicines, with the year of the first reported reaction and of the first withdrawal anywhere in the world. {BOTH} of the {N} drugs are on both lists. The first report of harm falls in the same year for {same("c").length} of {c}. For {older("c").length} this record goes further back, and for {younger("c").length} theirs does.</p>
      </div>
      <Figure n={5} title="How far apart the two lists are." file="fig-5-two-lists" draw={Apart}
        caption={<><b>a</b>, First published evidence of the harm, {c} drugs. <b>b</b>, Removal, {e} drugs. Each dot is a drug: gray for the same year on both lists, solid where this record has the older date, open where theirs has it.</>} />
      <section className="text">
        <h2>What a date with its document adds</h2>
        <div className="cols">
          <p>Their list says in what year. A receipt says on what day, in which document and in which words, so a reader can check it or argue with it.{first.d.g === "phenacetin" && <> For {first.d.brand} their list has {first.theirs}. The receipt here opens a paper of {when(first.ours.date)}, in which two patients turned blue.</>}</p>
          <p>{close} of the {c} first reports are at most one year apart. That is a check from outside: people made that list, and nobody used it to fill in this one. It names no source for its years, so none of them changed a date here. They only showed where to look again.</p>
        </div>
      </section>
      <section className="text">
        <h2>Why the years differ</h2>
        <ul className="cols points">
          <li><b>Which harm.</b> Their first report can be of another harm, of a milder case or of an overdose. This record counts only the harm that the FDA gave as its reason, and a first case has to be as bad as the FDA’s words.</li>
          <li><b>Where.</b> Theirs is the first withdrawal anywhere in the world. Here a removal is the end of sale in the United States, which came later for {late.length} drugs.</li>
          <li><b>Quiet endings.</b> For {num(quiet)} of those {late.length} drugs nobody announced the end of sale, so this record only has a day by which it had happened.</li>
          <li><b>Still unread.</b> Some of the papers that would settle a difference <a href="#second-search">wait for a library</a>.</li>
        </ul>
        <Differences />
        <p className="table-note">Their years are from the corrected table of 2019 (<a href="https://doi.org/10.1186/s12916-019-1294-9">BMC Medicine 17:56</a>, CC BY 4.0) to the <a href="https://doi.org/10.1186/s12916-016-0553-2">review of 2016</a>. {list(ONLY_HERE.map((d) => d.brand))} {ONLY_HERE.length === 1 ? "is" : "are"} not on their list.{ONLY_THERE.map(({ d, theirs }) => <span key={d.id}> For {d.brand} they give {theirs} as the first report, and no paper was found here.</span>)}</p>
      </section>
    </>
  );
}
