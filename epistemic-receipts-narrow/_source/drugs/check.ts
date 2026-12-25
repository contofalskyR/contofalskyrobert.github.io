// The blind check of December 25, 2026: the date the second model (Claude Fable 5.2) gave for every step from the
// rules alone, next to the table's date at that moment. Copied from its report. An empty string means "not found".
import { DRUGS, STEP_NAME, type StepKey } from "./data";

const BLIND: Record<string, Record<StepKey, string>> = {
  vioxx:   { a: "1999-03",    b: "1999-05-20", c: "2000-11-23", d: "2002-04-11", e: "2004-09-30", f: "2022-09-13", g: "2005-12-08" },
  baycol:  { a: "1993-11",    b: "1997-06-26", c: "1999-04-01", d: "1999-01-04", e: "2001-08-08", f: "2017-08-18", g: "" },
  rezulin: { a: "1991-03",    b: "1997-01-29", c: "1997-10-28", d: "1997-01-29", e: "2000-03-21", f: "2003-01-10", g: "" },
  meridia: { a: "1988-11",    b: "1997-11-22", c: "2007-11-01", d: "2010-01-21", e: "2010-10-08", f: "2010-12-21", g: "" },
  seldane: { a: "1977-11-14", b: "1985-05-08", c: "1990-12-05", d: "1990-08",    e: "1998-02-27", f: "1998-10-05", g: "" },
};
// What the table said on that day, where it has been corrected since.
const THEN: Record<string, string> = { "rezulin-d": "1997-01-31" };

export type Cell = { id: string; key: StepKey; brand: string; found: boolean; table: string; blind: string; same: boolean };
export const CHECKED_DRUGS = DRUGS.filter((d) => BLIND[d.id]);
export const GRID: { key: StepKey; name: string; cells: Cell[] }[] = (Object.keys(STEP_NAME) as StepKey[]).map((key) => ({
  key, name: STEP_NAME[key],
  cells: CHECKED_DRUGS.map((d) => {
    const id = `${d.id}-${key}`, step = d.steps.find((s) => s.key === key), table = THEN[id] ?? step?.date ?? "", blind = BLIND[d.id][key];
    return { id, key, brand: d.brand, found: !!step, table, blind, same: table === blind };
  }),
}));
const all = GRID.flatMap((r) => r.cells);
export const CHECK = {
  drugs: CHECKED_DRUGS.length,
  compared: all.length,
  same: all.filter((c) => c.same).length,
  sameDates: all.filter((c) => c.same && c.table).length,
  neither: all.filter((c) => c.same && !c.table).length,
  different: all.filter((c) => !c.same).length,
};
