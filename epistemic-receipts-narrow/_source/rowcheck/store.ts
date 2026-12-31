// The answers. They stay in this browser until they are downloaded, and a downloaded file can be loaded again.
import { useSyncExternalStore } from "react";
import type { Wrong } from "./planted";
import { FROM, LOOK, ROWS, mistaken, type Row } from "./rows";

export type Say = "yes" | "no" | "unsure" | "cant";
/** `opened`: the document was opened from the page. `pic`: it was not, but the pieces of its page were shown. `secs`: from seeing the row to the answer, ten minutes at most. */
export type Answer = { a: Say; wrong: Wrong[]; says: string; at: string; secs: number; opened: boolean; pic?: boolean; print: string };
export type Found = Answer & { caught: boolean };
/** `again`: rows for a second look, each with the letter of its reason. They come up before the rest. */
export type Saved = { rows: Record<string, Answer>; planted: Record<string, Found>; again: [string, string][]; mix: boolean; filed: number };

declare const CHANGED_ONLY: boolean;
/** The page with the changed rows keeps its answers apart, so the check of all 300 rows stays as it was. */
const KEY = CHANGED_ONLY ? "er-row-check-four" : "er-row-check", NEW: Saved = { rows: {}, planted: {}, again: [], mix: true, filed: 0 };
/** An answer to a row that has changed since is dropped, and so is a second look at a row that is gone. */
const sound = (s: Saved): Saved => ({ ...s, again: s.again.filter(([id]) => ROWS.some((r) => r.id === id)), rows: Object.fromEntries(Object.entries(s.rows).filter(([id, x]) => ROWS.find((r) => r.id === id)?.print === x.print)) });
/** False if this browser keeps nothing, for example in a private window. */
export let keeps = true;
function load(old: Saved): Saved { try { const t = localStorage.getItem(KEY); return t ? sound({ ...NEW, ...JSON.parse(t) }) : NEW; } catch { keeps = false; return old; } }

let saved = load(NEW);
const heard = new Set<() => void>(), tell = () => heard.forEach((f) => f());
export function change(f: (s: Saved) => Saved) {
  // Another tab may have saved something in the meantime.
  saved = f(keeps ? load(saved) : saved);
  try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { keeps = false; }
  tell();
}
window.addEventListener("storage", (e) => { if (e.key === KEY || e.key === null) { saved = load(saved); tell(); } });
export const useSaved = () => useSyncExternalStore((f) => { heard.add(f); return () => { heard.delete(f); }; }, () => saved);

export const count = (s: Saved, a?: Say) => ROWS.filter((r) => (a ? s.rows[r.id]?.a === a : s.rows[r.id])).length;
/** The next row: first the ones for a second look, then those without an answer, in both cases from this one on and then from the top. */
export function next(s: Saved, from = 0): Row | null {
  const i = s.again.findIndex(([id]) => id === ROWS[from - 1]?.id), look = [...s.again.slice(i + 1), ...s.again.slice(0, Math.max(i, 0))];
  return ROWS.find((r) => r.id === look[0]?.[0]) ?? [...ROWS.slice(from), ...ROWS.slice(0, from)].find((r) => r.n !== from && !s.rows[r.id]) ?? null;
}
/** Reads a link with rows for a second look: "again=", the second in which it was made, and the rows, each with the letter of its reason. Rows answered since then are left out. */
export function asked(hash: string, s: Saved): [string, string][] {
  const [made, ...v] = hash.replace("again=", "").split(","), since = Number(made) * 1000;
  return v.map((x) => /^(.+)-([a-z])$/.exec(x)).filter((m) => m && LOOK[m[2]] && ROWS.some((r) => r.id === m[1]) && !(Date.parse(s.rows[m[1]]?.at) > since)).map((m) => [m![1], m![2]]);
}
/** Seconds that a row took so far, in the middle. */
export function pace(s: Saved): number | null {
  const v = Object.values(s.rows).map((x) => x.secs).filter((n) => n > 0).sort((a, b) => a - b);
  return v.length < 8 ? null : v[v.length >> 1];
}

// ── The file ──
const HEAD = ["kind", "drug", "step", "date", "what changed", "exact words", "link", "answer", "what is wrong", "what the document says", "answered at", "seconds", "document opened", "planted mistake caught", "table"];
const WORD: Record<Say, string> = { yes: "yes", no: "no", unsure: "not sure", cant: "could not open" };
function line(kind: "row" | "planted", r: Row, x: Answer | Found) {
  return [kind, r.d.g, r.key, r.date, r.what, r.words, r.url, WORD[x.a], x.wrong.join("; "), x.says, x.at, String(x.secs), x.opened ? "yes" : x.pic ? "picture" : "no", kind === "planted" ? ((x as Found).caught ? "yes" : "no") : "", FROM];
}
export function csv(s: Saved): string {
  const q = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v), out = [HEAD];
  for (const r of ROWS) { if (s.planted[r.id]) out.push(line("planted", mistaken(r), s.planted[r.id])); if (s.rows[r.id]) out.push(line("row", r, s.rows[r.id])); }
  return `\ufeff${out.map((v) => v.map(q).join(",")).join("\n")}\n`;
}
function parse(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = [], cell = "", quoted = false;
  for (let i = text.charCodeAt(0) === 0xfeff ? 1 : 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
/** Adds the answers of a file. Where both have one for the same row, the later answer stays. Gives the number of rows in the file. */
export function take(text: string): number {
  const [head, ...body] = parse(text);
  if (!head || HEAD.some((h) => !head.includes(h))) throw new Error("not a file from this page");
  let n = 0;
  change((s) => {
    const rows = { ...s.rows }, planted = { ...s.planted };
    for (const v of body) {
      const at = (h: string) => v[head.indexOf(h)] ?? "", kind = at("kind"), r = ROWS.find((x) => x.d.g === at("drug") && x.key === at("step") && x.url === at("link") && (kind === "planted" ? !!x.plant : x.date === at("date") && x.words === at("exact words") && x.what === at("what changed")));
      const a = (Object.keys(WORD) as Say[]).find((k) => WORD[k] === at("answer"));
      if (!r || !a) continue;
      const x: Answer = { a, wrong: at("what is wrong").split("; ").filter(Boolean) as Wrong[], says: at("what the document says"), at: at("answered at"), secs: Number(at("seconds")) || 0, opened: at("document opened") === "yes", pic: at("document opened") === "picture" || undefined, print: r.print };
      if (kind === "row") { n++; if (!rows[r.id] || rows[r.id].at < x.at) rows[r.id] = x; }
      else if (!planted[r.id] || planted[r.id].at < x.at) planted[r.id] = { ...x, caught: at("planted mistake caught") === "yes" };
    }
    return { ...s, rows, planted };
  });
  return n;
}
export function download(s: Saved) {
  const now = new Date(), day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((x) => String(x).padStart(2, "0")).join("-");
  const url = URL.createObjectURL(new Blob([csv(s)], { type: "text/csv" })), a = document.createElement("a");
  a.href = url; a.download = `row-check-${CHANGED_ONLY ? "four-" : ""}${day}.csv`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  change((v) => ({ ...v, filed: count(v) }));
}
