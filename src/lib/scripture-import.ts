import { BOOKS } from "../data/books.ts";
import { SURAHS } from "../data/surahs.ts";
import type { ScriptureCollection } from "./scripture-types.ts";

export const MAX_SCRIPTURE_FILE_BYTES = 20 * 1024 * 1024;
export const MAX_VERSE_LENGTH = 5000;
export const MIN_BIBLE_VERSES = 20_000;
export const EXPECTED_QURAN_AYAHS = 6_236;

export const BUILTIN_BIBLE_IDS: ReadonlySet<string> = new Set(["BSB", "WEB", "ASV", "KJV"]);
export const BUILTIN_QURAN_IDS: ReadonlySet<string> = new Set(["ITANI", "PICKTHALL"]);
export const RESERVED_QURAN_IDS: ReadonlySet<string> = new Set([
  "ITANI",
  "PICKTHALL",
  "ARABIC",
  "OFF",
]);

export const TRANSLATION_ID_RE = /^[A-Z0-9][A-Z0-9_-]{0,23}$/;

export function isValidTranslationId(value: unknown): value is string {
  return typeof value === "string" && TRANSLATION_ID_RE.test(value);
}

export function isValidQuranTranslationId(value: unknown): value is string {
  return isValidTranslationId(value) && value !== "OFF" && value !== "ARABIC";
}

export function isBuiltinScriptureId(collection: ScriptureCollection, id: string): boolean {
  const normalized = id.trim().toUpperCase();
  if (collection === "bibles") {
    return BUILTIN_BIBLE_IDS.has(normalized);
  }
  return RESERVED_QURAN_IDS.has(normalized);
}

export function isValidCustomTranslationId(
  collection: ScriptureCollection,
  id: string,
): boolean {
  if (!isValidTranslationId(id)) return false;
  return !isBuiltinScriptureId(collection, id);
}

export function normalizeTranslationId(raw: string): string {
  return raw
    .trim()
    .replace(/\.json$/i, "")
    .toUpperCase()
    .replace(/[\s.]+/g, "_")
    .replace(/[^A-Z0-9_-]/g, "")
    .replace(/^[^A-Z0-9]+/, "")
    .slice(0, 24);
}

export function formatByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const DEFAULT_BIBLE_META: Record<string, { label: string; note: string }> = {
  ESV: { label: "ESV", note: "English Standard Version. User-supplied custom translation." },
  NLT: { label: "NLT", note: "New Living Translation. User-supplied custom translation." },
  NIV: { label: "NIV", note: "New International Version. User-supplied custom translation." },
  NASB: {
    label: "NASB",
    note: "New American Standard Bible. User-supplied custom translation.",
  },
  NASB95: {
    label: "NASB 1995",
    note: "New American Standard Bible (1995). User-supplied custom translation.",
  },
  NASB2020: {
    label: "NASB 2020",
    note: "New American Standard Bible (2020). User-supplied custom translation.",
  },
  CSB: { label: "CSB", note: "Christian Standard Bible. User-supplied custom translation." },
  NKJV: { label: "NKJV", note: "New King James Version. User-supplied custom translation." },
  NRSV: {
    label: "NRSV",
    note: "New Revised Standard Version. User-supplied custom translation.",
  },
  NRSVUE: {
    label: "NRSVue",
    note: "New Revised Standard Version Updated Edition. User-supplied custom translation.",
  },
  NET: { label: "NET", note: "New English Translation. User-supplied custom translation." },
  AMP: { label: "AMP", note: "Amplified Bible. User-supplied custom translation." },
  LSB: { label: "LSB", note: "Legacy Standard Bible. User-supplied custom translation." },
  RSV: { label: "RSV", note: "Revised Standard Version. User-supplied custom translation." },
  MSG: { label: "MSG", note: "The Message. User-supplied custom translation." },
  HCSB: {
    label: "HCSB",
    note: "Holman Christian Standard Bible. User-supplied custom translation.",
  },
  YLT: { label: "YLT", note: "Young's Literal Translation. User-supplied translation." },
  DARBY: { label: "DARBY", note: "Darby Translation. User-supplied translation." },
  DRB: { label: "DRB", note: "Douay-Rheims Bible. User-supplied translation." },
};

const DEFAULT_QURAN_META: Record<string, { label: string; shortLabel: string; note: string }> = {
  CLEAR: {
    label: "The Clear Quran (Dr. Mustafa Khattab)",
    shortLabel: "Clear",
    note: "The Clear Quran by Dr. Mustafa Khattab. User-supplied custom translation.",
  },
  SAHIH: {
    label: "Sahih International",
    shortLabel: "Sahih",
    note: "Sahih International English translation. User-supplied custom translation.",
  },
  YUSUFALI: {
    label: "Abdullah Yusuf Ali",
    shortLabel: "Yusuf Ali",
    note: "The Holy Quran by Abdullah Yusuf Ali. User-supplied custom translation.",
  },
  YUSUF_ALI: {
    label: "Abdullah Yusuf Ali",
    shortLabel: "Yusuf Ali",
    note: "The Holy Quran by Abdullah Yusuf Ali. User-supplied custom translation.",
  },
  YUSUF: {
    label: "Abdullah Yusuf Ali",
    shortLabel: "Yusuf Ali",
    note: "The Holy Quran by Abdullah Yusuf Ali. User-supplied custom translation.",
  },
  ABDELHALEEM: {
    label: "M.A.S. Abdel Haleem",
    shortLabel: "Haleem",
    note: "The Qur'an by M.A.S. Abdel Haleem. User-supplied custom translation.",
  },
  HALEEM: {
    label: "M.A.S. Abdel Haleem",
    shortLabel: "Haleem",
    note: "The Qur'an by M.A.S. Abdel Haleem. User-supplied custom translation.",
  },
  SHAKIR: {
    label: "M. H. Shakir",
    shortLabel: "Shakir",
    note: "The Qur'an translated by M. H. Shakir. User-supplied custom translation.",
  },
  ASAD: {
    label: "Muhammad Asad",
    shortLabel: "Asad",
    note: "The Message of the Qur'an by Muhammad Asad. User-supplied custom translation.",
  },
  HILALI: {
    label: "Hilali & Khan",
    shortLabel: "Hilali",
    note: "The Noble Qur'an by Hilali & Khan. User-supplied custom translation.",
  },
  ARABIC_TRANSLIT: {
    label: "Arabic Transliteration",
    shortLabel: "Translit",
    note: "Quran transliteration. User-supplied custom file.",
  },
};

function titleCaseId(id: string): string {
  return id
    .split(/[_-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

function cleanMetaString(value: unknown, maxLen: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, maxLen);
}

export function getDefaultBibleMeta(
  id: string,
  embedded?: { label?: string; note?: string },
): { label: string; note: string } {
  const canonical = normalizeTranslationId(id);
  const preset = DEFAULT_BIBLE_META[canonical];
  return {
    label: cleanMetaString(embedded?.label, 80) ?? preset?.label ?? canonical,
    note: cleanMetaString(embedded?.note, 300) ?? preset?.note ?? "Custom Bible translation.",
  };
}

export function getDefaultQuranMeta(
  id: string,
  embedded?: { label?: string; shortLabel?: string; note?: string },
): { label: string; shortLabel: string; note: string } {
  const canonical = normalizeTranslationId(id);
  const preset = DEFAULT_QURAN_META[canonical];
  const label = cleanMetaString(embedded?.label, 80) ?? preset?.label ?? titleCaseId(canonical);
  const defaultShort = preset?.shortLabel ?? titleCaseId(canonical).slice(0, 16);
  const shortLabel = cleanMetaString(embedded?.shortLabel, 24) ?? defaultShort;
  return {
    label,
    shortLabel,
    note: cleanMetaString(embedded?.note, 300) ?? preset?.note ?? "Custom Quran translation.",
  };
}

export function parseScriptureJsonText(rawText: string): unknown {
  const cleaned = rawText.replace(/^\uFEFF/, "").trim();
  if (!cleaned) {
    throw new Error("The JSON file is empty.");
  }
  try {
    return JSON.parse(cleaned) as unknown;
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Syntax error";
    throw new Error(`Invalid JSON file: ${detail}`);
  }
}

function normalizeBookLookupKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^(i{1,3})\s+/i, (match, roman: string) => {
      const lower = roman.toLowerCase();
      if (lower === "i") return "1";
      if (lower === "ii") return "2";
      if (lower === "iii") return "3";
      return match;
    })
    .replace(/[^a-z0-9]/g, "");
}

const BOOK_KEY_INDEX = new Map<string, number>();
BOOKS.forEach((book, idx) => {
  BOOK_KEY_INDEX.set(normalizeBookLookupKey(book.id), idx);
  BOOK_KEY_INDEX.set(normalizeBookLookupKey(book.name), idx);
  BOOK_KEY_INDEX.set(normalizeBookLookupKey(book.abbr), idx);
  for (const alias of book.aliases) {
    BOOK_KEY_INDEX.set(normalizeBookLookupKey(alias), idx);
  }
});
const EXTRA_BOOK_ALIASES: Record<string, string> = {
  psalm: "ps",
  songs: "song",
  songofsolomon: "song",
  songofsongs: "song",
  canticles: "song",
  canticleofcanticles: "song",
  revelationofjohn: "rev",
  apocalypse: "rev",
  firstsamuel: "1sam",
  secondsamuel: "2sam",
  firstkings: "1kgs",
  secondkings: "2kgs",
  firstchronicles: "1chr",
  secondchronicles: "2chr",
  firstcorinthians: "1cor",
  secondcorinthians: "2cor",
  firstthessalonians: "1thess",
  secondthessalonians: "2thess",
  firsttimothy: "1tim",
  secondtimothy: "2tim",
  firstpeter: "1pet",
  secondpeter: "2pet",
  firstjohn: "1john",
  secondjohn: "2john",
  thirdjohn: "3john",
};
for (const [alias, id] of Object.entries(EXTRA_BOOK_ALIASES)) {
  const idx = BOOK_KEY_INDEX.get(id);
  if (idx !== undefined) {
    BOOK_KEY_INDEX.set(alias, idx);
  }
}

function resolveBookIndex(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isInteger(raw) && raw >= 1 && raw <= 66) {
    return raw - 1;
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (/^\d+$/.test(trimmed)) {
      const n = Number(trimmed);
      if (n >= 1 && n <= 66) return n - 1;
    }
    const found = BOOK_KEY_INDEX.get(normalizeBookLookupKey(trimmed));
    return found === undefined ? null : found;
  }
  return null;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function parsePositiveInt(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isInteger(raw) && raw >= 1) return raw;
  if (typeof raw === "string" && /^\d+$/.test(raw.trim())) {
    const n = Number(raw.trim());
    if (Number.isInteger(n) && n >= 1) return n;
  }
  return null;
}

function cleanVerseValue(raw: unknown, context: string): string | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== "string") {
    throw new Error(`${context} must be a string or null.`);
  }
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.length > MAX_VERSE_LENGTH) {
    throw new Error(`${context} exceeds the ${MAX_VERSE_LENGTH}-character limit.`);
  }
  return trimmed;
}

function cleanAyahValue(raw: unknown, context: string): string {
  if (typeof raw !== "string") {
    throw new Error(`${context} must be a non-empty string.`);
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new Error(`${context} cannot be empty.`);
  }
  if (trimmed.length > MAX_VERSE_LENGTH) {
    throw new Error(`${context} exceeds the ${MAX_VERSE_LENGTH}-character limit.`);
  }
  return trimmed;
}

function numericRecordToDenseArray<T>(
  record: Record<string, T>,
  context: string,
  expectedLength?: number,
): (T | undefined)[] {
  const entries: { num: number; value: T }[] = [];
  for (const [key, value] of Object.entries(record)) {
    const num = parsePositiveInt(key);
    if (num == null) continue;
    entries.push({ num, value });
  }
  if (entries.length === 0) {
    throw new Error(`${context} has no numbered entries.`);
  }
  const maxNum = Math.max(...entries.map((e) => e.num));
  if (expectedLength !== undefined && maxNum > expectedLength) {
    throw new Error(`${context} contains entry #${maxNum}, exceeding expected ${expectedLength}.`);
  }
  if (maxNum > 500) {
    throw new Error(`${context} contains an out-of-range entry #${maxNum}.`);
  }
  const len = expectedLength ?? maxNum;
  const out: (T | undefined)[] = new Array<T | undefined>(len).fill(undefined);
  for (const entry of entries) {
    out[entry.num - 1] = entry.value;
  }
  return out;
}

function normalizeChapterVerses(rawChapter: unknown, context: string): (string | null)[] {
  if (Array.isArray(rawChapter)) {
    if (rawChapter.length === 0) {
      throw new Error(`${context} is empty.`);
    }
    return rawChapter.map((v, vi) => cleanVerseValue(v, `${context}:${vi + 1}`));
  }
  if (isPlainObject(rawChapter)) {
    const dense = numericRecordToDenseArray(rawChapter, context);
    return dense.map((v, vi) =>
      v === undefined ? null : cleanVerseValue(v, `${context}:${vi + 1}`),
    );
  }
  throw new Error(`${context} must be an array or numbered object of verses.`);
}

function normalizeBookChapters(
  rawBookChapters: unknown,
  bookIndex: number,
): (string | null)[][] {
  const book = BOOKS[bookIndex];
  const expected = book.chapters;
  let chapterEntries: (unknown | undefined)[];
  if (Array.isArray(rawBookChapters)) {
    chapterEntries = rawBookChapters;
  } else if (isPlainObject(rawBookChapters)) {
    chapterEntries = numericRecordToDenseArray(rawBookChapters, book.name, expected);
  } else {
    throw new Error(`Book "${book.name}" chapters must be an array or numbered object.`);
  }
  if (chapterEntries.length !== expected) {
    throw new Error(
      `Book "${book.name}" has ${chapterEntries.length} chapters; expected ${expected}.`,
    );
  }
  return chapterEntries.map((rawChapter, ci) =>
    normalizeChapterVerses(rawChapter, `${book.name} ${ci + 1}`),
  );
}

function isFlatVerseEntry(value: unknown): value is Record<string, unknown> {
  if (!isPlainObject(value)) return false;
  const hasText = typeof value.text === "string" || value.text === null;
  const hasRef =
    value.chapter !== undefined || value.verse !== undefined || value.surah !== undefined || value.ayah !== undefined;
  return hasText && hasRef;
}

function isFlatAyahEntry(value: unknown): value is Record<string, unknown> {
  if (!isPlainObject(value)) return false;
  const hasText = typeof value.text === "string" || typeof value.translation === "string";
  const hasSurah = value.surah !== undefined || value.chapter !== undefined;
  const hasAyah = value.ayah !== undefined || value.verse !== undefined;
  return hasText && hasSurah && hasAyah;
}

export function detectScriptureCollection(raw: unknown): ScriptureCollection | null {
  if (isPlainObject(raw)) {
    if (Array.isArray(raw.books)) return "bibles";
    if (Array.isArray(raw.surahs)) return "quran";
    if (Array.isArray(raw.quran)) return "quran";
    if (Array.isArray(raw.data)) {
      if (raw.data.length === 114) return "quran";
      if (raw.data.length === 66) return "bibles";
    }
    if (Array.isArray(raw.verses) && raw.verses.length > 0) {
      const first = raw.verses[0];
      if (isPlainObject(first)) {
        if (first.book !== undefined || first.book_name !== undefined || first.book_id !== undefined) {
          return "bibles";
        }
        if (first.surah !== undefined || first.ayah !== undefined || raw.verses.length === EXPECTED_QURAN_AYAHS) {
          return "quran";
        }
      }
    }
    if (Array.isArray(raw.ayahs)) return "quran";

    const keys = Object.keys(raw);
    const metaKeys = new Set(["id", "label", "shortLabel", "note", "name", "translation", "version"]);
    const contentKeys = keys.filter((k) => !metaKeys.has(k));
    if (contentKeys.length >= 60) {
      let matchedBooks = 0;
      let numericSurahs = 0;
      for (const key of contentKeys) {
        if (resolveBookIndex(key) !== null && !/^\d+$/.test(key)) matchedBooks += 1;
        const n = parsePositiveInt(key);
        if (n !== null && n >= 1 && n <= 114) numericSurahs += 1;
      }
      if (matchedBooks >= 50) return "bibles";
      if (numericSurahs >= 100 && contentKeys.length === 114) return "quran";
    }
    return null;
  }

  if (Array.isArray(raw) && raw.length > 0) {
    if (raw.length === 66 && isPlainObject(raw[0]) && "chapters" in raw[0]) return "bibles";
    if (
      raw.length === 114 &&
      isPlainObject(raw[0]) &&
      ("verses" in raw[0] || "ayahs" in raw[0] || Array.isArray(raw[0]))
    ) {
      return "quran";
    }
    if (raw.length === 114 && Array.isArray(raw[0])) return "quran";
    if (raw.length === 66 && Array.isArray(raw[0])) return "bibles";
    if (isFlatVerseEntry(raw[0])) {
      const first = raw[0];
      if (first.book !== undefined || first.book_name !== undefined || first.book_id !== undefined) {
        return "bibles";
      }
      if (first.surah !== undefined || first.ayah !== undefined || raw.length === EXPECTED_QURAN_AYAHS) {
        return "quran";
      }
    }
  }

  return null;
}

function validateAndCountBible(books: (string | null)[][][]): number {
  if (books.length !== 66) {
    throw new Error(`Expected 66 books, found ${books.length}.`);
  }
  let totalVerses = 0;
  for (let b = 0; b < BOOKS.length; b += 1) {
    const meta = BOOKS[b];
    const chapters = books[b];
    if (!Array.isArray(chapters) || chapters.length !== meta.chapters) {
      throw new Error(
        `Book "${meta.name}" has ${Array.isArray(chapters) ? chapters.length : 0} chapters; expected ${meta.chapters}.`,
      );
    }
    for (let c = 0; c < chapters.length; c += 1) {
      const verses = chapters[c];
      if (!Array.isArray(verses) || verses.length === 0) {
        throw new Error(`${meta.name} ${c + 1} is empty.`);
      }
      let chapterNonNull = 0;
      for (let v = 0; v < verses.length; v += 1) {
        const text = verses[v];
        if (text === null) continue;
        if (typeof text !== "string" || !text.trim()) {
          throw new Error(`${meta.name} ${c + 1}:${v + 1} must be a non-empty string or null.`);
        }
        chapterNonNull += 1;
        totalVerses += 1;
      }
      if (chapterNonNull === 0) {
        throw new Error(`${meta.name} ${c + 1} has no verse text.`);
      }
    }
  }
  if (totalVerses < MIN_BIBLE_VERSES) {
    throw new Error(
      `Bible text appears incomplete: found ${totalVerses.toLocaleString()} verses (minimum ${MIN_BIBLE_VERSES.toLocaleString()}).`,
    );
  }
  return totalVerses;
}

function buildBooksFromFlatVerses(rawVerses: unknown[]): (string | null)[][][] {
  const buckets: Map<number, string | null>[][] = BOOKS.map((book) =>
    Array.from({ length: book.chapters }, () => new Map<number, string | null>()),
  );
  for (let i = 0; i < rawVerses.length; i += 1) {
    const entry = rawVerses[i];
    if (!isPlainObject(entry)) {
      throw new Error(`Verse entry #${i + 1} must be an object.`);
    }
    const bookRef = entry.book ?? entry.book_name ?? entry.book_id ?? entry.bookNumber;
    const bookIndex = resolveBookIndex(bookRef);
    if (bookIndex === null) {
      throw new Error(`Verse entry #${i + 1} has unrecognized book "${String(bookRef ?? "")}".`);
    }
    const chapter = parsePositiveInt(entry.chapter ?? entry.chapter_number);
    const verse = parsePositiveInt(entry.verse ?? entry.verse_number);
    if (chapter === null || chapter > BOOKS[bookIndex].chapters) {
      throw new Error(
        `Verse entry #${i + 1} has invalid chapter "${String(entry.chapter ?? "")}" for ${BOOKS[bookIndex].name}.`,
      );
    }
    if (verse === null || verse > 200) {
      throw new Error(
        `Verse entry #${i + 1} has invalid verse "${String(entry.verse ?? "")}" for ${BOOKS[bookIndex].name} ${chapter}.`,
      );
    }
    const cleaned = cleanVerseValue(
      entry.text ?? entry.content ?? null,
      `${BOOKS[bookIndex].name} ${chapter}:${verse}`,
    );
    buckets[bookIndex][chapter - 1].set(verse, cleaned);
  }

  return buckets.map((chapters, b) =>
    chapters.map((verseMap, c) => {
      if (verseMap.size === 0) {
        throw new Error(`${BOOKS[b].name} ${c + 1} has no verses.`);
      }
      const maxVerse = Math.max(...verseMap.keys());
      const out: (string | null)[] = new Array(maxVerse).fill(null);
      for (const [v, text] of verseMap.entries()) {
        out[v - 1] = text;
      }
      return out;
    }),
  );
}

export interface NormalizedBibleResult {
  id: string;
  label: string;
  note: string;
  verseCount: number;
  alreadyCanonical: boolean;
  data: { id: string; books: (string | null)[][][] };
}

export function normalizeBibleJson(
  raw: unknown,
  opts?: { id?: string; filename?: string },
): NormalizedBibleResult {
  const embeddedObj = isPlainObject(raw) ? raw : null;
  const embeddedId =
    typeof embeddedObj?.id === "string" ? normalizeTranslationId(embeddedObj.id) : "";
  const fileId = opts?.filename ? normalizeTranslationId(opts.filename) : "";
  const requestedId = opts?.id ? normalizeTranslationId(opts.id) : "";
  const resolvedId = requestedId || embeddedId || fileId;

  if (!isValidTranslationId(resolvedId)) {
    throw new Error(
      "Choose a valid translation ID (1-24 uppercase letters, numbers, hyphens, or underscores).",
    );
  }

  let books: (string | null)[][][];
  let alreadyCanonical = false;

  if (embeddedObj && Array.isArray(embeddedObj.books)) {
    if (embeddedObj.books.length !== 66) {
      throw new Error(`Expected 66 books in "books", found ${embeddedObj.books.length}.`);
    }
    const first = embeddedObj.books[0];
    if (isPlainObject(first) && "chapters" in first) {
      // Array of 66 book objects (e.g. thiagobodruk/bible format)
      books = embeddedObj.books.map((item, idx) => {
        if (!isPlainObject(item) || !("chapters" in item)) {
          throw new Error(`Book entry #${idx + 1} is missing "chapters".`);
        }
        return normalizeBookChapters(item.chapters, idx);
      });
    } else {
      const rawBooks = embeddedObj.books as unknown[];
      books = rawBooks.map((item, idx) => normalizeBookChapters(item, idx));
      const keys = Object.keys(embeddedObj);
      const isStrictCanonicalShape =
        keys.length === 2 &&
        keys.includes("id") &&
        keys.includes("books") &&
        embeddedObj.id === resolvedId &&
        books.every((chapters, bi) => {
          const origBook = rawBooks[bi];
          return (
            Array.isArray(origBook) &&
            origBook.every((origChap, ci) => {
              const normChap = chapters[ci];
              return (
                Array.isArray(origChap) &&
                origChap.length === normChap.length &&
                origChap.every((v, vi) => v === normChap[vi])
              );
            })
          );
        });
      alreadyCanonical = isStrictCanonicalShape;
    }
  } else if (Array.isArray(raw)) {
    if (raw.length === 66 && isPlainObject(raw[0]) && "chapters" in raw[0]) {
      books = raw.map((item, idx) => {
        if (!isPlainObject(item) || !("chapters" in item)) {
          throw new Error(`Book entry #${idx + 1} is missing "chapters".`);
        }
        return normalizeBookChapters(item.chapters, idx);
      });
    } else if (raw.length === 66 && Array.isArray(raw[0])) {
      books = raw.map((item, idx) => normalizeBookChapters(item, idx));
    } else if (raw.length > 0 && isFlatVerseEntry(raw[0])) {
      books = buildBooksFromFlatVerses(raw);
    } else {
      throw new Error(
        "Unrecognized Bible JSON array format. Expected 66 books or a list of verse objects.",
      );
    }
  } else if (embeddedObj && Array.isArray(embeddedObj.verses)) {
    books = buildBooksFromFlatVerses(embeddedObj.verses);
  } else if (embeddedObj) {
    // Book-name-keyed object (e.g. { "Genesis": { "1": { "1": "..." } } })
    const mapped: ((string | null)[][] | undefined)[] = new Array(66);
    const ignoredMetaKeys = new Set(["id", "label", "note", "name", "version", "translation"]);
    let matchedCount = 0;
    for (const [key, value] of Object.entries(embeddedObj)) {
      if (ignoredMetaKeys.has(key.toLowerCase()) && !isPlainObject(value) && !Array.isArray(value)) {
        continue;
      }
      const idx = resolveBookIndex(key);
      if (idx === null) continue;
      mapped[idx] = normalizeBookChapters(value, idx);
      matchedCount += 1;
    }
    if (matchedCount !== 66) {
      const missing = BOOKS.filter((_, idx) => !mapped[idx])
        .slice(0, 5)
        .map((b) => b.name);
      throw new Error(
        matchedCount === 0
          ? "Unrecognized Bible JSON format. Expected { id, books }, 66 book objects, book-name map, or { verses: [...] }."
          : `Expected all 66 Bible books; found ${matchedCount}. Missing: ${missing.join(", ")}.`,
      );
    }
    books = mapped as (string | null)[][][];
  } else {
    throw new Error("Bible JSON must be an object or array.");
  }

  const verseCount = validateAndCountBible(books);
  const meta = getDefaultBibleMeta(resolvedId, {
    label: typeof embeddedObj?.label === "string" ? embeddedObj.label : undefined,
    note: typeof embeddedObj?.note === "string" ? embeddedObj.note : undefined,
  });

  return {
    id: resolvedId,
    label: meta.label,
    note: meta.note,
    verseCount,
    alreadyCanonical,
    data: { id: resolvedId, books },
  };
}

function normalizeSurahAyahs(rawSurah: unknown, surahIndex: number): string[] {
  const meta = SURAHS[surahIndex];
  const expected = meta.ayahs;
  let ayahEntries: (unknown | undefined)[];

  if (Array.isArray(rawSurah)) {
    ayahEntries = rawSurah.map((entry) =>
      isPlainObject(entry) ? (entry.text ?? entry.translation ?? entry.content) : entry,
    );
  } else if (isPlainObject(rawSurah)) {
    if (Array.isArray(rawSurah.verses)) {
      ayahEntries = rawSurah.verses.map((entry) =>
        isPlainObject(entry) ? (entry.text ?? entry.translation ?? entry.content) : entry,
      );
    } else if (Array.isArray(rawSurah.ayahs)) {
      ayahEntries = rawSurah.ayahs.map((entry) =>
        isPlainObject(entry) ? (entry.text ?? entry.translation ?? entry.content) : entry,
      );
    } else if (isPlainObject(rawSurah.verses)) {
      ayahEntries = numericRecordToDenseArray(rawSurah.verses, `Surah ${meta.number}`, expected);
    } else if (isPlainObject(rawSurah.ayahs)) {
      ayahEntries = numericRecordToDenseArray(rawSurah.ayahs, `Surah ${meta.number}`, expected);
    } else {
      ayahEntries = numericRecordToDenseArray(rawSurah, `Surah ${meta.number}`, expected);
    }
  } else {
    throw new Error(`Surah ${meta.number} (${meta.name}) must be an array or object of ayahs.`);
  }

  if (ayahEntries.length !== expected) {
    throw new Error(
      `Surah ${meta.number} (${meta.name}) has ${ayahEntries.length} ayahs; expected ${expected}.`,
    );
  }

  return ayahEntries.map((entry, ai) =>
    cleanAyahValue(entry, `Surah ${meta.number}:${ai + 1}`),
  );
}

function buildSurahsFromFlatAyahs(rawAyahs: unknown[]): string[][] {
  const buckets: Map<number, string>[] = SURAHS.map(() => new Map<number, string>());
  for (let i = 0; i < rawAyahs.length; i += 1) {
    const entry = rawAyahs[i];
    if (!isPlainObject(entry)) {
      throw new Error(`Ayah entry #${i + 1} must be an object.`);
    }
    const surah = parsePositiveInt(entry.surah ?? entry.chapter);
    const ayah = parsePositiveInt(entry.ayah ?? entry.verse);
    if (surah === null || surah > 114) {
      throw new Error(`Ayah entry #${i + 1} has invalid surah "${String(entry.surah ?? entry.chapter ?? "")}".`);
    }
    if (ayah === null || ayah > SURAHS[surah - 1].ayahs) {
      throw new Error(
        `Ayah entry #${i + 1} has invalid ayah "${String(entry.ayah ?? entry.verse ?? "")}" for Surah ${surah}.`,
      );
    }
    const cleaned = cleanAyahValue(
      entry.text ?? entry.translation ?? entry.content,
      `Surah ${surah}:${ayah}`,
    );
    buckets[surah - 1].set(ayah, cleaned);
  }

  return buckets.map((ayahMap, si) => {
    const expected = SURAHS[si].ayahs;
    if (ayahMap.size !== expected) {
      throw new Error(
        `Surah ${si + 1} (${SURAHS[si].name}) has ${ayahMap.size} ayahs; expected ${expected}.`,
      );
    }
    const out: string[] = [];
    for (let a = 1; a <= expected; a += 1) {
      const text = ayahMap.get(a);
      if (!text) {
        throw new Error(`Surah ${si + 1}:${a} is missing.`);
      }
      out.push(text);
    }
    return out;
  });
}

function validateAndCountQuran(surahs: string[][]): number {
  if (surahs.length !== 114) {
    throw new Error(`Expected 114 surahs, found ${surahs.length}.`);
  }
  let totalAyahs = 0;
  for (let s = 0; s < SURAHS.length; s += 1) {
    const meta = SURAHS[s];
    const ayahs = surahs[s];
    if (!Array.isArray(ayahs) || ayahs.length !== meta.ayahs) {
      throw new Error(
        `Surah ${meta.number} (${meta.name}) has ${Array.isArray(ayahs) ? ayahs.length : 0} ayahs; expected ${meta.ayahs}.`,
      );
    }
    for (let a = 0; a < ayahs.length; a += 1) {
      const text = ayahs[a];
      if (typeof text !== "string" || !text.trim()) {
        throw new Error(`Surah ${meta.number}:${a + 1} must be a non-empty string.`);
      }
      totalAyahs += 1;
    }
  }
  if (totalAyahs !== EXPECTED_QURAN_AYAHS) {
    throw new Error(`Expected ${EXPECTED_QURAN_AYAHS} ayahs total, found ${totalAyahs}.`);
  }
  return totalAyahs;
}

export interface NormalizedQuranResult {
  id: string;
  label: string;
  shortLabel: string;
  note: string;
  ayahCount: number;
  alreadyCanonical: boolean;
  data: { id: string; surahs: string[][] };
}

export function normalizeQuranJson(
  raw: unknown,
  opts?: { id?: string; filename?: string },
): NormalizedQuranResult {
  const embeddedObj = isPlainObject(raw) ? raw : null;
  const embeddedId =
    typeof embeddedObj?.id === "string" ? normalizeTranslationId(embeddedObj.id) : "";
  const fileId = opts?.filename ? normalizeTranslationId(opts.filename) : "";
  const requestedId = opts?.id ? normalizeTranslationId(opts.id) : "";
  const resolvedId = requestedId || embeddedId || fileId;

  if (!isValidQuranTranslationId(resolvedId)) {
    throw new Error(
      'Choose a valid Quran translation ID (1-24 uppercase letters, numbers, hyphens, or underscores; cannot be "ARABIC" or "OFF").',
    );
  }

  let surahs: string[][];
  let alreadyCanonical = false;

  if (embeddedObj && Array.isArray(embeddedObj.surahs)) {
    if (embeddedObj.surahs.length !== 114) {
      throw new Error(`Expected 114 surahs in "surahs", found ${embeddedObj.surahs.length}.`);
    }
    const rawSurahs = embeddedObj.surahs as unknown[];
    surahs = rawSurahs.map((item, idx) => normalizeSurahAyahs(item, idx));
    const keys = Object.keys(embeddedObj);
    alreadyCanonical =
      keys.length === 2 &&
      keys.includes("id") &&
      keys.includes("surahs") &&
      embeddedObj.id === resolvedId &&
      surahs.every((ayahs, si) => {
        const orig = rawSurahs[si];
        return (
          Array.isArray(orig) &&
          orig.length === ayahs.length &&
          orig.every((v, ai) => v === ayahs[ai])
        );
      });
  } else if (embeddedObj && Array.isArray(embeddedObj.data)) {
    if (embeddedObj.data.length !== 114) {
      throw new Error(`Expected 114 surahs in "data", found ${embeddedObj.data.length}.`);
    }
    surahs = embeddedObj.data.map((item, idx) => normalizeSurahAyahs(item, idx));
  } else if (embeddedObj && Array.isArray(embeddedObj.quran)) {
    surahs = buildSurahsFromFlatAyahs(embeddedObj.quran);
  } else if (embeddedObj && Array.isArray(embeddedObj.verses)) {
    surahs = buildSurahsFromFlatAyahs(embeddedObj.verses);
  } else if (embeddedObj && Array.isArray(embeddedObj.ayahs)) {
    surahs = buildSurahsFromFlatAyahs(embeddedObj.ayahs);
  } else if (Array.isArray(raw)) {
    if (raw.length === 114) {
      surahs = raw.map((item, idx) => normalizeSurahAyahs(item, idx));
    } else if (raw.length > 0 && isFlatAyahEntry(raw[0])) {
      surahs = buildSurahsFromFlatAyahs(raw);
    } else {
      throw new Error(
        "Unrecognized Quran JSON array format. Expected 114 surahs or 6,236 ayah objects.",
      );
    }
  } else if (embeddedObj) {
    const dense = numericRecordToDenseArray(embeddedObj, "Quran", 114);
    if (dense.length !== 114) {
      throw new Error(`Expected 114 numbered surahs (1-114), found ${dense.length}.`);
    }
    surahs = dense.map((item, idx) => normalizeSurahAyahs(item, idx));
  } else {
    throw new Error("Quran JSON must be an object or array.");
  }

  const ayahCount = validateAndCountQuran(surahs);
  const meta = getDefaultQuranMeta(resolvedId, {
    label: typeof embeddedObj?.label === "string" ? embeddedObj.label : undefined,
    shortLabel: typeof embeddedObj?.shortLabel === "string" ? embeddedObj.shortLabel : undefined,
    note: typeof embeddedObj?.note === "string" ? embeddedObj.note : undefined,
  });

  return {
    id: resolvedId,
    label: meta.label,
    shortLabel: meta.shortLabel,
    note: meta.note,
    ayahCount,
    alreadyCanonical,
    data: { id: resolvedId, surahs },
  };
}
