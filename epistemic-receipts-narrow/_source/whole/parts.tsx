// Small pieces that several pages use.
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Drawn, SmallCurve, yearOf } from "./curve";
import { AXIS_WORD, FIELDS, WHO_ONE, ended, hue, lately, undatedAxis, useReceipts, wordOf, type Axis, type Claim } from "./data";
import { when } from "./time";

export const num = (n: number) => n.toLocaleString("en-US");
export const many = (n: number, one: string, more = `${one}s`) => `${num(n)} ${n === 1 ? one : more}`;
/** A status is always a colored dot and its word. */
export const Status = ({ axis, children }: { axis: Axis; children?: ReactNode }) => <span className="status"><span aria-hidden="true" style={{ background: hue(axis) }} />{children ?? AXIS_WORD[axis]}</span>;

/** "Settled since 1964", "Reversed in 2006". */
export const Lately = ({ c }: { c: Claim }) => { const { axis, since } = lately(c); return <Status axis={axis}>{axis === "RECORDED" ? "On record" : AXIS_WORD[axis]} {ended(axis) ? "in" : "since"} {yearOf(since)}</Status>; };

/** The card of a claim, with its curve. */
export const Card = ({ c, text }: { c: Claim; text: string | null }) => (
  <a className="claim" href={`#curve-${c.id}`}>
    <span className="claim-top"><b>{c.name}</b></span>
    <Drawn><SmallCurve c={c} /></Drawn>
    <span className="claim-text">{text ?? <span className="wait" />}</span>
    <span className="claim-foot"><Lately c={c} /><span>{FIELDS[c.field]}</span></span>
  </a>
);

/** One receipt, printed: the day, the status, what changed, and the way to the source. `i` counts the undated steps after the dated ones. */
export function Slip({ c, i, brief = false }: { c: Claim; i: number; brief?: boolean }) {
  const [all, again] = useReceipts(c), s = c.steps[i], u = all && all !== "failed" ? all.u[i - c.steps.length] : null, axis = s?.axis ?? (u ? undatedAxis(u[3]) : null), who = s?.who ?? u?.[4], r = all && all !== "failed" ? all.r[i] ?? u : null;
  return (
    <div className={`slip${brief ? " brief" : ""}`} key={`${c.id} ${i}`}>
      <p className="slip-top"><span>{s ? when(s.date) : "No date in the data"}</span><span>Receipt {i + 1} of {c.steps.length + c.undated}</span></p>
      <p className="slip-what">{axis ? <><Status axis={axis}><b>{s ? wordOf(c, i) : AXIS_WORD[axis]}</b></Status> by {WHO_ONE[who!]}</> : " "}</p>
      {r ? (
        <>
          <p className="slip-text">{r[0]}</p>
          {!s && <p className="slip-text soft">Without a date it has no place on the curve.</p>}
          <p className="slip-source"><span>Source</span>{r[1] || "The data name none for this step."}</p>
          {r[2] && <p className="slip-links"><a href={r[2]}>Open the source</a>{s && !brief && <a href={`#day-${s.date.replace(/-Q\d$/, "")}`}>See this day on the board</a>}</p>}
        </>
      ) : all === "failed" ? <p className="slip-text">The receipt could not be loaded. <button type="button" onClick={again}>Try again</button></p> : <p className="slip-text" aria-busy="true"><span className="wait dark" /></p>}
    </div>
  );
}

/** A table that is wider than the screen can be scrolled with the keys too. */
function Scroll({ label, children }: { label: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), [wide, setWide] = useState(false);
  useLayoutEffect(() => { const el = box.current!, fit = () => setWide(el.scrollWidth > el.clientWidth + 1), o = new ResizeObserver(fit); fit(); o.observe(el); return () => o.disconnect(); }, []);
  return <div ref={box} className="scroll" {...(wide ? { tabIndex: 0, role: "region", "aria-label": label } : {})}>{children}</div>;
}
export const Table = ({ n, title, note, children, className = "" }: { n: number; title: string; note?: ReactNode; children: ReactNode; className?: string }) => (
  <div className={`table ${className}`} id={`table-${n}`}>
    <p className="table-title"><b>Table {n} | {title}</b></p>
    <Scroll label={title}><table>{children}</table></Scroll>
    {note && <p className="table-note">{note}</p>}
  </div>
);

/** Gives the reader a file. */
export function give(name: string, type: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type })), a = document.createElement("a");
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export const csvLine = (v: (string | number)[]) => v.map((s) => { const t = String(s); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; }).join(",");
