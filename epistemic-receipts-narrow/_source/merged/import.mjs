// Reads the table of the drug paper and writes merged/rows.json, the only data the combined site uses.
//   npm run import -- ../../../epistemic-receipts-narrow      (the folder of the repository epistemic-receipts-drugs, with data/ and docs/)
// It changes no date, quote or link. It takes the signs at the start of a note apart, compares the blind check, the searches
// for older papers, the checks of the quoted words and the comparison with a list made by people with their own reports, and
// stops if anything does not add up.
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

// ── Who saw the quoted words again: a program, a program in the machine-read text of a scan, or an AI model ──
const rowOf = (r) => [r.drug, r.step, r.link].join("|"), program = new Map(table("docs/paper/full-check.csv").map((r) => [rowOf(r), r.result])), model = new Map(table("docs/paper/seen-by-model.csv").map((r) => [rowOf(r), r]));
const CHANGED = "not opened by the program: the row changed after its last run";
/** p, s or m, then the reason why a program has not seen the words, then the place where the model found them. */
function seen(r) {
  const said = program.get(rowOf(r)) ?? "", m = model.get(rowOf(r));
  if (said === "quoted words seen") return ["p", "", ""];
  if (said.startsWith("quoted words seen in the text of the scan")) return ["s", "", ""];
  if (said.startsWith("open by hand: ") && m?.result === "seen") return ["m", said.slice(14), m["where on the page"]];
  if (said === CHANGED && m?.result === "seen") return ["m", CHANGED, m["where on the page"]];
  wrong.push(`${r.drug} ${r.step}: nobody has seen the quoted words again`);
  return ["", "", ""];
}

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
      if (!["yes", "no", ""].includes(r["checked by the author"]) || (r.date === NONE) !== (r["checked by the author"] === "")) wrong.push(`${at}: "checked by the author" is "${r["checked by the author"]}"`);
      const [who, why, where] = r.date === NONE ? ["", "", ""] : seen(r);
      if (r.date !== NONE && why !== CHANGED && (who === "m") !== flags.includes("hand")) wrong.push(`${at}: the note and the check disagree on whether a program can read the page`);
      return [r.step, r.date === NONE ? "" : r.date, flags.filter((f) => f !== "hand").join(" "), r["what changed"], r["exact words"], r["document title"], r["kind of record"], r.link, rest, who, why || hand, where, ...(r["checked by the author"] ? [r["checked by the author"]] : [])];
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

// What a last check of the finished table changed, from the two tables of the report: row, date before, date now, what and why.
const end = (report.split(/^## Changed later by a last check\s*$/m)[1] ?? "").split(/^## /m)[0], final = [];
for (const l of end.split("\n")) {
  const c = l.split("|").map((v) => v.trim()).slice(1, -1), m = /^(.+) ([a-g])$/.exec(c[0] ?? "");
  if (!m || c.length < 3) continue;
  const g = names.find((v) => v === m[1] || v.startsWith(`${m[1]} `)), now = trails.find((r) => r.drug === g && r.step === m[2])?.date, says = c[c.length - 2];
  if (!g || now !== says) wrong.push(`last check: ${c[0]} is ${now} in the table and ${says} in the report`);
  final.push([g, m[2], c.length > 3 ? c[1] : says, says, c[c.length - 1]]);
}

// ── The searches for older papers, the papers that could still move a date, and the list made by people ──
/** A dated row that a search moved: drug, step, the date before, the date now, what was found, and 2 or 3 for the search. */
const moved = [], after = (report.split(/^## Changed later by the second search\s*$/m)[1] ?? "").split(/^## /m)[0];
for (const l of after.split("\n")) {
  const c = l.split("|").map((v) => v.trim()).slice(1, -1), m = /^(.+) ([a-g])$/.exec(c[0] ?? "");
  if (!m || c.length < 4) continue;
  const g = names.find((v) => v === m[1]) ?? names.find((v) => v.startsWith(`${m[1]} `)), now = trails.find((r) => r.drug === g && r.step === m[2])?.date, by = /^(Second|Third) search\.\s*/.exec(c[3]);
  if (!g || now !== c[2]) wrong.push(`searches: ${c[0]} is ${now} in the table and ${c[2]} in the report`);
  if (!by) wrong.push(`searches: ${c[0]} does not say which search moved it`);
  moved.push([g, m[2], c[1] === NONE ? "" : c[1], c[2], c[3].slice(by?.[0].length ?? 0), by?.[1] === "Third" ? 3 : 2]);
}
const works = table("docs/paper/second-search.csv"), third = table("docs/paper/third-search-counts.csv"), last = table("docs/paper/fourth-search-counts.csv"), papers = table("data/library.csv"), hand = table("docs/paper/onakpoya.csv");
const summary = read("docs/paper/second-search.md"), count = read("docs/paper/numbers.md"), sum = (rows, col) => rows.reduce((n, r) => n + +r[col], 0), num = (v) => +v.replace(/[ ,]/g, "");
/** The numbers of a line of the two small tables of the report: step a, step c. */
const says = (line) => { const l = summary.split("\n").find((v) => v.startsWith(`| ${line} |`)) ?? ""; return l.split("|").slice(2, 4).map(num); };
const step = (rows, s) => rows.filter((w) => w.step === s), open = (s) => step(works, s).filter((w) => w.decision === "opened: does not count").length, by = (s, n) => moved.filter((m) => m[1] === s && m[5] === n).length;
["a", "c"].forEach((s, i) => {
  for (const [line, n] of [["Works listed, with every citation of the same work", step(works, s).length], ["Papers opened that don't count", open(s)], ["Rows changed", by(s, 2)],
    ["Lines", sum(step(last, s), "lines")], ["Lines with an abstract", sum(step(last, s), "lines with an abstract")], ["Abstracts marked", sum(step(last, s), "abstracts marked")], ["Abstracts read", sum(step(last, s), "abstracts read")]])
    if (says(line)[i] !== n) wrong.push(`searches, step ${s}, ${line}: the report says ${says(line)[i]}, the files give ${n}`);
  const line = count.split("\n").find((l) => l.startsWith(`| Third search, inside old texts, step ${s} |`)) ?? "";
  if (+(/(\d+) rows changed/.exec(line)?.[1] ?? NaN) !== by(s, 3)) wrong.push(`searches, step ${s}: the third search moved ${by(s, 3)} dates by the report, and numbers.md says otherwise`);
});
if (last.some((r) => r.changed === "yes")) wrong.push("the last search changed a date, and the page says that it did not");
const search = { names: table("data/names.csv").length, a: [step(works, "a").length, open("a")], c: [step(works, "c").length, open("c")], third: [step(third, "a").length, step(third, "c").length], last: [sum(last, "lines"), sum(last, "lines with an abstract"), sum(last, "abstracts marked"), sum(last, "abstracts read")] };
const settled = (p) => p.result === "yes" || p.result === "no", changes = (p) => settled(p) && p.result === p["answer that changes the date"];
const library = papers.map((p) => {
  const row = trails.find((r) => r.drug === p.drug && r.step === p.step), given = papers.filter((q) => q.drug === p.drug && q.step === p.step && changes(q)).map((q) => q["date it would give"]);
  if (!row || !(given.length ? given.includes(row.date) : row.date === p["date in the table"])) wrong.push(`library: ${p.drug} ${p.step} is ${row?.date} in the table and ${given.join(" or ") || p["date in the table"]} on the list`);
  if (!/^https?:\/\//.test(p.link)) wrong.push(`library: ${p.drug} ${p.step} has no link`);
  return [p.drug, p.step, p.paper, p.link, p["date it would give"], p.question, p["answer that changes the date"], p.result, p["how we know"], p["link that shows it"]];
});
const results = /\| Papers that could change a date and were not open at first, by a model \| (\d+) papers \| (\d+) yes, (\d+) no, (\d+) likely yes, (\d+) likely no, (\d+) unread/.exec(count)?.slice(1).map(Number) ?? [];
[papers.length, ...["yes", "no", "likely yes", "likely no", "unread"].map((r) => papers.filter((p) => p.result === r).length)].forEach((n, i) => { if (n !== results[i]) wrong.push(`library: ${n} in the list and ${results[i]} in numbers.md`); });
const oxford = hand.map((h) => {
  for (const [s, ours, gap, theirs] of [["c", "ours: step c", "c: ours minus theirs, in years", "theirs: first report of the reaction"], ["e", "ours: step e", "e: ours minus theirs, in years", "theirs: first withdrawal anywhere"]]) {
    const date = trails.find((r) => r.drug === h.drug && r.step === s)?.date;
    if (date !== h[ours]) wrong.push(`the list made by people: ${h.drug} ${s} is ${date} in the table and ${h[ours]} in the comparison`);
    if (h[theirs] && date !== NONE && +h[gap] !== +date.slice(0, 4) - +h[theirs]) wrong.push(`the list made by people: ${h.drug} ${s} is ${h[gap]} years apart by the comparison`);
  }
  return [h.drug, h["their name"], h["theirs: first report of the reaction"], h["theirs: first withdrawal anywhere"], h["reason for c"], h["reason for e"]];
});
if (hand.length !== names.length) wrong.push(`the list made by people: ${hand.length} lines for ${names.length} drugs`);

const from = (() => { try { return execSync("git rev-parse --short HEAD", { cwd: root, stdio: ["ignore", "pipe", "ignore"] }).toString().trim(); } catch { return process.argv[3] ?? ""; } })();
const left = list.filter((x) => x.counts !== "yes").map((x) => [x.entry, x["FDA's wording"], x["why not"]]);

for (const t of look) console.log("look:", t);
if (wrong.length) { for (const t of wrong) console.error("WRONG:", t); process.exit(1); }
const json = (v) => JSON.stringify(v);
fs.writeFileSync(new URL("./rows.json", import.meta.url), `{"from":${json(from)},"drugs":[\n${drugs.map((d) => json({ ...d, s: undefined }).slice(0, -1) + `,"s":[\n${d.s.map(json).join(",\n")}]}`).join(",\n")}\n],"check":[\n${check.map(json).join(",\n")}\n],"decided":[\n${decided.map(json).join(",\n")}\n],"left":[\n${left.map(json).join(",\n")}\n],"moved":[\n${moved.map(json).join(",\n")}\n],"final":[\n${final.map(json).join(",\n")}\n],"search":${json(search)},"library":[\n${library.map(json).join(",\n")}\n],"oxford":[\n${oxford.map(json).join(",\n")}\n]}\n`);
const found = drugs.flatMap((d) => d.s).filter((s) => s[1]);
console.log(`${drugs.length} drugs, ${found.length} dated steps, ${drugs.flatMap((d) => d.s).length - found.length} not found, ${check.length} differences in the blind check, ${decided.length} rows decided later, ${left.length} entries left out, ${search.a[0] + search.c[0]} works in the second search, ${moved.length} dates moved by the searches, ${library.filter((p) => !["yes", "no"].includes(p[7])).length} of ${library.length} papers still unread, from ${from || "an unknown commit"}`);
console.log("quoted words seen by a program, in a scan, by a model:", ["p", "s", "m"].map((w) => found.filter((s) => s[9] === w).length).join(", "));

// The same table for the tool for any claim (/epistemic-receipts-tool/), which opens it as it is.
const COLUMNS = ["drug", "step", "date", "what changed", "kind of record", "document title", "link", "exact words", "notes"], cell = (v) => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
fs.writeFileSync(new URL("../../../epistemic-receipts-tool/drugs.csv", import.meta.url), [COLUMNS, ...trails.map((r) => COLUMNS.map((c) => { if (r[c] === undefined) throw new Error(`trails.csv has no column "${c}"`); return r[c]; }))].map((r) => r.map(cell).join(",")).join("\n") + "\n");
