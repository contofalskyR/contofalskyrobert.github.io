# Epistemic Receipts for drugs: the source

Three hidden sections of the website, made from one set of rows. None is linked from the home page, and all ask search engines not to list them. Anyone with an address can open it.

| Address | What it is | Its source |
|---|---|---|
| `/epistemic-receipts-drugs/` | Both designs in one: the pages of the main design with the figures and references of the journal layout, in a paper and a dark look. | `merged/` |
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
| `merged/path.ts` | Which status a drug had, from when to when. |
| `merged/figures.tsx`, `merged/pages.tsx`, `merged/merged.css` | The merged site: its figures, its pages, its two looks. A short story per drug is in `pages.tsx` and may be left out. |
| `merged/main.tsx`, `merged/route.ts`, `merged/parts.tsx` | Its frame, the names of its pages, and small shared pieces. |
| `drugs/Report.tsx`, `drugs/Home.tsx`, `drugs/SettlingCurve.tsx`, `drugs/pages.tsx` | The pages of the main design. |
| `journal/main.tsx`, `journal/fig.tsx`, `journal/journal.css` | The journal layout: its text and tables, its figures, its styles. |
| `site/` | Components copied from the main Epistemic Receipts site. Do not edit them here. |

Every number on the pages is counted from the rows.
