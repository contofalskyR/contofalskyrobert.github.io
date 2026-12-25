// The page shell of Epistemic Receipts (app/layout.tsx and Nav.tsx) and the views, routed on the hash.
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import Link from "next/link";
import { useView } from "next/navigation";
import Home from "./drugs/Home";
import SettlingCurve from "./drugs/SettlingCurve";
import { About, ClaimPage, Methodology, NotFound, ReceiptPage, Reversals, Search } from "./drugs/pages";
import Report from "./drugs/Report";
import { COUNTS } from "./drugs/data";

const TOP_LINKS = [
  { href: "/settling-curve", label: "Settling Curve" },
  { href: "/search", label: "Search" },
  { href: "/reversals", label: "Reversals" },
  { href: "/research-report", label: "Research Report" },
  { href: "/methodology", label: "Methodology" },
  { href: "/about", label: "About" },
];

function Nav() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const down = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", down); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, []);
  const brand = <Link href="/" className="font-semibold text-white" onClick={() => setOpen(false)}>Epistemic Receipts <span className="font-normal text-amber-400/90">for drugs</span></Link>;
  return (
    <nav ref={ref} className="border-b border-gray-800 px-6 py-3 text-sm sticky top-0 z-50 bg-gray-950/70 backdrop-blur">
      <div className="hidden md:flex items-center gap-6">
        {brand}
        {TOP_LINKS.map((l) => <Link key={l.href} href={l.href} className="text-gray-400 hover:text-white transition-colors">{l.label}</Link>)}
        <div className="flex-1" />
        <Link href="/search" className="inline-flex items-center gap-2 rounded-lg border border-gray-700 bg-gray-900/70 px-3 py-1.5 text-gray-300 hover:border-gray-500 hover:text-white transition-colors"><span className="text-gray-500">⌕</span> Search</Link>
      </div>
      <div className="md:hidden flex items-center justify-between">
        {brand}
        <button type="button" onClick={() => setOpen((v) => !v)} aria-label="Open menu" aria-expanded={open} className="text-gray-300 hover:text-white text-xl leading-none px-2 py-1.5">☰</button>
      </div>
      {open && (
        <div className="md:hidden mt-3 flex flex-col border-t border-gray-800 pt-3">
          {TOP_LINKS.map((l) => <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="block py-2.5 text-gray-300 hover:text-white transition-colors">{l.label === "Search" ? `⌕ Search ${COUNTS.steps} steps` : l.label}</Link>)}
        </div>
      )}
    </nav>
  );
}

function View({ view }: { view: string }) {
  if (view === "home") return <Home />;
  if (view === "settling-curve") return <SettlingCurve activeId={null} />;
  if (view.startsWith("curve-")) return <SettlingCurve activeId={view.slice(6)} />;
  // A timeline mark links to its row in the table below it: the same page, scrolled to that row.
  const claim = view.startsWith("claim-") ? view.slice(6) : view.startsWith("evidence-") ? view.slice(9).split("-")[0] : null;
  if (claim) return <ClaimPage key={claim} id={claim} />;
  if (view.startsWith("receipt-")) return <ReceiptPage id={view.slice(8)} />;
  if (view === "reversals") return <Reversals />;
  if (view === "research-report") return <Report />;
  if (view === "search") return <Search />;
  if (view === "methodology") return <Methodology />;
  if (view === "about") return <About />;
  return <NotFound />;
}

function App() {
  const view = useView(), last = useRef<string | null>(null);
  useEffect(() => {
    const row = view.startsWith("evidence-") ? document.getElementById(view) : null;
    if (row) row.scrollIntoView({ block: "center" });
    else if (last.current !== null && last.current !== view) window.scrollTo(0, 0);
    last.current = view;
  }, [view]);
  return (
    <>
      <Nav />
      <p className="border-b border-amber-900/40 bg-amber-950/20 px-6 py-2 text-xs text-amber-200/80">Draft of December 25, 2026. A second AI model has checked the dates. No person has signed them off yet.</p>
      <main className="px-6 py-8"><View view={view} /></main>
      <footer className="border-t border-gray-800/50 px-6 py-4 text-center text-xs text-gray-500 space-y-1">
        <div>Epistemic Receipts — 2026 · <Link href="/methodology" className="hover:text-gray-300 underline-offset-2 hover:underline">Methodology</Link> · <Link href="/about" className="hover:text-gray-300 underline-offset-2 hover:underline">About</Link> · <a href="https://epistemic-receipts.vercel.app" className="hover:text-gray-300 underline-offset-2 hover:underline">Main site</a></div>
        <div>Conceptualized by <a href="https://www.robertcontofalsky.com/" className="hover:text-gray-300 transition-colors">Robert Contofalsky</a></div>
      </footer>
    </>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
