// Pieces of the page itself for rows whose document is hard to search: a scan, a PDF with broken words, print that is hard to
// read. They stand under the receipt, with the place marked. Pages from the Internet Archive come straight from its server. The
// others lie in epistemic-receipts-check/pics/: they were cut from PDFs on government sites, and from one volume of 1888 whose
// pages the Archive only sends whole, which takes too long. Boxes: left, top, width, height.
declare const CHANGED_ONLY: boolean;
type Box = [number, number, number, number];
export type Pic = {
  src: string;
  /** The part that is shown, in pixels of the page (or of the file), and the places marked in it. */
  cut: Box; marks: Box[];
  /** Where on the page it stands, and a link to the page. */
  says: string; at: string;
};
export type Pics = { date: Pic[]; words: Pic[] };

/** A page of a volume at the Internet Archive. `less`: shown at half the size (2) or a quarter (4). */
const ia = (id: string) => (leaf: number, cut: Box, marks: Box[], says: string, less = 1): Pic => ({
  src: `https://archive.org/download/${id}/page/n${leaf}_x${cut[0]}_y${cut[1]}_w${cut[2]}_h${cut[3]}_s${less}.jpg`, cut, marks, says, at: `https://archive.org/details/${id}/page/n${leaf}/mode/1up`,
});
const file = (at: string) => (name: string, size: [number, number], marks: Box[], says: string): Pic => ({ src: `${CHANGED_ONLY ? "../" : ""}pics/${name}.webp`, cut: [0, 0, ...size], marks, says, at });

const munich = ia("sim_mmw-muenchener-medizinische-wochenschrift_1954-04-16_96_16"), psychiatry = ia("sim_american-journal-of-psychiatry_1955-07_112_1"), illinois = ia("sim_illinois-medical-journal_1960-06_117_6");
const anaesthesia = ia("sim_british-journal-of-anaesthesia_1960-02_32_2"), berlin = ia("CentralblattFuerDieMedicinischenWissenschaften188725"), monthly = file("https://archive.org/details/therapeutischem13unkngoog/page/n367/mode/1up");
const vienna = ia("wienermedizinischeblatter8.1885"), jersey = ia("journalofmedical56unse_0"), swiss = ia("smw-6");
const FR = "https://www.govinfo.gov/content/pkg/", rezulin = file("https://www.accessdata.fda.gov/drugsatfda_docs/nda/97/020720a_s001_thru_s007.pdf#page=38"), tegison = file("https://www.accessdata.fda.gov/drugsatfda_docs/nda/pre96/019369Orig1s000rev.pdf#page=12");
const manoplax = file(`${FR}FR-1993-08-23/pdf/FR-1993-08-23.pdf#page=97`), lavema = file(`${FR}FR-1973-03-09/pdf/FR-1973-03-09.pdf#page=62`), urethan = file(`${FR}FR-1976-02-27/pdf/FR-1976-02-27.pdf#page=63`), zomax = file(`${FR}SERIALSET-13546_00_00-027-0584-0000/pdf/SERIALSET-13546_00_00-027-0584-0000.pdf#page=9`);

const nose = file(`${FR}FR-1964-10-17/pdf/FR-1964-10-17.pdf#page=32`);

/** By the id of the row. */
export const PICS: Record<string, Pics> = {
  ...(CHANGED_ONLY && { "methapyrilene-b": {
    date: [nose("methapyrilene-b-date", [1832, 92], [[112, 22, 426, 46]], "The issue’s date, at the top of the next page (page 33 of the PDF).")],
    words: [nose("methapyrilene-b-words-1", [648, 328], [[370, 67, 258, 34], [22, 98, 604, 34], [22, 130, 604, 32]], "Page 32 of the PDF, left column."), { ...nose("methapyrilene-b-words-2", [648, 380], [[184, 74, 438, 34], [88, 104, 214, 34]], "Page 44 of the PDF, middle column. The product is a nose solution with the drug."), at: `${FR}FR-1964-10-17/pdf/FR-1964-10-17.pdf#page=44` }],
  } }),
  "rezulin-d": {
    date: [{ ...file(`${FR}FR-1997-09-03/html/97-23244.htm`)("rezulin-d-date", [1565, 126], [[1003, 4, 362, 32], [274, 86, 360, 32]], "This label was approved together with the drug, so the day stands in FDA’s notice about the approval, printed on 3 September 1997. The label itself only says January 1997.") }],
    words: [rezulin("rezulin-d-words", [1344, 196], [[387, 78, 856, 38]], "Page 38 of the PDF, left column, under Precautions. The picture was turned level.")],
  },
  "etretinate-d": {
    date: [tegison("etretinate-d-date", [1080, 190], [[818, 67, 240, 76]], "Page 12 of the PDF, top right. Somebody wrote the date by hand: 9-30-86.")],
    words: [tegison("etretinate-d-words-1", [1535, 88], [[14, 8, 1521, 78]], "Page 12 of the PDF, in the box. One line in two halves, because the print is so poor."), tegison("etretinate-d-words-2", [1310, 84], [[8, 6, 1270, 74]], "The second half of the same line.")],
  },
  "flosequinan-b": {
    date: [manoplax("flosequinan-b", [752, 210], [[210, 45, 340, 34]], "Page 97 of the PDF, page 44521 of the Federal Register.")],
    words: [manoplax("flosequinan-b", [752, 210], [[31, 127, 668, 36]], "Page 97 of the PDF, page 44521 of the Federal Register.")],
  },
  "mepazine-a": {
    date: [munich(9, [2050, 190, 1230, 150], [[2802, 242, 349, 42]], "Page 426, top right.")],
    words: [munich(9, [300, 1890, 1480, 240], [[993, 2001, 728, 49], [354, 2053, 1363, 50]], "Page 426, left column.")],
  },
  "mepazine-c": {
    date: [psychiatry(0, [700, 1520, 1130, 400], [[1021, 1817, 493, 72]], "The cover of the issue.")],
    words: [psychiatry(86, [1235, 2048, 1010, 322], [[1525, 2159, 671, 47], [1275, 2212, 422, 36], [2006, 2265, 191, 37], [1275, 2319, 460, 47]], "Page 63, right column.")],
  },
  "methopholine-a": {
    date: [illinois(48, [200, 3560, 1080, 130], [[235, 3608, 237, 32]], "Page 425, bottom left.")],
    words: [illinois(48, [195, 2795, 1080, 200], [[283, 2887, 942, 46], [241, 2948, 143, 41]], "Page 425, left column."), illinois(48, [1260, 1342, 1080, 228], [[1346, 1408, 946, 41], [1301, 1467, 266, 35]], "Page 425, right column. Ro 4-1778/1 was the number of the drug before it had a name.")],
  },
  "oxyphenisatin-f": {
    date: [lavema("oxyphenisatin-f-date", [1040, 80], [[775, 30, 248, 36]], "Page 62 of the PDF, bottom.")],
    words: [lavema("oxyphenisatin-f-words", [930, 324], [[224, 90, 692, 43], [33, 135, 884, 43], [34, 181, 614, 42]], "Page 62 of the PDF, left column.")],
  },
  "oxyphenisatin-acetate-a": {
    date: [swiss(35, [120, 270, 5160, 900], [[4185, 512, 690, 92]], "The first page of the issue, top.", 4)],
    words: [swiss(52, [2960, 5022, 2470, 368], [[3192, 5110, 2164, 102], [3015, 5215, 784, 70]], "Page 18, right column.", 2)],
  },
  "phenacetin-a": {
    date: [berlin(151, [180, 1500, 2760, 280], [[249, 1585, 274, 110], [1227, 1595, 670, 90]], "The first page of the issue, on which the paper starts.", 2)],
    words: [berlin(152, [390, 4320, 2740, 366], [[634, 4423, 2431, 86], [452, 4512, 691, 79], [747, 4602, 1959, 84]], "The next page, near the bottom.", 2)],
  },
  "phenacetin-c": {
    date: [monthly("phenacetin-c-date", [844, 96], [[152, 41, 200, 31]], "Page 355, top left.")],
    words: [monthly("phenacetin-c-words", [1052, 220], [[506, 60, 500, 40], [37, 112, 969, 42], [37, 166, 355, 46]], "Page 355, right column.")],
  },
  "pipamazine-a": {
    date: [anaesthesia(0, [800, 2540, 1420, 160], [[1815, 2593, 311, 48]], "The cover of the issue.")],
    words: [anaesthesia(24, [255, 1880, 1090, 242], [[304, 1959, 995, 51]], "Page 57, left column.")],
  },
  "rapacuronium-d": {
    date: [file("https://www.accessdata.fda.gov/drugsatfda_docs/nda/99/20984_RAPLON_APPROV.PDF#page=2")("rapacuronium-d-date", [920, 154], [[740, 34, 166, 46]], "FDA’s letter that approved the drug with this label. The label itself has no date.")],
    words: [file("https://www.accessdata.fda.gov/drugsatfda_docs/nda/99/20984_RAPLON_prntlbl.pdf#page=17")("rapacuronium-d-words", [1152, 90], [[218, 30, 922, 30], [92, 58, 950, 30]], "Page 17 of the PDF, under Precautions, lines 642 and 643.")],
  },
  "sulfadimethoxine-a": {
    date: [jersey(88, [50, 3230, 1300, 160], [[577, 3299, 282, 30]], "Page 25, bottom left. The paper starts on page 24.")],
    words: [jersey(87, [180, 2200, 1100, 240], [[281, 2265, 943, 47], [230, 2322, 992, 48], [230, 2385, 992, 45]], "Page 24, left column.")],
  },
  "urethane-a": {
    date: [vienna(522, [1900, 690, 1160, 190], [[2476, 743, 495, 80]], "The first page of the issue, top.")],
    words: [vienna(522, [2500, 2864, 1990, 214], [[2706, 2938, 1217, 58]], "The same page, right column.", 2)],
  },
  "urethane-b": {
    date: [urethan("urethane-b", [752, 250], [[656, 143, 90, 34], [36, 182, 340, 32]], "Page 63 of the PDF. The last possible day is 9 October 1962.")],
    words: [urethan("urethane-b", [752, 250], [[376, 110, 370, 33], [33, 145, 714, 34], [36, 182, 244, 32]], "Page 63 of the PDF. The words go on over three lines.")],
  },
  "urethane-e": {
    date: [urethan("urethane-e-date", [1120, 74], [[770, 33, 310, 30]], "Page 63 of the PDF, bottom.")],
    words: [urethan("urethane-e-words", [752, 212], [[183, 38, 562, 35], [36, 75, 711, 33], [37, 110, 708, 33], [32, 145, 719, 34], [35, 181, 42, 31]], "Page 63 of the PDF.")],
  },
  "zomepirac-d": {
    date: [zomax("zomepirac-d-footnote", [1565, 90], [[1484, 40, 72, 27], [14, 67, 284, 23]], "Page 9 of the PDF, footnote 7.")],
    words: [zomax("zomepirac-d-words", [1565, 196], [[800, 107, 754, 44], [27, 156, 180, 38]], "Page 9 of the PDF, in the text."), zomax("zomepirac-d-footnote", [1565, 90], [[1209, 10, 349, 29], [14, 40, 1458, 27]], "The same page, footnote 7.")],
  },
};
