// The two checks after the blind one, each on its own page: three searches for older papers, and the years of a list that
// people made. Every number in the text is counted from the rows.
import { useState } from "react";
import { AFTERWARDS, DRUGS, LIBRARY, MOVED, SEARCH, UNREAD, median, stepOf, type Paper, type StepKey } from "./data";
import { Apart, Figure } from "./figures";
import { BOTH, ONLY_HERE, ONLY_THERE, PAIRS, older, same, younger, type Pair } from "./lists";
import { Checks, Linked, Row, Table, dated } from "./parts";
import { N, at, lasted, list, num, when } from "./path";

const thousands = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, ",");
const Byline = () => <p className="byline">Research Report, 26 December 2026</p>;

// ── The searches for older papers ──
type Open = Paper & { now: string; back: number; late: boolean };
/** Older by the part of the date that both give: June 1956 is not older than 30 June 1956, and not younger either. */
const compare = (a: string, b: string) => { const n = Math.min(a.length, b.length), x = a.slice(0, n), y = b.slice(0, n); return x < y ? -1 : x > y ? 1 : 0; };
/** The papers by how far they could move a date back. Then the one that would put it later, and last those that can no longer
 *  move it, because an older paper was found since. */
const PAPERS: Open[] = UNREAD.map((p) => { const now = stepOf(p.d, p.key)?.date ?? ""; return { ...p, now, back: now ? at(now) - at(p.would) : Infinity, late: p.answer === "yes" && !!now && compare(p.would, now) > 0 }; }).sort((a, b) => Number(a.late) - Number(b.late) || b.back - a.back);
const READ = LIBRARY.filter((p) => p.result === "yes" || p.result === "no");
/** Where the paper itself is nowhere on the web, its link opens one that cites it. */
const VIA = / \((the link opens a paper that cites it|cited at the link)\)$/;
/** The list counts its papers as "one of the first 38"; here that says nothing. */
const known = (s: string) => s.replace(/ ?Not one of the first 38 papers(?:; found on 26 December 2026)?\./, "").trim();
const shift = ({ now, would, back, late, answer }: Open) => (!now ? "No date was found so far" : late ? "Too late: an older paper was found since" : answer === "no" ? `${lasted(now, would)} later` : compare(would, now) === 0 ? "The same month or year, so it may be older" : `${lasted(would, now)} earlier`);
const SAID: Record<Paper["result"], string> = { yes: "Yes.", no: "No.", "likely yes": "Likely yes.", "likely no": "Likely no.", unread: "Not known.", "found after the search was closed": "Not known." };

/** The papers that could move a date the furthest come first; the others open on demand, and stand in print. */
const FIRST = 10;

/** The median time between two steps with exact dates, as it is and if every paper that nobody has read counted. */
function reach(a: StepKey, b: StepKey) {
  const v = (d: Paper["d"], k: StepKey, most: boolean) => { const s = stepOf(d, k); return !s || s.latest ? null : Math.min(at(s.date), ...(most ? PAPERS.filter((p) => p.d === d && p.key === k && p.answer === "yes").map((p) => at(p.would)) : [])); };
  return [false, true].map((most) => median(DRUGS.flatMap((d) => { const x = v(d, a, most), y = v(d, b, most); return x === null || y === null ? [] : [y - x]; })).toFixed(1));
}
export function Second() {
  const rows = new Set(PAPERS.map((p) => p.d.id + p.key)).size, by = (n: number) => MOVED.filter((m) => m[5] === n), [all, abstracts, marked, read] = SEARCH.last, [half, most] = reach("c", "e"), [wait, longest] = reach("a", "b"), [whole, setWhole] = useState(false);
  return (
    <>
      <div className="head plain">
        <Checks here="second-search" />
        <h1>Looking for older papers</h1>
        <Byline />
        <p className="lead">“First” is the easiest word to get wrong. The papers were looked up in PubMed first, and PubMed does not have everything. So the first trial and the first evidence of harm of all {N} drugs were searched for three more times. The second search moved {num(by(2).length)} dates, the third moved {num(by(3).length)}, and the last one moved none. {PAPERS.length} papers that were found on the way have not been read.</p>
      </div>
      <section className="text">
        <h2>Three more searches</h2>
        <div className="cols three small">
          <p><b>Titles and reference lists.</b> An AI model collected {SEARCH.names} names of the {N} drugs: generic names, brands, research codes, and older and foreign names. It asked Crossref for older titles with any of these names, and went through the reference lists of later papers. That gave {thousands(SEARCH.a[0] + SEARCH.c[0])} works, repeats included: {thousands(SEARCH.a[0])} for the first trial and {thousands(SEARCH.c[0])} for the first evidence of harm.</p>
          <p><b>Inside old journals.</b> A title can leave out the drug or the harm. So the names were also searched for inside the journals that the Internet Archive has scanned, for the {SEARCH.third[0]} first trials and {SEARCH.third[1]} first reports of harm that had a date before 1962.</p>
          <p><b>Abstracts.</b> Then the works that had been set aside by their titles were taken up again. {thousands(abstracts)} of {thousands(all)} have an abstract that can be found, and {marked} of these name the drug together with a harm, or with people who were given it. {read} of those were read. After that the search was closed. A paper that turns up later waits for the next version of the table.</p>
        </div>
      </section>
      <section className="text" id="moved">
        <h2>The {num(MOVED.length)} dates that moved</h2>
        <ul className="cols points">{MOVED.map(([g, k, before, now, why, n]) => { const d = DRUGS.find((x) => x.g === g)!; return <li key={g + k}><b><Row d={d} k={k as StepKey} />.</b> {before ? when(before) : "Not found"} became {when(now)}. {why.replace(/'/g, "’")} <span className="soft">{n === 2 ? "Second" : "Third"} search.</span></li>; })}</ul>
      </section>
      <Table n={5} title={`${PAPERS.length} papers that have not been read`} className={`papers ${whole ? "" : "short"}`} note={<>{!whole && <span className="acts more-rows"><button type="button" onClick={() => setWhole(true)}>Show all {PAPERS.length} papers</button></span>}These papers belong to {rows} rows. No copy was found that opens without a login. A yes would move the date, unless the line says otherwise. If every one of them counted, the median time from the first evidence of harm to the end of sale would go from {half} to {most} years, and the one from the first trial to the approval {wait === longest ? `would stay at ${wait}` : `from ${wait} to ${longest}`}.{AFTERWARDS.map((p) => <span key={p.link}> One more turned up after the search was closed and changes nothing in this version: <a href={p.link}>{p.paper.replace(VIA, "")}</a>, for the row <Row d={p.d} k={p.key} />.</span>)}</>}>
        <thead><tr><th scope="col">Row</th><th scope="col">Paper</th><th scope="col">Date now</th><th scope="col">Could become</th><th scope="col">What the paper has to show, and what is known</th></tr></thead>
        <tbody>{PAPERS.map((p, i) => (
          <tr key={p.link + p.paper + p.key + p.d.id} className={i < FIRST ? undefined : "later"}>
            <th scope="row"><Row d={p.d} k={p.key} /></th>
            <td><a href={p.link}>{p.paper.replace(VIA, "")}</a>{VIA.test(p.paper) && <small>The link opens a paper that cites it.</small>}</td>
            <td>{p.now ? when(p.now) : "not found"}</td>
            <td>{when(p.would)}<small className={p.late || compare(p.would, p.now) === 0 ? "keep" : undefined}>{shift(p)}</small></td>
            <td>{p.question}{p.answer === "no" && <small>Here a no would move the date.</small>}<small className="known"><b>{SAID[p.result]}</b> {known(p.known)}{p.shown !== p.link && <> <a href={p.shown}>Source</a></>}</small></td>
          </tr>
        ))}</tbody>
      </Table>
      <section className="text">
        <h2>{num(READ.length).replace(/^./, (v) => v.toUpperCase())} that could be read after all</h2>
        <p className="intro">These papers stood on the same list until an open copy or the paper’s own abstract was found.</p>
        <ul className="cols points">{READ.map((p) => <li key={p.link + p.key}><b><Row d={p.d} k={p.key} />.</b> <a href={p.link}>{p.paper.replace(VIA, "")}</a>. {p.question} <b>{SAID[p.result]}</b> <Linked>{known(p.known)}</Linked></li>)}</ul>
      </section>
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
          <li><b>Still unread.</b> Some of the papers that could settle a difference <a href="#second-search">have not been read</a>.</li>
        </ul>
        <Differences />
        <p className="table-note">Their years are from the corrected table of 2019 (<a href="https://doi.org/10.1186/s12916-019-1294-9">BMC Medicine 17:56</a>, CC BY 4.0) to the <a href="https://doi.org/10.1186/s12916-016-0553-2">review of 2016</a>. {list(ONLY_HERE.map((d) => d.brand))} {ONLY_HERE.length === 1 ? "is" : "are"} not on their list.{ONLY_THERE.map(({ d, theirs }) => <span key={d.id}> For {d.brand} they give {theirs} as the first report, and no paper was found here.</span>)}</p>
      </section>
    </>
  );
}
