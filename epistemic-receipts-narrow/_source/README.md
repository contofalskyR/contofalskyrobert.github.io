# Epistemic Receipts: the source of the hidden sections

Six hidden sections of the website. None is linked from the home page, and all ask search engines not to list them. Anyone with an address can open it.

| Address | What it is | Its source |
|---|---|---|
| `/epistemic-receipts/` | The whole of Epistemic Receipts, first version: the curated claims of the database (history, medicine, law and three smaller fields), each with its settling curve and receipts. It has the look of the drug pages and opens on a board that shows, for any day, what had settled by then and has been overturned since. Plain files, no server. | `whole/` |
| `/epistemic-receipts-drugs/` | All 54 drugs. It has the look of the original Epistemic Receipts, opens on a board on which any day can be read, gives every drug its own settling curve as the original does, and keeps what a paper needs: figures at print size, numbered references, tables, methods, the blind check. Dark by default, with a paper look. | `merged/` |
| `/epistemic-receipts-tool/` | The tool for any claim: it opens a table with one row for each change (or takes a claim typed in), draws the curve with a receipt for every change, and saves the table and the figure. | `epistemic-receipts-tool/index.html` itself, one file without a build |
| `/epistemic-receipts-check/` | The row check: the 300 rows of the drug table that have a date, one at a time, for the person who opens each document and says whether the row is right. The settling curve of a drug fills with color as its rows are checked. | `rowcheck/` |
| `/epistemic-receipts-check/four/` | The same page with only the four rows that changed after the check of all 300. | `rowcheck/`, with `changed.json` |
| `/epistemic-receipts-narrow/` | The main design, with the first five drugs. | `drugs/`, `site/`, `main.tsx` |
| `/epistemic-receipts-journal/` | The journal layout, with the first five drugs. | `journal/` |

This folder's name starts with an underscore, so the website does not serve it. One build makes the other five.

## When the export of the big database changes

The section `/epistemic-receipts/` reads an export folder such as `release-2026-12-25b` (`claims.csv.gz`, `status-history.csv.gz` and so on).

1. `npm run import-whole -- <export folder>`
2. `npm run build`
3. Commit and push.

The import writes three kinds of files into `/epistemic-receipts/data/`: an index with every step (enough for the board and the curves), the texts of the claims, and the receipts in 64 parts that load when a page needs them. It changes no date, text or link. It does four things that the export leaves open, and stops when one of its lists does not fit the export:

- **Years before Christ** get their sign back where the claim, the step or its source names the year as BCE. Six cases were read (`ERA` in `import.mjs`).
- **Order.** Steps stand by date. Where a month or a year could stand before or after another step, recorded comes first, then open, contested, settled, reversed, abandoned.
- **The same story told twice** is joined: by the rule of the paper (same first date and 60% of the words), and by the groups in `same.json`, which a language model found by reading. The version that a person reviewed is shown, or else the one with the most steps.
- **Words.** `names.json` holds names that the address of a claim does not give well. `held.json` has one sentence for each claim that had settled and fell later: what was held at the time. `after.json` says for each claim that settles after a reversal whether the claim came back or the reversal is beyond dispute. `first.json` lists the best known curves, which come first. A language model wrote these words from the claims and their receipts.

| File | What it holds |
|---|---|
| `whole/import.mjs` | The import. |
| `whole/time.ts` | Dates, spans, and the scale of the board, on which the years before 1800 are squeezed. |
| `whole/data.ts` | The claims with everything that is counted from them: what became of each, which had settled and fell, how many stood on a day. |
| `whole/board.tsx` | The board (Fig. 1). |
| `whole/curve.tsx`, `whole/explorer.tsx` | The small settling curve, and the large one with its lanes and receipts (Fig. 2). |
| `whole/patterns.tsx` | Figs. 3 to 5 and Tables 3 and 4. |
| `whole/lists.tsx` | All curves with their filters, the list beside a curve, the search. |
| `whole/pages.tsx`, `whole/parts.tsx`, `whole/figure.tsx`, `whole/whole.css` | The pages, small shared pieces, the frame of a figure and its print version, the two looks. |
| `whole/main.tsx`, `whole/route.ts` | The frame and the names of the pages. The page names of the live site work too. |

Not in it yet: retracted papers, votes, court opinions and the other records of the full database.

## When the table of the paper changes

The table lives in the repository `epistemic-receipts-drugs` (`data/` and `docs/paper/`), which was called `epistemic-receipts-narrow` until version 1.0. With both repositories in the same folder, and the folder of the table still under its old name:

1. `npm install` (the first time)
2. `npm run import -- ../../../epistemic-receipts-narrow`
3. `npm run build`
4. Commit and push. The page is live about a minute later.

The import changes no date, quote or link. It writes `merged/rows.json` and stops if something does not add up: a step without a row, a date without a link or without words, quoted words that neither a program nor a model has seen again, or a blind check, a search for older papers or a comparison with the list made by people whose lines do not give the numbers of its own report. Dates that a later search moved are read from the report too, so the blind check keeps the date it was made with. Every number on the pages is counted from that file. The column "checked by the author" shows on every receipt and is counted in the line under the menu.

A new drug needs a line in `merged/names.ts` (the name to use, and how its sale ended). A new paper needs a line in `merged/refs.tsx` (authors, journal, volume, pages); without it, the title and kind from the table are used.

The import also writes `/epistemic-receipts-tool/drugs.csv`, the same table for the tool.

## The tool for any claim

`/epistemic-receipts-tool/index.html` holds everything: style, page and program, with nothing to build. A table needs the columns claim, date, status, what changed, exact words, document and link (other names that it knows stand in `NAMES`). A table with the columns drug and step is read by the rules of the drug table (`STEP` and the lines after it in `readTable`). What a visitor opens or types stays in the browser (`localStorage`, `epistemic-receipts-1`).

## The row check

The check is finished (27 to 31 December 2026). Its pages show version 1.0 of the table, and the four corrected rows of version 1.1. `npm run build` leaves them alone; `npm run build -- --check` builds them again from the table of today.

When it is built, the page takes its rows from `merged/rows.json`. An answer belongs to one version of a row: if the date, the wording, the quoted words or the link of a row change, the page asks for it again.

- **Answers** are kept in the browser (`localStorage`, `er-row-check`) and leave it only as a file, `row-check-DATE.csv`. Each line has the row as it was shown, the answer (yes, no, not sure, could not open), what is wrong, the time, how many seconds it took and whether the document was opened from the page (`picture`: it was not, but the pieces of its page were shown). The file can be loaded again, also in another browser.
- **Opening a document.** `rows.ts` adds the quoted words behind the link where a browser can jump to them, and a search for them where the Internet Archive has the scan. `jump.ts` holds the words for pages on which the quotation as a whole can't be found. The first words are copied too.
- **A better document.** `CLOSER` in `rows.ts` holds a row whose document was replaced after the table of the import, because the old one could only be borrowed. Its old answer is dropped, so the row comes up again. Take it out once the table has the new document. None is in it now: version 1.0 of the table has the new label of Raplon. `PAGE` holds a row whose link has named the page of the same PDF since then (Rezulin, step d), so its old answer still counts.
- **Pieces of the page.** For 17 rows whose document is hard to search or to read, `pics.ts` shows the place itself under the receipt: first the date, then the words, marked in yellow. Pages of the Internet Archive come from its own server, cut by the address of the picture. The others were cut by a language model, from PDFs of the US government and from one volume of 1888; they lie in `epistemic-receipts-check/pics/` and are not part of the build. The pages of HathiTrust do not load on another site, so their rows have no pictures.
- **A second look.** A link such as `#again=1798400000,vioxx-a-d,seldane-d-r` brings up these rows before the rest: first the time at which the link was made (in seconds since 1970), then each row with a letter for the reason, which stands in `LOOK` in `rows.ts`. Rows that were answered after that time are left out, so the link can be opened again. A new answer replaces the old one; keep the earlier file if both matter.
- **Rows that changed after the check.** `/epistemic-receipts-check/four/` is a second build of the page (`CHANGED_ONLY` in `build.mjs`). It asks only for the rows in `changed.json`, as the next version of the table has them, says what changed, and works in any browser. Its answers are kept apart (`er-row-check-four`), so the check of all 300 rows stays as it was. Once the import has that version of the table, the folder can go.
- **Other languages.** Seven rows quote German or French. `ENGLISH` in `rows.ts` says what the words mean, and the page shows it under them.
- **Planted mistakes.** Thirty rows first show up with a wrong date or a wrong word (`planted.ts`), and the page says so right after the answer. One person makes the whole check, so this shows how much it catches. The rows were drawn at random with a fixed seed, five for each step from a to f, at most one per drug, among the rows with an exact date and without the first drug. A language model wrote the mistakes. In the file they are lines of their own, marked `planted`, with the wrong date or words as they were shown. The answer "not sure" to one of them does not count as caught. After "could not open" the mistake stays in the row for the next look.

| File | What it holds |
|---|---|
| `rowcheck/rows.ts` | The rows, their links, the hints, and what counts for each step. |
| `rowcheck/planted.ts`, `rowcheck/jump.ts` | The planted mistakes; the words by which a document opens at the right place. |
| `rowcheck/pics.ts` | The pieces of pages, with the marks, for rows that are hard to search. |
| `rowcheck/store.ts` | The answers: saving, the file, loading it again. |
| `rowcheck/main.tsx`, `rowcheck/rowcheck.css` | The page. The style comes after `merged/merged.css`. |

## Where the drug pages are

| File | What it holds |
|---|---|
| `merged/import.mjs`, `merged/rows.json` | The import, and what it wrote. |
| `merged/names.ts` | What each drug is called here, how its sale ended, and three days that only its notes give: when the FDA let a drug come back, and when the last of several approvals ended. |
| `merged/data.ts` | The drugs and steps made from the rows. Dates, links and quoted words always come from the table. The first five drugs keep the shorter wording of `drugs/raw.json` for what changed, where the row still has the same date. |
| `merged/path.ts` | What was the case on any day: the four lanes of a drug, its path in one line, and the same in words. |
| `merged/board.tsx`, `merged/shape.ts`, `merged/lanes.tsx` | The board (Fig. 1): the day line, the rows and their order, the State and Path switch, the receipt on the right, the shape on top. |
| `merged/curve.tsx`, `merged/explorer.tsx` | The settling curves: the small one for the cards, the list and the board, and the large one on the page of a drug with its lanes and receipts (Fig. 3). |
| `merged/figures.tsx` | The other figures, and the board and the large curve for print. |
| `merged/check.ts` | The blind check, step by step: what both models gave and how each difference was settled. |
| `merged/checks.tsx`, `merged/lists.ts` | The two other checks, each on its own page: the three later searches for older papers, with the dates they moved and the papers that nobody has read, and the years of the list by Onakpoya and others (Fig. 5). |
| `merged/pages.tsx`, `merged/refs.tsx`, `merged/merged.css` | The pages, the reference list, the two looks. |
| `merged/main.tsx`, `merged/route.ts`, `merged/parts.tsx` | The frame, the names of the pages, and small shared pieces. |
| `drugs/`, `journal/`, `main.tsx` | The two older sections, with their own five drugs in `drugs/raw.json`. |
| `site/` | Components copied from the main Epistemic Receipts site. Do not edit them here. |

## How the board reads a day

A list keeps the status of a drug as a state: withdrawn. The rows keep it as a path, so each day has an answer. Every step belongs to one lane, and a lane keeps its answer until its next step.

| Lane | Before its step | After its step | Steps |
|---|---|---|---|
| Evidence | no harm reported | harm published | first published trial, then first published evidence of the harm |
| Label | no warning | warns | first label warning |
| Market | on sale | pulled | removal |
| Approval | approved | ended | FDA approval, then formal end of approval |

- A journal notice is a diamond in the evidence lane and changes no answer. Sales are counted from the approval, because the launch is not one of the seven steps.
- A date given only as a month or a year stands in the middle of it.
- "At the latest:" in the notes means that the step had happened by that day. The page writes "by", the dot points left, and the medians leave such dates out.
- If the end of a sale is only a latest day, the sale is striped from the last step that shows the drug on sale. On those days the drug counts as "on sale or already gone".
- If no end of the approval was found, the approval is striped up to the day of the draft.
- "Partly:" in the notes of the last step means that the notice covers only some of the products. The drug is then listed apart, until the last of the other approvals ended.
- The years before 1945 are squeezed into a strip at the left.

## How a settling curve is drawn

Each step of a drug is a point, as in the original's Settling Curve. Its place from left to right is its date, on an even scale from the first receipt to the last. Its height is the status that the drug had from that day on, with the heights of the original: settled 0.92, recorded 0.48, contested 0.36, reversed 0.16. They only put the four statuses in an order. The line joins the points and takes their colors on the way.

- Each step gives the status that the rules name for it: recorded, settled, contested, contested, reversed, reversed.
- A first trial that was published after the approval leaves the status at settled. This is so for Bextra, for pipamazine and for dibromsalan.
- A paper or a warning that comes after the removal leaves the status at reversed, unless the drug was back on sale by then. This is so for the first evidence of Raxar and of methapyrilene. The rules of the table say so too.
- A journal notice is a diamond on the line and bends nothing.
- A step that had happened by its day is an arrow that points left.
- Steps of one day with the same status share one point on the large curve, which shows their number.
- If no end of the approval was found, the line goes on in dashes up to the day of the draft.
