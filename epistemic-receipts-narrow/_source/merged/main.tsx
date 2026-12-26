// Epistemic Receipts for drugs, one site: the original design with the figures, tables and references of a paper. It opens
// on the board, which shows what the format adds: the status on any day, and not only the last one.
import { useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { ALL_STEPS, COUNTS, SIGNED, byId } from "./data";
import { Dates, DrugPage, Drugs, Home, Methods, NotFound, ReceiptPage, References, Report, Search } from "./pages";
import { Second, TwoLists } from "./checks";
import { RefTip } from "./parts";
import { lower } from "./path";
import { useRoute, type Route, type View } from "./route";

const NAV: [string, string, View[]][] = [["#home", "Day by day", ["home"]], ["#drugs", "Settling curves", ["drugs", "drug", "receipt"]], ["#dates", "Dates", ["dates"]], ["#research-report", "Research Report", ["report", "second", "lists"]], ["#methods", "Methods", ["methods"]], ["#references", "References", ["references"]], ["#search", "Search", ["search"]]];
const drugOf = (r: Route) => (r.view === "drug" ? byId(r.id) : r.view === "receipt" ? ALL_STEPS.find((x) => x.s.id === r.id)?.d ?? null : null);
function nameOf(r: Route) {
  const d = drugOf(r), s = r.view === "receipt" ? ALL_STEPS.find((x) => x.s.id === r.id)?.s : null;
  return d ? (s ? `${d.brand}, ${lower(s.name)}` : d.brand) : ({ drugs: "Settling curves", dates: "All dates", search: "Search", report: "Research Report", second: "Second search", lists: "Two lists", methods: "Methods", references: "References" } as Record<string, string>)[r.view] ?? null;
}

function Look() {
  const root = document.documentElement, [look, setLook] = useState(root.dataset.look ?? "dark");
  const choose = (v: string) => { root.dataset.look = v; setLook(v); try { localStorage.setItem("er-drugs-look", v); } catch { /* the choice lasts for this visit */ } };
  return <div className="look" role="group" aria-label="Look">{[["dark", "Dark"], ["paper", "Paper"]].map(([v, t]) => <button key={v} type="button" aria-pressed={look === v} onClick={() => choose(v)}>{t}</button>)}</div>;
}

function Page({ r }: { r: Route }) {
  switch (r.view) {
    case "home": return <Home day={r.id} />;
    case "drugs": return <Drugs />;
    case "dates": return <Dates />;
    case "drug": return <DrugPage id={r.id} />;
    case "receipt": return <ReceiptPage id={r.id} />;
    case "search": return <Search />;
    case "report": return <Report />;
    case "second": return <Second />;
    case "lists": return <TwoLists />;
    case "methods": return <Methods />;
    case "references": return <References at={r.at} />;
    default: return <NotFound />;
  }
}

function App() {
  const r = useRoute(), main = useRef<HTMLElement>(null), menu = useRef<HTMLElement>(null), last = useRef<Route | null>(null);
  useLayoutEffect(() => {
    const name = nameOf(r), was = last.current, moved = !was || was.view !== r.view || was.id !== r.id;
    document.title = name ? `${name} | Epistemic Receipts for drugs` : "Epistemic Receipts for drugs";
    const go = () => { const el = r.at ? document.getElementById(r.at) : null; if (r.back !== null) window.scrollTo({ top: r.back, behavior: "instant" }); else if (el) el.scrollIntoView({ block: "start", behavior: moved ? "instant" : "auto" }); else if (was) window.scrollTo({ top: 0, behavior: "instant" }); };
    go();
    // On the first load the text moves once more when its font arrives.
    if (!was && (r.at || r.back !== null)) { const y = window.scrollY; document.fonts.ready.then(() => { if (Math.abs(window.scrollY - y) < 4) go(); }); }
    // The list of the curves keeps its place, so the arrow keys can go on from there.
    if (was && moved && !document.activeElement?.closest(".curves")) main.current?.focus({ preventScroll: true });
    // On a phone the menu is wider than the screen, so bring the name of this page into view.
    const here = menu.current?.querySelector<HTMLElement>("[aria-current]");
    if (here) menu.current!.scrollTo({ left: here.offsetLeft - menu.current!.offsetLeft - 20, behavior: "instant" });
    last.current = r;
  }, [r]);
  return (
    <>
      <button type="button" className="skip" onClick={() => main.current?.focus()}>Skip to the page</button>
      <header className="bar">
        <a className="brand" href="#home" onClick={() => { if (r.view === "home") window.scrollTo({ top: 0 }); }}>Epistemic Receipts <span>for drugs</span></a>
        <nav ref={menu} aria-label="Pages">{NAV.map(([href, text, views]) => <a key={href} href={href} className={href === "#search" ? "small-only" : undefined} aria-current={views.includes(r.view) ? "page" : undefined}>{text}</a>)}</nav>
        <Look />
        <a className="find-link" href="#search" aria-current={r.view === "search" ? "page" : undefined}>Search</a>
      </header>
      <aside className="draft" aria-label="Status">Draft of 26 December 2026. A second AI model has dated all {COUNTS.drugs} drugs without seeing the table. {SIGNED ? `${SIGNED} of the ${COUNTS.steps} dates have been signed off by a person.` : "No person has signed off the dates yet."}</aside>
      <main ref={main} tabIndex={-1} className={r.view}><Page r={r} /></main>
      <footer><p>Epistemic Receipts, 2026. A draft that no journal has reviewed or published. Conceptualized by <a href="https://www.robertcontofalsky.com/">Robert Contofalsky</a>.</p></footer>
      <RefTip />
    </>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
