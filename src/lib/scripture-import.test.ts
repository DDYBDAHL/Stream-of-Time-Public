import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { BOOKS } from "../data/books.ts";
import { SURAHS } from "../data/surahs.ts";
import { buildPassageComparison, buildVerseComparison } from "./bible/compare.ts";
import { TRANSLATIONS, type BibleText } from "./bible/load.ts";
import { buildQuranComparison } from "./quran/compare.ts";
import { QURAN_TRANSLATIONS, type QuranText } from "./quran/load.ts";
import {
  detectScriptureCollection,
  formatByteSize,
  getDefaultBibleMeta,
  getDefaultQuranMeta,
  isBuiltinScriptureId,
  isValidCustomTranslationId,
  normalizeBibleJson,
  normalizeQuranJson,
  normalizeTranslationId,
  parseScriptureJsonText,
} from "./scripture-import.ts";

const BSB_PATH = fileURLToPath(new URL("../../scripture/bibles/bsb.json", import.meta.url));
const ITANI_PATH = fileURLToPath(new URL("../../scripture/quran/itani.json", import.meta.url));

const bsb = JSON.parse(readFileSync(BSB_PATH, "utf8")) as BibleText;
const itani = JSON.parse(readFileSync(ITANI_PATH, "utf8")) as QuranText;

describe("scripture import helpers and IDs", () => {
  it("normalizes translation IDs and enforces built-in reservations", () => {
    assert.equal(normalizeTranslationId(" esv.json "), "ESV");
    assert.equal(normalizeTranslationId("nasb 2020.json"), "NASB_2020");
    assert.equal(normalizeTranslationId("___nlt-test.JSON"), "NLT-TEST");
    assert.equal(isBuiltinScriptureId("bibles", "BSB"), true);
    assert.equal(isBuiltinScriptureId("bibles", "ESV"), false);
    assert.equal(isBuiltinScriptureId("quran", "ARABIC"), true);
    assert.equal(isBuiltinScriptureId("quran", "OFF"), true);
    assert.equal(isBuiltinScriptureId("quran", "SAHIH"), false);
    assert.equal(isValidCustomTranslationId("bibles", "ESV"), true);
    assert.equal(isValidCustomTranslationId("bibles", "KJV"), false);
    assert.equal(isValidCustomTranslationId("quran", "CLEAR"), true);
    assert.equal(isValidCustomTranslationId("quran", "ARABIC"), false);
    assert.equal(formatByteSize(512), "512 B");
    assert.equal(formatByteSize(2048), "2 KB");
    assert.equal(formatByteSize(3.9 * 1024 * 1024), "3.9 MB");
  });

  it("provides sensible default metadata presets for ESV, NLT, CLEAR, and SAHIH", () => {
    assert.equal(getDefaultBibleMeta("esv").label, "ESV");
    assert.match(getDefaultBibleMeta("esv").note, /English Standard Version/i);
    assert.equal(getDefaultBibleMeta("nlt").label, "NLT");
    assert.match(getDefaultBibleMeta("nlt").note, /New Living Translation/i);
    assert.equal(getDefaultQuranMeta("clear").shortLabel, "Clear");
    assert.match(getDefaultQuranMeta("clear").label, /Clear Quran/i);
    assert.equal(getDefaultQuranMeta("sahih").shortLabel, "Sahih");
    assert.match(getDefaultQuranMeta("sahih").label, /Sahih International/i);
  });

  it("strips UTF-8 BOM in parseScriptureJsonText and rejects invalid JSON", () => {
    const parsed = parseScriptureJsonText('\uFEFF{"id":"ESV"}') as { id: string };
    assert.equal(parsed.id, "ESV");
    assert.throws(() => parseScriptureJsonText("   "), /empty/i);
    assert.throws(() => parseScriptureJsonText("{bad"), /Invalid JSON/i);
  });
});

describe("normalizeBibleJson", () => {
  it("accepts canonical { id, books } format and sets alreadyCanonical", () => {
    const canonical = { id: "ESV", books: bsb.books };
    assert.equal(detectScriptureCollection(canonical), "bibles");
    const result = normalizeBibleJson(canonical);
    assert.equal(result.id, "ESV");
    assert.equal(result.alreadyCanonical, true);
    assert.equal(result.data.books.length, 66);
    assert.ok(result.verseCount > 31000);
  });

  it("converts 66-book object array format and treats empty strings as null", () => {
    const bookArray = bsb.books.map((chapters, bi) => ({
      name: BOOKS[bi].name,
      chapters: chapters.map((verses, ci) =>
        verses.map((v, vi) => (bi === 0 && ci === 0 && vi === 1 ? "   " : v)),
      ),
    }));
    assert.equal(detectScriptureCollection(bookArray), "bibles");
    const result = normalizeBibleJson(bookArray, { filename: "nlt.json" });
    assert.equal(result.id, "NLT");
    assert.equal(result.alreadyCanonical, false);
    assert.equal(result.data.books[0][0][1], null);
  });

  it("converts book-name-keyed object format", () => {
    const bookMap: Record<string, Record<string, Record<string, string | null>>> = {};
    for (let bi = 0; bi < BOOKS.length; bi += 1) {
      const chapMap: Record<string, Record<string, string | null>> = {};
      for (let ci = 0; ci < bsb.books[bi].length; ci += 1) {
        const verseMap: Record<string, string | null> = {};
        for (let vi = 0; vi < bsb.books[bi][ci].length; vi += 1) {
          const text = bsb.books[bi][ci][vi];
          if (text !== null) verseMap[String(vi + 1)] = text;
        }
        chapMap[String(ci + 1)] = verseMap;
      }
      bookMap[BOOKS[bi].name] = chapMap;
    }
    assert.equal(detectScriptureCollection(bookMap), "bibles");
    const result = normalizeBibleJson(bookMap, { id: "NIV" });
    assert.equal(result.id, "NIV");
    assert.equal(result.alreadyCanonical, false);
    assert.equal(result.data.books[0][0][0], bsb.books[0][0][0]);
  });

  it("converts flat { verses: [...] } format", () => {
    const verses: { book: string; chapter: number; verse: number; text: string }[] = [];
    for (let bi = 0; bi < BOOKS.length; bi += 1) {
      for (let ci = 0; ci < bsb.books[bi].length; ci += 1) {
        for (let vi = 0; vi < bsb.books[bi][ci].length; vi += 1) {
          const text = bsb.books[bi][ci][vi];
          if (text !== null) {
            verses.push({ book: BOOKS[bi].name, chapter: ci + 1, verse: vi + 1, text });
          }
        }
      }
    }
    const payload = { verses };
    assert.equal(detectScriptureCollection(payload), "bibles");
    const result = normalizeBibleJson(payload, { id: "CSB" });
    assert.equal(result.id, "CSB");
    assert.equal(result.data.books.length, 66);
    assert.equal(result.data.books[0][0][0], bsb.books[0][0][0]);
  });

  it("rejects wrong book count, wrong chapter count, empty chapter, and too few verses", () => {
    assert.throws(() => normalizeBibleJson({ id: "BAD", books: bsb.books.slice(0, 65) }), /66/);

    const badChapters = bsb.books.map((b, i) => (i === 0 ? b.slice(0, 49) : b));
    assert.throws(() => normalizeBibleJson({ id: "BAD", books: badChapters }), /Genesis/i);

    const emptyChap = bsb.books.map((b, bi) =>
      bi === 0 ? b.map((c, ci) => (ci === 0 ? [] : c)) : b,
    );
    assert.throws(() => normalizeBibleJson({ id: "BAD", books: emptyChap }), /empty/i);

    const sparse = bsb.books.map((b) => b.map(() => ["One verse"]));
    assert.throws(() => normalizeBibleJson({ id: "BAD", books: sparse }), /incomplete/i);
  });
});

describe("normalizeQuranJson", () => {
  it("accepts canonical { id, surahs } format and sets alreadyCanonical", () => {
    const canonical = { id: "SAHIH", surahs: itani.surahs };
    assert.equal(detectScriptureCollection(canonical), "quran");
    const result = normalizeQuranJson(canonical);
    assert.equal(result.id, "SAHIH");
    assert.equal(result.alreadyCanonical, true);
    assert.equal(result.ayahCount, 6236);
  });

  it("converts 114-surah object array format", () => {
    const surahObjects = itani.surahs.map((ayahs, si) => ({
      id: si + 1,
      name: SURAHS[si].name,
      verses: ayahs.map((text, ai) => ({ id: ai + 1, text })),
    }));
    assert.equal(detectScriptureCollection(surahObjects), "quran");
    const result = normalizeQuranJson(surahObjects, { filename: "clear.json" });
    assert.equal(result.id, "CLEAR");
    assert.equal(result.alreadyCanonical, false);
    assert.equal(result.ayahCount, 6236);
  });

  it("converts numbered surah map format", () => {
    const map: Record<string, Record<string, string>> = {};
    for (let si = 0; si < itani.surahs.length; si += 1) {
      const ayahMap: Record<string, string> = {};
      for (let ai = 0; ai < itani.surahs[si].length; ai += 1) {
        ayahMap[String(ai + 1)] = itani.surahs[si][ai];
      }
      map[String(si + 1)] = ayahMap;
    }
    assert.equal(detectScriptureCollection(map), "quran");
    const result = normalizeQuranJson(map, { id: "YUSUFALI" });
    assert.equal(result.id, "YUSUFALI");
    assert.equal(result.ayahCount, 6236);
  });

  it("converts flat { quran: [...] } format", () => {
    const quran: { chapter: number; verse: number; text: string }[] = [];
    for (let si = 0; si < itani.surahs.length; si += 1) {
      for (let ai = 0; ai < itani.surahs[si].length; ai += 1) {
        quran.push({ chapter: si + 1, verse: ai + 1, text: itani.surahs[si][ai] });
      }
    }
    const payload = { quran };
    assert.equal(detectScriptureCollection(payload), "quran");
    const result = normalizeQuranJson(payload, { id: "SHAKIR" });
    assert.equal(result.id, "SHAKIR");
    assert.equal(result.ayahCount, 6236);
  });

  it("rejects wrong surah count, wrong ayah count, empty ayah, and reserved IDs", () => {
    assert.throws(() => normalizeQuranJson({ id: "BAD", surahs: itani.surahs.slice(0, 113) }), /114/);

    const badAyahs = itani.surahs.map((s, i) => (i === 0 ? s.slice(0, 6) : s));
    assert.throws(() => normalizeQuranJson({ id: "BAD", surahs: badAyahs }), /Surah 1/i);

    const emptyAyah = itani.surahs.map((s, si) =>
      si === 0 ? s.map((a, ai) => (ai === 0 ? "  " : a)) : s,
    );
    assert.throws(() => normalizeQuranJson({ id: "BAD", surahs: emptyAyah }), /empty/i);

    assert.throws(() => normalizeQuranJson({ id: "ARABIC", surahs: itani.surahs }), /ARABIC/);
    assert.throws(() => normalizeQuranJson({ id: "OFF", surahs: itani.surahs }), /OFF/);
  });
});

describe("custom translations in comparison builders", () => {
  it("includes custom Bible and Quran translations when provided", () => {
    const customBible: BibleText = { id: "ESV", books: bsb.books };
    const bibleMeta = [
      ...TRANSLATIONS,
      { id: "ESV", label: "ESV", note: "Custom ESV", source: "local" as const },
    ];
    const single = buildVerseComparison({
      bibles: { BSB: bsb, ESV: customBible },
      primaryId: "ESV",
      bookIndex: 0,
      chapter: 1,
      verse: 1,
      translations: bibleMeta,
    });
    assert.equal(single.length, 5);
    assert.equal(single[0].id, "ESV");
    assert.equal(single[0].isPrimary, true);

    const passage = buildPassageComparison({
      bibles: { BSB: bsb, ESV: customBible },
      primaryId: "ESV",
      bookIndex: 0,
      chapter: 1,
      verses: [1, 2],
      translations: bibleMeta,
    });
    assert.equal(passage.length, 5);
    assert.equal(passage[0].id, "ESV");

    const customQuran: QuranText = { id: "SAHIH", surahs: itani.surahs };
    const quranMeta = [
      ...QURAN_TRANSLATIONS,
      {
        id: "SAHIH",
        label: "Sahih International",
        shortLabel: "Sahih",
        note: "Custom Sahih",
        source: "server" as const,
      },
    ];
    const comparedQuran = buildQuranComparison({
      qurans: { ITANI: itani, SAHIH: customQuran },
      primaryId: "SAHIH",
      surah: 1,
      ayahs: [1, 2],
      translations: quranMeta,
    });
    assert.equal(comparedQuran.length, 3);
    assert.equal(comparedQuran[0].id, "SAHIH");
    assert.equal(comparedQuran[0].isPrimary, true);
  });
});
