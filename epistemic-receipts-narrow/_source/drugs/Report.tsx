// Research Report: the blind check of the table by a second model, in the markup of the main site's Corrections page.
import { type ReactNode } from "react";
import Link from "next/link";
import { CHECK, CHECKED_DRUGS, GRID, type Cell } from "./check";

const CHIP: Record<string, string> = {
  CORRECTED: "bg-blue-950/60 text-blue-300 border-blue-900/60",
  RESOLVED: "bg-blue-950/60 text-blue-300 border-blue-900/60",
  KEPT: "bg-gray-800/60 text-gray-300 border-gray-700/60",
  OPEN: "bg-orange-950/60 text-orange-300 border-orange-900/60",
};
const Chip = ({ kind }: { kind: string }) => <span className={`text-[10px] font-mono uppercase tracking-widest px-2 py-0.5 rounded border shrink-0 ${CHIP[kind]}`}>{kind}</span>;
const P = ({ children }: { children: ReactNode }) => <p className="text-sm text-gray-400 leading-relaxed">{children}</p>;
const Section = ({ title, children }: { title: string; children: ReactNode }) => <section className="space-y-4"><h2 className="text-base font-semibold text-white border-b border-gray-800 pb-2">{title}</h2>{children}</section>;

// ── The three rows it disputed ──
const DIFFERENCES = [
  {
    kind: "CORRECTED", where: "Rezulin · first label warning", receipt: "rezulin-d",
    title: "The first liver warning dates from the approval itself",
    table: "January 31, 1997", blind: "January 29, 1997", now: "January 29, 1997",
    text: "January 31 is the day the maker filed the printed label with the FDA. The FDA’s reviewer compared that label with the one approved two days earlier, and listed one deleted word and new text on drug interactions. The liver paragraph isn’t among the changes, so the approved label already had it.",
    doc: ["The label and the review (FDA scan)", "https://www.accessdata.fda.gov/drugsatfda_docs/nda/97/020720a_s001_thru_s007.pdf"],
  },
  {
    kind: "CORRECTED", where: "Vioxx · first label warning", receipt: "vioxx-d",
    title: "The date held, but the quote did not name the harm",
    table: "April 11, 2002", blind: "April 11, 2002", now: "Same date, new quote",
    text: "The table quoted an FDA release that told doctors to use caution with heart patients. That line says who needs care and leaves out what the drug did. The 2002 label says that serious cardiovascular events were more common on Vioxx than on naproxen, so the receipt now quotes the label.",
    doc: ["The 2002 label", "https://www.accessdata.fda.gov/drugsatfda_docs/label/2002/21042s7lbl.pdf"],
  },
  {
    kind: "KEPT", where: "Baycol · first published trial", receipt: "baycol-a",
    title: "An older paper exists, but it is about a lab method",
    table: "March 1995", blind: "November 1993", now: "March 1995",
    text: "The 1993 paper describes a way to measure the drug in blood, and reports levels in people who had taken it. Its subject is the method, so the table keeps the 1995 study in healthy men. The rule now says that a paper about a lab method does not count.",
    doc: ["The 1993 paper", "https://pubmed.ncbi.nlm.nih.gov/8123743/"],
  },
];

// ── What it flagged although the dates agreed ──
const FLAGGED = [
  { kind: "RESOLVED", where: "Baycol · first evidence", receipt: "baycol-c", text: "Only the title of the case report had been read. The journal’s page has been opened since, and it describes the patient. The receipt now quotes it." },
  { kind: "OPEN", where: "Seldane · first evidence", receipt: "seldane-c", text: "The FDA wrote in 1992 that the maker had sent doctors a letter in August 1990, four months before the first paper here. No copy of the letter has been found." },
  { kind: "OPEN", where: "Seldane · first warning", receipt: "seldane-d", text: "The month comes from that same 1992 release. The 1990 label has not been seen. The first warning that can be read in full is the boxed one of July 7, 1992." },
  { kind: "OPEN", where: "Baycol · first warning", receipt: "baycol-d", text: "The date is the day the FDA approved the new label. The maker had filed it in July 1998 as a change it could use at once, so the label may have been in use earlier." },
  { kind: "OPEN", where: "Meridia · first evidence", receipt: "meridia-c", text: "A one-page item in Prescrire International from August 2002 has not been read. It would count only if it describes a patient of its own." },
];

const RULES: [string, string][] = [
  ["First trial.", "The paper has to be about a study in which people took the drug."],
  ["First evidence.", "The authors have to tie the harm to the drug. An event in a results table is not enough, and neither is an internal FDA review."],
  ["First warning.", "It is dated by the approval of the label or by the public notice of the change, whichever came first. The day a company filed it goes in the notes."],
  ["Quotes.", "For the harm and the warning, the quoted words have to name the harm. Three more quotes were replaced for this, two for Meridia and one for Seldane."],
  ["Removal.", "It is dated by the first notice that covers every US product with the drug, generics included."],
  ["Documents nobody can open.", "An earlier report that is known but cannot be opened is named in the notes. It does not get a date."],
];
const LIMITS = [
  "Both models come from the same company, so they can share a blind spot.",
  "The rules were changed ten times while these five drugs were filled in, which made agreement on them easier. The next drugs will be a fairer test.",
  "Most papers were read only as abstracts.",
  "The differences were settled by an AI model with the documents open. A person still has to confirm them.",
];

function Tile({ label, n, sub }: { label: string; n: number; sub: string }) {
  return (
    <div className="rounded-lg border border-gray-800 bg-gray-900/40 px-5 py-4">
      <p className="text-xs text-gray-500 font-mono uppercase tracking-widest">{label}</p>
      <p className="mt-1 text-3xl font-semibold text-white tabular-nums">{n}</p>
      <p className="mt-1 text-xs text-gray-500">{sub}</p>
    </div>
  );
}

function GridCell({ c }: { c: Cell }) {
  if (!c.table && !c.blind) return <span className="text-gray-600"><span className="hidden sm:inline">not found</span><span className="sm:hidden" aria-label="not found">–</span></span>;
  const body = c.same
    ? <><span className="hidden sm:inline">{c.table}</span><span className="sm:hidden">{c.table.slice(0, 4)}</span></>
    : <span className="block text-amber-300"><span className="hidden sm:block">{c.table}<span className="block text-amber-300/70">{c.blind}</span></span><span className="sm:hidden">{c.table.slice(0, 4)}</span></span>;
  const label = c.same ? `${c.brand}: both gave ${c.table}` : `${c.brand}: the table gave ${c.table}, the check gave ${c.blind}`;
  return <Link href={`/receipts/${c.id}`} title={label} aria-label={label} className="block py-2 text-gray-300 hover:text-white hover:underline underline-offset-4 transition-colors">{body}</Link>;
}

export default function Report() {
  const link = "text-xs text-gray-500 hover:text-gray-300 transition-colors";
  return (
    <div className="max-w-3xl mx-auto space-y-10 pb-16">
      <div className="space-y-3">
        <p className="text-xs text-gray-500 font-mono uppercase tracking-widest">Research Report · December 25, 2026</p>
        <h1 className="text-2xl sm:text-3xl font-semibold text-white leading-snug">The blind check of the first five drugs</h1>
        <p className="text-sm text-gray-400 leading-relaxed max-w-2xl">
          One AI model, Claude Opus 5.6, found the documents and filled in the table. A second one, Claude Fable 5.2, was given only the rules. It dated all seven steps for each drug itself before it opened the table. Then it compared the two answers and read every document behind the table&apos;s rows. This page shows what it found and what changed because of it.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Tile label="Steps compared" n={CHECK.compared} sub={`${CHECK.drugs} drugs, ${GRID.length} steps each`} />
        <Tile label="Same answer" n={CHECK.same} sub={`${CHECK.sameDates} dates, and ${CHECK.neither} steps neither could find`} />
        <Tile label="Different date" n={CHECK.different} sub="one corrected, one kept" />
      </div>

      <Section title="Every step, side by side">
        <P>A date in gray is the date both gave. Amber marks the two steps where they differed<span className="hidden sm:inline">, with the table&apos;s date first and the check&apos;s date under it</span>. Every date opens its receipt.</P>
        <div className="rounded-lg border border-gray-800 bg-gray-900/40 px-3 sm:px-5 py-2">
          <table className="w-full table-fixed text-left">
            <thead>
              <tr className="border-b border-gray-800 text-[10px] sm:text-xs text-gray-500">
                <th scope="col" className="w-[31%] sm:w-[27%] py-2 pr-2 font-medium">Step</th>
                {CHECKED_DRUGS.map((d) => <th key={d.id} scope="col" className="py-2 font-medium">{d.brand}</th>)}
              </tr>
            </thead>
            <tbody className="font-mono text-[11px]">
              {GRID.map((r) => (
                <tr key={r.key} className="border-b border-gray-800/60 last:border-0 align-middle">
                  <th scope="row" className="py-2 pr-2 font-sans text-xs font-normal text-gray-400 leading-snug">{r.name}</th>
                  {r.cells.map((c) => <td key={c.id}><GridCell c={c} /></td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="Where it disagreed">
        <P>Two dates differed, and one row had the right date with words that did not prove it. Each was settled by opening the documents again.</P>
        {DIFFERENCES.map((e) => (
          <article key={e.where} className="rounded-lg border border-gray-800 bg-gray-900/40 px-5 py-5 space-y-3">
            <header className="flex items-start gap-3 flex-wrap"><Chip kind={e.kind} /><span className="text-xs font-mono text-gray-400">{e.where}</span></header>
            <h3 className="text-sm font-semibold text-white leading-snug">{e.title}</h3>
            <dl className="grid grid-cols-3 gap-3">
              {[["Table", e.table], ["Blind check", e.blind], ["Now", e.now]].map(([dt, dd], i) => (
                <div key={dt}><dt className="text-[10px] font-mono uppercase tracking-widest text-gray-500">{dt}</dt><dd className={`mt-1 text-xs sm:text-sm ${i === 2 ? "text-white" : "text-gray-300"}`}>{dd}</dd></div>
              ))}
            </dl>
            <P>{e.text}</P>
            <div className="flex gap-3 flex-wrap pt-2 border-t border-gray-800">
              <Link href={`/receipts/${e.receipt}`} className={link}>Receipt &rarr;</Link>
              <a href={e.doc[1]} className={link}>{e.doc[0]} &rarr;</a>
            </div>
          </article>
        ))}
      </Section>

      <Section title="What a person should look at">
        <P>These dates agreed, but the check flagged them because something about the proof is thin.</P>
        <div className="rounded-lg border border-gray-800 bg-gray-900/40 divide-y divide-gray-800">
          {FLAGGED.map((f) => (
            <Link key={f.receipt} href={`/receipts/${f.receipt}`} className="group block px-5 py-4 space-y-1.5 hover:bg-gray-900/70 transition-colors">
              <p className="flex items-center gap-3 flex-wrap"><Chip kind={f.kind} /><span className="text-xs font-mono text-gray-400 group-hover:text-gray-200 transition-colors">{f.where}</span></p>
              <P>{f.text}</P>
            </Link>
          ))}
        </div>
      </Section>

      <Section title="What changed in the rules">
        <P>The check listed 13 places where a rule was unclear, read in two ways, or applied unevenly. These are the main ones, as they stand now.</P>
        <ul className="space-y-2 text-sm text-gray-400 leading-relaxed">{RULES.map(([b, t]) => <li key={b}><span className="text-gray-300 font-medium">{b}</span> {t}</li>)}</ul>
      </Section>

      <Section title="What this check cannot show">
        <ul className="list-disc pl-5 space-y-1.5 text-sm text-gray-400 leading-relaxed">{LIMITS.map((l) => <li key={l}>{l}</li>)}</ul>
      </Section>

      <footer className="pt-4 border-t border-gray-800 flex flex-wrap gap-6 text-sm text-gray-500">
        <Link href="/methodology" className="hover:text-amber-400 transition-colors">The seven steps →</Link>
        <Link href="/settling-curve" className="hover:text-amber-400 transition-colors">All settling curves →</Link>
      </footer>
    </div>
  );
}
