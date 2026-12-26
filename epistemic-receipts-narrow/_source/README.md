# Epistemic Receipts for drugs: the source

Three hidden sections of the website. None is linked from the home page, and all ask search engines not to list them. Anyone with an address can open it.

| Address | What it is | Its source |
|---|---|---|
| `/epistemic-receipts-drugs/` | All 54 drugs. It has the look of the original Epistemic Receipts, opens on a board on which any day can be read, gives every drug its own settling curve as the original does, and keeps what a paper needs: figures at print size, numbered references, tables, methods, the blind check. Dark by default, with a paper look. | `merged/` |
| `/epistemic-receipts-narrow/` | The main design, with the first five drugs. | `drugs/`, `site/`, `main.tsx` |
| `/epistemic-receipts-journal/` | The journal layout, with the first five drugs. | `journal/` |

This folder's name starts with an underscore, so the website does not serve it. One build makes all three.

## When the table of the paper changes

The table lives in the private repository `epistemic-receipts-narrow` (`data/` and `docs/paper/`). With both repositories in the same folder:

1. `npm install` (the first time)
2. `npm run import -- ../../../epistemic-receipts-narrow`
3. `npm run build`
4. Commit and push. The page is live about a minute later.

The import changes no date, quote or link. It writes `merged/rows.json` and stops if something does not add up: a step without a row, a date without a link or without words, or a blind check, a second search or a comparison with the list made by people whose lines do not give the numbers of its own report. Dates that the second search moved are read from the report too, so the blind check keeps the date it was made with. Every number on the pages is counted from that file. Rows that a person has signed off show it on their receipts and in the line under the menu.

A new drug needs a line in `merged/names.ts` (the name to use, and how its sale ended). A new paper needs a line in `merged/refs.tsx` (authors, journal, volume, pages); without it, the title and kind from the table are used.

## Where things are

| File | What it holds |
|---|---|
| `merged/import.mjs`, `merged/rows.json` | The import, and what it wrote. |
| `merged/names.ts` | What each drug is called here, how its sale ended, and three days that only its notes give: when the FDA let a drug come back, and when the last of several approvals ended. |
| `merged/data.ts` | The drugs and steps made from the rows. The first five drugs keep the shorter wording of `drugs/raw.json` where the row still has the same date. |
| `merged/path.ts` | What was the case on any day: the four lanes of a drug, its path in one line, and the same in words. |
| `merged/board.tsx`, `merged/shape.ts`, `merged/lanes.tsx` | The board (Fig. 1): the day line, the rows and their order, the State and Path switch, the receipt on the right, the shape on top. |
| `merged/curve.tsx`, `merged/explorer.tsx` | The settling curves: the small one for the cards, the list and the board, and the large one on the page of a drug with its lanes and receipts (Fig. 3). |
| `merged/figures.tsx` | The other figures, and the board and the large curve for print. |
| `merged/check.ts` | The blind check, step by step: what both models gave and how each difference was settled. |
| `merged/checks.tsx`, `merged/lists.ts` | The two other checks, each on its own page: the second search with the papers for the library, and the years of the list by Onakpoya and others (Fig. 5). `HINTS` holds what the web shows about a few papers that nobody has read yet; take a hint out once its paper is read. |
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
- A paper or a warning that comes after the removal leaves the status at reversed, unless the drug was back on sale by then. This is so for the first evidence of Raxar and of methapyrilene. The rules of the table do not say it yet.
- A journal notice is a diamond on the line and bends nothing.
- A step that had happened by its day is an arrow that points left.
- Steps of one day with the same status share one point on the large curve, which shows their number.
- If no end of the approval was found, the line goes on in dashes up to the day of the draft.
