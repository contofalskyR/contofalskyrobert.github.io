// The frame of a figure and its print version. Figures are drawn in points at a journal's double-column width (183 mm), with
// text of 6 to 8 pt. On the screen they take the colors and the font of the site. A saved one gets print colors and
// Helvetica or Arial. The tools are those of the drug section (merged/figures.tsx).
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactElement, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

export const FULL = 519;
const PRINT: Record<string, string> = { ground: "#fff", board: "#fff", ink: "#000", text: "#222", soft: "#5B6368", rule: "#C8CDD0", hair: "#E1E5E7", line: "#9AA2A6", on: "#000", accent: "#000", recorded: "#8A8F93", settled: "#009E73", contested: "#E69F00", reversed: "#D55E00", open: "#56B4E9", abandoned: "#4D5357", unresolvable: "#CC79A7", fig: "Helvetica, Arial, sans-serif" };
export const FONT = "var(--fig)", GROUND = "var(--ground)", INK = "var(--ink)", SOFT = "var(--soft)";

// ── Text ──
let pen: CanvasRenderingContext2D | null = null;
/** Measured in the font of the screen, which is a little wider than the one of the saved file. */
export function widthOf(text: string, size: number, bold = false) {
  pen ??= document.createElement("canvas").getContext("2d");
  if (!pen) return text.length * size * 0.55;
  pen.font = `${bold ? "bold " : ""}${size * 10}px Geist, Helvetica, Arial, sans-serif`;
  return pen.measureText(text).width / 10;
}
export function wrap(text: string, width: number, size: number): string[] {
  const lines: string[] = [];
  let line = "";
  const put = (piece: string, glued: boolean) => { const next = line ? `${line}${glued ? "" : " "}${piece}` : piece; if (line && widthOf(next, size) > width) { lines.push(line); line = piece; } else line = next; };
  for (const word of text.split(" ")) {
    if (widthOf(word, size) <= width) { put(word, false); continue; }
    // A word wider than its column breaks after a hyphen, and a chemical name wherever it has to.
    word.split(/(?<=[-/])/).forEach((part, i) => {
      let rest = part, first = i === 0;
      while (widthOf(rest, size) > width) { let n = rest.length - 1; while (n > 3 && widthOf(`${rest.slice(0, n)}-`, size) > width) n--; put(`${rest.slice(0, n)}-`, !first); first = false; lines.push(line); line = ""; rest = rest.slice(n); }
      put(rest, !first);
    });
  }
  return [...lines, line];
}
export const Lines = ({ x, y, lines, size, lead, ...rest }: { x: number; y: number; lines: string[]; size: number; lead: number; fill?: string; textAnchor?: "end" }) => (
  <text x={x} y={y} fontSize={size} {...rest}>{lines.map((l, i) => <tspan key={i} x={x} dy={i ? lead : 0}>{i < lines.length - 1 && rest.textAnchor !== "end" ? `${l} ` : l}</tspan>)}</text>
);

// ── The frame: caption, the card over a mark, and the two downloads ──
export type Bind = (id: string, label: string, body: (open: boolean) => ReactNode) => Record<string, unknown>;
type Card = { id: string; x: number; y: number; below: boolean; body: (open: boolean) => ReactNode; open: boolean };

function save(svg: SVGSVGElement, name: string, type: "svg" | "png") {
  const copy = svg.cloneNode(true) as SVGSVGElement, [, , w, h] = svg.getAttribute("viewBox")!.split(" ").map(Number), mm = (v: number) => (v * 25.4) / 72;
  copy.querySelectorAll("[data-ui]").forEach((n) => n.remove());
  copy.querySelectorAll("a").forEach((n) => n.replaceWith(...n.childNodes));
  copy.querySelectorAll("[tabindex]").forEach((n) => { n.removeAttribute("tabindex"); n.removeAttribute("role"); });
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg"); copy.setAttribute("width", `${mm(w).toFixed(2)}mm`); copy.setAttribute("height", `${mm(h).toFixed(2)}mm`); copy.removeAttribute("class");
  const text = new XMLSerializer().serializeToString(copy).replace(/var\(--([a-z]+)\)/g, (_, k: string) => PRINT[k]);
  const give = (url: string) => { const a = document.createElement("a"); a.href = url; a.download = `${name}.${type}`; document.body.append(a); a.click(); a.remove(); };
  const url = URL.createObjectURL(new Blob([text], { type: "image/svg+xml" }));
  if (type === "svg") { give(url); setTimeout(() => URL.revokeObjectURL(url), 1000); return; }
  const img = new Image();
  img.onload = () => {
    // 600 dots per inch at the printed width
    const c = document.createElement("canvas"), k = 600 / 72; c.width = Math.round(w * k); c.height = Math.round(h * k);
    const g = c.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    c.toBlob((b) => { if (b) { const u = URL.createObjectURL(b); give(u); setTimeout(() => URL.revokeObjectURL(u), 1000); } URL.revokeObjectURL(url); }, "image/png");
  };
  img.src = url;
}
/** Draws a figure out of sight and saves it. */
export function saveFigure(figure: ReactElement, name: string, type: "svg" | "png") {
  const box = document.createElement("div"), root = createRoot(box);
  flushSync(() => root.render(figure));
  save(box.querySelector("svg")!, name, type); root.unmount();
}

export function Figure({ n, title, caption, file, from = 760, draw }: { n: number; title: string; caption: ReactNode; file: string; from?: number; draw: (wide: boolean, bind: Bind, active: string | null) => ReactNode }) {
  const box = useRef<HTMLDivElement>(null), [wide, setWide] = useState(true), [card, setCard] = useState<Card | null>(null);
  useLayoutEffect(() => {
    const el = box.current!, fit = () => setWide(el.clientWidth >= from), o = new ResizeObserver(fit);
    fit(); o.observe(el); return () => o.disconnect();
  }, []);
  // Lines are broken by measuring them, so draw once more when the font has arrived.
  const [, again] = useState(0);
  useEffect(() => { let on = true; document.fonts.ready.then(() => on && again(1)); return () => { on = false; }; }, []);
  useEffect(() => { setCard(null); }, [file]);
  useEffect(() => {
    if (!card?.open) return;
    const off = (e: MouseEvent) => { if (!(e.target as Element).closest?.(".card,[data-mark]")) setCard(null); };
    const esc = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape") setCard(null); };
    document.addEventListener("click", off); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("click", off); document.removeEventListener("keydown", esc); };
  }, [card?.open]);
  const bind: Bind = (id, label, body) => {
    const put = (el: Element, open: boolean) => {
      const a = (el.querySelector("[data-at]") ?? el).getBoundingClientRect(), b = box.current!.getBoundingClientRect(), half = Math.min(150, b.width / 2), y = a.top - b.top;
      setCard({ id, body, open, below: a.top < 290, x: Math.max(half, Math.min(b.width - half, a.left + a.width / 2 - b.left)), y: a.top < 290 ? y + a.height + 8 : y - 8 });
    };
    const close = () => setCard((c) => (c?.open ? c : null));
    return {
      "data-mark": id, tabIndex: 0, role: "button", "aria-label": label || undefined,
      onPointerEnter: (e: PointerEvent) => { if (e.pointerType === "mouse" && !card?.open) put(e.currentTarget, false); }, onPointerLeave: close,
      onFocus: (e: { currentTarget: Element }) => { if (!card?.open && e.currentTarget.matches(":focus-visible")) put(e.currentTarget, false); }, onBlur: close,
      onClick: (e: { currentTarget: Element }) => put(e.currentTarget, true),
      onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); put(e.currentTarget, true); } },
    };
  };
  const get = (type: "svg" | "png") => save(box.current!.querySelector("svg")!, file, type);
  return (
    <figure id={`fig-${n}`} className="figure">
      <div ref={box} className={`plate ${wide ? "wide" : "narrow"}`}>
        {draw(wide, bind, card?.id ?? null)}
        {card && <div className={`card ${card.below ? "below" : ""} ${card.open ? "open" : ""}`} style={{ left: card.x, top: card.y }} role={card.open ? "dialog" : "tooltip"}>{card.body(card.open)}</div>}
      </div>
      <figcaption>
        <p><b>Fig. {n} | {title}</b> {caption}</p>
        <p className="files"><span>Figure at print size</span> <button type="button" onClick={() => get("svg")}>SVG</button> <button type="button" onClick={() => get("png")}>PNG</button></p>
      </figcaption>
    </figure>
  );
}


export const Letter = ({ x = 0, y, children, size = 8 }: { x?: number; y: number; children: string; size?: number }) => <text x={x} y={y} fontSize={size} fontWeight={700}>{children}</text>;
export const Tick = ({ x1, x2, y1, y2, w = 0.5 }: { x1: number; x2: number; y1: number; y2: number; w?: number }) => <line x1={x1} x2={x2} y1={y1} y2={y2} stroke={INK} strokeWidth={w} />;
/** The two downloads of a figure that is drawn for print only when it is asked for. */
export const Files = ({ draw, name, label = "Figure at print size" }: { draw: () => ReactElement; name: () => string; label?: string }) => <p className="files"><span>{label}</span> <button type="button" onClick={() => saveFigure(draw(), name(), "svg")}>SVG</button> <button type="button" onClick={() => saveFigure(draw(), name(), "png")}>PNG</button></p>;
