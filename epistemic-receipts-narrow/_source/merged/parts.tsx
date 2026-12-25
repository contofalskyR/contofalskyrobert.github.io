// Small pieces that several pages use.
import { useEffect, useState, type ReactNode } from "react";
import { DRUGS, type Axis, type Drug } from "../drugs/data";
import { REFS } from "../journal/refs";
import { hue } from "./figures";
import { AXIS_WORD, timeIn } from "./path";

/** A status is always a colored square and its word. */
export const Status = ({ axis, children }: { axis: Axis; children?: ReactNode }) => <span className="status"><span aria-hidden="true" style={{ background: hue(axis) }} />{children ?? AXIS_WORD[axis]}</span>;

/** A journal notice changes no status. It has the open diamond of the figures. */
export const Flag = ({ children }: { children: ReactNode }) => <span className="status flag"><span aria-hidden="true" />{children}</span>;

/** The band across the top: how the time was shared between the four statuses, for one drug or for all of them. */
export function Band({ d }: { d: Drug | null }) {
  return <div className="band" aria-hidden="true">{timeIn(d ? [d] : DRUGS).filter((t) => t.years > 0).map((t) => <span key={t.axis} style={{ flexGrow: t.years, background: hue(t.axis) }} />)}</div>;
}

export const Table = ({ n, title, note, children, className = "" }: { n: number; title: string; note?: ReactNode; children: ReactNode; className?: string }) => (
  <div className={`table ${className}`} id={`table-${n}`}>
    <p className="table-title"><b>Table {n} | {title}</b></p>
    <div className="scroll"><table>{children}</table></div>
    {note && <p className="table-note">{note}</p>}
  </div>
);

export function csv() {
  const q = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const rows = [["drug", "brand", "step", "date", "status after it", "what changed", "exact words", "document", "kind of record", "link", "notes"]];
  for (const d of DRUGS) {
    for (const s of d.steps) rows.push([d.name, d.brand, s.name, s.date, s.key === "g" ? "no change" : AXIS_WORD[s.toAxis].toLowerCase(), s.reason, s.quote, s.title, s.kind, s.url, s.note]);
    for (const m of d.missing) rows.push([d.name, d.brand, m.name, "not found", "", "", "", "", "", "", m.note]);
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
