import { BOOKS, bookIndexFromKey } from "./books.ts";
import { fromIndex, toIndex } from "../lib/years.ts";

export type ReadingOrder = "canonical" | "chronological";

export interface ChronologicalEra {
  id: string;
  label: string;
  span: string;
}

export interface ChronologicalStep {
  step: number;
  bookIndex: number;
  chapter: number;
  eraId: string;
  eraLabel: string;
  year: number;
  note?: string;
}

export const TOTAL_CHAPTERS = 1189;

export const CHRONOLOGICAL_ERAS: readonly ChronologicalEra[] = [
  { id: "patriarchs", label: "Creation & Patriarchs", span: "4004–1635 BC" },
  { id: "exodus", label: "Exodus & Wilderness", span: "1571–1451 BC" },
  { id: "conquest-judges", label: "Conquest & Judges", span: "1451–1095 BC" },
  { id: "united-kingdom", label: "United Kingdom", span: "1095–975 BC" },
  { id: "divided-kingdom", label: "Divided Kingdom", span: "975–721 BC" },
  { id: "judah-alone", label: "Judah Alone", span: "721–586 BC" },
  { id: "exile", label: "Babylonian Exile", span: "605–536 BC" },
  { id: "return", label: "Return & Restoration", span: "536–430 BC" },
  { id: "gospels", label: "Life of Christ", span: "5 BC–AD 33" },
  { id: "early-church", label: "Early Church & Acts", span: "AD 33–62" },
  { id: "later-epistles", label: "Later Epistles", span: "AD 64–68" },
  { id: "johannine", label: "John & Revelation", span: "AD 90–95" },
];

const ERA_LABEL_BY_ID = new Map(CHRONOLOGICAL_ERAS.map((era) => [era.id, era.label]));

type SegmentSpec = {
  eraId: string;
  startYear: number;
  endYear?: number;
  note?: string;
} & ({ book: string; range: [number, number] } | { book: string; chapters: number[] });

const SEGMENTS: SegmentSpec[] = [
  // 1. Creation & Patriarchs
  { book: "gen", range: [1, 11], eraId: "patriarchs", startYear: -4004, endYear: -2247, note: "Primeval history through Babel" },
  { book: "job", range: [1, 42], eraId: "patriarchs", startYear: -1900, note: "Placed in the patriarchal age" },
  { book: "gen", range: [12, 50], eraId: "patriarchs", startYear: -1921, endYear: -1635, note: "Abraham, Isaac, Jacob, and Joseph" },

  // 2. Exodus & Wilderness
  { book: "exod", range: [1, 40], eraId: "exodus", startYear: -1571, endYear: -1490 },
  { book: "lev", range: [1, 27], eraId: "exodus", startYear: -1490 },
  { book: "num", range: [1, 14], eraId: "exodus", startYear: -1490 },
  { book: "ps", chapters: [90], eraId: "exodus", startYear: -1490, note: "A prayer of Moses" },
  { book: "num", range: [15, 36], eraId: "exodus", startYear: -1489, endYear: -1451 },
  { book: "deut", range: [1, 34], eraId: "exodus", startYear: -1451 },

  // 3. Conquest & Judges
  { book: "josh", range: [1, 24], eraId: "conquest-judges", startYear: -1451, endYear: -1426 },
  { book: "judg", range: [1, 21], eraId: "conquest-judges", startYear: -1425, endYear: -1117 },
  { book: "ruth", range: [1, 4], eraId: "conquest-judges", startYear: -1312, note: "In the days of the judges" },
  { book: "1sam", range: [1, 7], eraId: "conquest-judges", startYear: -1171, endYear: -1120 },

  // 4. United Kingdom
  { book: "1sam", range: [8, 18], eraId: "united-kingdom", startYear: -1095, endYear: -1063 },
  { book: "1sam", range: [19, 20], eraId: "united-kingdom", startYear: -1062 },
  { book: "ps", chapters: [59], eraId: "united-kingdom", startYear: -1062, note: "When Saul watched David’s house" },
  { book: "1sam", range: [21, 22], eraId: "united-kingdom", startYear: -1062 },
  { book: "ps", chapters: [34, 56, 52, 57, 142], eraId: "united-kingdom", startYear: -1062, note: "Fugitive psalms (Gath, Nob, Adullam)" },
  { book: "1sam", range: [23, 26], eraId: "united-kingdom", startYear: -1061 },
  { book: "ps", chapters: [54, 63], eraId: "united-kingdom", startYear: -1061, note: "Wilderness of Ziph & Judah" },
  { book: "1sam", range: [27, 31], eraId: "united-kingdom", startYear: -1058, endYear: -1055 },
  { book: "1chr", range: [1, 10], eraId: "united-kingdom", startYear: -1055 },
  { book: "2sam", range: [1, 5], eraId: "united-kingdom", startYear: -1055, endYear: -1048 },
  { book: "1chr", range: [11, 12], eraId: "united-kingdom", startYear: -1048 },
  { book: "ps", chapters: [18, 23, 24, 101], eraId: "united-kingdom", startYear: -1048, note: "David’s deliverance & throne psalms" },
  { book: "2sam", range: [6, 7], eraId: "united-kingdom", startYear: -1042 },
  { book: "1chr", range: [13, 17], eraId: "united-kingdom", startYear: -1042 },
  { book: "ps", chapters: [15, 29, 30, 68, 96, 105, 106, 132], eraId: "united-kingdom", startYear: -1042, note: "Bringing the ark to Zion" },
  { book: "2sam", range: [8, 10], eraId: "united-kingdom", startYear: -1040 },
  { book: "1chr", range: [18, 19], eraId: "united-kingdom", startYear: -1040 },
  { book: "ps", chapters: [60, 20, 21], eraId: "united-kingdom", startYear: -1040, note: "Syrian & Ammonite campaigns" },
  { book: "2sam", range: [11, 12], eraId: "united-kingdom", startYear: -1035 },
  { book: "1chr", chapters: [20], eraId: "united-kingdom", startYear: -1035 },
  { book: "ps", chapters: [51, 32], eraId: "united-kingdom", startYear: -1035, note: "Penitential psalms after Nathan" },
  { book: "2sam", range: [13, 18], eraId: "united-kingdom", startYear: -1032, endYear: -1023 },
  { book: "ps", chapters: [3, 4, 7, 41, 55, 61, 62, 143], eraId: "united-kingdom", startYear: -1023, note: "Fleeing Absalom" },
  { book: "2sam", range: [19, 24], eraId: "united-kingdom", startYear: -1023, endYear: -1017 },
  { book: "1chr", range: [21, 29], eraId: "united-kingdom", startYear: -1017, endYear: -1015 },
  {
    book: "ps",
    chapters: [
      1, 2, 5, 6, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 22, 25, 26, 27, 28, 31,
      33, 35, 36, 37, 38, 39, 40, 42, 43, 44, 45, 46, 47, 48, 49, 50, 53, 58, 64,
      65, 66, 67, 69, 70, 71, 73, 75, 76, 77, 78, 80, 81, 82, 83, 84, 86, 87, 88,
      89, 91, 92, 93, 94, 95, 97, 98, 99, 100, 102, 103, 104, 108, 109, 110,
    ],
    eraId: "united-kingdom",
    startYear: -1017,
    note: "Davidic & temple worship psalms",
  },
  { book: "1kgs", range: [1, 4], eraId: "united-kingdom", startYear: -1015 },
  { book: "2chr", chapters: [1], eraId: "united-kingdom", startYear: -1015 },
  { book: "ps", chapters: [72, 127], eraId: "united-kingdom", startYear: -1015, note: "Psalms of Solomon" },
  { book: "song", range: [1, 8], eraId: "united-kingdom", startYear: -1014 },
  { book: "1kgs", range: [5, 8], eraId: "united-kingdom", startYear: -1012, endYear: -1004 },
  { book: "2chr", range: [2, 7], eraId: "united-kingdom", startYear: -1004 },
  { book: "1kgs", range: [9, 10], eraId: "united-kingdom", startYear: -992 },
  { book: "2chr", range: [8, 9], eraId: "united-kingdom", startYear: -992 },
  { book: "prov", range: [1, 24], eraId: "united-kingdom", startYear: -1000, note: "Proverbs of Solomon" },
  { book: "prov", range: [30, 31], eraId: "united-kingdom", startYear: -990 },
  { book: "eccl", range: [1, 12], eraId: "united-kingdom", startYear: -977 },
  { book: "1kgs", chapters: [11], eraId: "united-kingdom", startYear: -975 },

  // 5. Divided Kingdom
  { book: "1kgs", range: [12, 14], eraId: "divided-kingdom", startYear: -975 },
  { book: "2chr", range: [10, 12], eraId: "divided-kingdom", startYear: -975 },
  { book: "1kgs", range: [15, 16], eraId: "divided-kingdom", startYear: -958, endYear: -918 },
  { book: "2chr", range: [13, 16], eraId: "divided-kingdom", startYear: -958, endYear: -914 },
  { book: "1kgs", range: [17, 22], eraId: "divided-kingdom", startYear: -910, endYear: -897 },
  { book: "2chr", range: [17, 20], eraId: "divided-kingdom", startYear: -914, endYear: -896 },
  { book: "2kgs", range: [1, 8], eraId: "divided-kingdom", startYear: -896, endYear: -885 },
  { book: "2chr", range: [21, 22], eraId: "divided-kingdom", startYear: -889, endYear: -884 },
  { book: "2kgs", range: [9, 13], eraId: "divided-kingdom", startYear: -884, endYear: -825 },
  { book: "2chr", range: [23, 24], eraId: "divided-kingdom", startYear: -878, endYear: -840 },
  { book: "2kgs", chapters: [14], eraId: "divided-kingdom", startYear: -825, endYear: -782 },
  { book: "2chr", chapters: [25], eraId: "divided-kingdom", startYear: -825 },
  { book: "jonah", range: [1, 4], eraId: "divided-kingdom", startYear: -760, note: "Mission to Nineveh under Jeroboam II" },
  { book: "amos", range: [1, 9], eraId: "divided-kingdom", startYear: -760, note: "Prophesying to Israel" },
  { book: "2kgs", chapters: [15], eraId: "divided-kingdom", startYear: -790, endYear: -742 },
  { book: "2chr", range: [26, 27], eraId: "divided-kingdom", startYear: -790, endYear: -742 },
  { book: "isa", range: [1, 12], eraId: "divided-kingdom", startYear: -740, note: "Early vision of Isaiah" },
  { book: "hos", range: [1, 14], eraId: "divided-kingdom", startYear: -730, note: "Warning before Samaria’s fall" },
  { book: "2kgs", range: [16, 17], eraId: "divided-kingdom", startYear: -742, endYear: -721 },
  { book: "2chr", chapters: [28], eraId: "divided-kingdom", startYear: -742 },

  // 6. Judah Alone
  { book: "mic", range: [1, 7], eraId: "judah-alone", startYear: -710 },
  { book: "2kgs", range: [18, 20], eraId: "judah-alone", startYear: -726, endYear: -698 },
  { book: "2chr", range: [29, 32], eraId: "judah-alone", startYear: -726, endYear: -698 },
  { book: "prov", range: [25, 29], eraId: "judah-alone", startYear: -710, note: "Copied by Hezekiah’s scribes" },
  { book: "isa", range: [13, 66], eraId: "judah-alone", startYear: -712, endYear: -698 },
  { book: "2kgs", chapters: [21], eraId: "judah-alone", startYear: -698, endYear: -641 },
  { book: "2chr", chapters: [33], eraId: "judah-alone", startYear: -698, endYear: -641 },
  { book: "nah", range: [1, 3], eraId: "judah-alone", startYear: -630, note: "Oracle against Nineveh" },
  { book: "2kgs", range: [22, 23], eraId: "judah-alone", startYear: -641, endYear: -609 },
  { book: "2chr", range: [34, 35], eraId: "judah-alone", startYear: -641, endYear: -609 },
  { book: "zeph", range: [1, 3], eraId: "judah-alone", startYear: -625 },
  { book: "jer", range: [1, 20], eraId: "judah-alone", startYear: -627, endYear: -609 },
  { book: "hab", range: [1, 3], eraId: "judah-alone", startYear: -605 },
  { book: "2kgs", chapters: [24], eraId: "judah-alone", startYear: -609, endYear: -597 },
  { book: "2chr", chapters: [36], eraId: "judah-alone", startYear: -609, endYear: -586 },
  { book: "jer", range: [21, 52], eraId: "judah-alone", startYear: -605, endYear: -586 },
  { book: "2kgs", chapters: [25], eraId: "judah-alone", startYear: -586 },
  { book: "lam", range: [1, 5], eraId: "judah-alone", startYear: -586, note: "Laments over Jerusalem" },
  { book: "obad", chapters: [1], eraId: "judah-alone", startYear: -586 },
  { book: "ps", chapters: [74, 79, 137], eraId: "judah-alone", startYear: -586, note: "Laments for the ruined temple" },

  // 7. Babylonian Exile
  { book: "ezek", range: [1, 48], eraId: "exile", startYear: -593, endYear: -571 },
  { book: "dan", range: [1, 12], eraId: "exile", startYear: -605, endYear: -536 },

  // 8. Return & Restoration
  { book: "ezra", range: [1, 6], eraId: "return", startYear: -536, endYear: -516 },
  { book: "hag", range: [1, 2], eraId: "return", startYear: -520, note: "Rebuilding the Second Temple" },
  { book: "zech", range: [1, 14], eraId: "return", startYear: -520 },
  { book: "joel", range: [1, 3], eraId: "return", startYear: -500 },
  { book: "esth", range: [1, 10], eraId: "return", startYear: -479, endYear: -473 },
  { book: "ezra", range: [7, 10], eraId: "return", startYear: -458 },
  { book: "neh", range: [1, 13], eraId: "return", startYear: -445, endYear: -433 },
  {
    book: "ps",
    chapters: [
      85, 107, 111, 112, 113, 114, 115, 116, 117, 118, 119, 120, 121, 122, 123,
      124, 125, 126, 128, 129, 130, 131, 133, 134, 135, 136, 138, 139, 140, 141,
      144, 145, 146, 147, 148, 149, 150,
    ],
    eraId: "return",
    startYear: -445,
    note: "Restoration & Songs of Ascents",
  },
  { book: "mal", range: [1, 4], eraId: "return", startYear: -430 },

  // 9. Life of Christ
  { book: "luke", range: [1, 2], eraId: "gospels", startYear: -5, note: "Infancy narratives" },
  { book: "matt", range: [1, 2], eraId: "gospels", startYear: -5, endYear: -4 },
  { book: "john", chapters: [1], eraId: "gospels", startYear: 29 },
  { book: "mark", range: [1, 10], eraId: "gospels", startYear: 29, endYear: 32 },
  { book: "matt", range: [3, 20], eraId: "gospels", startYear: 29, endYear: 32 },
  { book: "luke", range: [3, 19], eraId: "gospels", startYear: 29, endYear: 32 },
  { book: "john", range: [2, 11], eraId: "gospels", startYear: 30, endYear: 32 },
  { book: "mark", range: [11, 16], eraId: "gospels", startYear: 33, note: "Passion & Resurrection" },
  { book: "matt", range: [21, 28], eraId: "gospels", startYear: 33 },
  { book: "luke", range: [20, 24], eraId: "gospels", startYear: 33 },
  { book: "john", range: [12, 21], eraId: "gospels", startYear: 33 },

  // 10. Early Church & Acts
  { book: "acts", range: [1, 14], eraId: "early-church", startYear: 33, endYear: 48 },
  { book: "jas", range: [1, 5], eraId: "early-church", startYear: 48, note: "Written to Jewish believers" },
  { book: "gal", range: [1, 6], eraId: "early-church", startYear: 49, note: "Before the Jerusalem Council" },
  { book: "acts", range: [15, 18], eraId: "early-church", startYear: 49, endYear: 52 },
  { book: "1thess", range: [1, 5], eraId: "early-church", startYear: 51, note: "From Corinth" },
  { book: "2thess", range: [1, 3], eraId: "early-church", startYear: 51 },
  { book: "acts", chapters: [19], eraId: "early-church", startYear: 53, endYear: 55 },
  { book: "1cor", range: [1, 16], eraId: "early-church", startYear: 55, note: "Written from Ephesus" },
  { book: "acts", chapters: [20], eraId: "early-church", startYear: 56, endYear: 57 },
  { book: "2cor", range: [1, 13], eraId: "early-church", startYear: 56, note: "Written from Macedonia" },
  { book: "rom", range: [1, 16], eraId: "early-church", startYear: 57, note: "Written from Corinth" },
  { book: "acts", range: [21, 28], eraId: "early-church", startYear: 57, endYear: 62 },
  { book: "eph", range: [1, 6], eraId: "early-church", startYear: 62, note: "Prison Epistle from Rome" },
  { book: "phil", range: [1, 4], eraId: "early-church", startYear: 62, note: "Prison Epistle from Rome" },
  { book: "col", range: [1, 4], eraId: "early-church", startYear: 62, note: "Prison Epistle from Rome" },
  { book: "phlm", chapters: [1], eraId: "early-church", startYear: 62, note: "Sent alongside Colossians" },

  // 11. Later Epistles
  { book: "1tim", range: [1, 6], eraId: "later-epistles", startYear: 64 },
  { book: "titus", range: [1, 3], eraId: "later-epistles", startYear: 64 },
  { book: "1pet", range: [1, 5], eraId: "later-epistles", startYear: 64 },
  { book: "2pet", range: [1, 3], eraId: "later-epistles", startYear: 66 },
  { book: "2tim", range: [1, 4], eraId: "later-epistles", startYear: 67 },
  { book: "heb", range: [1, 13], eraId: "later-epistles", startYear: 68 },
  { book: "jude", chapters: [1], eraId: "later-epistles", startYear: 68 },

  // 12. John & Revelation
  { book: "1john", range: [1, 5], eraId: "johannine", startYear: 90 },
  { book: "2john", chapters: [1], eraId: "johannine", startYear: 90 },
  { book: "3john", chapters: [1], eraId: "johannine", startYear: 90 },
  { book: "rev", range: [1, 22], eraId: "johannine", startYear: 95, note: "Vision on Patmos" },
];

function expandChapters(spec: SegmentSpec): number[] {
  if ("range" in spec) {
    const [start, end] = spec.range;
    const list: number[] = [];
    for (let c = start; c <= end; c += 1) {
      list.push(c);
    }
    return list;
  }
  return spec.chapters;
}

function interpolateYear(startYear: number, endYear: number | undefined, i: number, count: number): number {
  if (endYear == null || endYear === startYear || count <= 1) return startYear;
  const startIdx = toIndex(startYear);
  const endIdx = toIndex(endYear);
  const t = i / (count - 1);
  return Math.round(fromIndex(startIdx + t * (endIdx - startIdx)));
}

function buildPlan(): ChronologicalStep[] {
  const plan: ChronologicalStep[] = [];
  for (const seg of SEGMENTS) {
    const bookIndex = bookIndexFromKey(seg.book);
    if (bookIndex == null) {
      throw new Error(`Unknown book key in chronological plan: ${seg.book}`);
    }
    const eraLabel = ERA_LABEL_BY_ID.get(seg.eraId) ?? seg.eraId;
    const chapters = expandChapters(seg);
    for (let i = 0; i < chapters.length; i += 1) {
      const chapter = chapters[i];
      plan.push({
        step: plan.length + 1,
        bookIndex,
        chapter,
        eraId: seg.eraId,
        eraLabel,
        year: interpolateYear(seg.startYear, seg.endYear, i, chapters.length),
        note: seg.note,
      });
    }
  }
  return plan;
}

export const CHRONOLOGICAL_PLAN: readonly ChronologicalStep[] = buildPlan();

const STEP_BY_CHAPTER = new Map<string, number>();
CHRONOLOGICAL_PLAN.forEach((entry, idx) => {
  STEP_BY_CHAPTER.set(`${entry.bookIndex}:${entry.chapter}`, idx);
});

const CANONICAL_OFFSET_BY_BOOK: number[] = [];
{
  let acc = 0;
  for (const book of BOOKS) {
    CANONICAL_OFFSET_BY_BOOK.push(acc);
    acc += book.chapters;
  }
}

export function sanitizeReadingOrder(raw: unknown): ReadingOrder {
  return raw === "chronological" ? "chronological" : "canonical";
}

export function chronologicalStepFor(bookIndex: number, chapter: number): ChronologicalStep {
  const idx = STEP_BY_CHAPTER.get(`${bookIndex}:${chapter}`);
  return idx != null ? CHRONOLOGICAL_PLAN[idx] : CHRONOLOGICAL_PLAN[0];
}

export function chronologicalStepByNumber(stepNumber: number): ChronologicalStep {
  const clamped = Math.min(Math.max(Math.round(stepNumber), 1), CHRONOLOGICAL_PLAN.length);
  return CHRONOLOGICAL_PLAN[clamped - 1];
}

export function nextChronologicalChapter(
  bookIndex: number,
  chapter: number,
  delta: -1 | 1,
): ChronologicalStep | null {
  const idx = STEP_BY_CHAPTER.get(`${bookIndex}:${chapter}`);
  if (idx == null) return null;
  const nextIdx = idx + delta;
  if (nextIdx < 0 || nextIdx >= CHRONOLOGICAL_PLAN.length) return null;
  return CHRONOLOGICAL_PLAN[nextIdx];
}

export function firstStepInEra(eraId: string): ChronologicalStep | null {
  return CHRONOLOGICAL_PLAN.find((step) => step.eraId === eraId) ?? null;
}

export function canonicalStepNumber(bookIndex: number, chapter: number): number {
  const safeBook = Math.min(Math.max(bookIndex, 0), BOOKS.length - 1);
  const safeChapter = Math.min(Math.max(chapter, 1), BOOKS[safeBook].chapters);
  return CANONICAL_OFFSET_BY_BOOK[safeBook] + safeChapter;
}
