// Next's router, on the page's hash. Only a plain #name reaches an artifact, so each view has one name.
import { useSyncExternalStore } from "react";
export function toHash(href: string): string {
  if (!href.startsWith("/")) return href;
  const [path, qs] = href.split("?");
  const t = new URLSearchParams(qs ?? "").get("t");
  if (path === "/") return "#home";
  if (path === "/settling-curve") return t ? `#curve-${t}` : "#settling-curve";
  if (path.startsWith("/claims/")) return `#claim-${path.slice(8).split("#")[0]}`;
  if (path.startsWith("/receipts/")) return `#receipt-${path.slice(10)}`;
  return "#" + path.slice(1);
}
const sub = (f: () => void) => { window.addEventListener("hashchange", f); return () => window.removeEventListener("hashchange", f); };
export function useView(): string {
  return useSyncExternalStore(sub, () => window.location.hash.slice(1) || "home", () => "home");
}
