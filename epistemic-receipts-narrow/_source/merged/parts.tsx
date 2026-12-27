// Small pieces that several pages use.
import { useEffect, useState, type ReactNode } from "react";
import { DRUGS, stepOf, type Axis, type Drug, type Step, type StepKey } from "./data";
import { hue } from "./lanes";
import { AXIS_WORD, lower, when } from "./path";
import { Cite, REFS } from "./refs";

/** A status is always a colored dot and its word. */
export const Status = ({ axis, children }: { axis: Axis; children?: ReactNode }) => <span className="status"><span aria-hidden="true" style={{ background: hue(axis) }} />{children ?? AXIS_WORD[axis]}</span>;

/** A journal notice changes no status. It has the open diamond of the figures. */
export const Flag = ({ children }: { children: ReactNode }) => <span className="status flag"><span aria-hidden="true" />{children}</span>;

/** "by 30 April 1963" where the record only shows that a step had happened by that day. */
export const dated = (s: Step, short = false) => `${s.latest ? "by " : ""}${when(s.date, short)}`;

export const Receipt = ({ s, children }: { s: Step; children: ReactNode }) => <a href={`#receipt-${s.id}`}>{children}</a>;
const SHORT: Record<StepKey, string> = { a: "first trial", b: "FDA approval", c: "first evidence", d: "first label warning", e: "removal", f: "end of approval", g: "journal notice" };
/** One drug's row for one step, named and cited. */
export const Row = ({ d, k }: { d: Drug; k: StepKey }) => { const s = stepOf(d, k); return s ? <><Receipt s={s}>{d.brand}, {SHORT[k]}</Receipt><Cite s={s} /></> : <a href={`#drug-${d.id}`}>{d.brand}, {SHORT[k]}</a>; };

/** The three checks of the table, each on its own page. */
const CHECKS = [["research-report", "Blind check"], ["second-search", "Older papers"], ["two-lists", "A list made by people"]] as const;
export const Checks = ({ here }: { here: (typeof CHECKS)[number][0] }) => <nav className="checks" aria-label="The three checks">{CHECKS.map(([id, text]) => <a key={id} href={`#${id}`} aria-current={id === here ? "page" : undefined}>{text}</a>)}</nav>;

/** One receipt, printed: the day, the step, the exact words and the way to the document. */
export function Slip({ d, s }: { d: Drug | null; s: Step | null }) {
  if (!d) return null;
  if (!s) return <div className="slip none"><p className="slip-top"><span>{d.brand}</span><span>No receipt yet</span></p></div>;
  return (
    <div className="slip" key={s.id}>
      <p className="slip-top"><span>Receipt {d.steps.indexOf(s) + 1} of {d.steps.length}</span><span>{dated(s)}</span></p>
      <p className="slip-what"><b>{d.brand}</b>, {lower(s.name)}</p>
      <q>{s.quote}</q>
      <p className="slip-links"><a href={`#receipt-${s.id}`}>Open the receipt</a><a href={s.url}>Open the document</a></p>
    </div>
  );
}

/** Links written out in a note become links that name their site. */
export const Linked = ({ children }: { children: string }) => <>{children.split(/(https?:\/\/[^\s]+)/).map((p, i) => { if (i % 2 === 0) return p; const [, url, rest] = /^(.*?)([).,;:]*)$/.exec(p)!, open = (url.match(/\(/g) ?? []).length > (url.match(/\)/g) ?? []).length && rest.startsWith(")") ? 1 : 0; return <span key={i}><a href={url + rest.slice(0, open)}>{new URL(url).hostname.replace(/^www\./, "")}</a>{rest.slice(open)}</span>; })}</>;

export const Table = ({ n, title, note, children, className = "" }: { n: number; title: string; note?: ReactNode; children: ReactNode; className?: string }) => (
  <div className={`table ${className}`} id={`table-${n}`}>
    <p className="table-title"><b>Table {n} | {title}</b></p>
    <div className="scroll"><table>{children}</table></div>
    {note && <p className="table-note">{note}</p>}
  </div>
);

export function csv() {
  const q = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const rows = [["drug", "name here", "step", "date", "by this date", "status after it", "what changed", "exact words", "document", "kind of record", "link", "notes", "who found the quoted words again", "why a program could not", "where the words stand"]];
  for (const d of DRUGS) {
    for (const s of d.steps) rows.push([d.g, d.brand, s.name, s.date, s.latest ? "yes" : "", s.key === "g" ? "no change" : AXIS_WORD[s.toAxis].toLowerCase(), s.reason, s.quote, s.title, s.kind, s.url, s.note, { program: "a program", scan: "a program, in the machine-read text of a scan", model: "an AI model" }[s.seen.by], s.seen.why, s.seen.where]);
    for (const m of d.missing) rows.push([d.g, d.brand, m.name, "not found", "", "", "", "", "", "", "", m.note, "", "", ""]);
  }
  const url = URL.createObjectURL(new Blob(["\ufeff" + rows.map((r) => r.map(q).join(",")).join("\n") + "\n"], { type: "text/csv" })), a = document.createElement("a");
  a.href = url; a.download = "epistemic-receipts-drugs.csv"; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Rest the pointer on a reference number, or tab to it, and the reference shows without leaving the page. */
export function RefTip() {
  const [tip, setTip] = useState<{ n: number; x: number; y: number; below: boolean } | null>(null);
  useEffect(() => {
    const show = (e: Event) => {
      if (e.type === "pointerover" && (e as PointerEvent).pointerType !== "mouse") return;
      const a = (e.target as Element).closest?.('sup a[href^="#ref-"]');
      if (!a || (e.type === "focusin" && !a.matches(":focus-visible"))) return setTip(null);
      const r = a.getBoundingClientRect(), half = Math.min(170, window.innerWidth / 2 - 12), below = r.top < 200;
      setTip({ n: +a.getAttribute("href")!.slice(5), x: Math.max(half + 12, Math.min(window.innerWidth - half - 12, r.left + r.width / 2)), y: below ? r.bottom + 6 : r.top - 6, below });
    };
    const hide = () => setTip(null), esc = (e: KeyboardEvent) => { if (e.key === "Escape") hide(); };
    document.addEventListener("pointerover", show); document.addEventListener("focusin", show); document.addEventListener("focusout", hide); document.addEventListener("keydown", esc); window.addEventListener("scroll", hide, { passive: true }); window.addEventListener("hashchange", hide);
    return () => { document.removeEventListener("pointerover", show); document.removeEventListener("focusin", show); document.removeEventListener("focusout", hide); document.removeEventListener("keydown", esc); window.removeEventListener("scroll", hide); window.removeEventListener("hashchange", hide); };
  }, []);
  const ref = tip && REFS[tip.n - 1];
  return ref ? <div className={`card tip ${tip.below ? "below" : ""}`} role="tooltip" style={{ left: tip.x, top: tip.y }}><p><b>{ref.n}.</b> {ref.text}</p></div> : null;
}
