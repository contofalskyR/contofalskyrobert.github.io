// The reference list, in the order of the table: one document per dated step. Authors, volumes and pages were read
// from PubMed, the journals' pages and the Federal Register notices themselves on December 25, 2026.
import { type ReactNode } from "react";
import { ALL_STEPS, type Step } from "../drugs/data";

const paper = (by: string, title: string, journal: string, vol: number, pages: string, y: number) => <>{by} {title}. <i>{journal}</i> <b>{vol}</b>, {pages} ({y}).</>;
const FDA = "US Food and Drug Administration.";
const notice = (title: string, vol: number, pages: string, y: number) => <>{FDA} {title}. <i>Fed. Regist.</i> <b>{vol}</b>, {pages} ({y}).</>;
const REVIEW = "Determination of Regulatory Review Period for Purposes of Patent Extension";
const NEJM = "N. Engl. J. Med.", EDITORS = "Curfman, G. D., Morrissey, S. & Drazen, J. M.";

const TEXT: Record<string, ReactNode> = {
  "vioxx-a": paper("Ehrich, E. W. et al.", "Characterization of rofecoxib as a cyclooxygenase-2 isoform inhibitor and demonstration of analgesia in the dental pain model", "Clin. Pharmacol. Ther.", 65, "336–347", 1999),
  "vioxx-b": <>{FDA} Drugs@FDA, NDA 021042. FDA approval record (approval of 20 May 1999).</>,
  "vioxx-c": paper("Bombardier, C. et al.", "Comparison of upper gastrointestinal toxicity of rofecoxib and naproxen in patients with rheumatoid arthritis", NEJM, 343, "1520–1528", 2000),
  "vioxx-d": <>Merck & Co. VIOXX (rofecoxib tablets and oral suspension). US label (issued April 2002).</>,
  "vioxx-e": <>{FDA} FDA Issues Public Health Advisory on Vioxx as its Manufacturer Voluntarily Withdraws the Product. News release P04-95 (30 September 2004).</>,
  "vioxx-g": paper(EDITORS, "Expression of concern: Bombardier et al., “Comparison of upper gastrointestinal toxicity of rofecoxib and naproxen in patients with rheumatoid arthritis”", NEJM, 353, "2813–2814", 2005),
  "vioxx-g2": paper(EDITORS, "Expression of concern reaffirmed", NEJM, 354, "1193", 2006),
  "vioxx-f": notice("Merck Sharp & Dohme Corp.; Withdrawal of Approval of New Drug Applications for VIOXX (Rofecoxib) Tablets and Suspension", 87, "56061–56062", 2022),
  "baycol-a": paper("Schall, R. et al.", "No pharmacokinetic or pharmacodynamic interaction between rivastatin and warfarin", "J. Clin. Pharmacol.", 35, "306–313", 1995),
  "baycol-b": notice(`${REVIEW}; Baycol`, 66, "24144–24145", 2001),
  "baycol-d": <>{FDA} Approval letter for a label change, NDA 20-740/S-003 (4 January 1999).</>,
  "baycol-c": paper("Pogson, G. W., Kindred, L. H. & Carper, B. G.", "Rhabdomyolysis and renal failure associated with cerivastatin-gemfibrozil combination therapy", "Am. J. Cardiol.", 83, "1146", 1999),
  "baycol-e": <>Bayer Corporation. Market withdrawal of Baycol (cerivastatin). Letter to health professionals (8 August 2001).</>,
  "baycol-f": notice("Bayer Healthcare Pharmaceuticals; Withdrawal of Approval of a New Drug Application for BAYCOL (cerivastatin sodium) Tablets", 82, "39442", 2017),
  "rezulin-a": paper("Kuzuya, T. et al.", "A pilot clinical trial of a new oral hypoglycemic agent, CS-045, in patients with non-insulin dependent diabetes mellitus", "Diabetes Res. Clin. Pract.", 11, "147–153", 1991),
  "rezulin-b": notice(`${REVIEW}; PRELAY and REZULIN`, 62, "46501–46502", 1997),
  "rezulin-d": <>Parke-Davis. Rezulin (Troglitazone) Tablets, package insert 0352G041. In the FDA approval package for NDA 20-720/S-001 to S-007 (January 1997).</>,
  "rezulin-c": <>Parke-Davis. Important Drug Warning (Rezulin). Letter to health professionals (28 October 1997).</>,
  "rezulin-e": <>{FDA} Rezulin to be withdrawn from the market. News release P00-8 (21 March 2000).</>,
  "rezulin-f": notice("Pfizer, Inc.; Withdrawal of Approval of a New Drug Application", 68, "1469", 2003),
  "meridia-a": paper("King, D. J. & Devaney, N.", "Clinical pharmacology of sibutramine hydrochloride (BTS 54524), a new antidepressant, in healthy volunteers", "Br. J. Clin. Pharmacol.", 26, "607–611", 1988),
  "meridia-b": notice(`${REVIEW}; Meridia`, 63, "71493–71494", 1998),
  "meridia-c": paper("Azarisman, S. M., Magdi, Y. A., Noorfaizan, S. & Oteh, M.", "Myocardial infarction induced by appetite suppressants in Malaysia", NEJM, 357, "1873–1874", 2007),
  "meridia-d": <>{FDA} Follow-Up to the November 2009 Early Communication about an Ongoing Safety Review of Sibutramine, Marketed as Meridia. Safety notice (21 January 2010).</>,
  "meridia-e": <>{FDA} FDA Recommends Against the Continued Use of Meridia (sibutramine). Drug Safety Communication (8 October 2010).</>,
  "meridia-f": notice("Abbott Laboratories, Inc.; Withdrawal of Approval of a New Drug Application for MERIDIA", 75, "80061", 2010),
  "seldane-a": paper("Hüther, K. J., Renftle, G., Barraud, N., Burke, J. T. & Koch-Weser, J.", "Inhibitory activity of terfenadine on histamine-induced skin wheals in man", "Eur. J. Clin. Pharmacol.", 12, "195–199", 1977),
  "seldane-b": notice("Terfenadine; Proposal To Withdraw Approval of Two New Drug Applications and One Abbreviated New Drug Application; Opportunity for a Hearing", 62, "1889–1892", 1997),
  "seldane-d": <>{FDA} The Manufacturer of the Seldane (Terfenadine). News release P92-22 (7 July 1992).</>,
  "seldane-c": paper("Monahan, B. P. et al.", "Torsades de pointes occurring in association with terfenadine use", "JAMA", 264, "2788–2790", 1990),
  "seldane-e": <>{FDA} Seldane and Generic Terfenadine Withdrawn From Market. Talk Paper T98-10 (27 February 1998).</>,
  "seldane-f": notice("Hoechst Marion Roussel, Inc., and Baker Norton Pharmaceuticals, Inc.; Terfenadine; Withdrawal of Approval of Two New Drug Applications and One Abbreviated New Drug Application", 63, "53444", 1998),
};

export const REFS = ALL_STEPS.map(({ s }, i) => ({ n: i + 1, id: s.id, url: s.url, text: TEXT[s.id] ?? <>{s.title}. {s.kind} ({s.date.slice(0, 4)}).</> }));
const NUMBER = new Map(REFS.map((r) => [r.id, r.n]));
export const refNo = (s: Step) => NUMBER.get(s.id)!;
export const Cite = ({ s }: { s: Step }) => <sup><a href={`#ref-${refNo(s)}`} aria-label={`Reference ${refNo(s)}`}>{refNo(s)}</a></sup>;
