// Epistemic Receipts as one plain site: the curated claims of the database with the look and the tools of the drug section.
// It opens on the board, which shows what the format adds: the status on any day, and not only the last one.
import { useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { CLAIMS, loadIndex } from "./data";
import { Curves, Search } from "./lists";
import { CurvePage, Home, Methods, NotFound, Reversals, titleOf } from "./pages";
import { num } from "./parts";
import { Patterns } from "./patterns";
import { useRoute, type Route, type View } from "./route";

const NAV: [string, string, View[]][] = [["#home", "Any day", ["home"]], ["#curves", "Settling curves", ["curves", "curve"]], ["#reversals", "Reversals", ["reversals"]], ["#patterns", "Patterns", ["patterns"]], ["#methods", "Methods", ["methods"]], ["#search", "Search", ["search"]]];
const NAMES: Partial<Record<View, string>> = { curves: "Settling curves", reversals: "Reversals", patterns: "Patterns", methods: "Methods", search: "Search", none: "Not found" };
const nameOf = (r: Route) => (r.view === "curve" ? titleOf(r.id) : NAMES[r.view] ?? null);

function Look() {
  const root = document.documentElement, [look, setLook] = useState(root.dataset.look ?? "dark");
  const choose = (v: string) => { root.dataset.look = v; setLook(v); try { localStorage.setItem("er-look", v); } catch { /* the choice lasts for this visit */ } };
  return <div className="look" role="group" aria-label="Look">{[["dark", "Dark"], ["paper", "Paper"]].map(([v, t]) => <button key={v} type="button" aria-pressed={look === v} onClick={() => choose(v)}>{t}</button>)}</div>;
}

function Page({ r }: { r: Route }) {
  switch (r.view) {
    case "home": return <Home r={r} />;
    case "curves": return <Curves r={r} />;
    case "curve": return <CurvePage id={r.id} />;
    case "reversals": return <Reversals />;
    case "patterns": return <Patterns />;
    case "methods": return <Methods />;
    case "search": return <Search r={r} />;
    default: return <NotFound />;
  }
}

function App() {
  const r = useRoute(), main = useRef<HTMLElement>(null), menu = useRef<HTMLElement>(null), last = useRef<Route | null>(null), reviewed = CLAIMS.filter((c) => c.reviewed).length;
  useLayoutEffect(() => {
    const name = nameOf(r), was = last.current, moved = !was || was.view !== r.view || (r.view === "curve" && was.id !== r.id);
    document.title = name ? `${name} | Epistemic Receipts` : "Epistemic Receipts";
    const go = () => { const el = r.at ? document.getElementById(r.at) : null; if (r.back !== null) window.scrollTo({ top: r.back, behavior: "instant" }); else if (el) el.scrollIntoView({ block: "start", behavior: moved ? "instant" : "auto" }); else if (was && moved) window.scrollTo({ top: 0, behavior: "instant" }); };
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
        <a className="brand" href="#home" onClick={() => { if (r.view === "home") window.scrollTo({ top: 0 }); }}>Epistemic Receipts</a>
        <nav ref={menu} aria-label="Pages">{NAV.map(([href, text, views]) => <a key={href} href={href} className={href === "#search" ? "small-only" : undefined} aria-current={views.includes(r.view) ? "page" : undefined}>{text}</a>)}</nav>
        <Look />
        <a className="find-link" href="#search" aria-current={r.view === "search" ? "page" : undefined}>Search</a>
      </header>
      <aside className="draft" aria-label="Status">First version, December 2026. A language model drafted these histories from linked sources. A person has reviewed {reviewed} of the {num(CLAIMS.length)}.</aside>
      <main ref={main} tabIndex={-1} className={`p-${r.view}`}><Page r={r} /></main>
      <footer className={`p-${r.view}`}><p>Epistemic Receipts, 2026. Conceptualized by <a href="https://www.robertcontofalsky.com/">Robert Contofalsky</a>.</p></footer>
    </>
  );
}

const root = createRoot(document.getElementById("root")!);
const start = () => loadIndex().then(() => root.render(<App />), () => root.render(<div className="failed"><p>The claims could not be loaded.</p><p><button type="button" className="big-button" onClick={start}>Try again</button></p></div>));
start();
