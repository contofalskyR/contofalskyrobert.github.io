// Words by which a document opens at the right place. They are part of the quoted words of the row and nothing else.
import type { StepKey } from "../merged/data";
type Words = Record<string, Partial<Record<StepKey, string[]>>>;

/** The Federal Register prints its pages with fixed lines, and a browser finds only words that stand on one line. */
export const LINE: Words = {
  cerivastatin: { b: ["claim that NDA 20-740 was approved on June 26,"] },
  troglitazone: { b: ["claim that NDA's 20-719 and 20-720 were"], f: ["of a new drug application (NDA) for REZULIN (troglitazone) Tablets held"] },
  sibutramine: { b: ["claim that NDA 20-632 was approved on"] },
  terfenadine: { b: ["tablets (terfenadine 60 milligrams (mg)) was approved by FDA on May 8,"], f: ["approval of NDA 18-949 and NDA 19-664, is"] },
  alatrofloxacin: { f: ["Trovan (alatrofloxacin"] },
  benoxaprofen: { b: ["On April 19, 1982, FDA approved ORAFLEX"], e: ["August 4, 1982, Lilly voluntarily withdrew ORAFLEX (benoxaprofen)"], f: ["of a new drug application (NDA) for ORAFLEX (benoxaprofen) Tablets"] },
  "dexfenfluramine hydrochloride": { f: ["of a new drug application (NDA) for REDUX (dexfenfluramine"] },
  bromfenac: { f: ["of a new drug application (NDA) for DURACT (bromfenac sodium) Capsules"] },
  encainide: { f: ["Enkaid (encainide"] },
  etretinate: { e: ["In a letter dated September 23, 1999,", "stating that it had discontinued"], f: ["greater risk of birth defects than SORIATANE (acitretin), the product"] },
  fenfluramine: { b: ["held by Wyeth Pharmaceuticals, and were initially approved on June 14,"], f: ["Pondimin (fenfluramine"] },
  flosequinan: { f: ["(flosequinan)"] },
  grepafloxacin: { f: ["repolarization, manifested as QTc interval prolongation on the"] },
  methoxyflurane: { f: ["Penthrane (methoxyflurane) Inhalation"] },
  mibefradil: { b: ["NDA 20-689 was approved on June 20,"], f: ["Posicor"] },
  novobiocin: { b: ["September 4, 1964"], e: ["In an annual report received on June 9, 1999, Pharmacia & Upjohn", "was no longer being manufactured"], f: ["Albamycin (novobiocin sodium)"] },
  pemoline: { b: ["On January 27, 1975, FDA approved NDA 016832"], e: ["24, 2005, FDA issued a Postmarket Drug Safety Information", "ceased marketing the products at that time"] },
  pergolide: { f: ["ANDA 076094"] },
  phenylpropanolamine: { f: ["safe due to the association of phenylpropanolamine use with increased"] },
  propoxyphene: { f: ["of 8 new drug applications (NDAs) and 46 abbreviated new drug"] },
  rapacuronium: { f: ["Raplon (rapacuronium"] },
  sulfadimethoxine: { e: ["Sulfadimethoxine, formerly marketed in Madricidin capsules, was"] },
  tegaserod: { f: ["Zelnorm (tegaserod"] },
  ticrynafen: { f: ["marketing the product in 1980 because of liver toxicity observed after"] },
  trovafloxacin: { f: ["Trovan (trovafloxacin"] },
  valdecoxib: { f: ["of a new drug application (NDA) for BEXTRA (valdecoxib) 10 milligram"] },
  zomepirac: { f: ["ZOMAX (zomepirac sodium) Tablets"] },
};

/** Scans at the Internet Archive open at the page with these words. Each was looked up there once and has one match. */
export const SCAN: Words = {
  bithionol: { a: ["on the skin of 12 subjects"] },
  "iodinated casein": { a: ["was taken orally in amounts"] },
  mepazine: { a: ["400 Patienten dem P 391"], c: ["developed atonic bladders and bowels"] },
  methapyrilene: { a: ["accompanying table lists"] },
  methopholine: { a: ["subjects included in the study"] },
  phenacetin: { c: ["Untersuchung des Bluts hat"] },
  pipamazine: { a: ["Serial tests were done"] },
  sparteine: { a: ["sur quatorze malades"] },
  sulfadimethoxine: { c: ["hypersensitivity vasculitis"] },
  tetrachlorosalicylanilide: { a: ["TCSA is considerably more effective"] },
  dihydrostreptomycin: { c: ["definite damage to both auditory"] },
};
