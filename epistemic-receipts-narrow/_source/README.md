# Epistemic Receipts for drugs: the source

Three hidden sections of the website, made from one set of rows. None is linked from the home page, and all ask search engines not to list them. Anyone with an address can open it.

| Address | What it is | Its source |
|---|---|---|
| `/epistemic-receipts-drugs/` | One site for both. It has the look of the original Epistemic Receipts, opens on a board on which any day can be read, and keeps what a paper needs: figures at print size, numbered references, tables, methods. Dark by default, with a paper look. | `merged/` |
| `/epistemic-receipts-narrow/` | The main design. | `drugs/`, `site/`, `main.tsx` |
| `/epistemic-receipts-journal/` | The journal layout. | `journal/` |

This folder's name starts with an underscore, so the website does not serve it. One build makes all three, so a change to the rows reaches all three.

## To update them

1. `npm install` (the first time)
2. Change the files below.
3. `npm run build`
4. Commit and push. The pages are live about a minute later.

## Where things are

| File | What it holds |
|---|---|
| `drugs/raw.json` | The rows: one list per drug, one line per step (step, date, what changed, quoted words, document title, kind, link, notes). They come from `data/trails.csv` in the `epistemic-receipts-narrow` repository; some quotes are shortened here. Used by all three. |
| `drugs/data.ts` | The claim written for each drug, its application number, and the days on which a document came out later than its step. Used by all three. |
| `drugs/check.ts` | The dates the second model gave in the blind check. Used by all three. |
| `journal/refs.tsx` | The numbered reference list, used by the journal layout and the merged site. A new drug needs one line per document here; without it, the title and kind from the rows are used. |
| `merged/path.ts` | What was the case on any day: the four lanes of a drug, what each lane said, and the same in words. |
| `merged/board.tsx` | The board at the top (Fig. 1): the day line, the State and Path switch, the receipt on the right. `LAW` holds the line that 21 CFR 216.24 has for each drug. |
| `merged/figures.tsx`, `merged/pages.tsx`, `merged/merged.css` | The other figures and the print version of the board, the pages, the two looks. A short story per drug is in `pages.tsx` and may be left out. |
| `merged/main.tsx`, `merged/route.ts`, `merged/parts.tsx` | Its frame, the names of its pages, and small shared pieces. |
| `drugs/Report.tsx`, `drugs/Home.tsx`, `drugs/SettlingCurve.tsx`, `drugs/pages.tsx` | The pages of the main design. |
| `journal/main.tsx`, `journal/fig.tsx`, `journal/journal.css` | The journal layout: its text and tables, its figures, its styles. |
| `site/` | Components copied from the main Epistemic Receipts site. Do not edit them here. |

Every number on the pages is counted from the rows.

## How the board reads a day

A list keeps the status of a drug as a state: withdrawn. The rows keep it as a path, so each day has an answer. Every step belongs to one lane, and a lane keeps its answer until its next step.

| Lane | Before its step | After its step | Steps |
|---|---|---|---|
| Evidence | no harm reported | harm published | first published trial, then first published evidence of the harm |
| Label | no warning | warns | first label warning |
| Market | on sale | pulled | removal |
| Approval | approved | ended | FDA approval, then formal end of approval |

A journal notice is a diamond in the evidence lane and changes no answer. Sales are counted from the approval, because the launch is not one of the seven steps. A date given only as a month is drawn in the middle of that month.

## Adding a drug

1. Its rows in `drugs/raw.json`, its claim in `drugs/data.ts`, its story in `drugs/Home.tsx`, and its blind check in `drugs/check.ts` if it had one.
2. One line per document in `journal/refs.tsx`, and its line from the FDA's list in `LAW` in `merged/board.tsx`.
3. The board gives each drug 72 pixels. Past about eight drugs it needs one lane per drug that opens into four.
