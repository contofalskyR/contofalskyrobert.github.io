// Reads the curated curves out of an export of Epistemic Receipts and writes the files that the site loads.
//   npm run import-whole -- <folder of the export>
// The folder holds claims.csv.gz, status_history.csv.gz, sources.csv.gz and edges.csv.gz. Nothing here adds a date, a
// status or a source. It does four things that the export leaves to the reader (its README says so):
//   1. A year before Christ is stored without its sign. It gets the sign back where the words of the same step, of its
//      source or of the claim name that year with BC or BCE, and in the six cases of ERA below, which were read one by one.
//   2. Steps are put in the order of their dates. A date known only to its year or month can hold an exact one, and then
//      the status decides: recorded comes before settled, and settled before reversed.
//   3. A step whose date is a placeholder has no place on a curve. It is kept and shown as undated.
//   4. Two claims with the same first date and mostly the same words tell the same event, and so do the pairs of same.json,
//      which were read by hand. One of them stands for all: one that a person has reviewed, else the one with most steps.
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import zlib from "node:zlib";

const DIR = process.argv[2], OUT = "../../epistemic-receipts/data";
if (!DIR) { console.error("npm run import-whole -- <folder of the export>"); process.exit(1); }
const stop = (m) => { console.error(m); process.exit(1); };

/** The rows of a gzipped CSV file, one at a time. */
async function* rows(name) {
  const input = fs.createReadStream(path.join(DIR, `${name}.csv.gz`)).pipe(zlib.createGunzip());
  input.setEncoding("utf8");
  let head = null, row = [], cell = "", quoted = false, was = "";
  const done = () => { row.push(cell); cell = ""; const r = row; row = []; if (!head) { head = r; return null; } return Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])); };
  for await (const chunk of input) {
    let from = 0;
    for (let i = 0; i < chunk.length; i++) {
      const c = chunk[i];
      if (quoted) { if (c === '"') { cell += chunk.slice(from, i); from = i + 1; quoted = false; was = '"'; } continue; }
      if (c === '"') { if (was === '"') cell += '"'; else cell += chunk.slice(from, i); from = i + 1; quoted = true; was = ""; continue; }
      was = "";
      if (c === ",") { cell += chunk.slice(from, i); from = i + 1; row.push(cell); cell = ""; }
      else if (c === "\n") { cell += chunk.slice(from, i).replace(/\r$/, ""); from = i + 1; const r = done(); if (r) yield r; }
    }
    cell += chunk.slice(from);
  }
  if (cell || row.length) { const r = done(); if (r) yield r; }
}

// ── What is needed ──
const claims = new Map(), all = { claims: 0, changed: 0 };
for await (const c of rows("claims")) { all.claims++; if (c.trajectoryT2 === "t") all.changed++; if (c.curatedTrajectory === "t") claims.set(c.id, { ...c, slug: c.externalId.replace(/^trajectory:/, ""), steps: [], more: [] }); }
for await (const h of rows("status_history")) claims.get(h.claimId)?.steps.push(h);
const want = new Set([...claims.values()].flatMap((c) => c.steps.map((h) => h.sourceId).filter(Boolean)));
for await (const e of rows("edges")) { const c = claims.get(e.claimId); if (c) { c.more.push(e.sourceId); want.add(e.sourceId); } }
const sources = new Map();
for await (const s of rows("sources")) if (want.has(s.id)) sources.set(s.id, s);
const list = [...claims.values()];
if (new Set(list.map((c) => c.slug)).size !== list.length) stop("two claims have the same name");

// ── Dates ──
const AXES = ["OPEN", "RECORDED", "CONTESTED", "SETTLED", "REVERSED", "ABANDONED", "UNRESOLVABLE"], WHO = ["EXPERT_LITERATURE", "INSTITUTIONAL", "JUDICIAL", "MARKET", "PUBLIC"];
const BC = /\b(\d{1,4})(?:\s*(?:–|-|to|\/)\s*\d{1,4})?\s*(?:BCE|BC|B\.C\.)/gi, named = (t) => new Set([...(t ?? "").matchAll(BC)].map((m) => +m[1]));
const ERA = { "caesar-assassination-44bce RECORDED": "-0044-03-15", "behistun-gaumata-522bce SETTLED": "-0450", "decree-of-canopus-238bce SETTLED": "-0025", "decree-of-canopus-238bce ABANDONED": "-0237", "manunggul-jar-tabon-palawan RECORDED": "-0800", "song-meteorite-fall-644bce SETTLED": "-0400" };
/** In 1970 for good, although the export takes that date for a placeholder. Their own names say so. */
const REAL = new Set(["ancel-keys-seven-countries-study-1970", "smith-hindii-restriction-enzyme-1970", "nepa-signed-1970"]);
let before = 0;
function dateOf(c, h) {
  const [y, m, d] = h.occurredAt.slice(0, 10).split("-"), s = h.datePrecision === "DAY" ? `${y}-${m}-${d}` : h.datePrecision === "MONTH" ? `${y}-${m}` : h.datePrecision === "QUARTER" ? `${y}-Q${Math.ceil(+m / 3)}` : y, read = ERA[`${c.slug} ${h.toAxis}`], n = +y;
  if (read) { before++; return read; }
  if (n < 1000 && (named(h.reason).has(n) || named(sources.get(h.sourceId)?.name).has(n) || named(c.text).has(n) || c.slug.includes(`${n}bce`))) { before++; return `-${s}`; }
  return s;
}
const leap = (y) => y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0), SUM = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334, 365];
const part = (y, m, d) => (SUM[m - 1] + (leap(y) && m > 2 ? 1 : 0) + d - 1) / (leap(y) ? 366 : 365);
/** The first and the last moment that a date can mean, in years. */
function reach(s) {
  const neg = s[0] === "-", p = s.slice(neg ? 1 : 0).split("-"), y = neg ? -+p[0] : +p[0];
  if (p.length === 1) return [y, y + 1];
  if (p[1][0] === "Q") return [y + (+p[1][1] - 1) / 4, y + +p[1][1] / 4];
  if (p.length === 2) return [y + part(y, +p[1], 1), +p[1] < 12 ? y + part(y, +p[1] + 1, 1) : y + 1];
  const t = y + part(y, +p[1], +p[2]); return [t, t];
}
const seq = (h) => (h.seq ? +h.seq : 99), RANK = { RECORDED: 0, OPEN: 1, CONTESTED: 2, SETTLED: 3, REVERSED: 4, ABANDONED: 5, UNRESOLVABLE: 6 };
function order(a, b) {
  const [al, ah] = a.reach, [bl, bh] = b.reach, rank = RANK[a.toAxis] - RANK[b.toAxis];
  if (al === bl && ah === bh) return (al < ah && (!RANK[a.toAxis] || !RANK[b.toAxis]) && rank) || seq(a) - seq(b) || rank;
  return ah <= bl ? -1 : bh <= al ? 1 : rank || al - bl || seq(a) - seq(b);
}
let undated = 0;
for (const c of list) {
  c.first = [...c.steps].sort((a, b) => seq(a) - seq(b) || a.occurredAt.localeCompare(b.occurredAt) || a.createdAt.localeCompare(b.createdAt))[0].occurredAt.slice(0, 10);
  c.undated = c.steps.filter((h) => h.placeholderDate === "t" && !(REAL.has(c.slug) && h.rowKind === "first")); undated += c.undated.length;
  c.steps = c.steps.filter((h) => !c.undated.includes(h)).map((h) => { const date = dateOf(c, h); return { ...h, date, reach: reach(date) }; }).sort(order);
  if (!c.steps.length) stop(`${c.slug} has no dated step`);
  if (c.steps.some((h) => !AXES.includes(h.toAxis) || !WHO.includes(h.community) || !h.reason)) stop(`${c.slug} has a step without a status, a community or a reason`);
}

// ── The same event, told twice ──
const words = (t) => new Set((t.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((w) => w.length >= 3)), root = new Map(list.map((c) => [c, c])), top = (c) => { while (root.get(c) !== c) c = root.get(c); return c; };
for (const day of Map.groupBy(list, (c) => c.first).values()) day.forEach((a, i) => day.slice(i + 1).forEach((b) => { const p = words(a.text), q = words(b.text), n = Math.min(p.size, q.size); if (n && [...p].filter((w) => q.has(w)).length / n >= 0.6) root.set(top(a), top(b)); }));
const bySlug = new Map(list.map((c) => [c.slug, c]));
for (const g of JSON.parse(fs.readFileSync("whole/same.json", "utf8"))) for (const s of g) { if (!bySlug.has(s)) stop(`same.json names ${s}, which the export does not have`); root.set(top(bySlug.get(s)), top(bySlug.get(g[0]))); }
const events = [...Map.groupBy(list, top).values()];
for (const g of events) g.sort((a, b) => !!b.reviewedBy - !!a.reviewedBy || b.steps.length - a.steps.length || a.createdAt.localeCompare(b.createdAt));

// ── A short name for each: the words of its address, spelled as its own words spell them ──
const NAMES = JSON.parse(fs.readFileSync("whole/names.json", "utf8")), plain = (s) => s.normalize("NFKD").replace(/\p{M}/gu, "").replace(/['’]/g, "").toLowerCase();
const SHOUT = new Set("us uk un eu who fda cdc nih usa dna rna hiv aids bcg ivf hrt ptsd adhd dsm ssri mri ct pci cabg dprk laa".split(" ")), WORD = /[\p{L}\p{N}]+(?:['’]\p{L}+)?/gu;
const textOf = (c) => [c.text, ...c.steps.map((h) => h.reason), ...new Set(c.steps.map((h) => sources.get(h.sourceId)?.name ?? ""))].join(" . ");
/** How often each word stands in lower case in all the texts, not counting the first word of a sentence. */
const low = new Map();
for (const c of list) for (const t of [c.text, ...c.steps.map((h) => h.reason)]) for (const m of t.matchAll(WORD)) { if (/(^|[.!?:"“”(]\s*)$/.test(t.slice(Math.max(0, m.index - 3), m.index))) continue; const k = plain(m[0]), v = low.get(k) ?? [0, 0]; v[m[0] === m[0].toLowerCase() ? 0 : 1]++; low.set(k, v); }
const usual = (w) => { const v = low.get(w); return v ? v[0] / (v[0] + v[1]) : 0; };
function nameOf(c) {
  if (NAMES[c.slug]) return NAMES[c.slug];
  const text = textOf(c), said = [...text.matchAll(WORD)].map((m) => ({ w: m[0], k: plain(m[0]), at: m.index, first: /(^|[.!?:"“”(]\s*)$/.test(text.slice(Math.max(0, m.index - 3), m.index)) }));
  const parts = c.slug.split("-"); if (parts.length > 2 && /^\d{2,4}(b?ce)?$/.test(parts[parts.length - 1])) parts.pop();
  const is = (s, p) => s.k === p || s.k === `${p}s` && /['’]s$/.test(s.w), out = [];
  for (let i = 0; i < parts.length;) {
    // the longest run of these words that the texts have side by side, in its most frequent spelling
    let run = 0, forms = new Map();
    for (let j = 0; j < said.length; j++) {
      let n = 0; while (i + n < parts.length && said[j + n] && is(said[j + n], parts[i + n]) && (!n || /^(?:['’]s)?[\s–—\-/]{1,3}$/.test(text.slice(said[j + n - 1].at + said[j + n - 1].w.length, said[j + n].at)))) n++;
      if (!n || n < run) continue;
      if (n > run) { run = n; forms = new Map(); }
      let f = text.slice(said[j].at, said[j + n - 1].at + said[j + n - 1].w.length); if (said[j + n - 1].k !== parts[i + n - 1]) f = f.replace(/['’]s$/, "");
      forms.set(f, (forms.get(f) ?? 0) + (said[j].first ? 0.3 : 1));
    }
    if (!run) { const w = parts[i++], year = /^(\d+)(b?ce)$/.exec(w); out.push(year ? `${year[1]} ${year[2].toUpperCase()}` : SHOUT.has(w) || (/^[a-z]{2,5}$/.test(w) && !/[aeiouy]/.test(w)) || /^[a-z]+\d+$/.test(w) ? w.toUpperCase() : w); continue; }
    let best = [...forms].sort((a, b) => b[1] - a[1])[0][0];
    // a common word on its own stands in lower case, even if the texts only have it inside another name
    if (run === 1 && /^\p{Lu}\p{Ll}+$/u.test(best) && usual(parts[i]) > 0.6) best = best.toLowerCase();
    if (parts[i] === "us" && run === 1) best = "US";
    out.push(best); i += run;
  }
  const n = out.join(" ").replace(/\s+/g, " ").replace(/ [–—] /g, " ").replace(/'/g, "’").replace(OF, "$1 of ").replace(/ v (?=\p{L})/u, " v. ").replace(FATE, (_, who, how = "", what) => `${(how + what).toLowerCase()} of ${who}`);
  return n.charAt(0).toUpperCase() + n.slice(1);
}
/** What happened to somebody stands last in an address: pompey-death. */
const FATE = /^(.+?)(?:’s)? (imperial )?(death|assassination|execution|coronation|abdication|accession|independence)$/iu;
/** Addresses often leave the "of" out: battle-kleidion. */
const OF = /^((?:First |Second |Third |Fourth )?(?:Battles?|Siege|Sack|Fall|Assassination|Execution|Death|Defenestration|Council|Synod|Peace|Treaty|Founding|Foundation|Invasion|Abdication|Deposition|Coronation|Partition|Edict|Congress)) (?=\p{Lu})/u;

// ── Fields, as the site has them ──
const FIELDS = ["History", "Medicine", "Law", "Climate", "Nutrition", "Astronomy"];
const FIRST = { "smoking-lung-cancer": 1, "hpylori-ulcers": 1, "stress-acid-ulcers": 1, "continental-drift": 0, "dietary-fat-heart": 4, "cold-fusion": 0, "civil-rights-act-1964": 2, "clean-air-act-1970": 2, "voting-rights-act-1965": 2, "cfc-ozone-depletion": 3, "semaglutide-glp1": 1 };
const fieldOf = (c) => FIRST[c.slug] ?? (/medicine/.test(c.ingestedBy) ? 1 : /law|court/.test(c.ingestedBy) ? 2 : /climate/.test(c.ingestedBy) ? 3 : /nutrition/.test(c.ingestedBy) ? 4 : /astronomy/.test(c.ingestedBy) ? 5 : 0);

// ── The files. Claims stand in the order of their first step. ──
const main = events.map((g) => g[0]).sort((a, b) => a.steps[0].reach[0] - b.steps[0].reach[0] || a.slug.localeCompare(b.slug)), SHARDS = 64, told = new Map(events.map((g) => [g[0], g]));
const clean = (s) => s.replace(/\s+/g, " ").trim(), link = (id) => { const s = sources.get(id); return s ? [clean(s.name), /^https?:\/\//.test(s.url) ? s.url : ""] : ["", ""]; };
const curly = (s) => s.replace(/(\d)\s?--\s?(?=\d)/g, "$1–").replace(/\s*---\s*/g, "—").replace(/(\S)--(?=\S)/g, "$1–").split(/(https?:\/\/\S+)/).map((p, i) => (i % 2 ? p : p.replace(/(^|[\s([—–-])"/g, "$1“").replace(/"/g, "”").replace(/(^|[\s([“])'(?=[\p{L}\p{N}])/gu, "$1‘").replace(/'/g, "’"))).join("");
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(`${OUT}/receipts`, { recursive: true });
const titles = main.map((c) => curly(nameOf(c))), twice = new Map(); for (const n of titles) twice.set(n.toLowerCase(), (twice.get(n.toLowerCase()) ?? 0) + 1);
// Namesakes get their year.
main.forEach((c, i) => { if (twice.get(titles[i].toLowerCase()) < 2) return; const y = /-(\d{2,4})(bce)?(?:ce)?$/.exec(c.slug) ?? [0, c.steps[0].date.replace("-", ""), c.steps[0].date[0] === "-" ? "bce" : ""]; titles[i] += `, ${String(y[1]).slice(0, 4).replace(/^0+/, "")}${y[2] ? " BCE" : ""}`; });
if (new Set(titles.map((n) => n.toLowerCase())).size !== titles.length) console.log(`the same name twice: ${titles.filter((n, i) => titles.indexOf(n) !== i).join("; ")}`);
// What was held while a claim stood as settled and later fell: one sentence each, written from its claim and its steps.
// Without a sentence are the two whose settled step already speaks for the new view.
const HELD = JSON.parse(fs.readFileSync("whole/held.json", "utf8")), fell = (c) => c.steps.some((h, i) => /REVERSED|ABANDONED/.test(h.toAxis) && c.steps.slice(0, i).some((x, j) => x.toAxis === "SETTLED" && !c.steps.slice(j, i).some((y) => /REVERSED|ABANDONED/.test(y.toAxis)))), falls = main.filter(fell);
const lack = falls.filter((c) => !(c.slug in HELD)), extra = Object.keys(HELD).filter((s) => !falls.some((c) => c.slug === s));
if (lack.length || extra.length) stop(`held.json: no sentence for ${lack.map((c) => c.slug).join(", ") || "none"}; not needed: ${extra.join(", ") || "none"}`);
// What "settled" means after a reversal: the claim itself, which holds again or after all, or the reversal, which is beyond
// dispute. Read from the receipts of each such claim.
const AFTER = JSON.parse(fs.readFileSync("whole/after.json", "utf8")), again = main.filter((c) => c.steps.some((h, i) => h.toAxis === "SETTLED" && c.steps.slice(0, i).some((x) => /REVERSED|ABANDONED/.test(x.toAxis))));
const unread = again.filter((c) => !/^(claim|reversal)$/.test(AFTER[c.slug])), idle = Object.keys(AFTER).filter((s) => !again.some((c) => c.slug === s));
if (unread.length || idle.length) stop(`after.json: nothing on ${unread.map((c) => c.slug).join(", ") || "none"}; not needed: ${idle.join(", ") || "none"}`);
const FIRST_SHOWN = JSON.parse(fs.readFileSync("whole/first.json", "utf8")).map((s) => { const i = main.findIndex((c) => c.slug === s); if (i < 0) stop(`first.json names ${s}`); return i; });
const index = main.map((c, i) => [c.slug, titles[i], fieldOf(c), c.steps.map((h) => [h.date, AXES.indexOf(h.toAxis), WHO.indexOf(h.community)]), c.undated.length, (c.reviewedBy ? 1 : 0) + (AFTER[c.slug] === "reversal" ? 2 : 0), ...(HELD[c.slug] ? [HELD[c.slug]] : [])]);
const shards = Array.from({ length: SHARDS }, () => ({}));
main.forEach((c, i) => {
  const g = told.get(c), used = new Set([...c.steps, ...c.undated].map((h) => h.sourceId)), seen = new Set([...used].map((id) => link(id)[1])), more = [];
  for (const id of g.flatMap((x) => [...x.more, ...x.steps.map((h) => h.sourceId)])) { const [n, u] = link(id); if (n && !used.has(id) && !seen.has(u || n)) { seen.add(u || n); more.push([curly(n), u]); } }
  shards[i % SHARDS][c.slug] = { r: c.steps.map((h) => { const [n, u] = link(h.sourceId); return [curly(clean(h.reason)), curly(n), u]; }), u: c.undated.map((h) => { const [n, u] = link(h.sourceId); return [curly(clean(h.reason)), curly(n), u, AXES.indexOf(h.toAxis), WHO.indexOf(h.community)]; }), m: more, t: g.length };
});
const manifest = JSON.parse(fs.readFileSync(path.join(DIR, "MANIFEST.json"), "utf8")), steps = main.flatMap((c) => c.steps), wiki = steps.filter((h) => /^https?:\/\/([a-z0-9-]+\.)*wikipedia\.org/i.test(sources.get(h.sourceId)?.url ?? "")).length, linked = steps.filter((h) => link(h.sourceId)[1]).length;
const from = { export: path.basename(DIR), taken: String(manifest.snapshot?.at ?? manifest.snapshotAt ?? "").slice(0, 10), claims: all.claims, changed: all.changed, curated: list.length, wiki, linked, shards: SHARDS };
fs.writeFileSync(`${OUT}/index.json`, JSON.stringify({ from, fields: FIELDS, first: FIRST_SHOWN, claims: index }));
// For the search: words that neither the claim nor its name has, from its other versions and the names of all sources.
const bare = (t) => plain(t).match(/[\p{L}\p{N}]+/gu) ?? [], finds = main.map((c, i) => {
  const have = [...bare(`${titles[i]} ${HELD[c.slug] ?? ""} ${c.text}`), ...c.slug.split("-")].join(" "), g = told.get(c), more = new Set();
  for (const x of g) for (const w of [...x.slug.split("-"), ...(x === c ? [] : bare(x.text)), ...[...x.steps, ...x.undated].flatMap((h) => bare(link(h.sourceId)[0]))]) if (w.length > 2 && !have.includes(w)) more.add(w);
  return [...more].join(" ");
});
fs.writeFileSync(`${OUT}/claims.json`, JSON.stringify({ texts: main.map((c) => curly(clean(c.text))), words: finds }));
shards.forEach((s, i) => fs.writeFileSync(`${OUT}/receipts/${i}.json`, JSON.stringify(s)));
const kb = (f) => { const b = fs.readFileSync(f); return `${Math.round(b.length / 1024)} KB, ${Math.round(zlib.gzipSync(b).length / 1024)} zipped`; };
console.log(`${list.length} curated claims, ${main.length} events, ${steps.length} dated steps, ${undated} undated, ${before} dates before Christ, ${linked} steps with a link, ${wiki} of them to Wikipedia, from ${from.export} (${from.claims} claims, ${from.changed} with a change)`);
console.log(`index ${kb(`${OUT}/index.json`)}; claims ${kb(`${OUT}/claims.json`)}; a file of receipts ${kb(`${OUT}/receipts/0.json`)}`);
