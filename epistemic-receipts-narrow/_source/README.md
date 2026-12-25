# Epistemic Receipts for drugs: the source

The hidden section at `www.robertcontofalsky.com/epistemic-receipts-narrow/`. It is not linked from the home page and asks search engines not to list it. Anyone with the address can open it.

The website serves `index.html`, `app.css` and `app.js` from the folder above this one. This folder holds what they are built from. Its name starts with an underscore, so the website does not serve it.

A second section, `www.robertcontofalsky.com/epistemic-receipts-journal/`, shows the same rows laid out like a journal article. It is hidden in the same way, and the main section does not link to it. Its source is in `journal/`, and one build makes both, so a change to the rows reaches both.

## To update it

1. `npm install` (the first time)
2. Change the files below.
3. `npm run build`
4. Commit and push. The page is live about a minute later.

## Where things are

| File | What it holds |
|---|---|
| `drugs/raw.json` | The rows: one list per drug, one line per step (step, date, what changed, quoted words, document title, kind, link, notes). They come from `data/trails.csv` in the `epistemic-receipts-narrow` repository; some quotes are shortened here. |
| `drugs/data.ts` | The claim written for each drug, its application number, and the days on which a document came out later than its step. |
| `drugs/check.ts` | The dates the second model gave in the blind check. |
| `drugs/Report.tsx` | The Research Report page. |
| `drugs/Home.tsx` | The home page and the short story for each drug. |
| `drugs/SettlingCurve.tsx`, `drugs/pages.tsx` | All other pages. |
| `journal/main.tsx`, `journal/fig.tsx`, `journal/journal.css` | The journal layout: its text and tables, its figures, its styles. |
| `journal/refs.tsx` | The numbered reference list. A new drug needs one line per document here; without it, the title and kind from the rows are used. |
| `site/` | Components copied from the main Epistemic Receipts site. Do not edit them here. |

Every number on the pages is counted from the rows.
