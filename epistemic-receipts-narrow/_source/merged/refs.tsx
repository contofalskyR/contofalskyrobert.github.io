// The reference list, in the order of the table: one document per dated step. Authors, volumes and pages come from PubMed,
// Crossref and the Federal Register's own records, read on 25 and 26 December 2026, or from the first page of the paper. The first five drugs keep the list of
// the journal layout. A document that is not named here falls back to its title and kind from the table.
import { type ReactNode } from "react";
import { REFS as FIVE } from "../journal/refs";
import { ALL_STEPS, type Step } from "./data";
import { at, when } from "./dates";

/** By PubMed number, or by a piece of the link: authors, journal, volume, pages, year. The title is the one in the table. */
const PAPER: Record<string, [string, string, string, string, number]> = {
  "9222074": ["Vincent, J. et al.", "J. Antimicrob. Chemother.", "39 (Suppl. B)", "75–80", 1997],
  "6120713": ["Nicholson, A. N. & Stone, B. M.", "Br. J. Clin. Pharmacol.", "13", "199–202", 1982],
  "13904322": ["Handschumacher, R. E. et al.", "Cancer Chemother. Rep.", "16", "267–269", 1962],
  "1243822": ["Deneau, D. G. & Farber, E. M.", "Dermatologica", "151", "158–163", 1975],
  "162665": ["Lambert, J. R. & Wright, V.", "Curr. Med. Res. Opin.", "5", "269–272", 1977],
  "303114": ["Chatfield, D. H., Tarrant, M. E., Smith, G. L. & Speirs, C. F.", "Br. J. Clin. Pharmacol.", "4", "579–583", 1977],
  "6462187": ["Taggart, H. M. & Alderdice, J. M.", "Br. Med. J. (Clin. Res. Ed.)", "284", "1372", 1982],
  "sim_soap-cosmetics-chemical-specialties_1953-01": ["Shumard, R. S., Beaver, D. J. & Hunter, M. C.", "Soap Sanit. Chem.", "29 (1)", "34", 1953],
  "jamadermatology/article-abstract/528232": ["Jillson, O. F. & Baughman, R. D.", "Arch. Dermatol.", "88", "409–418", 1963],
  "sim_journal-of-dairy-science_1944-09": ["Reineke, E. P. & Turner, C. W.", "J. Dairy Sci.", "27", "793–805", 1944],
  "13877846": ["Chagoya, L., Nurko, B., Santos, E. & Rivera, A.", "J. Clin. Endocrinol. Metab.", "21", "1364–1375", 1961],
  "PMC1699380": ["Daniel, G. R.", "Br. Med. J.", "1", "303", 1970],
  "american-journal-of-science_1832-01_21": ["Ives.", "Am. J. Sci. Arts", "21", "405", 1832],
  "jnci/5.4.251": ["Eschenbrenner, A. B. & Miller, E.", "J. Natl. Cancer Inst.", "5", "251", 1945],
  "6489414": ["Reboa, G. et al.", "Eur. J. Clin. Pharmacol.", "26", "745–748", 1984],
  "7695465": ["Bran, S., Murray, W. A., Hirsch, I. B. & Palmer, J. P.", "Arch. Intern. Med.", "155", "765–768", 1995],
  "8636830": ["Lewin, M. B., Bryant, R. M., Fenrich, A. L. & Grifka, R. G.", "J. Pediatr.", "128", "279–281", 1996],
  "6534896": ["Wurtman, J. J. & Wurtman, R. J.", "Int. J. Obes.", "8 (Suppl. 1)", "79–84", 1984],
  "9280831": ["Cannistra, L. B., Davis, S. M. & Bauman, A. G.", "N. Engl. J. Med.", "337", "636", 1997],
  "2357869": ["McQuay, H. J. et al.", "Clin. Pharmacol. Ther.", "47", "760–766", 1990],
  "new-york-academy-of-sciences-transactions_1950-11": ["Stritzler, Fishman & Laurens.", "Trans. N. Y. Acad. Sci.", "13", "31", 1950],
  "12990336": ["Wilson, J. W., Levitt, H., Harris, T. L. & Heiligman, E. M.", "J. Am. Med. Assoc.", "150", "1002–1004", 1952],
  "5910875": ["Molloy, J. F. & Mayer, J. A.", "Arch. Dermatol.", "93", "329–331", 1966],
  "18895226": ["Hinshaw, H. C. & Feldman, W. H.", "Am. Rev. Tuberc.", "58", "525–530", 1948],
  "respiratory-critical-care-medicine_july-d": ["Hobson, L. B. & Tompsett, R.", "Am. Rev. Tuberc.", "58", "501–524", 1948],
  "s-0028-1130973": ["", "Dtsch. Med. Wochenschr.", "", "91", 1922],
  "PMC2601374": ["Blake, F. G. et al.", "Yale J. Biol. Med.", "7", "465–471", 1935],
  "474433": ["Sami, M., Mason, J. W., Peters, F. & Harrison, D. C.", "Am. J. Cardiol.", "44", "526–532", 1979],
  "1091969": ["Ott, F. & Bollag, W.", "Schweiz. Med. Wochenschr.", "105", "439–441", 1975],
  "6479047": ["Happle, R., Traupe, H., Bounameaux, Y. & Fisch, T.", "Dtsch. Med. Wochenschr.", "109", "1476–1480", 1984],
  "14055452": ["Recordier, A. M., Wahl, M., Jouve, G. & Inglesakis, A.", "Gaz. Med. Fr.", "70", "2585–2588", 1963],
  "6599715": ["Cowley, A. J., Wynne, R. D. & Hampton, J. R.", "J. Hypertens. Suppl.", "2", "S547–S549", 1984],
  "1331205": ["Gu, J. W., Fang, W. & Neu, H. C.", "J. Clin. Pharmacol.", "32", "804–807", 1992],
  "muenchener-medizinische-wochenschrift_1954-04-16": ["Horatz, K.", "Münch. Med. Wochenschr.", "96", "426–429", 1954],
  "american-journal-of-psychiatry_1955-07": ["Kline, N. S. & Jacob, G. M.", "Am. J. Psychiatry", "112", "63", 1955],
  "journalofindiana4011indi": ["Peirce, J. D. & Mothersill, M. H.", "J. Indiana State Med. Assoc.", "40", "739–743", 1947],
  "illinois-medical-journal_1960-06": ["Sadove, M. S. et al.", "Ill. Med. J.", "117", "425", 1960],
  "14434597": ["Van Poznak, A., Ray, B. S. & Artusio, J. F. Jr", "J. Neurosurg.", "17", "477–479", 1960],
  "5894708": ["Kataoka, Y.", "Masui", "14", "1158–1162", 1965],
  "1723772": ["Portegies, M. C. et al.", "J. Cardiovasc. Pharmacol.", "18", "746–751", 1991],
  "4611383": ["Angst, J., Koukkou, M., Bleuler-Herzog, M. & Martens, H.", "Arch. Psychiatr. Nervenkr.", "219", "265–276", 1974],
  "87987": ["Bournerias, F. & Nabibi, B.", "Lancet", "2", "95–96", 1979],
  "s0025-6196(26)01767-2": ["Martin, W. J. et al.", "Proc. Staff Meet. Mayo Clin.", "30", "540–551", 1955],
  "13333130": ["Barnard, R. D.", "Lancet", "270", "1068", 1956],
  "14378540": ["McLaren, J. W., King, J. B. & Copland, W. A.", "Br. J. Radiol.", "28", "285–294", 1955],
  "archive.org/details/smw-6": ["Katzenelbogen, S. & Güder, R.", "Schweiz. Med. Wochenschr.", "", "18–19", 1925],
  "5466895": ["McHardy, G. & Balart, L. A.", "JAMA", "211", "83–85", 1970],
  "13459794": ["Lienert, G. A. & Janke, W.", "Arzneimittelforschung", "7", "436–439", 1957],
  "2303976": ["Pratt, D. S. & Dubois, R. S.", "J. Pediatr. Gastroenterol. Nutr.", "10", "239–241", 1990],
  "382359": ["Lemberger, L. & Crabtree, R. E.", "Science", "205", "1151–1153", 1979],
  "12479512": ["Pritchett, A. M. et al.", "Mayo Clin. Proc.", "77", "1280–1286", 2002],
  "MedicinischenWissenschaften188725": ["Hinsberg, O. & Kast, A.", "Centralbl. Med. Wiss.", "25", "145", 1887],
  "therapeutischem13unkngoog": ["Müller, F.", "Ther. Monatsh.", "", "355", 1888],
  "00379727-95-23164": ["Pomeranze, J., Fujiy, H. & Mouratoff, G. T.", "Proc. Soc. Exp. Biol. Med.", "95", "193–194", 1957],
  "PMC1990689": ["Walker, R. S. & Linton, A. L.", "Br. Med. J.", "2", "1005–1006", 1959],
  "uc1.b5014576": ["Chen, K. K. et al.", "J. Pharmacol. Exp. Ther.", "36", "363", 1929],
  "PMC1982483": ["Humberstone, P. M.", "Br. Med. J.", "1", "846", 1969],
  "british-journal-of-anaesthesia_1960-02": ["Dobkin, A. B. & Purkin, N.", "Br. J. Anaesth.", "32", "57–59", 1960],
  "13314690": ["Gruber, C. M. Jr et al.", "Arch. Int. Pharmacodyn. Ther.", "104", "156–166", 1955],
  "16513452": ["Marraffa, J. M., Lang, L., Ong, G. & Lehmann, D. F.", "Clin. Pharmacol. Ther.", "79", "282–286", 2006],
  "8103650": ["Wierda, J. M. et al.", "Anesth. Analg.", "77", "579–584", 1993],
  "10472218": ["Sparr, H. J., Mellinghoff, H., Blobner, M. & Nöldge-Schomburg, G.", "Br. J. Anaesth.", "82", "537–541", 1999],
  "academie-des-sciences_1885-11-23": ["Sée, G.", "C. R. Acad. Sci.", "101", "1046", 1885],
  "13970224": ["Bedrosian, L. & Gamble, J. J.", "Obstet. Gynecol.", "21", "400–402", 1963],
  "journalofmedical56unse": ["Brandman, O. et al.", "J. Med. Soc. N. J.", "56", "24–26", 1959],
  "american-journal-of-the-medical-sciences_1961-07_242": ["Kinlaw, W. B. & McCune, W. G.", "Am. J. Med. Sci.", "242", "30–31", 1961],
  "6783576": ["Markus, A. F. & Gough, D.", "Int. J. Oral Surg.", "9", "477–479", 1980],
  "9089425": ["Appel, S., Kumle, A., Hubert, M. & Duvauchelle, T.", "J. Clin. Pharmacol.", "37", "229–237", 1997],
  "15098809": ["Busti, A. J., Murillo, J. R. Jr & Cryer, B.", "Pharmacotherapy", "24", "526–531", 2004],
  "2808194": ["Nye, K. et al.", "J. Antimicrob. Chemother.", "24", "415–424", 1989],
  "sim_soap-cosmetics-chemical-specialties_1960-03": ["Lennon, W. J. et al.", "Soap Chem. Spec.", "36 (3)", "51", 1960],
  "13785319": ["Wilkinson, D. S.", "Br. J. Dermatol.", "73", "213–219", 1961],
  "937359": ["Reese, O. G. Jr & Steele, T. H.", "Am. J. Med.", "60", "973–979", 1976],
  "534028": ["Groussin, P. et al.", "Med. Chir. Dig.", "8", "463–465", 1979],
  "jama/article-abstract/657196": ["Epstein, S. & Enta, T.", "JAMA", "194", "1016–1017", 1965],
  "8522468": ["Teng, R. et al.", "J. Antimicrob. Chemother.", "36", "385–394", 1995],
  "wienermedizinischeblatter8.1885": ["von Jaksch, R.", "Wien. Med. Blätter", "8", "1022", 1885],
  "jnci/4.3.309": ["Nettleship, A., Henshaw, P. S. & Meyer, H. L.", "J. Natl. Cancer Inst.", "4", "309", 1943],
  "11782819": ["Camu, F., Beecher, T., Recker, D. P. & Verburg, K. M.", "Am. J. Ther.", "9", "43–51", 2002],
  "archives.drugabuse.gov": ["Wallenstein, S. L. et al.", "NIDA Res. Monogr.", "27", "261–267", 1979],
  "jama/article-abstract/368636": ["Smith, V. T.", "JAMA", "247", "1172–1173", 1982],
};
/** Federal Register: the first page, by document number or by the day of the issue. The volume follows from the year. */
const PAGE: Record<string, string> = {
  "2023-10924": "33148", "2022-26661": "75276–75278", "2016-23893": "68427–68432", "2015-24619": "58490–58491", "2014-05063": "13308–13310", "2014-03596": "9744–9745", "2013-18657": "46984–46985", "2013-17324": "43210–43214", "2013-13053": "33426–33427", "2012-16597": "40367", "2012-6591": "16039–16042", "2011-1000": "3143–3144",
  "E9-2901": "6896–6901", "E7-11427": "32852", "E7-1414": "4270", "E6-9440": "34940–34944", "04-10194": "25124–25130", "03-22956": "53384–53385", "02-10425": "20977–20978", "01-20605": "43017–43019", "98-26923": "54082–54089", "98-20743": "41582–41583", "98-12613": "26191–26193", "97-25369": "50387–50390", "96-12570": "25228–25229",
  "1989-04-10": "14292", "1977-06-10": "29998", "1967-10-31": "15046", "1964-05-27": "6963", "1964-10-28": "14676–14677", "1965-09-15": "11802", "1972-03-16": "5516", "1976-06-29": "26842", "1955-10-21": "7927", "1976-10-29": "47578", "1977-07-19": "37057–37058", "1975-10-30": "50527", "1948-11-18": "6749", "1970-06-10": "8931", "1967-10-11": "14100", "1964-11-17": "15364", "1977-06-17": "30893–30894", "1987-03-06": "7034", "1987-02-05": "3706", "1993-08-23": "44521", "1969-11-29": "19037", "1970-05-28": "8405", "1965-03-27": "4083", "1992-03-20": "9729", "1973-03-09": "6419", "1972-02-01": "2460", "1964-08-07": "11418", "1983-10-05": "45466", "1977-05-06": "23171", "1978-11-24": "54995", "1971-08-06": "14493", "1972-08-08": "15948",
};
const stop = (t: string) => (/[.?!]$/.test(t) ? t : `${t}.`);

function text(s: Step): ReactNode {
  const five = s.known && FIVE.find((r) => r.id === s.id);
  if (five) return five.text;
  const pm = /pubmed\.ncbi\.nlm\.nih\.gov\/(\d+)/.exec(s.url)?.[1], paper = pm ? PAPER[pm] : PAPER[Object.keys(PAPER).find((k) => !/^\d+$/.test(k) && s.url.includes(k)) ?? ""];
  if (paper) { const [by, journal, vol, pages, y] = paper; return <>{by && `${stop(by)} `}{stop(s.title)} <i>{journal}</i> {vol && <><b>{vol}</b>, </>}{pages} ({y}).</>; }
  const issue = /govinfo\.gov\/content\/pkg\/FR-(\d{4})-(\d\d)-(\d\d)\/(?:html\/([^.]+)|pdf)/.exec(s.url);
  if (issue) { const [, y, m, d, no] = issue, day = `${y}-${m}-${d}`, page = PAGE[no ?? day]; return <>US Food and Drug Administration. {stop(s.title)} <i>Fed. Regist.</i> <b>{+y - 1935}</b>{page ? <>, {page} ({y}).</> : <> ({when(day)}).</>}</>; }
  const fda = /^FDA /.test(s.kind), kind = fda ? s.kind.slice(4) : s.kind, own = /release|talk paper|letter|advisory|communication|alert/i.test(kind) && !/hearing|label change/i.test(kind);
  // One release can prove an earlier step too, so it is dated by the latest step that it proves.
  const base = (u: string) => u.replace(/#.*$/, ""), day = ALL_STEPS.filter((x) => base(x.s.url) === base(s.url)).map((x) => x.s.date).sort((a, b) => at(a) - at(b)).pop()!;
  return <>{fda && "US Food and Drug Administration. "}{stop(s.title)} {kind.charAt(0).toUpperCase() + kind.slice(1)}{own ? ` (${when(day)}).` : "."}</>;
}

export const REFS = ALL_STEPS.map(({ s }, i) => ({ n: i + 1, id: s.id, url: s.url, text: text(s) }));
const NUMBER = new Map(REFS.map((r) => [r.id, r.n]));
export const refNo = (s: Step) => NUMBER.get(s.id)!;
export const Cite = ({ s }: { s: Step }) => <sup><a href={`#ref-${refNo(s)}`} aria-label={`Reference ${refNo(s)}`}>{refNo(s)}</a></sup>;
