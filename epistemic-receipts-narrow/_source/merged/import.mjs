// Reads the table of the drug paper and writes merged/rows.json, the only data the combined site uses.
//   npm run import -- ../../../epistemic-receipts-narrow      (the folder of the private repository with data/ and docs/)
// It changes no date, quote or link. It takes the signs at the start of a note apart, compares the blind check with the
// numbers in its own report, and stops if anything in the table does not add up.
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const root = path.resolve(process.argv[2] ?? "../../../epistemic-receipts-narrow");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8").replace(/^\ufeff/, "");
const wrong = [], look = [];

/** Comma-separated values with quoted cells. */
function table(file) {
  const text = read(file), rows = [];
  let row = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c; }
    else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...rest] = rows;
  return rest.filter((r) => r.length > 1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}

const STEPS = "abcdefg", NONE = "not found";
const trails = table("data/trails.csv"), facts = table("data/drugs.csv"), list = table("data/list.csv"), blind = table("docs/paper/blind-review.csv");
const key = (s) => s.toLowerCase().replace(/[^a-z]/g, "");

// ── The signs at the start of a note ──
/** "At the latest: Open by hand: the site refuses scripts. The rest" gives the signs, the reason and the rest. */
function signs(note) {
  const flags = [];
  let rest = note.trim(), hand = "", m;
  for (;;) {
    if ((m = /^At the latest:\s*/.exec(rest))) flags.push("latest");
    else if ((m = /^Animals:\s*/.exec(rest))) flags.push("animals");
    else if ((m = /^Partly:\s*/.exec(rest))) flags.push("partly");
    else if ((m = /^Reformulated:\s*/.exec(rest))) flags.push("reformulated");
    else if ((m = /^Rule\?:?\s*/.exec(rest))) flags.push("rule");
    else if ((m = /^Open by hand:\s*(.+?)(?:\.\s+|\.?$)/s.exec(rest))) { flags.push("hand"); hand = m[1].trim(); }
    else break;
    rest = rest.slice(m[0].length);
  }
  // The sign can also stand further on in the note.
  if (!hand && (m = /\bOpen by hand(?::\s*(.+?)| if (?:the )?(.+?))\.(?:\s+|$)/s.exec(rest))) { flags.push("hand"); hand = m[1] ? m[1].trim() : "the site may refuse programs"; rest = (rest.slice(0, m.index) + rest.slice(m.index + m[0].length)).trim(); }
  if (/Rule\?:?\s*/.test(rest)) { rest = rest.replace(/Rule\?:?\s*(\w)/g, (_, c) => c.toUpperCase()); if (!flags.includes("rule")) flags.push("rule"); }
  return { flags, hand, rest: rest.charAt(0).toUpperCase() + rest.slice(1) };
}

// ── The drugs ──
const names = [...new Set(trails.map((r) => r.drug))];
const drugs = names.map((g) => {
  const f = facts.find((x) => x.drug === g);
  const entries = list.filter((x) => x.counts === "yes"), k = key(g), words = (s) => s.toLowerCase().split(/[^a-z]+/).filter(Boolean).sort().join(" ");
  const law = entries.find((x) => words(x.entry) === words(g)) ?? entries.find((x) => key(x.entry) === k) ?? entries.find((x) => key(x.entry).startsWith(k));
  if (!f) wrong.push(`${g}: no line in drugs.csv`);
  if (!law) wrong.push(`${g}: no entry in list.csv`);
  const rows = trails.filter((r) => r.drug === g).sort((p, q) => STEPS.indexOf(p.step) - STEPS.indexOf(q.step));
  for (const s of STEPS) { const n = rows.filter((r) => r.step === s).length; if (n === 0 || (n > 1 && s !== "g")) wrong.push(`${g} ${s}: ${n} rows`); }
  return {
    g, brand: f?.["US brand name"] ?? "", maker: f?.maker ?? "", use: f?.["what it was for"] ?? "", harm: f?.harm ?? "", nda: f?.["application number"] ?? "", end: f?.["how the sale ended"] ?? "",
    entry: law?.entry ?? "", law: law?.["FDA's wording"] ?? "",
    s: rows.map((r) => {
      const { flags, hand, rest } = signs(r.notes), at = `${g} ${r.step}`;
      if (r.date !== NONE) {
        if (!/^\d{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?)?$/.test(r.date)) wrong.push(`${at}: the date ${r.date}`);
        if (!/^https?:\/\//.test(r.link)) wrong.push(`${at}: no link`);
        if (!r["exact words"]) wrong.push(`${at}: no quoted words`);
        if (r["exact words"].split(/\s+/).filter((w) => w !== "[…]").length >= 25) look.push(`${at}: 25 words or more`);
      } else if (r.link || r["exact words"]) wrong.push(`${at}: not found, but with a link or words`);
      if (flags.includes("rule")) look.push(`${at}: still marked "Rule?"`);
      return [r.step, r.date === NONE ? "" : r.date, flags.join(" "), r["what changed"], r["exact words"], r["document title"], r["kind of record"], r.link, rest, hand, ...(r["checked by me"] || r["checked by a second person"] ? [r["checked by me"], r["checked by a second person"]] : [])];
    }),
  };
});
if (names.length !== list.filter((x) => x.counts === "yes").length) wrong.push(`${names.length} drugs in the table, ${list.filter((x) => x.counts === "yes").length} entries that count in the list`);

// ── The blind check: a line per difference; every other step agreed ──
const check = blind.map((r) => [r.drug, r.step, r["table before"] === NONE ? "" : r["table before"], r.helper === NONE ? "" : r.helper, r["table after"] === NONE ? "" : r["table after"], r.reason]);
for (const [g, s, before, helper] of check) { if (!names.includes(g)) wrong.push(`blind check: ${g} is not in the table`); if (before === helper) wrong.push(`blind check: ${g} ${s} is no difference`); }
const ten = names.slice(5, 15), rest = names.slice(15), differ = (set, s) => check.filter(([g, k]) => set.includes(g) && (!s || k === s)).length;
const report = read("docs/paper/blind-review.md");
for (const s of STEPS) {
  const line = report.split("\n").find((l) => l.startsWith(`| ${s},`)) ?? "", [, a, b] = /\| (\d+) of 10 \| (\d+) of 39 \|/.exec(line) ?? [];
  if (+a !== 10 - differ(ten, s) || +b !== 39 - differ(rest, s)) wrong.push(`blind check, step ${s}: the report says ${a} and ${b}, the lines give ${10 - differ(ten, s)} and ${39 - differ(rest, s)}`);
}

// What the author decided after the blind check, from the two tables of the report: row, dates, reason.
const later = (report.split(/^## Changed later by decision\s*$/m)[1] ?? "").split(/^## /m)[0], decided = [];
for (const l of later.split("\n")) {
  const c = l.split("|").map((v) => v.trim()).slice(1, -1), m = /^(.+) ([a-g])$/.exec(c[0] ?? "");
  if (!m || c.length < 3) continue;
  const g = names.find((v) => v === m[1] || v.startsWith(`${m[1]} `)), now = trails.find((r) => r.drug === g && r.step === m[2])?.date, says = c[c.length - 2];
  if (!g) wrong.push(`decisions: ${m[1]} is not in the table`);
  else if (now !== says) wrong.push(`decisions: ${g} ${m[2]} is ${now} in the table and ${says} in the report`);
  decided.push([g, m[2], c[c.length - 1]]);
}

const from = (() => { try { return execSync("git rev-parse --short HEAD", { cwd: root, stdio: ["ignore", "pipe", "ignore"] }).toString().trim(); } catch { return process.argv[3] ?? ""; } })();
const left = list.filter((x) => x.counts !== "yes").map((x) => [x.entry, x["FDA's wording"], x["why not"]]);

for (const t of look) console.log("look:", t);
if (wrong.length) { for (const t of wrong) console.error("WRONG:", t); process.exit(1); }
const json = (v) => JSON.stringify(v);
fs.writeFileSync(new URL("./rows.json", import.meta.url), `{"from":${json(from)},"drugs":[\n${drugs.map((d) => json({ ...d, s: undefined }).slice(0, -1) + `,"s":[\n${d.s.map(json).join(",\n")}]}`).join(",\n")}\n],"check":[\n${check.map(json).join(",\n")}\n],"decided":[\n${decided.map(json).join(",\n")}\n],"left":[\n${left.map(json).join(",\n")}\n]}\n`);
const found = drugs.flatMap((d) => d.s).filter((s) => s[1]);
console.log(`${drugs.length} drugs, ${found.length} dated steps, ${drugs.flatMap((d) => d.s).length - found.length} not found, ${check.length} differences in the blind check, ${decided.length} rows decided later, ${left.length} entries left out, from ${from || "an unknown commit"}`);
