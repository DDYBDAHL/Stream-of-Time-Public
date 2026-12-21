import type { BandId } from "./bands.ts";
import { HISTORY } from "./history.ts";
import { FOLKLORE } from "./folklore.ts";
import { KINGDOM } from "./kingdom.ts";
import { BOOKS } from "./books.ts";
import { quranParallel, type QuranParallel } from "./quran.ts";
import { parseQuranRef, quranRefCovers } from "../lib/quran/refs.ts";
import { parseRef, refCovers } from "../lib/refs.ts";
import { formatYear } from "../lib/years.ts";

export type RecordType = "person" | "event" | "nation" | "book";
export type SpanKind = "life" | "reign" | "ministry" | "era" | "point";
export type TimelineScope = "biblical" | "world" | "folklore";

export interface YearMarker {
  year: number;
  label: string;
  ref?: string;
}

export interface TimelineRecord {
  id: string;
  name: string;
  type: RecordType;
  startYear: number;
  endYear: number | null;
  band: BandId;
  summary: string;
  refs: string[];
  relatedIds: string[];
  spanKind: SpanKind;
  rank: 1 | 2 | 3;
  scope?: TimelineScope;
  aka?: string[];
  markers?: YearMarker[];
  quran?: QuranParallel;
}

/** Anno Mundi year to a negative BC year. AM 0 = 4004 BC; AM 1656 = 2348 BC. */
const yAM = (am: number) => am - 4004;

interface GenRow {
  id: string;
  name: string;
  birth: number;
  life: number;
  refs: string[];
  aka?: string[];
  summary?: string;
  markers?: { at: number; label: string; ref?: string }[];
  relatedIds?: string[];
  rank?: 1 | 2 | 3;
}

const ANTE: GenRow[] = [
  {
    id: "adam",
    name: "Adam",
    birth: 0,
    life: 930,
    rank: 1,
    refs: ["Gen.5.1-5", "Gen.2.7", "Gen.3.17-19"],
    relatedIds: ["creation", "eve-created", "fall", "seth", "quran"],
    markers: [
      { at: 0, label: "Created", ref: "Gen.2.7" },
      { at: 130, label: "Seth born", ref: "Gen.5.3" },
      { at: 930, label: "Death", ref: "Gen.5.5" },
    ],
    summary:
      "In this Hebrew-text chronology Adam is created in 4004 BC (AM 0 on this chart) and dies at 930 (Genesis 5:5), in 3074 BC. Genesis does not give a separate calendar year for the fall. The Septuagint genealogies count more years between Adam and Abraham, so this is one traditional scheme, not the only one.",
  },
  { id: "seth", name: "Seth", birth: 130, life: 912, refs: ["Gen.5.3-8"], relatedIds: ["adam", "enosh"] },
  { id: "enosh", name: "Enosh", birth: 235, life: 905, aka: ["Enos"], refs: ["Gen.5.6-11"], relatedIds: ["seth", "kenan"] },
  { id: "kenan", name: "Kenan", birth: 325, life: 910, aka: ["Cainan"], refs: ["Gen.5.9-14"], relatedIds: ["enosh", "mahalalel"] },
  { id: "mahalalel", name: "Mahalalel", birth: 395, life: 895, aka: ["Mahalaleel"], refs: ["Gen.5.12-17"], relatedIds: ["kenan", "jared"] },
  { id: "jared", name: "Jared", birth: 460, life: 962, refs: ["Gen.5.18-20"], relatedIds: ["mahalalel", "enoch"] },
  {
    id: "enoch",
    name: "Enoch",
    birth: 622,
    life: 365,
    rank: 1,
    refs: ["Gen.5.21-24", "Heb.11.5"],
    relatedIds: ["jared", "methuselah", "enoch-taken", "1-enoch", "qumran"],
    markers: [
      { at: 622, label: "Birth", ref: "Gen.5.21" },
      { at: 687, label: "Methuselah born", ref: "Gen.5.21" },
      { at: 987, label: "Taken", ref: "Gen.5.24" },
    ],
    summary:
      "Enoch is born AM 622 (3382 BC) and, at 365, “was not, for God took him” (Genesis 5:24), AM 987 (3017 BC). This chart does not call that a natural death. His son Methuselah’s long life reaches the flood year in this arithmetic.\n\nBooks later called 1, 2, and 3 Enoch use his name. They were written many centuries after this lifespan, and they are not part of the 66 books in the reader. Jude 14–15 quotes one line from 1 Enoch. The Dead Sea Scrolls copied most of 1 Enoch. That library is not this man’s diary.",
  },
  {
    id: "methuselah",
    name: "Methuselah",
    birth: 687,
    life: 969,
    rank: 1,
    refs: ["Gen.5.25-27"],
    relatedIds: ["enoch", "lamech", "flood"],
    summary:
      "Methuselah’s 969 years are the longest lifespan in Genesis. Born AM 687 (3317 BC), he dies in AM 1656 (2348 BC), the flood year on this chart. The text does not say he died in the flood itself, only that the numbers land on that year.",
  },
  { id: "lamech", name: "Lamech", birth: 874, life: 777, refs: ["Gen.5.25-31"], relatedIds: ["methuselah", "noah"], summary: "Lamech, Noah’s father, is born AM 874 (3130 BC) and dies at 777 in AM 1651 (2353 BC), five years before the flood in this count. He is not the Lamech of Cain’s line in Genesis 4." },
  {
    id: "noah",
    name: "Noah",
    birth: 1056,
    life: 950,
    rank: 1,
    refs: ["Gen.5.28-32", "Gen.7.6", "Gen.9.28-29"],
    relatedIds: ["lamech", "flood", "shem", "babel", "quran"],
    markers: [
      { at: 1056, label: "Birth", ref: "Gen.5.28" },
      { at: 1558, label: "Shem born", ref: "Gen.11.10" },
      { at: 1656, label: "Flood", ref: "Gen.7.6" },
      { at: 2006, label: "Death", ref: "Gen.9.29" },
    ],
    summary:
      "Noah is born AM 1056 (2948 BC). The flood comes when he is 600, AM 1656 (2348 BC). He dies at 950 in AM 2006 (1998 BC). On this chart he is still living when Abraham is born (1996 BC). Shem’s birth is set at AM 1558 because Genesis 11:10 says Shem was 100 two years after the flood.",
  },
];

const POST: GenRow[] = [
  {
    id: "shem",
    name: "Shem",
    birth: 1558,
    life: 600,
    rank: 1,
    refs: ["Gen.11.10-11", "Gen.10.21"],
    relatedIds: ["noah", "arphaxad", "flood"],
    summary:
      "Shem is 100 years old two years after the flood (Genesis 11:10), so this chart places his birth in AM 1558 (2446 BC). He lives 600 years and dies in AM 2158 (1846 BC), during Abraham’s lifetime. Ham and Japheth are named, but Genesis gives them no lifespans, so they are not drawn as lines.",
  },
  { id: "arphaxad", name: "Arphaxad", birth: 1658, life: 438, refs: ["Gen.11.10-13"], relatedIds: ["shem", "shelah"] },
  { id: "shelah", name: "Shelah", birth: 1693, life: 433, aka: ["Salah"], refs: ["Gen.11.12-15"], relatedIds: ["arphaxad", "eber"] },
  { id: "eber", name: "Eber", birth: 1723, life: 464, aka: ["Heber"], refs: ["Gen.11.14-17"], relatedIds: ["shelah", "peleg"] },
  {
    id: "peleg",
    name: "Peleg",
    birth: 1757,
    life: 239,
    rank: 1,
    refs: ["Gen.11.16-19", "Gen.10.25"],
    relatedIds: ["eber", "reu", "babel"],
    summary:
      "Peleg is born AM 1757 (2247 BC). Genesis 10:25 says in his days “the earth was divided.” This chart places Babel at that year. He dies at 239 in AM 1996 (2008 BC). The verse does not explain the division, and other readers date Babel differently.",
  },
  { id: "reu", name: "Reu", birth: 1787, life: 239, refs: ["Gen.11.18-21"], relatedIds: ["peleg", "serug"] },
  { id: "serug", name: "Serug", birth: 1819, life: 230, refs: ["Gen.11.20-23"], relatedIds: ["reu", "nahor"] },
  { id: "nahor", name: "Nahor", birth: 1849, life: 148, refs: ["Gen.11.22-25"], relatedIds: ["serug", "terah"], summary: "This Nahor is Terah’s father, not Abraham’s brother of the same name. Born AM 1849 (2155 BC), he dies at 148 in AM 1997 (2007 BC)." },
  {
    id: "terah",
    name: "Terah",
    birth: 1878,
    life: 205,
    rank: 2,
    refs: ["Gen.11.24-32"],
    relatedIds: ["nahor", "abraham", "call-of-abraham"],
    summary:
      "Terah is born AM 1878 (2126 BC) and dies at 205 in Haran, AM 2083 (1921 BC), the year this chart gives for Abraham’s departure. Genesis 11:26 says Terah was 70 when he fathered Abram, Nahor, and Haran. Ussher, following Acts 7:4, treats 70 as the start of Terah’s fatherhood and places Abram’s own birth when Terah is 130. A reading that makes Abram the son born at 70 puts his birth about 60 years earlier (2056 BC).",
  },
];

function patriarchSummary(row: GenRow, start: number, end: number): string {
  return `${row.name} is named in the Genesis genealogy. On this Hebrew-text chart he is born in ${formatYear(start)} (AM ${row.birth}) and dies in ${formatYear(end)} (AM ${row.birth + row.life}), aged ${row.life}. The numbers are the Masoretic ages. The Septuagint counts longer intervals, and none of these years is an astronomical observation.`;
}

function fromGen(row: GenRow): TimelineRecord {
  const start = yAM(row.birth);
  const end = yAM(row.birth + row.life);
  const markers = (
    row.markers ?? [
      { at: row.birth, label: "Birth" },
      { at: row.birth + row.life, label: row.id === "enoch" ? "Taken" : "Death" },
    ]
  ).map((marker) => ({ year: yAM(marker.at), label: marker.label, ref: marker.ref }));
  return {
    id: row.id,
    name: row.name,
    type: "person",
    startYear: start,
    endYear: end,
    band: "patriarchs",
    spanKind: "life",
    rank: row.rank ?? 2,
    aka: row.aka,
    summary: row.summary ?? patriarchSummary(row, start, end),
    refs: row.refs,
    relatedIds: row.relatedIds ?? [],
    markers,
  };
}

function rec(partial: TimelineRecord): TimelineRecord {
  return partial;
}

const LATER_PEOPLE: TimelineRecord[] = [
  rec({
    id: "abraham",
    name: "Abraham",
    type: "person",
    startYear: yAM(2008),
    endYear: yAM(2183),
    band: "patriarchs",
    spanKind: "life",
    rank: 1,
    aka: ["Abram"],
    refs: ["Gen.12.1-5", "Gen.17.1-5", "Gen.25.7-8"],
    relatedIds: ["terah", "call-of-abraham", "covenant-abraham", "sarah", "isaac", "ishmael", "quran", "ur"],
    markers: [
      { year: yAM(2008), label: "Birth", ref: "Gen.11.26" },
      { year: -1921, label: "Leaves Haran", ref: "Gen.12.4" },
      { year: -1896, label: "Isaac born", ref: "Gen.21.5" },
      { year: yAM(2183), label: "Death", ref: "Gen.25.7" },
    ],
    summary:
      "Abraham (Abram until Genesis 17) is born in 1996 BC on this chart, when Terah is 130, and dies at 175 in 1821 BC. He leaves Haran at 75, in 1921 BC. The 60-year disagreement about Terah’s age is noted on Terah’s entry. Noah has only just died (1998 BC); Shem is still alive.",
  }),
  rec({
    id: "sarah",
    name: "Sarah",
    type: "person",
    startYear: -1986,
    endYear: -1859,
    band: "patriarchs",
    spanKind: "life",
    rank: 2,
    aka: ["Sarai"],
    refs: ["Gen.17.17", "Gen.23.1-2"],
    relatedIds: ["abraham", "isaac", "quran"],
    markers: [
      { year: -1986, label: "Birth" },
      { year: -1896, label: "Isaac born", ref: "Gen.21.1" },
      { year: -1859, label: "Death", ref: "Gen.23.1" },
    ],
    summary:
      "Sarah is 90 when Isaac is born and 127 when she dies (Genesis 23:1), so this chart places her birth in 1986 BC and her death in 1859 BC, while Isaac is 37. She is called Sarai until Genesis 17. Her death year is arithmetic from those two ages, not a separate dated notice.",
  }),
  rec({
    id: "ishmael",
    name: "Ishmael",
    type: "person",
    startYear: -1910,
    endYear: -1773,
    band: "patriarchs",
    spanKind: "life",
    rank: 2,
    refs: ["Gen.16.16", "Gen.25.17"],
    relatedIds: ["abraham", "isaac", "quran"],
    markers: [
      { year: -1910, label: "Birth", ref: "Gen.16.16" },
      { year: -1773, label: "Death", ref: "Gen.25.17" },
    ],
    summary:
      "Ishmael is born when Abraham is 86 (1910 BC) and dies at 137 (1773 BC). Genesis 16 and 25 give those ages. The chart does not assign dates to his twelve sons.",
  }),
  rec({
    id: "isaac",
    name: "Isaac",
    type: "person",
    startYear: -1896,
    endYear: -1716,
    band: "patriarchs",
    spanKind: "life",
    rank: 1,
    refs: ["Gen.21.5", "Gen.35.28-29"],
    relatedIds: ["abraham", "sarah", "jacob", "quran"],
    markers: [
      { year: -1896, label: "Birth", ref: "Gen.21.5" },
      { year: -1836, label: "Jacob and Esau", ref: "Gen.25.26" },
      { year: -1716, label: "Death", ref: "Gen.35.28" },
    ],
    summary:
      "Isaac is born when Abraham is 100 (1896 BC) and dies at 180 (1716 BC). Jacob and Esau are born when Isaac is 60. The binding of Isaac (Genesis 22) is not given a separate year in the text, so it is not pinned to a date here.",
  }),
  rec({
    id: "jacob",
    name: "Jacob",
    type: "person",
    startYear: -1836,
    endYear: -1689,
    band: "patriarchs",
    spanKind: "life",
    rank: 1,
    aka: ["Israel"],
    refs: ["Gen.25.26", "Gen.47.28", "Gen.49.33"],
    relatedIds: ["isaac", "joseph", "jacob-to-egypt", "jacob-flees", "quran"],
    markers: [
      { year: -1836, label: "Birth", ref: "Gen.25.26" },
      { year: -1759, label: "Leaves Canaan", ref: "Gen.28.10" },
      { year: -1745, label: "Joseph born", ref: "Gen.30.22" },
      { year: -1706, label: "Enters Egypt", ref: "Gen.47.9" },
      { year: -1689, label: "Death", ref: "Gen.47.28" },
    ],
    summary:
      "Jacob is born when Isaac is 60 (1836 BC) and dies at 147, seventeen years after entering Egypt (1689 BC). He tells Pharaoh he is 130 on the way in (1706 BC). The year he left Canaan, 1759 BC, assumes he was 77, so that Joseph’s birth at Jacob’s 91st year falls at the end of fourteen years of service. Genesis never states the age 77. That marker is a reconstruction.",
  }),
  rec({
    id: "joseph",
    name: "Joseph",
    type: "person",
    startYear: -1745,
    endYear: -1635,
    band: "patriarchs",
    spanKind: "life",
    rank: 1,
    refs: ["Gen.30.22-24", "Gen.37.2", "Gen.50.22-26"],
    relatedIds: ["jacob", "joseph-sold", "jacob-to-egypt", "exodus", "quran"],
    markers: [
      { year: -1745, label: "Birth" },
      { year: -1728, label: "Sold at 17", ref: "Gen.37.2" },
      { year: -1715, label: "Before Pharaoh", ref: "Gen.41.46" },
      { year: -1635, label: "Death", ref: "Gen.50.26" },
    ],
    summary:
      "Joseph is born when Jacob is 91 (1745 BC): Jacob is 130 at the move to Egypt, and Joseph is then 39 (30 before Pharaoh, plus seven plentiful years and two years of famine). Sold at 17 (1728 BC). Dies at 110 (1635 BC). The 91 is inferred, not written as a sentence in Genesis, but the other ages are.",
  }),
  rec({
    id: "aaron",
    name: "Aaron",
    type: "person",
    startYear: -1574,
    endYear: -1451,
    band: "israel",
    spanKind: "life",
    rank: 2,
    refs: ["Exod.7.7", "Num.33.38-39"],
    relatedIds: ["moses", "exodus", "sinai", "quran"],
    markers: [
      { year: -1574, label: "Birth" },
      { year: -1491, label: "High priest", ref: "Exod.28.1" },
      { year: -1451, label: "Death", ref: "Num.33.38" },
    ],
    summary:
      "Aaron is 83 when Moses is 80 at the exodus, so this chart puts his birth in 1574 BC. He dies at 123 in the fortieth year after the exodus (Numbers 33:38–39). With an exodus in 1491 BC, that death falls in 1451 BC, the same year as Moses’ death on this count. A different exodus year would move both.",
  }),
  rec({
    id: "moses",
    name: "Moses",
    type: "person",
    startYear: -1571,
    endYear: -1451,
    band: "israel",
    spanKind: "life",
    rank: 1,
    refs: ["Exod.7.7", "Deut.34.5-7", "Exod.2.1-10"],
    relatedIds: ["aaron", "exodus", "sinai", "wilderness", "conquest", "quran"],
    markers: [
      { year: -1571, label: "Birth", ref: "Exod.2.2" },
      { year: -1531, label: "Flees, age 40", ref: "Acts.7.23" },
      { year: -1491, label: "Exodus, age 80", ref: "Exod.7.7" },
      { year: -1451, label: "Death at 120", ref: "Deut.34.7" },
    ],
    summary:
      "Moses is 80 at the exodus and 120 at his death (Deuteronomy 34:7). With the exodus at 1491 BC he is born in 1571 BC and dies in 1451 BC on Nebo, in sight of Canaan. Acts 7:23 places his flight from Egypt at about 40, which is 1531 BC here. The 1491 date is Ussher’s, built from 1 Kings 6:1 and a 430-year count back to Abraham. A common alternative places the exodus in the 1400s or the 1200s.",
  }),
  rec({
    id: "samuel",
    name: "Samuel",
    type: "person",
    startYear: -1110,
    endYear: -1060,
    band: "israel",
    spanKind: "ministry",
    rank: 2,
    refs: ["1Sam.1.20", "1Sam.10.1", "1Sam.25.1"],
    relatedIds: ["judges-era", "saul", "david"],
    summary:
      "Samuel’s birth and death years are not stated. The bar from about 1110 to 1060 BC is only a reading aid across the end of the judges and Saul’s early reign. He anoints Saul, later anoints David, and dies before Saul does (1 Samuel 25). Do not treat the endpoints as dated facts.",
  }),
  rec({
    id: "saul",
    name: "Saul",
    type: "person",
    startYear: -1095,
    endYear: -1055,
    band: "israel",
    spanKind: "reign",
    rank: 1,
    refs: ["1Sam.10.1", "1Sam.13.1", "Acts.13.21"],
    relatedIds: ["samuel", "david", "monarchy"],
    summary:
      "Ussher dates Saul’s reign 1095–1055 BC, using the forty years of Acts 13:21. The Hebrew of 1 Samuel 13:1 is damaged in the Masoretic text, so Saul’s exact length is disputed. His birth year is not given; the bar is a reign, not a lifespan.",
  }),
  rec({
    id: "david",
    name: "David",
    type: "person",
    startYear: -1085,
    endYear: -1015,
    band: "israel",
    spanKind: "life",
    rank: 1,
    refs: ["1Sam.16.13", "2Sam.5.4-5", "1Kgs.2.10-11"],
    relatedIds: ["saul", "samuel", "solomon", "temple", "quran"],
    markers: [
      { year: -1085, label: "Birth" },
      { year: -1055, label: "King in Hebron", ref: "2Sam.5.4" },
      { year: -1048, label: "King over Israel", ref: "2Sam.5.5" },
      { year: -1015, label: "Death", ref: "1Kgs.2.11" },
    ],
    summary:
      "David is 30 when he begins to reign and reigns 40 years (2 Samuel 5:4), so on this chart he is born in 1085 BC and dies in 1015 BC, aged 70. Seven years and six months are in Hebron before Jerusalem. The birth year is that arithmetic, and it moves if Saul’s dates move. The Goliath story (1 Samuel 17) has no calendar year of its own.",
  }),
  rec({
    id: "solomon",
    name: "Solomon",
    type: "person",
    startYear: -1015,
    endYear: -975,
    band: "israel",
    spanKind: "reign",
    rank: 1,
    refs: ["1Kgs.2.12", "1Kgs.6.1", "1Kgs.11.42"],
    relatedIds: ["david", "temple", "division", "quran"],
    markers: [
      { year: -1015, label: "Reign begins", ref: "1Kgs.2.12" },
      { year: -1012, label: "Temple founded", ref: "1Kgs.6.1" },
      { year: -975, label: "Death", ref: "1Kgs.11.42" },
    ],
    summary:
      "Solomon reigns 40 years. This chart runs that reign from 1015 to 975 BC. The temple is founded in his fourth year, 1012 BC, which Ussher treats as 480 years after the exodus (1 Kings 6:1). His age at accession is not stated, so this bar is a reign. Conventional chronologies often put the division near 930 BC, about 45 years later.",
  }),
  rec({
    id: "rehoboam",
    name: "Rehoboam",
    type: "person",
    startYear: -931,
    endYear: -914,
    band: "judah",
    spanKind: "reign",
    rank: 2,
    refs: ["1Kgs.12.1-20", "1Kgs.14.21"],
    relatedIds: ["solomon", "division", "jeroboam", "shishak", "abijah", "kingdom-gap"],
    summary:
      "Rehoboam, Solomon’s son, reigns 17 years in Judah (1 Kings 14:21). The bar is 931–914 BC, not Ussher’s 975–958. Shishak’s attack is in his fifth year. The earlier dates are still explained on the disputed-decades bar: Solomon’s death stays at 975 so the Ussher spine from the temple does not move, and the divided kings start later so they meet Ahab and Hezekiah. Birth year unknown. This is a reign.",
  }),
  rec({
    id: "jeroboam",
    name: "Jeroboam I",
    type: "person",
    startYear: -931,
    endYear: -909,
    band: "israel",
    spanKind: "reign",
    rank: 2,
    refs: ["1Kgs.12.20", "1Kgs.14.20"],
    relatedIds: ["division", "rehoboam", "nadab", "kingdom-gap"],
    summary:
      "Jeroboam leads the northern tribes and reigns 22 years (1 Kings 14:20). The bar is 931–909 BC, beside Rehoboam, not Ussher’s 975–954. He sets up calves at Bethel and Dan. The reign length is biblical. The start year is the later clock explained on the disputed-decades bar.",
  }),
  rec({
    id: "elijah",
    name: "Elijah",
    type: "person",
    startYear: -874,
    endYear: -853,
    band: "israel",
    spanKind: "ministry",
    rank: 1,
    refs: ["1Kgs.17.1", "1Kgs.18.20-40", "2Kgs.2.11"],
    relatedIds: ["elisha", "ahab", "ahab-person", "jehoshaphat"],
    summary:
      "Elijah appears in Ahab’s reign and is taken up in the whirlwind (2 Kings 2); the text gives him no lifespan. The bar uses the conventional dates for Ahab, about 874–853 BC, which are tied to Assyrian records. A chart that refuses every overlap and starts the division in 975 BC pushes Ahab decades earlier. Both placements are disputed. He does not die in the narrative.",
  }),
  rec({
    id: "elisha",
    name: "Elisha",
    type: "person",
    startYear: -853,
    endYear: -798,
    band: "israel",
    spanKind: "ministry",
    rank: 2,
    refs: ["1Kgs.19.19-21", "2Kgs.2.9-15", "2Kgs.13.14-20"],
    relatedIds: ["elijah", "joram-israel", "jehoash-israel"],
    summary:
      "Elisha receives Elijah’s mantle and dies in the reign of Jehoash of Israel (2 Kings 13:14). The bar runs from the whirlwind, about 853 BC, to 798 BC, where Jehoash’s bar begins. The death year is that join, not a verse that prints a number.",
  }),
  rec({
    id: "jonah",
    name: "Jonah",
    type: "person",
    startYear: -770,
    endYear: -750,
    band: "assyria",
    spanKind: "ministry",
    rank: 2,
    refs: ["Jonah.1.1-2", "2Kgs.14.25"],
    relatedIds: ["nineveh", "quran", "jeroboam-ii"],
    summary:
      "2 Kings 14:25 places Jonah in the reign of Jeroboam II of Israel. The book itself sends him to Nineveh and gives no calendar year. About 770–750 BC matches that king on the conventional chronology. Ussher’s longer kingdom spacing would move it. Nineveh’s fall in 612 BC is much later.",
  }),
  rec({
    id: "amos",
    name: "Amos",
    type: "person",
    startYear: -760,
    endYear: -750,
    band: "israel",
    spanKind: "ministry",
    rank: 3,
    refs: ["Amos.1.1"],
    relatedIds: ["hosea", "samaria-falls", "uzziah", "jeroboam-ii"],
    summary:
      "Amos dates himself to the days of Uzziah of Judah and Jeroboam II of Israel, “two years before the earthquake.” The year of the earthquake is not numbered. About 760 BC is the usual setting. He is a shepherd from Tekoa, speaking against the northern kingdom before Samaria falls.",
  }),
  rec({
    id: "hosea",
    name: "Hosea",
    type: "person",
    startYear: -750,
    endYear: -722,
    band: "israel",
    spanKind: "ministry",
    rank: 3,
    refs: ["Hos.1.1"],
    relatedIds: ["amos", "samaria-falls", "hoshea", "hezekiah"],
    summary:
      "Hosea prophesies while Uzziah, Jotham, Ahaz, and Hezekiah reign in Judah, and Jeroboam II in Israel (Hosea 1:1), so his ministry runs toward the fall of Samaria. The endpoints are the span of those reigns, not a recorded birth and death.",
  }),
  rec({
    id: "isaiah",
    name: "Isaiah",
    type: "person",
    startYear: -740,
    endYear: -700,
    band: "judah",
    spanKind: "ministry",
    rank: 1,
    refs: ["Isa.1.1", "Isa.6.1", "Isa.37.1-7"],
    relatedIds: ["hezekiah", "sennacherib", "micah", "uzziah", "ahaz"],
    summary:
      "Isaiah sees a vision in the year Uzziah died and is still active when Sennacherib threatens Jerusalem (Isaiah 36–37). A ministry from about 740 to 700 BC fits those anchors. Later tradition says he was killed under Manasseh; the book does not say so. Chapters 40–66 are dated later by many scholars; that dispute is not settled here.",
  }),
  rec({
    id: "micah",
    name: "Micah",
    type: "person",
    startYear: -735,
    endYear: -700,
    band: "judah",
    spanKind: "ministry",
    rank: 3,
    refs: ["Mic.1.1"],
    relatedIds: ["isaiah", "hezekiah", "jotham", "ahaz"],
    summary:
      "Micah prophesies in the days of Jotham, Ahaz, and Hezekiah (Micah 1:1), the same generation as Isaiah. The years are the rough span of those reigns.",
  }),
  rec({
    id: "hezekiah",
    name: "Hezekiah",
    type: "person",
    startYear: -715,
    endYear: -686,
    band: "judah",
    spanKind: "reign",
    rank: 1,
    refs: ["2Kgs.18.1-7", "2Kgs.18.13", "Isa.38.1-8"],
    relatedIds: ["isaiah", "sennacherib", "samaria-falls", "ahaz", "manasseh", "hoshea"],
    summary:
      "Hezekiah reigns in Judah during the fall of Samaria and Sennacherib’s invasion. The invasion is dated to his 14th year and, from Assyrian records, to 701 BC. This bar uses the common 715–686 BC reign so that 701 falls inside it. Printed Ussher regnal tables differ by a few years. It is a reign, not a known lifespan.",
  }),
  rec({
    id: "nahum",
    name: "Nahum",
    type: "person",
    startYear: -650,
    endYear: -620,
    band: "assyria",
    spanKind: "ministry",
    rank: 3,
    refs: ["Nah.1.1"],
    relatedIds: ["nineveh"],
    summary:
      "Nahum pronounces Nineveh’s ruin. The book gives no year. It is set here between about 650 and 620 BC because Nineveh falls in 612. That is a window, not a biography.",
  }),
  rec({
    id: "zephaniah",
    name: "Zephaniah",
    type: "person",
    startYear: -630,
    endYear: -620,
    band: "judah",
    spanKind: "ministry",
    rank: 3,
    refs: ["Zeph.1.1"],
    relatedIds: ["josiah", "jeremiah"],
    summary:
      "Zephaniah prophesies in the days of Josiah (Zephaniah 1:1). About 630 BC is early in that reign. No lifespan is given.",
  }),
  rec({
    id: "jeremiah",
    name: "Jeremiah",
    type: "person",
    startYear: -627,
    endYear: -580,
    band: "judah",
    spanKind: "ministry",
    rank: 1,
    refs: ["Jer.1.1-3", "Jer.39.1-10", "Jer.43.6-7"],
    relatedIds: ["josiah", "jerusalem-falls", "ezekiel", "zedekiah", "jehoiakim"],
    summary:
      "Jeremiah is called in the 13th year of Josiah, about 627 BC if Josiah began near 640, and he is still writing after Jerusalem falls. Jeremiah 1:2–3 runs his words to the captivity in the eleventh year of Zedekiah. He is taken toward Egypt afterward (Jeremiah 43). The end of the bar, about 580 BC, is not a recorded death date.",
  }),
  rec({
    id: "josiah",
    name: "Josiah",
    type: "person",
    startYear: -640,
    endYear: -609,
    band: "judah",
    spanKind: "reign",
    rank: 1,
    refs: ["2Kgs.22.1-2", "2Kgs.22.3-13", "2Kgs.23.29"],
    relatedIds: ["josiah-reform", "jeremiah", "neco", "amon", "jehoahaz"],
    summary:
      "Josiah reigns 31 years and dies at Megiddo against Pharaoh Neco (2 Kings 23:29). The battle is placed in 609 BC from Babylonian chronology. His reform in the eighteenth year is then about 622 BC. He begins to reign at eight; a birth year can be inferred but is not needed on the bar, which marks the reign.",
  }),
  rec({
    id: "habakkuk",
    name: "Habakkuk",
    type: "person",
    startYear: -610,
    endYear: -600,
    band: "judah",
    spanKind: "ministry",
    rank: 3,
    refs: ["Hab.1.1-6"],
    relatedIds: ["jerusalem-falls", "daniel"],
    summary:
      "Habakkuk asks how long violence will last, and the answer names the Chaldeans. The book has no date. It is set just before Jerusalem’s fall as a reading position, about 610–600 BC, not as a known lifespan.",
  }),
  rec({
    id: "ezekiel",
    name: "Ezekiel",
    type: "person",
    startYear: -593,
    endYear: -571,
    band: "babylon",
    spanKind: "ministry",
    rank: 2,
    refs: ["Ezek.1.1-3", "Ezek.40.1"],
    relatedIds: ["daniel", "jerusalem-falls"],
    summary:
      "Ezekiel’s call is in the fifth year of Jehoiachin’s exile, and a later vision is dated to the 25th year (Ezekiel 40:1). With the first deportation near 605 BC and Jehoiachin’s exile near 597, the call falls about 593 BC and the later vision about 573. The bar stops soon after that vision. His death is not narrated.",
  }),
  rec({
    id: "daniel",
    name: "Daniel",
    type: "person",
    startYear: -605,
    endYear: -530,
    band: "babylon",
    spanKind: "ministry",
    rank: 1,
    refs: ["Dan.1.1-6", "Dan.5.30-31", "Dan.10.1"],
    relatedIds: ["daniel-exile", "babylon-falls", "return", "nebuchadnezzar", "cyrus"],
    summary:
      "Daniel is taken to Babylon as a youth and is still receiving a vision in the third year of Cyrus (Daniel 10:1). The bar runs from the deportation, marked here at 605 BC, to about 530 BC. Some Ussher tables print the deportation in 607 BC. The book does not record his death. How much of Daniel was written in the sixth century is disputed and is not decided on this chart.",
  }),
  rec({
    id: "zerubbabel",
    name: "Zerubbabel",
    type: "person",
    startYear: -536,
    endYear: -516,
    band: "judah",
    spanKind: "ministry",
    rank: 3,
    refs: ["Ezra.3.2", "Ezra.5.2", "Hag.1.1"],
    relatedIds: ["return", "second-temple", "haggai", "darius"],
    summary:
      "Zerubbabel leads the return and the rebuilding with Joshua the high priest. The bar covers the traditional span from Cyrus’s decree to the finished temple. It is not a lifespan.",
  }),
  rec({
    id: "esther-person",
    name: "Esther",
    type: "person",
    startYear: -483,
    endYear: -465,
    band: "persia",
    spanKind: "ministry",
    rank: 2,
    aka: ["Hadassah"],
    refs: ["Esth.2.7", "Esth.2.16-17"],
    relatedIds: ["esther", "xerxes"],
    summary:
      "If Ahasuerus is Xerxes I, Esther’s story sits in the 480s–460s BC. The identification is traditional and widely held, not printed as a Greek name in the book. Her birth and death are not given; the bar marks the reign most readers attach to the story.",
  }),
  rec({
    id: "ezra",
    name: "Ezra",
    type: "person",
    startYear: -458,
    endYear: -430,
    band: "judah",
    spanKind: "ministry",
    rank: 2,
    refs: ["Ezra.7.1-10", "Neh.8.1-3"],
    relatedIds: ["ezra-mission", "nehemiah", "artaxerxes"],
    summary:
      "Ezra arrives in the seventh year of Artaxerxes, commonly 458 BC if this is Artaxerxes I. Some reconstructions use Artaxerxes II and a date near 398 BC. He reads the law with Nehemiah (Nehemiah 8). Death year unknown.",
  }),
  rec({
    id: "nehemiah",
    name: "Nehemiah",
    type: "person",
    startYear: -445,
    endYear: -420,
    band: "judah",
    spanKind: "ministry",
    rank: 2,
    refs: ["Neh.2.1-8", "Neh.6.15"],
    relatedIds: ["nehemiah-wall", "ezra", "artaxerxes"],
    summary:
      "Nehemiah is cupbearer to Artaxerxes and comes to Jerusalem in the twentieth year, commonly 445 BC. The wall is finished in 52 days. The end of the bar is not a death date. A later visit is described in Nehemiah 13.",
  }),
  rec({
    id: "malachi",
    name: "Malachi",
    type: "person",
    startYear: -450,
    endYear: -430,
    band: "judah",
    spanKind: "ministry",
    rank: 2,
    refs: ["Mal.1.1", "Mal.4.4-6"],
    relatedIds: ["intertestamental", "nehemiah"],
    summary:
      "Malachi is the last book in the Protestant Old Testament, and it names no king. It is usually set in the fifth century, near or after Nehemiah, because of the temple, the priesthood, and neglected tithes. About 450–430 BC is a conventional window. After it, this chart marks an intertestamental gap rather than inventing further prophets.",
  }),
  rec({
    id: "john-baptist",
    name: "John the Baptist",
    type: "person",
    startYear: -6,
    endYear: 29,
    band: "judah",
    spanKind: "life",
    rank: 2,
    refs: ["Luke.1.36", "Luke.1.57-80", "Mark.6.17-29"],
    relatedIds: ["jesus", "baptism", "quran"],
    summary:
      "Luke says Elizabeth was six months pregnant when Mary was told she would bear Jesus. If Jesus’ birth is placed in 5 BC, John is born about 6 BC. Herod Antipas kills John during Jesus’ ministry (Mark 6). The death year is not stated; about AD 29 is only a reading position before the crucifixion dated here in AD 33. Josephus also mentions John’s death, without a year that settles the chart.",
  }),
  rec({
    id: "jesus",
    name: "Jesus",
    type: "person",
    startYear: -5,
    endYear: 33,
    band: "judah",
    spanKind: "life",
    rank: 1,
    aka: ["Christ", "Messiah"],
    refs: ["Luke.2.1-7", "Luke.3.23", "Luke.23.33-46", "Luke.24.1-8"],
    relatedIds: ["jesus-birth", "baptism", "crucifixion", "resurrection", "pentecost", "quran"],
    markers: [
      { year: -5, label: "Birth", ref: "Luke.2.7" },
      { year: 8, label: "In the temple, age 12", ref: "Luke.2.42" },
      { year: 27, label: "Baptism", ref: "Luke.3.21" },
      { year: 33, label: "Cross and resurrection", ref: "Luke.24.1" },
    ],
    summary:
      "Ussher calculated Jesus’ birth in 5 BC; some traditional charts print 4 BC. The Gospels give no calendar year. Herod the Great died in 4 BC, so the birth is before that. Luke says he was “about thirty” at the baptism. This chart marks baptism about AD 27 and the crucifixion in AD 33, Ussher’s Good Friday. AD 30 is also widely argued. The line is the years of his earthly life in this scheme, not a claim that the text prints those numbers. The resurrection is dated with the crucifixion, three days later in the narrative, not in a later year.",
  }),
  rec({
    id: "peter",
    name: "Peter",
    type: "person",
    startYear: 27,
    endYear: 64,
    band: "later",
    spanKind: "ministry",
    rank: 2,
    aka: ["Simon Peter", "Cephas"],
    refs: ["Matt.16.15-18", "Acts.2.14", "Acts.12.1-17"],
    relatedIds: ["pentecost", "jerusalem-council"],
    summary:
      "Peter is already an adult when he is called. The bar starts at the baptism year used on this chart and ends about AD 64, when later church tradition says he was killed in Rome under Nero. Acts does not narrate his death. Treat the end date as tradition, not as a verse.",
  }),
  rec({
    id: "paul",
    name: "Paul",
    type: "person",
    startYear: 35,
    endYear: 67,
    band: "later",
    spanKind: "ministry",
    rank: 1,
    aka: ["Saul of Tarsus"],
    refs: ["Acts.9.1-18", "Acts.13.1-3", "Acts.28.16"],
    relatedIds: ["paul-conversion", "jerusalem-council", "paul-rome"],
    summary:
      "Paul is called Saul in the early chapters of Acts. His conversion is not given a calendar year; about AD 35 is the usual place if Pentecost is AD 33 and the early Jerusalem chapters are brief. His arrival in Rome is near the end of Acts, often dated about AD 60. A death under Nero about AD 67 is church tradition (2 Timothy is read as a last letter). Acts itself stops with him alive in Rome.",
  }),
  rec({
    id: "cain-and-abel",
    name: "Cain and Abel",
    type: "event",
    startYear: -3875,
    endYear: null,
    band: "patriarchs",
    spanKind: "point",
    rank: 2,
    refs: ["Gen.4.1-16", "Heb.11.4"],
    relatedIds: ["adam", "eve-created", "fall", "seth", "quran", "beowulf"],
    summary:
      "Genesis 4 tells of the first two sons born to Adam and Eve, their offerings, and Cain murdering Abel before Seth is born (AM 130 / 3874 BC on this chart). The chapter gives no calendar year.\n\nThe pin sits at 3875 BC—one year before Seth—only as a shelf inside that first generation. It is not a recorded date. The kinship tree lists Cain’s descendants from Genesis 4 separately from the Genesis 5 line.",
  }),
  rec({
    id: "job-person",
    name: "Job",
    type: "person",
    startYear: -1900,
    endYear: null,
    band: "patriarchs",
    spanKind: "point",
    rank: 2,
    refs: ["Job.1.1-5", "Job.42.10-17"],
    relatedIds: ["abraham", "book-job", "quran"],
    summary:
      "Job lives in the land of Uz and loses wealth, children, and health before speaking with God out of the whirlwind and seeing his fortunes restored. The book never names a king of Israel or a calendar year.\n\nThe pin at 1900 BC reflects the traditional patriarchal setting (long lifespan, family sacrifices, wealth measured in flocks). Scholars argue dates ranging from Moses’ generation to the post-exilic centuries. In the Quran he is remembered as Ayyub.",
  }),
  rec({
    id: "lot",
    name: "Lot",
    type: "person",
    startYear: -1897,
    endYear: null,
    band: "patriarchs",
    spanKind: "point",
    rank: 2,
    refs: ["Gen.13.5-13", "Gen.19.1-29"],
    relatedIds: ["abraham", "sodom", "quran"],
    summary:
      "Lot, Abraham’s nephew, travels from Haran to Canaan, settles in the Jordan valley near Sodom, and is rescued as the cities are overthrown. Genesis gives him no birth or death age.\n\nThe pin sits at 1897 BC beside Sodom and Gomorrah on this chart’s chronology—the year before Isaac’s birth—rather than as a full lifespan bar. In the Quran he is the prophet Lut.",
  }),
  rec({
    id: "balaam",
    name: "Balaam & Deir Alla",
    type: "event",
    startYear: -1452,
    endYear: null,
    band: "israel",
    spanKind: "point",
    rank: 3,
    refs: ["Num.22.1-6", "Num.24.15-19"],
    relatedIds: ["wilderness", "moses", "conquest"],
    summary:
      "Near the close of the wilderness years, King Balak of Moab hires the diviner Balaam son of Beor to curse Israel, and he speaks blessings instead (Numbers 22–24). On this chart’s 1491–1451 BC wilderness span, the pin sits at 1452 BC.\n\nCenturies later, an Aramaic plaster inscription found at Tell Deir Alla in Jordan (dated around 840–760 BC) independently names “Balaam son of Beor, a seer of the gods”—a remarkable extra-biblical echo of a non-Israelite figure from Numbers.",
  }),
  rec({
    id: "ruth-and-boaz",
    name: "Ruth and Boaz",
    type: "event",
    startYear: -1150,
    endYear: null,
    band: "israel",
    spanKind: "point",
    rank: 2,
    aka: ["Ruth", "Boaz", "Naomi"],
    refs: ["Ruth.1.1-18", "Ruth.4.13-22"],
    relatedIds: ["judges-era", "david", "book-ruth"],
    summary:
      "Ruth, a Moabite widow, follows her mother-in-law Naomi back to Bethlehem and marries Boaz, a kinsman-redeemer. The book closes with a short genealogy leading straight to King David (Ruth 4:18–22).\n\nThe opening line says only “in the days when the judges ruled.” The pin at 1150 BC is a reading shelf inside the late judges era—about two generations before David—not a numbered year in the text.",
  }),
  rec({
    id: "david-goliath",
    name: "David and Goliath",
    type: "event",
    startYear: -1063,
    endYear: null,
    band: "israel",
    spanKind: "point",
    rank: 2,
    aka: ["Valley of Elah"],
    refs: ["1Sam.17.1-51"],
    relatedIds: ["david", "saul", "quran"],
    summary:
      "While Saul reigns, young David kills the Philistine champion Goliath in the Valley of Elah (1 Samuel 17). The chapter gives no calendar year.\n\nThe pin sits at 1063 BC—inside Saul’s reign (1095–1055 BC) and early in David’s youth (born 1085 BC on this chart)—purely as a narrative marker. The Quran recalls the same clash concisely as Dawud and Jalut (Surah 2:249–251).",
  }),
  rec({
    id: "absalom-revolt",
    name: "Absalom’s revolt",
    type: "event",
    startYear: -1023,
    endYear: null,
    band: "israel",
    spanKind: "point",
    rank: 3,
    refs: ["2Sam.15.1-14", "2Sam.18.9-15"],
    relatedIds: ["david", "solomon"],
    summary:
      "Late in David’s reign his son Absalom wins hearts at the gate, marches on Jerusalem, and forces the king to flee east of the Jordan before dying in the forest of Ephraim (2 Samuel 15–18). Psalm 3 is titled as a psalm from this flight.\n\n1023 BC is a traditional placement in the last decade of David’s reign on this chart (ending 1015 BC), not a year printed in Samuel.",
  }),
  rec({
    id: "mary",
    name: "Mary",
    type: "person",
    startYear: -5,
    endYear: null,
    band: "judah",
    spanKind: "point",
    rank: 1,
    aka: ["Mary of Nazareth", "Maryam"],
    refs: ["Luke.1.26-55", "Luke.2.1-19", "John.19.25-27", "Acts.1.14"],
    relatedIds: ["jesus", "jesus-birth", "john-baptist", "quran"],
    summary:
      "Mary of Nazareth is Jesus’ mother, visited by Gabriel (Luke 1), present at Bethlehem, at the cross (John 19), and praying with the disciples after the ascension (Acts 1:14). Neither the Gospels nor Acts record her birth year, age, or death.\n\nThe pin sits at 5 BC beside the birth of Jesus on this chart. In the Quran she is Maryam—the only woman named in the text, with an entire chapter (Surah 19) bearing her name.",
  }),
  rec({
    id: "pontius-pilate",
    name: "Pontius Pilate",
    type: "person",
    startYear: 26,
    endYear: 36,
    band: "rome",
    spanKind: "reign",
    rank: 2,
    aka: ["Pilate", "Pilate Stone"],
    refs: ["Matt.27.1-26", "Luke.3.1", "John.18.28-38"],
    relatedIds: ["jesus", "crucifixion", "rome-nation"],
    summary:
      "Pontius Pilate serves as Roman prefect of Judea from AD 26 to 36 under Emperor Tiberius, attested by Josephus, Philo, Tacitus, and the limestone Pilate Stone discovered at Caesarea Maritima in 1961.\n\nBoth common crucifixion dates (AD 30 and this chart’s AD 33) fall squarely inside his firm ten-year term. It is one of the strongest overlaps between the Gospels and Roman provincial records.",
  }),
  rec({
    id: "james-brother",
    name: "James, brother of Jesus",
    type: "person",
    startYear: 33,
    endYear: 62,
    band: "judah",
    spanKind: "ministry",
    rank: 2,
    aka: ["James the Just"],
    refs: ["Acts.15.13-21", "Gal.1.19", "Jas.1.1"],
    relatedIds: ["jesus", "jerusalem-council", "book-jas", "josephus"],
    summary:
      "James leads the Jerusalem church through the council of Acts 15 (about AD 49) and is traditionally tied to the Letter of James. Josephus records his stoning in AD 62 during a brief gap between Roman governors—a date firmer than most apostolic traditions.\n\nThe bar runs from Pentecost (AD 33) to AD 62 as his Jerusalem leadership span, not as a birth-to-death lifespan.",
  }),
  rec({
    id: "josephus",
    name: "Flavius Josephus",
    type: "person",
    startYear: 37,
    endYear: 100,
    band: "rome",
    spanKind: "life",
    rank: 2,
    scope: "world",
    aka: ["Josephus", "Jewish Antiquities", "The Jewish War"],
    refs: [],
    relatedIds: ["jerusalem-70", "masada", "herod-temple", "john-baptist", "james-brother"],
    summary:
      "Born Joseph ben Matityahu in Jerusalem around AD 37, Josephus fights in the Jewish revolt, surrenders to Rome, and writes The Jewish War and Jewish Antiquities in Rome under Flavian patronage before dying around AD 100.\n\nHe is not a biblical author, yet he is the single richest outside source for first-century Judea—providing key context for Herod the Great, John the Baptist, James, Pontius Pilate, the burning of the temple in AD 70, and the fall of Masada in AD 73.",
  }),
];

const EVENTS: TimelineRecord[] = [
  rec({
    id: "creation",
    name: "Creation",
    type: "event",
    startYear: -4004,
    endYear: null,
    band: "patriarchs",
    spanKind: "point",
    rank: 1,
    refs: ["Gen.1.1", "Gen.1.1-31", "Gen.2.1-3"],
    relatedIds: ["adam", "eve-created", "fall"],
    summary:
      "This chart, following the Ussher / Hebrew-text tradition, marks creation in 4004 BC. Ussher even proposed a week in October of that year; the text of Genesis does not. Other Christian chronologies before him differed by decades or centuries, and the Septuagint genealogies push creation earlier. Geological and astronomical dating are a different kind of clock. The label on this map is the traditional biblical count, not a claim that no other count exists.",
  }),
  rec({
    id: "eve-created",
    name: "Eve",
    type: "event",
    startYear: -4004,
    endYear: null,
    band: "patriarchs",
    spanKind: "point",
    rank: 2,
    refs: ["Gen.2.18-25"],
    relatedIds: ["adam", "creation", "fall"],
    summary:
      "Genesis 2 places the making of Eve in the same creation narrative as Adam. No later lifespan is given for her, so she is a marker rather than a line. The year is the creation year of this scheme, not a second dated event.",
  }),
  rec({
    id: "fall",
    name: "The Fall",
    type: "event",
    startYear: -4004,
    endYear: null,
    band: "patriarchs",
    spanKind: "point",
    rank: 1,
    refs: ["Gen.3.1-24"],
    relatedIds: ["adam", "eve-created", "creation", "quran"],
    summary:
      "Genesis 3 tells of disobedience, exile from Eden, and death entering human experience. It gives no separate calendar year. The marker sits at the creation year of this scheme so the story is not dropped, and the summary should be read as “undated within that generation,” not as a claim that it happened on the sixth day by a stopwatch.",
  }),
  rec({
    id: "enoch-taken",
    name: "Enoch taken",
    type: "event",
    startYear: -3017,
    endYear: null,
    band: "patriarchs",
    spanKind: "point",
    rank: 2,
    refs: ["Gen.5.24", "Heb.11.5"],
    relatedIds: ["enoch", "methuselah", "1-enoch"],
    summary:
      "At 365, Enoch “walked with God, and he was not, for God took him.” On this arithmetic that is 3017 BC. Hebrews 11:5 reads it as a translation so that he did not see death. The later Book of Enoch is a different work. It is not this verse.",
  }),
  rec({
    id: "flood",
    name: "The Flood",
    type: "event",
    startYear: -2348,
    endYear: null,
    band: "patriarchs",
    spanKind: "point",
    rank: 1,
    refs: ["Gen.7.6", "Gen.7.11", "Gen.8.13-14"],
    relatedIds: ["noah", "methuselah", "shem", "babel", "quran", "pyramids", "cuneiform"],
    summary:
      "Noah is 600 in the flood year. In the Masoretic count that is AM 1656, printed on this chart as 2348 BC. Ussher’s own Annals are sometimes cited as 2349 BC because he numbered creation as AM 1. Methuselah’s death falls in the same numbered year. The story runs from Genesis 6 through 9. A global flood at this date conflicts with much longer archaeological timelines; the chart does not silently “fix” that. It shows the biblical count and says so.\n\nThe Giza pyramids and the usual date for cuneiform both sit earlier than 2348 BC on that archaeological clock. Open those markers. They are not moved to sit after Noah.",
  }),
  rec({
    id: "babel",
    name: "Babel",
    type: "event",
    startYear: -2247,
    endYear: null,
    band: "babylon",
    spanKind: "point",
    rank: 1,
    refs: ["Gen.11.1-9", "Gen.10.25"],
    relatedIds: ["peleg", "noah", "flood"],
    summary:
      "Genesis 11 tells of one language, a city and tower in Shinar, and a scattering. Genesis 10:25 says the earth was divided in Peleg’s days. This chart puts Babel at Peleg’s birth, 2247 BC. The text never says the division and the tower were the same year. Treat 2247 as the traditional join, not as an excavated date.",
  }),
  rec({
    id: "call-of-abraham",
    name: "Call of Abraham",
    type: "event",
    startYear: -1921,
    endYear: null,
    band: "patriarchs",
    spanKind: "point",
    rank: 1,
    refs: ["Gen.12.1-9", "Acts.7.2-4"],
    relatedIds: ["abraham", "terah", "sarah"],
    summary:
      "Abraham is 75 when he leaves Haran (Genesis 12:4). On this chart that is 1921 BC, the year Terah dies at 205. Acts 7:4 says he left after his father’s death. The promise of land and nation begins here. A 2056 BC birth for Abraham would move the call to about 1981 BC.",
  }),
  rec({
    id: "covenant-abraham",
    name: "Covenant and Isaac promised",
    type: "event",
    startYear: -1897,
    endYear: null,
    band: "patriarchs",
    spanKind: "point",
    rank: 2,
    refs: ["Gen.15.1-21", "Gen.17.1-27"],
    relatedIds: ["abraham", "isaac", "sodom"],
    summary:
      "Genesis 15 and 17 tell covenant episodes. Abraham is 99 when circumcision is commanded and Isaac is promised within a year (Genesis 17:1, 17:21), which is 1897 BC if Isaac is born in 1896. Genesis 15 is not given its own year; it is grouped here rather than assigned a fake one. The 430 years of Galatians 3:17 are counted by Ussher from this era to the exodus.",
  }),
  rec({
    id: "sodom",
    name: "Sodom and Gomorrah",
    type: "event",
    startYear: -1897,
    endYear: null,
    band: "patriarchs",
    spanKind: "point",
    rank: 2,
    refs: ["Gen.19.1-29", "Gen.18.16-33"],
    relatedIds: ["abraham", "covenant-abraham"],
    summary:
      "In the narrative, the visitors who announce Isaac’s birth within the year also go on to Sodom. This chart therefore sets the overthrow in 1897 BC, the year before Isaac. Genesis does not print a numbered year.",
  }),
  rec({
    id: "jacob-flees",
    name: "Jacob flees to Haran",
    type: "event",
    startYear: -1759,
    endYear: null,
    band: "patriarchs",
    spanKind: "point",
    rank: 2,
    refs: ["Gen.28.10-22"],
    relatedIds: ["jacob", "isaac"],
    summary:
      "Bethel, the ladder, and the vow are in Genesis 28. The year 1759 BC is the reconstruction that makes Jacob 77, so Joseph is born at the end of fourteen years of service when Jacob is 91. The text never says “77.” It is a reading aid between Isaac’s household and Joseph.",
  }),
  rec({
    id: "joseph-sold",
    name: "Joseph sold",
    type: "event",
    startYear: -1728,
    endYear: null,
    band: "egypt",
    spanKind: "point",
    rank: 2,
    refs: ["Gen.37.2", "Gen.37.18-28"],
    relatedIds: ["joseph", "jacob"],
    summary:
      "Genesis 37:2 introduces Joseph at seventeen, and the sale follows. From a birth in 1745 BC, that is 1728 BC. He is taken to Egypt. The merchants and the price are in the chapter; the calendar year is inferred from his age.",
  }),
  rec({
    id: "jacob-to-egypt",
    name: "Jacob enters Egypt",
    type: "event",
    startYear: -1706,
    endYear: null,
    band: "egypt",
    spanKind: "point",
    rank: 1,
    refs: ["Gen.46.1-7", "Gen.47.9", "Gen.47.28"],
    relatedIds: ["jacob", "joseph"],
    summary:
      "Jacob is 130 when he stands before Pharaoh (Genesis 47:9), which is 1706 BC if he was born in 1836. He lives seventeen more years. The 430 years of Exodus 12:40 are read by some as the whole stay in Egypt and by Ussher more nearly as the time from Abraham’s covenant to the exodus. Those two readings disagree by centuries. This entry only dates the arrival.",
  }),
  rec({
    id: "exodus",
    name: "The Exodus",
    type: "event",
    startYear: -1491,
    endYear: null,
    band: "egypt",
    spanKind: "point",
    rank: 1,
    refs: ["Exod.12.1-42", "Exod.14.21-31"],
    relatedIds: ["moses", "aaron", "sinai", "wilderness", "quran"],
    summary:
      "Passover, the tenth plague, and the sea crossing. Ussher’s year is 1491 BC: 480 years before the temple foundation in 1012 BC (1 Kings 6:1), counted his way. Many historians prefer a 13th-century or a 15th-century (about 1446 BC) exodus. The pharaoh is not named. This chart uses 1491 and labels it as the Ussher / Hebrew-text scheme.",
  }),
  rec({
    id: "sinai",
    name: "Sinai and the law",
    type: "event",
    startYear: -1491,
    endYear: null,
    band: "israel",
    spanKind: "point",
    rank: 1,
    refs: ["Exod.19.1-20", "Exod.20.1-17"],
    relatedIds: ["exodus", "moses", "wilderness"],
    summary:
      "Israel reaches Sinai in the third month after the exodus (Exodus 19:1), the same year on a yearly chart. The Ten Words are in Exodus 20. The golden calf and the tabernacle follow in the same book and are not given separate years here.",
  }),
  rec({
    id: "wilderness",
    name: "Wilderness years",
    type: "event",
    startYear: -1491,
    endYear: -1451,
    band: "israel",
    spanKind: "era",
    rank: 2,
    refs: ["Num.14.26-35", "Deut.1.3", "Deut.34.1-5"],
    relatedIds: ["sinai", "moses", "conquest"],
    summary:
      "After the refusal at Kadesh, the generation is forty years in the wilderness (Numbers 14). Deuteronomy is set in the fortieth year. From 1491 BC the period ends in 1451 BC as Moses dies and Joshua prepares to cross. The bar is that forty-year sentence, not a log of every camp.",
  }),
  rec({
    id: "conquest",
    name: "Conquest of Canaan",
    type: "event",
    startYear: -1451,
    endYear: null,
    band: "israel",
    spanKind: "point",
    rank: 1,
    refs: ["Josh.1.1-9", "Josh.3.14-17", "Josh.6.1-20"],
    relatedIds: ["moses", "wilderness", "judges-era"],
    summary:
      "Joshua leads Israel across the Jordan after Moses’ death. Jericho falls in Joshua 6. Ussher’s year for the entry is 1451 BC. Joshua dies at 110 (Joshua 24:29), but the text does not give his birth year, so he is not drawn as a lifespan. Caleb was 40 at the spy mission and 85 when he claims Hebron (Joshua 14), which fits a division of land a few years after the entry, still without a precise obituary for Joshua.",
  }),
  rec({
    id: "judges-era",
    name: "The judges",
    type: "event",
    startYear: -1451,
    endYear: -1095,
    band: "israel",
    spanKind: "era",
    rank: 1,
    refs: ["Judg.2.16-19", "Judg.21.25"],
    relatedIds: ["conquest", "saul", "samuel", "judge-deborah", "judge-gideon", "judge-samson", "judge-eli"],
    summary:
      "Judges describes cycles of oppression and deliverers. The named rulers are now drawn in biblical order under this bar, each as long as the text’s own count: Othniel 40, Ehud 80, Deborah 40, Gideon 40, and the rest, down to Eli. The oppressions are not given second bars. Even so, Eli’s 40 years run into Saul. That collision is why a raw sum does not fit between Joshua and the monarchy. Ruth is set “in the days when the judges ruled,” still without a year of her own.",
  }),
  rec({
    id: "monarchy",
    name: "Saul becomes king",
    type: "event",
    startYear: -1095,
    endYear: null,
    band: "israel",
    spanKind: "point",
    rank: 1,
    refs: ["1Sam.8.4-9", "1Sam.10.1", "Acts.13.21"],
    relatedIds: ["saul", "samuel", "david"],
    summary:
      "Israel asks for a king. Samuel anoints Saul. Ussher’s date is 1095 BC, using a forty-year reign before David. The start of the monarchy is clear in the story; the absolute year depends on that reign length.",
  }),
  rec({
    id: "temple",
    name: "Solomon’s temple",
    type: "event",
    startYear: -1012,
    endYear: null,
    band: "israel",
    spanKind: "point",
    rank: 1,
    refs: ["1Kgs.6.1", "1Kgs.6.37-38", "1Kgs.8.1-11"],
    relatedIds: ["solomon", "david", "division"],
    summary:
      "Foundation in Solomon’s fourth year, the 480th year after the exodus in 1 Kings 6:1. Ussher’s arithmetic gives 1012 BC. The building takes seven years. Conventional chronologies often place the temple near 967 or 960 BC. The dedication and the glory filling the house are in 1 Kings 8.",
  }),
  rec({
    id: "division",
    name: "Kingdom divides",
    type: "event",
    startYear: -931,
    endYear: null,
    band: "judah",
    spanKind: "point",
    rank: 1,
    refs: ["1Kgs.12.1-24"],
    relatedIds: ["rehoboam", "jeroboam", "solomon", "kingdom-gap"],
    summary:
      "Rehoboam refuses to lighten the load. The ten tribes reject the house of David. Judah and Benjamin remain. The diamond sits at 931 BC, where the two reign-streams on this chart actually split. Ussher’s year is 975 BC, forty years after the Solomon death kept on the patriarch-to-temple spine. The shaded decades between those years are the disagreement. From 931, Israel (north) and Judah (south) are separate bands of kings, and a prophet is drawn on the line above the reign he belongs to.",
  }),
  rec({
    id: "ahab",
    name: "Ahab and Elijah",
    type: "event",
    startYear: -874,
    endYear: -853,
    band: "israel",
    spanKind: "era",
    rank: 2,
    refs: ["1Kgs.16.29-33", "1Kgs.18.17-40"],
    relatedIds: ["elijah", "elisha", "ahab-person", "jehoshaphat"],
    summary:
      "Ahab son of Omri reigns 22 years and promotes Baal worship. Elijah’s contest on Carmel is in his reign. This era marks that story across 874–853 BC. The king himself is the reign bar of the same years. It does not line up with a naive addition of reigns from a 975 BC division. The tension is drawn as the disputed decades, not hidden.",
  }),
  rec({
    id: "shishak",
    name: "Shishak raids Judah",
    type: "event",
    startYear: -926,
    endYear: null,
    band: "egypt",
    spanKind: "point",
    rank: 3,
    refs: ["1Kgs.14.25-26"],
    relatedIds: ["rehoboam"],
    summary:
      "In Rehoboam’s fifth year Shishak of Egypt takes the temple treasures (1 Kings 14:25). On the reign drawn here, 931–914 BC, that fifth year is 926 BC. Ussher’s fifth year was 971, and Egyptian dates for Shoshenq I cluster near 925. The verse itself only says “the fifth year.”",
  }),
  rec({
    id: "samaria-falls",
    name: "Fall of Samaria",
    type: "event",
    startYear: -721,
    endYear: null,
    band: "assyria",
    spanKind: "point",
    rank: 1,
    refs: ["2Kgs.17.1-6", "2Kgs.17.24"],
    relatedIds: ["hosea", "hezekiah", "israel-nation"],
    summary:
      "Hoshea, last king of Israel, is taken by Assyria. Samaria falls after a siege and the northern kingdom ends (2 Kings 17). The year is 722 or 721 BC in Assyrian records; this chart marks 721. People of the land are deported and others are settled there. Judah continues.",
  }),
  rec({
    id: "sennacherib",
    name: "Sennacherib besieges Jerusalem",
    type: "event",
    startYear: -701,
    endYear: null,
    band: "assyria",
    spanKind: "point",
    rank: 1,
    refs: ["2Kgs.18.13-19", "2Kgs.19.35-36", "Isa.37.36-37"],
    relatedIds: ["hezekiah", "isaiah"],
    summary:
      "In Hezekiah’s fourteenth year Sennacherib takes the fortified cities of Judah. Jerusalem is spared in the biblical account. Assyrian inscriptions also describe the campaign, and the usual historical year is 701 BC. This is one of the firmest joins between the Bible and outside records on the chart.",
  }),
  rec({
    id: "josiah-reform",
    name: "Josiah’s reform",
    type: "event",
    startYear: -622,
    endYear: null,
    band: "judah",
    spanKind: "point",
    rank: 2,
    refs: ["2Kgs.22.3-13", "2Kgs.23.1-25"],
    relatedIds: ["josiah", "jeremiah"],
    summary:
      "In Josiah’s eighteenth year the book of the law is found in the temple and the king renews the covenant. If he died in 609 BC after 31 years, the eighteenth year is about 622 BC. The reform and the Passover are in 2 Kings 22–23.",
  }),
  rec({
    id: "neco",
    name: "Neco and Josiah’s death",
    type: "event",
    startYear: -609,
    endYear: null,
    band: "egypt",
    spanKind: "point",
    rank: 2,
    refs: ["2Kgs.23.29-30", "2Chr.35.20-24"],
    relatedIds: ["josiah"],
    summary:
      "Pharaoh Neco marches toward the Euphrates. Josiah meets him at Megiddo and is killed. Babylonian chronology places this in 609 BC, as Assyria is collapsing. Carchemish, where Babylon defeats Egypt, follows in 605 BC.",
  }),
  rec({
    id: "nineveh",
    name: "Fall of Nineveh",
    type: "event",
    startYear: -612,
    endYear: null,
    band: "assyria",
    spanKind: "point",
    rank: 1,
    refs: ["Nah.1.1", "Nah.3.7"],
    relatedIds: ["nahum", "jonah"],
    summary:
      "A Babylonian and Median alliance takes Nineveh in 612 BC. Nahum’s oracle against the city is the biblical book tied to that fall, but Nahum does not date himself to 612. The Assyrian imperial band ends with this collapse. Jonah’s mission, if it is historical, belongs to an earlier generation.",
  }),
  rec({
    id: "daniel-exile",
    name: "Daniel taken to Babylon",
    type: "event",
    startYear: -605,
    endYear: null,
    band: "babylon",
    spanKind: "point",
    rank: 1,
    refs: ["Dan.1.1-6", "2Kgs.24.1"],
    relatedIds: ["daniel", "jerusalem-falls"],
    summary:
      "Daniel 1 sets the deportation of youths, Daniel among them, in Jehoiakim’s third year by the book’s count. Conventional history puts Nebuchadnezzar’s accession and the first Judahite deportation in 605 BC, after Carchemish. Some Ussher tables print 607 BC. This chart marks 605 and records the disagreement rather than blending the two into a false precision.",
  }),
  rec({
    id: "jerusalem-falls",
    name: "Fall of Jerusalem",
    type: "event",
    startYear: -588,
    endYear: null,
    band: "babylon",
    spanKind: "point",
    rank: 1,
    refs: ["2Kgs.25.1-21", "2Chr.36.17-21", "Jer.39.1-10"],
    relatedIds: ["jeremiah", "ezekiel", "daniel", "return"],
    summary:
      "Nebuchadnezzar’s army breaks Jerusalem, burns the temple, and takes Zedekiah away. Ussher’s year is 588 BC. Babylonian chronicle studies more often yield 587 or 586 BC. The difference is small and famous; this chart follows Ussher’s 588 and says the other years are argued. It is not the later Roman destruction in AD 70.",
  }),
  rec({
    id: "babylon-falls",
    name: "Babylon falls to Cyrus",
    type: "event",
    startYear: -539,
    endYear: null,
    band: "persia",
    spanKind: "point",
    rank: 1,
    refs: ["Dan.5.30-31", "Isa.45.1"],
    relatedIds: ["daniel", "return"],
    summary:
      "Cyrus the Persian takes Babylon in 539 BC. Daniel 5 tells of Belshazzar’s feast and the city changing hands in a night. The Greek historians and the Babylonian records agree on the year more closely than the earlier biblical dates do. Isaiah 45 names Cyrus; whether that chapter was written before him is a separate dispute.",
  }),
  rec({
    id: "return",
    name: "Return from exile",
    type: "event",
    startYear: -536,
    endYear: null,
    band: "persia",
    spanKind: "point",
    rank: 1,
    refs: ["Ezra.1.1-4", "2Chr.36.22-23"],
    relatedIds: ["zerubbabel", "second-temple", "babylon-falls"],
    summary:
      "Cyrus decrees that the exiles may go up and rebuild the house in Jerusalem (Ezra 1). Ussher-style charts often print 536 BC. Cyrus’s general decree is often dated 538, soon after 539. The seventy years of Jeremiah are counted from different starting points by different readers, which is why 536 and 538 both appear. The event is the return, not yet the finished temple.",
  }),
  rec({
    id: "second-temple",
    name: "Second temple finished",
    type: "event",
    startYear: -516,
    endYear: null,
    band: "judah",
    spanKind: "point",
    rank: 2,
    refs: ["Ezra.6.14-18", "Hag.1.1"],
    relatedIds: ["haggai", "zerubbabel", "return"],
    summary:
      "Work resumes under Darius and the house is finished in his sixth year (Ezra 6:15), commonly 516 or 515 BC. Haggai and Zechariah preach in Darius’s second year, about 520 BC. The building is modest beside Solomon’s, and some who remember the first house weep (Ezra 3).",
  }),
  rec({
    id: "haggai",
    name: "Haggai and Zechariah",
    type: "event",
    startYear: -520,
    endYear: null,
    band: "judah",
    spanKind: "point",
    rank: 2,
    refs: ["Hag.1.1", "Zech.1.1"],
    relatedIds: ["second-temple", "zerubbabel"],
    summary:
      "Both books date themselves to the second year of Darius, the usual 520 BC. They urge the completion of the temple. No lifespan is recorded for either prophet.",
  }),
  rec({
    id: "esther",
    name: "Esther",
    type: "event",
    startYear: -479,
    endYear: null,
    band: "persia",
    spanKind: "point",
    rank: 2,
    refs: ["Esth.1.1-3", "Esth.4.14"],
    relatedIds: ["esther-person"],
    summary:
      "Ahasuerus rules from India to Ethiopia. If he is Xerxes I, the third year in Esther 1 is about 483 BC and Esther’s marriage is about 479. The book never equates him with a Greek name. The feast, Haman’s plot, and Purim are the story. It sits inside the Persian band, after the temple and before Ezra.",
  }),
  rec({
    id: "ezra-mission",
    name: "Ezra’s mission",
    type: "event",
    startYear: -458,
    endYear: null,
    band: "persia",
    spanKind: "point",
    rank: 2,
    refs: ["Ezra.7.1-10"],
    relatedIds: ["ezra", "nehemiah-wall"],
    summary:
      "Ezra goes up in the seventh year of Artaxerxes with a letter to teach the law. If Artaxerxes I, the year is 458 BC. If Artaxerxes II, nearer 398 BC. The chart uses 458 and names the alternative.",
  }),
  rec({
    id: "nehemiah-wall",
    name: "Nehemiah rebuilds the wall",
    type: "event",
    startYear: -445,
    endYear: null,
    band: "judah",
    spanKind: "point",
    rank: 2,
    refs: ["Neh.2.1-8", "Neh.6.15-16"],
    relatedIds: ["nehemiah", "ezra"],
    summary:
      "In Artaxerxes’ twentieth year Nehemiah asks leave to rebuild Jerusalem’s wall. The common date is 445 BC. The wall is finished in 52 days despite opposition. Nehemiah 8, the reading of the law, may be the same season or a related one.",
  }),
  rec({
    id: "intertestamental",
    name: "Intertestamental gap",
    type: "event",
    startYear: -430,
    endYear: -5,
    band: "judah",
    spanKind: "era",
    rank: 1,
    refs: [],
    relatedIds: ["malachi", "alexander", "maccabees", "jesus-birth", "1-enoch", "qumran", "2-enoch"],
    summary:
      "Between Malachi and the Gospels this reader has no biblical book. The gap is labeled on purpose. History does not stop: Alexander, the Greek kingdoms, the Maccabean revolt, Pompey, and Herod all sit here. Those events are dated from Greek and Roman history, not from a verse in the 66-book canon. 1 Maccabees tells the revolt, and it is not in the Protestant canon used by this app. 1 Enoch and the Dead Sea Scrolls belong in this same stretch. They are marked separately, and they are not hidden books of that canon. The start near 430 BC is only the end of Malachi’s usual window.",
  }),
  rec({
    id: "olympiad",
    name: "First Olympiad",
    type: "event",
    startYear: -776,
    endYear: null,
    band: "greece",
    spanKind: "point",
    rank: 3,
    scope: "world",
    refs: [],
    relatedIds: ["greece-nation"],
    summary:
      "Greek tradition dates the first Olympic Games to 776 BC. It is a historical marker for the Greek band, not a biblical event. Early Greek dates before this are thinner.",
  }),
  rec({
    id: "alexander",
    name: "Alexander the Great",
    type: "event",
    startYear: -336,
    endYear: -323,
    band: "greece",
    spanKind: "era",
    rank: 1,
    scope: "world",
    aka: ["Alexander the Great’s Conquests", "Hellenistic era"],
    refs: ["Dan.8.21", "Dan.11.3"],
    relatedIds: ["intertestamental", "persia-nation"],
    summary:
      "Alexander reigns 336–323 BC, defeats Persia, and dies in Babylon. His empire splits among his generals. Daniel 8 and 11 are widely read as Greece and a mighty king; the chapters do not name Alexander. His dates themselves are ordinary Greek history and are not in dispute the way the flood year is.",
  }),
  rec({
    id: "maccabees",
    name: "Maccabean revolt",
    type: "event",
    startYear: -167,
    endYear: -164,
    band: "judah",
    spanKind: "era",
    rank: 2,
    scope: "world",
    refs: [],
    relatedIds: ["intertestamental", "1-enoch", "qumran"],
    summary:
      "Antiochus IV desecrates the Jerusalem temple. Judas Maccabeus leads a revolt; the temple is rededicated in 164 BC, the origin of Hanukkah. The story is in 1 Maccabees, outside the 66 books in this reader. The years are Hellenistic history. Nothing here should be mistaken for a hidden Protestant canon book.",
  }),
  rec({
    id: "pompey",
    name: "Pompey takes Jerusalem",
    type: "event",
    startYear: -63,
    endYear: null,
    band: "rome",
    spanKind: "point",
    rank: 2,
    scope: "world",
    refs: [],
    relatedIds: ["herod", "rome-nation"],
    summary:
      "The Roman general Pompey enters Jerusalem in 63 BC during a Hasmonean civil war. Judea passes under Roman power. This is Roman history. No book in this reader narrates it.",
  }),
  rec({
    id: "herod",
    name: "Herod the Great",
    type: "event",
    startYear: -37,
    endYear: -4,
    band: "rome",
    spanKind: "era",
    rank: 2,
    refs: ["Matt.2.1-18"],
    relatedIds: ["jesus-birth", "pompey"],
    summary:
      "Herod rules Judea as a Roman client king from 37 BC until his death in 4 BC. Matthew 2 places Jesus’ birth, the magi, and the killing of the children in Bethlehem in his reign. Because he dies in 4 BC, a birth in AD 1 is too late. Ussher used that fact.",
  }),
  rec({
    id: "jesus-birth",
    name: "Birth of Jesus",
    type: "event",
    startYear: -5,
    endYear: null,
    band: "judah",
    spanKind: "point",
    rank: 1,
    refs: ["Luke.2.1-20", "Matt.1.18-25", "Matt.2.1-12"],
    relatedIds: ["jesus", "herod", "john-baptist"],
    summary:
      "Luke tells of the census, the manger, and the shepherds. Matthew tells of the magi and the flight to Egypt. Ussher calculated 5 BC. Other traditional charts say 4 BC. The Gospels do not name the year. A census under Quirinius is hard to match with Herod’s lifetime, and that difficulty should be admitted rather than smoothed over. The marker is the traditional calculation.",
  }),
  rec({
    id: "baptism",
    name: "Baptism and ministry",
    type: "event",
    startYear: 27,
    endYear: 33,
    band: "judah",
    spanKind: "era",
    rank: 1,
    refs: ["Matt.3.13-17", "Luke.3.23", "Matt.5.1-2"],
    relatedIds: ["jesus", "john-baptist", "crucifixion"],
    summary:
      "John baptizes Jesus. Luke says Jesus was about thirty. From a birth in 5 BC, thirty years lands near AD 26; this chart marks the ministry from about AD 27 to the crucifixion in AD 33. The Sermon on the Mount, the parables, Peter’s confession, and the transfiguration belong inside these years. The Gospels do not date each of them, so they are not given fake separate years.",
  }),
  rec({
    id: "crucifixion",
    name: "Crucifixion",
    type: "event",
    startYear: 33,
    endYear: null,
    band: "judah",
    spanKind: "point",
    rank: 1,
    refs: ["Matt.27.32-50", "Mark.15.22-37", "Luke.23.33-46", "John.19.16-30"],
    relatedIds: ["jesus", "resurrection", "baptism", "quran"],
    summary:
      "Jesus is executed under Pontius Pilate, during Tiberius’s reign, at Passover. Ussher’s year is AD 33. AD 30 is the other date most often defended, depending on when Passover fell and when the ministry began. All four Gospels tell the crucifixion. The chart uses AD 33 and does not pretend the Gospels print “AD 33.”",
  }),
  rec({
    id: "resurrection",
    name: "Resurrection",
    type: "event",
    startYear: 33,
    endYear: null,
    band: "judah",
    spanKind: "point",
    rank: 1,
    refs: ["Matt.28.1-10", "Mark.16.1-8", "Luke.24.1-12", "John.20.1-18"],
    relatedIds: ["crucifixion", "jesus", "pentecost"],
    summary:
      "The Gospels say the tomb was empty on the first day of the week and that Jesus appeared to his followers. It is the same Passover season as the crucifixion, so it shares AD 33 on this chart. Longer endings and the order of appearances differ between the books; the year does not.",
  }),
  rec({
    id: "pentecost",
    name: "Pentecost",
    type: "event",
    startYear: 33,
    endYear: null,
    band: "later",
    spanKind: "point",
    rank: 1,
    refs: ["Acts.2.1-4", "Acts.2.14-41"],
    relatedIds: ["resurrection", "peter", "paul-conversion"],
    summary:
      "Acts 2 places the Spirit, Peter’s sermon, and the first large baptism fifty days after the resurrection narrative. On a chart that uses AD 33 for the crucifixion, Pentecost is the same year. The church in Jerusalem begins here in the book of Acts.",
  }),
  rec({
    id: "paul-conversion",
    name: "Paul’s conversion",
    type: "event",
    startYear: 35,
    endYear: null,
    band: "later",
    spanKind: "point",
    rank: 2,
    refs: ["Acts.9.1-19", "Acts.22.6-16"],
    relatedIds: ["paul", "pentecost"],
    summary:
      "Saul is stopped on the road to Damascus. Acts gives no calendar year. About AD 35 is the usual reconstruction if Pentecost is AD 33 and the early Jerusalem chapters are brief. It should be read as traditional ordering, not as a dated verse.",
  }),
  rec({
    id: "jerusalem-council",
    name: "Jerusalem council",
    type: "event",
    startYear: 49,
    endYear: null,
    band: "later",
    spanKind: "point",
    rank: 2,
    refs: ["Acts.15.1-29", "Gal.2.1-10"],
    relatedIds: ["paul", "peter"],
    summary:
      "The apostles and elders decide that Gentile believers need not be circumcised. About AD 49 is the usual date, fitted between Paul’s journeys. Galatians 2 may describe the same meeting or an earlier visit; that identification is debated. The year is a reconstruction.",
  }),
  rec({
    id: "paul-rome",
    name: "Paul in Rome",
    type: "event",
    startYear: 60,
    endYear: 62,
    band: "rome",
    spanKind: "era",
    rank: 2,
    refs: ["Acts.27.1", "Acts.28.16-31"],
    relatedIds: ["paul"],
    summary:
      "Acts ends with Paul under house arrest in Rome, preaching freely, for two whole years. The voyage and the arrival are often dated about AD 60–62 from the procurators named earlier in Acts. The book does not say what happened next.",
  }),
  rec({
    id: "jerusalem-70",
    name: "Rome destroys Jerusalem",
    type: "event",
    startYear: 70,
    endYear: null,
    band: "rome",
    spanKind: "point",
    rank: 1,
    refs: ["Luke.21.20-24", "Matt.24.1-2"],
    relatedIds: ["judah-nation", "rome-nation"],
    summary:
      "In AD 70 Titus’s army burns the temple and destroys Jerusalem. The year is Roman history (Josephus), and it is firm. Luke 21 and Matthew 24 have Jesus foretelling the city’s fall; they do not narrate AD 70 after the fact. This is not the Babylonian destruction of 588 BC.",
  }),
  rec({
    id: "nicaea",
    name: "Council of Nicaea",
    type: "event",
    startYear: 325,
    endYear: null,
    band: "later",
    spanKind: "point",
    rank: 2,
    scope: "world",
    refs: [],
    relatedIds: ["rome-nation"],
    summary:
      "Constantine calls bishops to Nicaea in AD 325. They produce the Nicene Creed: the Son is of the same being as the Father, against the teaching associated with Arius. The council also deals with the date of Easter and with church order. It is not yet the later Nicene-Constantinopolitan creed in every clause; that form is associated with the council of 381.\n\n325 is a secure council year. It is church history after the New Testament, not a book of the Bible. Revelation is sometimes dated near AD 95 and sometimes earlier; that dispute stays on the Revelation marker rather than being forced onto this council.",
  }),
  rec({
    id: "rome-falls",
    name: "Western Rome falls",
    type: "event",
    startYear: 476,
    endYear: null,
    band: "rome",
    spanKind: "point",
    rank: 1,
    scope: "world",
    refs: [],
    relatedIds: ["rome-nation", "later-nation"],
    summary:
      "In AD 476 the last western emperor, Romulus Augustulus, is deposed by Odoacer. Historians use the year as a marker, not as the morning Europe changed. The eastern empire at Constantinople continues until 1453. Roman law, Latin Christianity, and the city of Rome itself all continue in other forms.\n\nNothing in the New Testament dates this. The Visigoth sack of 410 is a separate shock, still inside the western empire. 476 is the political bracket this chart uses for the end of the Rome band.",
  }),
  rec({
    id: "hijra",
    name: "The Hijra",
    type: "event",
    startYear: 622,
    endYear: null,
    band: "later",
    spanKind: "point",
    rank: 2,
    scope: "world",
    refs: [],
    relatedIds: ["jerusalem-638", "tours", "quran"],
    summary:
      "In AD 622 Muhammad and his followers move from Mecca to Medina. Islamic calendars count year 1 from this migration. Within a century Arab armies hold a region from Spain to Persia, including Jerusalem in 638. The move itself is a change of city, not yet those conquests.\n\n622 is the traditional year and is the calendar anchor, so it is firmer than many medieval pins. It is world history on a chart that runs past the biblical books. No passage in this 66-book reader narrates it. The Quran’s traditional years, about 610–632, are the bar beside this pin.",
  }),
  rec({
    id: "charlemagne",
    name: "Charlemagne crowned",
    type: "event",
    startYear: 800,
    endYear: null,
    band: "later",
    spanKind: "point",
    rank: 1,
    scope: "world",
    refs: [],
    relatedIds: ["tours", "hastings"],
    summary:
      "On Christmas Day AD 800 Pope Leo III crowns Charlemagne emperor in Rome. He already rules the Franks and much of western Europe, and he sponsors schools and a corrected Latin Bible. The coronation revives a western imperial title that had lapsed in 476, without ending the eastern emperor in Constantinople.\n\n800 is a famous day and is firm. His grandfather Charles Martel fought at Tours in 732. The title “Holy Roman Empire” is a later name for the tradition this coronation starts.",
  }),
  rec({
    id: "magna-carta",
    name: "Magna Carta",
    type: "event",
    startYear: 1215,
    endYear: null,
    band: "later",
    spanKind: "point",
    rank: 2,
    scope: "world",
    refs: [],
    relatedIds: ["hastings"],
    summary:
      "English barons force King John to seal Magna Carta at Runnymede in June 1215. The charter limits some royal abuses, protects church liberties, and promises judgment by peers and the law of the land. John soon tries to undo it. Later reissues, not the 1215 text alone, become the document lawyers cite.\n\n1215 is firm. It is English political history, a century and a half after Hastings, not a biblical date. Most people in England never saw the parchment.",
  }),
  rec({
    id: "black-death",
    name: "Black Death",
    type: "event",
    startYear: 1347,
    endYear: 1351,
    band: "later",
    spanKind: "era",
    rank: 2,
    scope: "world",
    refs: [],
    relatedIds: ["baghdad-1258"],
    summary:
      "Plague, later called the Black Death, reaches Mediterranean ports about 1347 and crosses Europe by 1351. In many regions a third or more of the people die. Labor, rents, and religious practice all shift in the aftermath. Later outbreaks continue for centuries; this bar is only the first and worst wave.\n\nThe years mark the main European passage, not a single day of arrival in every town. It is world history. The chart does not treat it as a fulfillment text.",
  }),
  rec({
    id: "gutenberg",
    name: "Gutenberg Bible",
    type: "event",
    startYear: 1455,
    endYear: null,
    band: "later",
    spanKind: "point",
    rank: 2,
    scope: "world",
    refs: [],
    relatedIds: ["luther", "kjv-published", "wycliffe", "erasmus-nt"],
    summary:
      "Johannes Gutenberg’s press in Mainz produces a large Latin Bible in the 1450s. About 1455 is the usual date for the first copies; the exact month is not printed in the book. Movable type does not invent the Bible. It makes a Vulgate, previously copied by hand, reproducible.\n\nPrinted Greek and living-language Bibles follow: Erasmus in 1516, Luther’s German New Testament in 1522, Tyndale’s English in 1526. 1455 is slightly soft as a shop date and firm as the decade of the press.",
  }),
  rec({
    id: "constantinople",
    name: "Constantinople falls",
    type: "event",
    startYear: 1453,
    endYear: null,
    band: "later",
    spanKind: "point",
    rank: 2,
    scope: "world",
    refs: [],
    relatedIds: ["rome-falls", "constantinople-founded"],
    summary:
      "The Ottoman army of Mehmed II takes Constantinople on 29 May 1453. Constantine XI dies in the defense. The eastern Roman capital, dedicated in 330, ends. Greek books and scholars move west in the same generation as the printing press, which feeds the Renaissance study of Greek, including the Greek New Testament.\n\n1453 is one of the firm dates of world history. It is not in the New Testament. Western Rome’s marker remains 476; this is the other capital.",
  }),
  rec({
    id: "columbus",
    name: "Columbus crosses the Atlantic",
    type: "event",
    startYear: 1492,
    endYear: null,
    band: "later",
    spanKind: "point",
    rank: 2,
    scope: "world",
    refs: [],
    relatedIds: [],
    summary:
      "Christopher Columbus, sailing for Ferdinand and Isabella, reaches the Caribbean in October 1492. He is looking for a western route to Asia. The voyage begins sustained European colonization of the Americas, with enormous later consequences for the people already living there. He makes further voyages; 1492 is the first landfall.\n\nThe year is firm. It is a world-history marker, not a biblical one. The same year, Spain expels Jews who will not convert, which is a different event and is not given its own pin.",
  }),
  rec({
    id: "luther",
    name: "Luther’s theses",
    type: "event",
    startYear: 1517,
    endYear: null,
    band: "later",
    spanKind: "point",
    rank: 1,
    scope: "world",
    refs: [],
    relatedIds: ["gutenberg", "tyndale", "kjv-published", "erasmus-nt", "diet-of-worms"],
    summary:
      "On 31 October 1517 Martin Luther, an Augustinian professor, posts theses against the sale of indulgences at Wittenberg. Whether they were nailed to the church door or sent to the archbishop, the text and the year are real. The dispute spreads because print exists. He is outlawed at Worms in 1521 and translates the New Testament into German while in hiding.\n\n1517 is the usual start of the Protestant Reformation, not the first medieval criticism of the papacy (see Hus in 1415 and Wycliffe in the 1380s). The theses are not a book of Scripture.",
  }),
  rec({
    id: "tyndale",
    name: "Tyndale’s New Testament",
    type: "event",
    startYear: 1526,
    endYear: null,
    band: "later",
    spanKind: "point",
    rank: 2,
    scope: "world",
    refs: [],
    relatedIds: ["luther", "kjv-published", "wycliffe", "erasmus-nt"],
    summary:
      "William Tyndale’s English New Testament, translated from Greek rather than only from Latin, is printed on the continent in 1526 and smuggled into England. He publishes parts of the Old Testament later. He is strangled and burned near Brussels in 1536. Much of his wording, including many lines readers think of as “Bible English,” later flows into the King James Version.\n\n1526 is the New Testament’s publication and is firm. It is a translation, not a new revelation. Wycliffe’s earlier English Bible was from the Latin and was never printed.",
  }),
  rec({
    id: "kjv-published",
    name: "King James Version",
    type: "event",
    startYear: 1611,
    endYear: null,
    band: "later",
    spanKind: "point",
    rank: 1,
    scope: "world",
    refs: [],
    relatedIds: ["tyndale", "gutenberg", "hampton-court", "erasmus-nt"],
    summary:
      "The King James Version is published in 1611, after the Hampton Court Conference of 1604 asked for a new English Bible. Six companies of scholars revise earlier English translations, especially Tyndale’s, against the Hebrew and the Greek then available (a Textus Receptus New Testament, not the later manuscript discoveries). It is authorized for the Church of England.\n\n1611 is a publication year and is firm. The text is one English translation. This app includes it because it is public domain in the United States, alongside the World English Bible and the American Standard Version. It is not the original Hebrew or Greek.",
  }),
  rec({
    id: "independence",
    name: "American independence",
    type: "event",
    startYear: 1776,
    endYear: null,
    band: "later",
    spanKind: "point",
    rank: 1,
    scope: "world",
    refs: [],
    relatedIds: ["constitution", "mayflower", "awakening"],
    summary:
      "The Continental Congress adopts the Declaration of Independence on 4 July 1776. The colonies are already at war with Britain. The text, largely Thomas Jefferson’s, argues from natural rights and lists grievances. It does not free enslaved people; several of its signers hold slaves. A constitution for the new government comes in 1787.\n\nThe day is firm. It is a political marker on the late spine of the chart. Plymouth in 1620 and the Awakening of the 1740s are earlier colonial history, not the same event.",
  }),
  rec({
    id: "french-revolution",
    name: "French Revolution",
    type: "event",
    startYear: 1789,
    endYear: null,
    band: "later",
    spanKind: "point",
    rank: 2,
    scope: "world",
    refs: [],
    relatedIds: ["constitution", "waterloo"],
    summary:
      "In 1789 a financial crisis and a political clash at Versailles open the French Revolution. The storming of the Bastille on 14 July is the public marker. The next years bring a republic, the execution of the king, war, and the Terror. Napoleon rises out of those wars; his final defeat is Waterloo in 1815.\n\n1789 is the start, and it is firm. The Revolution attacks the Catholic Church in France as well as the monarchy. It is world history, not a date from the Bible.",
  }),
  rec({
    id: "slave-trade-act",
    name: "British slave-trade ban",
    type: "event",
    startYear: 1807,
    endYear: null,
    band: "later",
    spanKind: "point",
    rank: 2,
    scope: "world",
    refs: [],
    relatedIds: ["civil-war", "emancipation", "haiti"],
    summary:
      "In 1807 Parliament bans British subjects from the Atlantic slave trade. The act does not free people already enslaved in the British Caribbean; emancipation there comes in the 1830s. The United States bans the import of enslaved people in 1808 but slavery itself continues until the Civil War and the Thirteenth Amendment.\n\n1807 is the statute and is firm. Haiti’s revolution, begun in 1791, is a different and earlier blow to slavery in the Americas. This pin is the British trade ban, not the end of slavery.",
  }),
  rec({
    id: "origin-species",
    name: "On the Origin of Species",
    type: "event",
    startYear: 1859,
    endYear: null,
    band: "later",
    spanKind: "point",
    rank: 2,
    scope: "world",
    refs: ["Gen.1.1"],
    relatedIds: ["creation"],
    summary:
      "Charles Darwin publishes On the Origin of Species in 1859. The book argues that living forms diversify by natural selection. It becomes a central text in later arguments about Genesis and natural history. Churches and scientists do not all give the same answer, then or now.\n\n1859 is a publication date and is firm. This chart does not settle the argument. The creation marker remains 4004 BC in the Ussher / Hebrew-text tradition, and it is labeled as that tradition, not as a geological date.",
  }),
  rec({
    id: "civil-war",
    name: "American Civil War",
    type: "event",
    startYear: 1861,
    endYear: 1865,
    band: "later",
    spanKind: "era",
    rank: 2,
    scope: "world",
    refs: [],
    relatedIds: ["independence", "slave-trade-act", "emancipation"],
    summary:
      "The American Civil War runs from the bombardment of Fort Sumter in April 1861 to Confederate surrender in 1865. It ends secession and, with the Thirteenth Amendment, slavery in the United States. The Emancipation Proclamation of 1863 is the wartime turning point and has its own marker. About 700,000 soldiers die. The country reunites without settling racial equality.\n\nThe years 1861 and 1865 are firm. This is world history on the late chart, not a biblical prophecy pin.",
  }),
  rec({
    id: "chart-tradition",
    name: "Synchronological charts",
    type: "event",
    startYear: 1881,
    endYear: null,
    band: "later",
    spanKind: "point",
    rank: 2,
    scope: "world",
    refs: [],
    relatedIds: ["berlin-conference", "gutenberg"],
    summary:
      "Long wall charts that set nations side by side on one stream of time were a nineteenth-century way of studying the Bible with general history. A well-known synchronological chart of that kind was published in 1881. This app is an original study tool in that public-domain idea: century pillars, a dark stream, and colored bands. It does not reproduce any later product’s art, names of editions, or illustrations.\n\n1881 is a publication tradition, not a biblical year. The same decade includes the Berlin Conference of 1884, a reminder that the century’s confidence was also imperial. Dates on this map stay labeled as the Ussher / Hebrew-text scheme where they come from that scheme, and as ordinary history where they do not.",
  }),
];

const NATIONS: TimelineRecord[] = [
  rec({
    id: "patriarchs-nation",
    name: "Patriarchs",
    type: "nation",
    startYear: -4004,
    endYear: -1635,
    band: "patriarchs",
    spanKind: "era",
    rank: 1,
    refs: ["Gen.5.1", "Gen.11.10"],
    relatedIds: ["adam", "noah", "abraham", "joseph"],
    summary:
      "The patriarchal band runs from Adam to Joseph’s death in 1635 BC. Lifespans are the Masoretic figures in Genesis 5 and 11, drawn in the Ussher reading (Abraham born when Terah is 130). This is the Hebrew-text tradition. It is not the Septuagint count, and it is not a geological chronology.",
  }),
  rec({
    id: "israel-nation",
    name: "Israel",
    type: "nation",
    startYear: -1491,
    endYear: -721,
    band: "israel",
    spanKind: "era",
    rank: 1,
    refs: ["Exod.12.1", "2Kgs.17.6"],
    relatedIds: ["exodus", "monarchy", "division", "samaria-falls"],
    summary:
      "From the exodus (1491 BC in this scheme) to the fall of Samaria in 721 BC. The united monarchy sits on this band. After 975 BC the northern kingdom keeps the name Israel here, and Judah has its own band. The exodus year is Ussher’s; the fall of Samaria is shared with Assyrian dating.",
  }),
  rec({
    id: "judah-nation",
    name: "Judah",
    type: "nation",
    startYear: -975,
    endYear: 70,
    band: "judah",
    spanKind: "era",
    rank: 1,
    refs: ["1Kgs.12.17", "2Kgs.25.8-10", "Luke.21.20"],
    relatedIds: ["division", "jerusalem-falls", "return", "jerusalem-70"],
    summary:
      "Judah’s band runs from the division in 975 BC to the Roman destruction of Jerusalem in AD 70. It includes the southern kingdom, the exile, the return, and the second-temple centuries. The Babylonian fall is marked at Ussher’s 588 BC inside the band; AD 70 is a separate Roman event.",
  }),
  rec({
    id: "egypt-nation",
    name: "Egypt",
    type: "nation",
    startYear: -2700,
    endYear: -30,
    band: "egypt",
    spanKind: "era",
    rank: 1,
    refs: ["Gen.10.6", "Exod.1.8", "1Kgs.14.25"],
    relatedIds: ["joseph", "exodus", "shishak", "neco", "pyramids", "merneptah"],
    summary:
      "The colored bar starts about 2700 BC so the pyramids sit on it. That is an archaeological horizon, not a verse and not a founding year. Older biblical charts often began Egypt after Babel, around 2200 BC, because a 2348 BC flood leaves no room for kingdoms before it. The Giza pyramids are drawn at about 2600–2500 BC, which is still before this chart’s flood. Both clocks cannot be exact together. The Merneptah Stele, about 1207 BC, is the oldest outside mention of the name Israel.\n\nThe band also marks Egypt where the Bible touches it: Abraham, Joseph, the exodus, Shishak, and Neco, plus Rome’s annexation in 30 BC. It still does not invent a pharaoh list to fill the gap.",
  }),
  rec({
    id: "assyria-nation",
    name: "Assyria",
    type: "nation",
    startYear: -911,
    endYear: -609,
    band: "assyria",
    spanKind: "era",
    rank: 1,
    refs: ["2Kgs.17.1-6", "2Kgs.18.13"],
    relatedIds: ["samaria-falls", "sennacherib", "nineveh"],
    summary:
      "The band is the Neo-Assyrian era, from Adad-nirari II in 911 BC (a conventional date, not a Bible verse) through Nineveh’s fall in 612 and the last Assyrian stand about 609. Earlier Assyrian cities existed. This chart does not assign them Ussher years. Jonah, Nahum, Samaria, and Sennacherib are the biblical joins.",
  }),
  rec({
    id: "babylon-nation",
    name: "Babylon",
    type: "nation",
    startYear: -2247,
    endYear: -539,
    band: "babylon",
    spanKind: "era",
    rank: 1,
    refs: ["Gen.11.1-9", "2Kgs.25.1", "Dan.5.30"],
    relatedIds: ["babel", "daniel-exile", "jerusalem-falls", "babylon-falls"],
    summary:
      "The band runs from Babel, placed traditionally in 2247 BC, to Cyrus in 539 BC. That long bar is the people and city of the chart, not a claim of one unbroken empire. The Neo-Babylonian empire itself is the last century: Nabopolassar from about 626, Nebuchadnezzar, and the fall in 539. Daniel, the deportations, and 588 BC belong to that late empire.",
  }),
  rec({
    id: "persia-nation",
    name: "Persia",
    type: "nation",
    startYear: -539,
    endYear: -330,
    band: "persia",
    spanKind: "era",
    rank: 1,
    refs: ["Ezra.1.1", "Esth.1.1"],
    relatedIds: ["babylon-falls", "return", "esther", "alexander"],
    summary:
      "From Cyrus’s taking of Babylon in 539 BC to Alexander’s conquest about 330 BC. The return, the second temple, Esther, Ezra, and Nehemiah sit in this period. Persian regnal years are among the better anchored dates on the chart.",
  }),
  rec({
    id: "greece-nation",
    name: "Greece",
    type: "nation",
    startYear: -776,
    endYear: -146,
    band: "greece",
    spanKind: "era",
    rank: 1,
    refs: ["Dan.8.21"],
    relatedIds: ["olympiad", "alexander", "maccabees"],
    summary:
      "From the traditional first Olympiad in 776 BC to Rome’s destruction of Corinth in 146 BC. Alexander’s decade is the part readers of Daniel usually notice. Greek mythic “beginnings” centuries earlier are not given false precision here.",
  }),
  rec({
    id: "rome-nation",
    name: "Rome",
    type: "nation",
    startYear: -753,
    endYear: 476,
    band: "rome",
    spanKind: "era",
    rank: 1,
    refs: ["Luke.2.1", "Acts.28.16"],
    relatedIds: ["pompey", "jesus-birth", "jerusalem-70", "rome-falls"],
    summary:
      "Traditional founding 753 BC, western empire ends in AD 476. The New Testament meets Rome at the census, Pilate, Paul’s voyage, and the fall of Jerusalem in AD 70. The 753 date is Roman tradition. Events inside the empire after Christ use ordinary historical years, which are much firmer than the antediluvian count.",
  }),
  rec({
    id: "later-nation",
    name: "Later centuries",
    type: "nation",
    startYear: 476,
    endYear: 1900,
    band: "later",
    spanKind: "era",
    rank: 2,
    refs: [],
    relatedIds: ["rome-falls", "luther", "kjv-published", "chart-tradition"],
    summary:
      "A lane for world-history markers after western Rome, through the nineteenth century: the Hijra, Charlemagne, the press, the Reformation, the King James Bible, independence, and the late 1800s. These are not biblical dates. The lane stops about 1900 because that is the horizon of the old stream-of-time charts this study follows.",
  }),
];

const BOOK_NOTES: Record<string, { year: number; band: BandId; note: string }> = {
  gen: { year: -1450, band: "israel", note: "Traditionally attributed to Moses around the wilderness years. Many scholars date the book’s composition later, even much later. The marker is the traditional place, not a settled year." },
  exod: { year: -1450, band: "israel", note: "Tells the exodus and Sinai. Traditional Mosaic setting in the fifteenth century of this scheme. Composition date is disputed." },
  lev: { year: -1450, band: "israel", note: "Laws given at Sinai in the narrative. Traditional Mosaic placement. When the book was finished is disputed." },
  num: { year: -1450, band: "israel", note: "Wilderness censuses and travel. Traditional Mosaic placement beside Deuteronomy. Composition date is disputed." },
  deut: { year: -1451, band: "israel", note: "Set on the plains of Moab in the fortieth year (Deuteronomy 1:3). Traditional date 1451 BC on this chart. Many date the book, or its final form, to Josiah’s century or later." },
  josh: { year: -1400, band: "israel", note: "The conquest narrative. About 1400 BC is only a traditional slot after Joshua. The text does not name its author or year." },
  judg: { year: -1050, band: "israel", note: "Cycles of the judges, looking back from a time when there was a king (Judges 21:25 is often read that way). About 1050 BC is a slot before Saul, not a colophon." },
  ruth: { year: -1050, band: "israel", note: "Set in the judges period and ends with David’s genealogy. Year of writing unknown. The marker sits near the end of the judges bar." },
  "1sam": { year: -1000, band: "israel", note: "Samuel, Saul, and David’s rise. Writing date unknown. Placed near the end of David’s life as a traditional slot." },
  "2sam": { year: -970, band: "israel", note: "David’s reign. No composition year is stated. Marker near the close of his life on this chart." },
  "1kgs": { year: -560, band: "judah", note: "From Solomon to the divided kingdom. The books of Kings end at the exile, so a traditional slot is the sixth century. Exact year unknown." },
  "2kgs": { year: -560, band: "judah", note: "Continues to Jerusalem’s fall and Jehoiachin’s release. Written after that release (2 Kings 25:27). Mid sixth century is a fair traditional slot, not an exact year." },
  "1chr": { year: -450, band: "judah", note: "Retells history through David, with a priestly interest. Often associated with the return era. Date disputed." },
  "2chr": { year: -450, band: "judah", note: "From Solomon to the exile, closing with Cyrus’s decree. Often placed with Ezra’s era. Date disputed." },
  ezra: { year: -440, band: "persia", note: "Return and Ezra’s mission. The narrative reaches the fifth century. Composition soon after is traditional and not proven." },
  neh: { year: -430, band: "judah", note: "Nehemiah’s memoir of the wall. He is active in the 440s and later. The book’s final form is not dated by a verse." },
  esth: { year: -400, band: "persia", note: "Story set in Ahasuerus’s court, written afterward. If the king is Xerxes, the setting is the fifth century. Author and year unstated." },
  job: { year: -1500, band: "patriarchs", note: "The story’s setting feels patriarchal, but the book never dates itself. Putting it near 1500 BC is only a traditional guess. Dates from Moses’ era to the post-exile period are all argued." },
  ps: { year: -1000, band: "israel", note: "A collection. Many psalms are tied to David (about 1000 BC on this chart); others are later, including exile songs. One year cannot cover the Psalter. The marker is David’s generation, where the collection is traditionally centered." },
  prov: { year: -950, band: "israel", note: "Proverbs of Solomon, with later sections (Proverbs 25 is Hezekiah’s men; 30 and 31 name Agur and Lemuel). A Solomonic center near 950 BC, plus later editing. Not one year." },
  eccl: { year: -950, band: "israel", note: "Traditionally Solomon’s, late in life. Many scholars date it much later. The marker is the traditional slot only." },
  song: { year: -960, band: "israel", note: "Traditionally Solomon’s song. Date and how to read it (love poetry, or an allegory) are both disputed. Marker in his reign." },
  isa: { year: -700, band: "judah", note: "Isaiah’s dated ministry is the late eighth century, through Sennacherib. Whether chapters 40–66 are from that century or the exile is a major dispute. The marker uses the prophet’s historical setting, about 700 BC." },
  jer: { year: -580, band: "judah", note: "From Josiah’s thirteenth year to after the fall. A slot about 580 BC matches the end of his narrated ministry, not a publication day." },
  lam: { year: -586, band: "judah", note: "Poems over fallen Jerusalem. Traditionally Jeremiah’s, just after the destruction. The chart’s fall year is 588 BC; the poems sit with that event. Authorship is traditional." },
  ezek: { year: -573, band: "babylon", note: "Dated visions among the exiles, from about 593 to the 25th year (Ezekiel 40). The marker uses about 573 BC." },
  dan: { year: -530, band: "babylon", note: "Set from Nebuchadnezzar to Cyrus. Traditional date in that lifetime; many scholars date the book to the 160s BC because of the detail on later Greek kings. The marker keeps the narrative setting and the summary tells the dispute." },
  hos: { year: -730, band: "israel", note: "Northern prophet before Samaria’s fall. See Hosea’s entry. Book date follows that ministry." },
  joel: { year: -500, band: "judah", note: "Joel names no king. Dates from the ninth century to the post-exile period are all proposed. About 500 BC is an admitted placeholder, not a fact." },
  amos: { year: -760, band: "israel", note: "Reigns of Uzziah and Jeroboam II, two years before the earthquake. About 760 BC. See Amos’s entry." },
  obad: { year: -586, band: "judah", note: "An oracle against Edom. Often tied to Jerusalem’s fall, sometimes to an earlier Edomite raid. Year not stated. Marker sits with 588/586." },
  jonah: { year: -760, band: "assyria", note: "Tied by 2 Kings 14:25 to Jeroboam II. The book may have been written later. Marker in that reign’s conventional window." },
  mic: { year: -710, band: "judah", note: "Jotham, Ahaz, and Hezekiah. Late eighth century with Isaiah." },
  nah: { year: -630, band: "assyria", note: "Oracle of Nineveh’s fall. Before 612 BC. About 630 is a window." },
  hab: { year: -605, band: "judah", note: "Expects the Chaldeans. Just before the Babylonian crisis. Year not stated." },
  zeph: { year: -625, band: "judah", note: "In Josiah’s days. Early in the reform era, about 625 BC." },
  hag: { year: -520, band: "judah", note: "Second year of Darius, about 520 BC. One of the more precise prophetic dates." },
  zech: { year: -520, band: "judah", note: "Opens in Darius’s second year. Later chapters are dated differently by some readers. Marker at 520 BC." },
  mal: { year: -430, band: "judah", note: "No king is named. Usual fifth-century slot after the temple is standing. Then the intertestamental gap." },
  matt: { year: 65, band: "judah", note: "The Gospel of Matthew. Traditional dates range from the 60s to after AD 70. About 65 is one traditional slot, not a consensus." },
  mark: { year: 60, band: "judah", note: "Often thought the earliest Gospel, in the 60s, sometimes tied to Peter’s preaching in Rome. Date disputed. About AD 60 is a traditional slot." },
  luke: { year: 62, band: "later", note: "Dedicated to Theophilus. If Acts ends about AD 62 with Paul alive, Luke is often placed just before that. Others date it after AD 70. About 62 follows the earlier view and is flagged as such." },
  john: { year: 90, band: "later", note: "Traditionally the latest Gospel, late in the first century, often about AD 90. Some argue for an earlier date. The marker uses the later tradition." },
  acts: { year: 63, band: "later", note: "Continues Luke and stops with Paul in Rome. If that ending is “current,” about AD 63. If the book knows Jerusalem’s fall, it is later. The early date is used here and named as a view." },
  rom: { year: 57, band: "later", note: "Paul writes to Rome before he has visited, usually from Corinth about AD 57 on the reconstructed journey calendar." },
  "1cor": { year: 55, band: "later", note: "Paul to Corinth, usually from Ephesus about AD 55. Journey dates are reconstructions." },
  "2cor": { year: 56, band: "later", note: "A later letter to Corinth, about AD 56. Reconstruction, not a dated heading." },
  gal: { year: 49, band: "later", note: "Paul’s letter to the Galatians. If it is early, about AD 49 around the council; if later, the mid-50s. Both are argued. Marker at 49." },
  eph: { year: 62, band: "later", note: "A prison letter, traditionally from Rome about AD 62. Whether Paul wrote Ephesians is itself disputed." },
  phil: { year: 62, band: "later", note: "Prison letter to Philippi. Rome about AD 62 is the usual traditional place; an earlier Caesarean or Ephesian imprisonment is also argued." },
  col: { year: 62, band: "later", note: "Prison letter to Colossae, traditionally Rome about AD 62, carried with the note to Philemon." },
  "1thess": { year: 51, band: "later", note: "Often Paul’s earliest letter, from Corinth about AD 51 on the second journey. Reconstruction." },
  "2thess": { year: 51, band: "later", note: "Soon after 1 Thessalonians if Paul wrote it. A minority date it later and doubt his authorship. Marker beside the first letter." },
  "1tim": { year: 64, band: "later", note: "Pastoral letter. Traditionally after the end of Acts, about AD 64, which assumes a release and a later journey Acts does not tell. Authorship is disputed." },
  "2tim": { year: 67, band: "later", note: "Traditionally Paul’s last letter, from a second imprisonment about AD 67. That year is church tradition tied to Nero’s death in 68, not a line in the letter." },
  titus: { year: 64, band: "later", note: "Pastoral letter to Titus in Crete. Same traditional window as 1 Timothy, and the same authorship debate." },
  phlm: { year: 62, band: "later", note: "Note to Philemon about Onesimus, from prison, traditionally Rome about AD 62 with Colossians." },
  heb: { year: 68, band: "judah", note: "Author unnamed. Often placed just before AD 70 because the temple service is spoken of as present. That inference is common and not certain. About AD 68." },
  jas: { year: 48, band: "judah", note: "Letter of James. If it is James the Lord’s brother, an early date about AD 48 is often suggested. Others date it later. Disputed." },
  "1pet": { year: 64, band: "later", note: "Peter writes from “Babylon,” often read as Rome, in the 60s. About AD 64, near Nero’s persecution. Traditional." },
  "2pet": { year: 66, band: "later", note: "Second Peter. Early date in Peter’s lifetime is the traditional view; many scholars date it much later and dispute that Peter wrote it. Marker at about AD 66 with that warning." },
  "1john": { year: 90, band: "later", note: "Traditionally from the same circle as the fourth Gospel, late first century. About AD 90. Not dated inside the letter." },
  "2john": { year: 90, band: "later", note: "A short letter from “the elder.” Traditionally beside 1 John, about AD 90." },
  "3john": { year: 90, band: "later", note: "A short letter to Gaius from “the elder.” Same traditional window as 2 John." },
  jude: { year: 68, band: "later", note: "Jude, “brother of James.” Date unknown. About AD 68 is a traditional slot beside 2 Peter, which shares material. Disputed." },
  rev: { year: 95, band: "later", note: "John on Patmos. The traditional date is late, under Domitian, about AD 95. An earlier Nero-era date (the 60s) is also argued. The marker uses about 95 and the summary keeps the other view." },
};

function bookRecords(): TimelineRecord[] {
  return BOOKS.map((book) => {
    const place = BOOK_NOTES[book.id];
    const year = place?.year ?? 90;
    const band = place?.band ?? "later";
    return rec({
      id: `book-${book.id}`,
      name: book.name,
      type: "book",
      startYear: year,
      endYear: null,
      band,
      spanKind: "point",
      rank: 3,
      refs: [`${book.abbr.replace(/\s+/g, "")}.1.1`.replace("Song.1.1", "Song.1.1")],
      relatedIds: [],
      summary: place?.note ?? "Traditional placement only. The book does not state a publication year.",
    });
  });
}

function fixBookRef(bookId: string): string {
  const book = BOOKS.find((item) => item.id === bookId);
  if (!book) return "Gen.1.1";
  return `${book.abbr.replace(/\s+/g, "")}.1.1`;
}

const PEOPLE = [...ANTE, ...POST].map(fromGen);

const BOOKS_ON_CHART = bookRecords().map((record) => ({
  ...record,
  refs: [fixBookRef(record.id.replace(/^book-/, ""))],
}));

export const RECORDS: TimelineRecord[] = [
  ...NATIONS,
  ...PEOPLE,
  ...LATER_PEOPLE,
  ...EVENTS,
  ...HISTORY,
  ...FOLKLORE,
  ...KINGDOM,
  ...BOOKS_ON_CHART,
].map((record) => {
  const quran = quranParallel(record.id);
  const scope = record.scope ?? "biblical";
  return quran ? { ...record, scope, quran } : { ...record, scope };
});

const byId = new Map(RECORDS.map((record) => [record.id, record]));

export function recordById(id: string): TimelineRecord | undefined {
  return byId.get(id);
}

export interface TimeCompany {
  reigns: TimelineRecord[];
  people: TimelineRecord[];
  events: TimelineRecord[];
  books: TimelineRecord[];
  narrowed: boolean;
}

/** People, reigns, events, and books that share this record’s years. Long spans use the middle, so a nation bar does not list everyone it touches. */
export function atThisTime(record: TimelineRecord): TimeCompany {
  const start = Math.min(record.startYear, record.endYear ?? record.startYear);
  const end = Math.max(record.startYear, record.endYear ?? record.startYear);
  const span = end - start;
  const narrowed = span > 80;
  let lo = start;
  let hi = end;
  if (narrowed) {
    const mid = (start + end) / 2;
    lo = mid - 25;
    hi = mid + 25;
  }
  const hits = RECORDS.filter((other) => {
    if (other.id === record.id || other.type === "nation") return false;
    const oStart = Math.min(other.startYear, other.endYear ?? other.startYear);
    const oEnd = Math.max(other.startYear, other.endYear ?? other.startYear);
    return oStart <= hi && oEnd >= lo;
  });
  const byStart = (a: TimelineRecord, b: TimelineRecord) => a.startYear - b.startYear || a.rank - b.rank;
  const near = (a: TimelineRecord, b: TimelineRecord) => {
    const am = (a.startYear + (a.endYear ?? a.startYear)) / 2;
    const bm = (b.startYear + (b.endYear ?? b.startYear)) / 2;
    const mid = (lo + hi) / 2;
    return Math.abs(am - mid) - Math.abs(bm - mid);
  };
  return {
    narrowed,
    reigns: hits.filter((item) => item.spanKind === "reign").sort(byStart).slice(0, 8),
    people: hits
      .filter((item) => item.type === "person" && item.spanKind !== "reign")
      .sort(byStart)
      .slice(0, 8),
    events: hits
      .filter((item) => item.type === "event")
      .sort((a, b) => a.rank - b.rank || a.startYear - b.startYear)
      .slice(0, 6),
    books: hits.filter((item) => item.type === "book").sort(near).slice(0, 4),
  };
}

export function recordsForPassage(
  bookIndex: number,
  chapter: number,
  verse: number | null,
): TimelineRecord[] {
  return RECORDS.filter((record) =>
    record.refs.some((ref) => refCovers(ref, bookIndex, chapter, verse)),
  );
}

export function recordsForQuranPassage(surah: number, ayah: number | null): TimelineRecord[] {
  return RECORDS.filter((record) =>
    record.quran?.surahRefs.some((ref) => quranRefCovers(ref, surah, ayah)),
  );
}

if (import.meta.env?.DEV) {
  const seen = new Set<string>();
  for (const record of RECORDS) {
    if (seen.has(record.id)) console.warn("Duplicate timeline id", record.id);
    seen.add(record.id);
    for (const ref of record.refs) {
      if (!parseRef(ref)) console.warn("Unparsed timeline ref", record.id, ref);
    }
    for (const ref of record.quran?.surahRefs ?? []) {
      if (!parseQuranRef(ref)) console.warn("Unparsed quran ref", record.id, ref);
    }
    for (const id of record.relatedIds) {
      if (!byId.has(id)) console.warn("Missing related id", record.id, id);
    }
    if (record.endYear != null && record.endYear < record.startYear) {
      console.warn("Reversed span", record.id, record.startYear, record.endYear);
    }
  }
}
