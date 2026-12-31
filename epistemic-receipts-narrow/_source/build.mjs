// Builds the section: index.html, app.css and app.js, written one folder up, where the website serves them.
//   npm run build               the hidden sections of robertcontofalsky.com
//   node build.mjs --artifact   the same pages for Claude, written to out/
import { build } from "esbuild";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import crypto from "node:crypto";
import fs from "node:fs";

const artifact = process.argv.includes("--artifact"), OUT = artifact ? "out" : "..";
fs.mkdirSync(OUT, { recursive: true });
await build({ entryPoints: ["main.tsx"], bundle: true, minify: !artifact, outfile: `${OUT}/app.js`, format: "iife", target: "es2020", jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' }, tsconfig: "tsconfig.json", charset: "utf8", logLevel: "warning", legalComments: "inline" });

const src = `@import "tailwindcss" source(none);
@source "./drugs"; @source "./main.tsx"; @source "./site";
` + fs.readFileSync("site/globals.css", "utf8").replace('@import "tailwindcss";', "").replace(/@plugin[^;]+;/, "") + `
:root{--font-geist-sans:"Geist",ui-sans-serif,system-ui,sans-serif;--font-geist-mono:"Geist Mono",ui-monospace,SFMono-Regular,Menlo,monospace;color-scheme:dark}
html{background:#030712}
body{overflow-x:clip}
.font-news{font-family:"Newsreader",Georgia,serif}
a:focus-visible,button:focus-visible,[role=button]:focus-visible{outline:2px solid #f59e0b;outline-offset:2px;border-radius:3px}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
`;
const css = await postcss([tailwind({ base: process.cwd(), optimize: false })]).process(src, { from: process.cwd() + "/app.src.css" });
fs.writeFileSync(`${OUT}/app.css`, css.css);

// The website is cached for a few minutes, so each build gives its files a new address.
const v = (f) => (artifact ? f : `${f}?v=${crypto.createHash("sha256").update(fs.readFileSync(`${OUT}/${f}`)).digest("hex").slice(0, 8)}`);
const head = artifact
  ? '<meta name="claude:search" content="A small version of the Epistemic Receipts website for five withdrawn drugs. Each drug has a settling curve, a receipt with its timeline and sources, and a page for every dated step with the quoted words. A research report shows how a second AI model checked the dates. Near-black page with amber labels, a serif headline, and green, amber and red status colors. Also: drug withdrawal timeline, FDA approval history.">'
  : '<meta name="robots" content="noindex, nofollow">';
fs.writeFileSync(`${OUT}/index.html`, `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
${head}
<title>Epistemic Receipts for drugs</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@100..900&family=Geist+Mono:wght@100..900&family=Newsreader:opsz,wght@6..72,200..800&display=swap">
<link rel="stylesheet" href="${v("app.css")}">
</head>
<body class="min-h-full bg-gray-950 font-sans text-gray-100 antialiased">
<div id="root"><p style="padding:24px;color:#9ca3af">Loading the drugs…</p></div>
<script src="${v("app.js")}"></script>
</body>
</html>
`);
for (const n of ["index.html", "app.css", "app.js"]) console.log(n, (fs.statSync(`${OUT}/${n}`).size / 1024).toFixed(0) + " KB");

// The same rows laid out like a journal article: a section of its own, at /epistemic-receipts-journal/.
const J = artifact ? "out/journal" : "../../epistemic-receipts-journal";
fs.mkdirSync(J, { recursive: true });
await build({ entryPoints: ["journal/main.tsx"], bundle: true, minify: true, outfile: `${J}/app.js`, format: "iife", target: "es2020", jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' }, tsconfig: "tsconfig.json", charset: "utf8", logLevel: "warning", legalComments: "inline" });
fs.copyFileSync("journal/journal.css", `${J}/app.css`);
const jv = (f) => `${f}?v=${crypto.createHash("sha256").update(fs.readFileSync(`${J}/${f}`)).digest("hex").slice(0, 8)}`;
fs.writeFileSync(`${J}/index.html`, `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Epistemic Receipts for drugs, journal layout</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Source+Serif+4:ital,opsz,wght@0,8..60,400..700;1,8..60,400..700&display=swap">
<link rel="stylesheet" href="${jv("app.css")}">
</head>
<body>
<div id="root"><p style="padding:24px;font-family:Helvetica,Arial,sans-serif">Loading the drugs…</p></div>
<script src="${jv("app.js")}"></script>
</body>
</html>
`);
for (const n of ["index.html", "app.css", "app.js"]) console.log("journal", n, (fs.statSync(`${J}/${n}`).size / 1024).toFixed(0) + " KB");

// One site for both: the original design with what a paper needs, opening on the board. At /epistemic-receipts-drugs/.
const M = artifact ? "out/merged" : "../../epistemic-receipts-drugs";
fs.mkdirSync(M, { recursive: true });
await build({ entryPoints: ["merged/main.tsx"], bundle: true, minify: true, outfile: `${M}/app.js`, format: "iife", target: "es2020", jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' }, tsconfig: "tsconfig.json", charset: "utf8", logLevel: "warning", legalComments: "inline" });
fs.copyFileSync("merged/merged.css", `${M}/app.css`);
const mv = (f) => `${f}?v=${crypto.createHash("sha256").update(fs.readFileSync(`${M}/${f}`)).digest("hex").slice(0, 8)}`;
fs.writeFileSync(`${M}/index.html`, `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Epistemic Receipts for drugs</title>
<script>(function(d){var l;try{l=localStorage.getItem("er-drugs-look")}catch(e){}d.dataset.look=l==="paper"?"paper":"dark"})(document.documentElement)</script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@100..900&family=Geist+Mono:wght@100..900&family=Newsreader:ital,opsz,wght@0,6..72,400..700;1,6..72,400..700&display=swap">
<link rel="stylesheet" href="${mv("app.css")}">
</head>
<body>
<div id="root"><p style="padding:24px;font-family:Helvetica,Arial,sans-serif;color:#9ca3af">Loading the drugs…</p></div>
<script src="${mv("app.js")}"></script>
</body>
</html>
`);
for (const n of ["index.html", "app.css", "app.js"]) console.log("merged", n, (fs.statSync(`${M}/${n}`).size / 1024).toFixed(0) + " KB");

// The page on which a person checks the rows of the table, one by one. At /epistemic-receipts-check/. The check was done with
// version 1.0 of the table, and the page stays as it was then: it is built only with "npm run build -- --check".
if (!artifact && process.argv.includes("--check")) {
  const C = "../../epistemic-receipts-check";
  fs.mkdirSync(C, { recursive: true });
  // The same page once more for the rows that changed after the check (rowcheck/changed.json): at /epistemic-receipts-check/four/.
  for (const [out, only] of [[C, "false"], [`${C}/four`, "true"]]) await build({ entryPoints: ["rowcheck/main.tsx"], bundle: true, minify: true, outfile: `${out}/app.js`, format: "iife", target: "es2020", jsx: "automatic", define: { "process.env.NODE_ENV": '"production"', CHANGED_ONLY: only }, tsconfig: "tsconfig.json", charset: "utf8", logLevel: "warning", legalComments: "inline" });
  fs.writeFileSync(`${C}/app.css`, fs.readFileSync("merged/merged.css", "utf8") + "\n" + fs.readFileSync("rowcheck/rowcheck.css", "utf8"));
  const cv = (f) => `${f}?v=${crypto.createHash("sha256").update(fs.readFileSync(`${C}/${f}`)).digest("hex").slice(0, 8)}`;
  for (const four of [false, true]) fs.writeFileSync(`${C}/${four ? "four/" : ""}index.html`, `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex, nofollow">
<title>${four ? "Four rows" : "Row check"} | Epistemic Receipts for drugs</title>
<script>(function(d){var l;try{l=localStorage.getItem("er-drugs-look")}catch(e){}d.dataset.look=l==="paper"?"paper":"dark"})(document.documentElement)</script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@100..900&family=Geist+Mono:wght@100..900&family=Newsreader:ital,opsz,wght@0,6..72,400..700;1,6..72,400..700&display=swap">
<link rel="stylesheet" href="${four ? "../" : ""}${cv("app.css")}">
</head>
<body>
<div id="root"><p style="padding:24px;font-family:Helvetica,Arial,sans-serif;color:#9ca3af">Loading the rows…</p></div>
<script src="${four ? cv("four/app.js").replace("four/", "") : cv("app.js")}"></script>
</body>
</html>
`);
  for (const n of ["index.html", "app.css", "app.js"]) console.log("check", n, (fs.statSync(`${C}/${n}`).size / 1024).toFixed(0) + " KB");
}

// The whole of Epistemic Receipts with the same look, from the curated claims of an export: at /epistemic-receipts/. Its data are
// written by whole/import.mjs into the same folder and are not part of the build.
if (!artifact) {
  const E = "../../epistemic-receipts", hash = crypto.createHash("sha256");
  for (const f of fs.readdirSync(`${E}/data`, { recursive: true, withFileTypes: true }).filter((d) => d.isFile()).map((d) => `${d.parentPath}/${d.name}`).sort()) hash.update(fs.readFileSync(f));
  const data = hash.digest("hex").slice(0, 8);
  await build({ entryPoints: ["whole/main.tsx"], bundle: true, minify: true, outfile: `${E}/app.js`, format: "iife", target: "es2020", jsx: "automatic", define: { "process.env.NODE_ENV": '"production"', __DATA__: JSON.stringify(data) }, tsconfig: "tsconfig.json", charset: "utf8", logLevel: "warning", legalComments: "inline" });
  fs.copyFileSync("whole/whole.css", `${E}/app.css`);
  const ev = (f) => `${f}?v=${crypto.createHash("sha256").update(fs.readFileSync(`${E}/${f}`)).digest("hex").slice(0, 8)}`;
  fs.writeFileSync(`${E}/index.html`, `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Epistemic Receipts</title>
<script>(function(d){var l;try{l=localStorage.getItem("er-look")}catch(e){}d.dataset.look=l==="paper"?"paper":"dark"})(document.documentElement)</script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@100..900&family=Geist+Mono:wght@100..900&family=Newsreader:opsz,wght@6..72,400..700&display=swap">
<link rel="stylesheet" href="${ev("app.css")}">
<link rel="preload" href="data/index.json?v=${data}" as="fetch" crossorigin>
</head>
<body>
<div id="root"><p style="padding:24px;font-family:Helvetica,Arial,sans-serif;color:#9ca3af">Loading the claims…</p></div>
<script src="${ev("app.js")}"></script>
</body>
</html>
`);
  for (const n of ["index.html", "app.css", "app.js"]) console.log("whole", n, (fs.statSync(`${E}/${n}`).size / 1024).toFixed(0) + " KB");
}
