import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { BOOKS } from "./books.ts";
import {
  CHRONOLOGICAL_ERAS,
  CHRONOLOGICAL_PLAN,
  TOTAL_CHAPTERS,
  canonicalStepNumber,
  chronologicalStepByNumber,
  chronologicalStepFor,
  firstStepInEra,
  nextChronologicalChapter,
  sanitizeReadingOrder,
} from "./chronological-plan.ts";
import { readPrefs } from "../lib/prefs.ts";

describe("chronological Bible reading plan", () => {
  it("maps all 1,189 chapters across 66 books cleanly with zero duplicates or gaps", () => {
    assert.equal(TOTAL_CHAPTERS, 1189);
    assert.equal(CHRONOLOGICAL_PLAN.length, 1189);

    const eraIds = new Set(CHRONOLOGICAL_ERAS.map((era) => era.id));
    const seen = new Set<string>();

    for (let i = 0; i < CHRONOLOGICAL_PLAN.length; i += 1) {
      const step = CHRONOLOGICAL_PLAN[i];
      assert.equal(step.step, i + 1);
      assert.ok(eraIds.has(step.eraId), `Unknown era ${step.eraId} at step ${step.step}`);
      assert.ok(step.year !== 0, `Year 0 found at step ${step.step}`);
      const book = BOOKS[step.bookIndex];
      assert.ok(book, `Invalid bookIndex ${step.bookIndex}`);
      assert.ok(
        step.chapter >= 1 && step.chapter <= book.chapters,
        `Out of bounds chapter ${book.name} ${step.chapter}`,
      );
      const key = `${step.bookIndex}:${step.chapter}`;
      assert.equal(seen.has(key), false, `Duplicate chapter ${book.name} ${step.chapter}`);
      seen.add(key);
    }

    for (let bi = 0; bi < BOOKS.length; bi += 1) {
      for (let c = 1; c <= BOOKS[bi].chapters; c += 1) {
        assert.equal(
          seen.has(`${bi}:${c}`),
          true,
          `Missing chapter ${BOOKS[bi].name} ${c}`,
        );
      }
    }
  });

  it("places Job, Psalms, Prophets, and Epistles into historical sequence and handles bounds", () => {
    const afterGen11 = nextChronologicalChapter(0, 11, 1);
    assert.ok(afterGen11);
    assert.equal(BOOKS[afterGen11.bookIndex].id, "job");
    assert.equal(afterGen11.chapter, 1);
    assert.equal(afterGen11.eraId, "patriarchs");

    const afterJob42 = nextChronologicalChapter(17, 42, 1);
    assert.ok(afterJob42);
    assert.equal(BOOKS[afterJob42.bookIndex].id, "gen");
    assert.equal(afterJob42.chapter, 12);

    const ps90 = chronologicalStepFor(18, 90);
    assert.equal(ps90.eraId, "exodus");

    const ps51 = chronologicalStepFor(18, 51);
    const twoSam12 = chronologicalStepFor(9, 12);
    assert.ok(Math.abs(ps51.step - twoSam12.step) <= 5);

    const jonah1 = chronologicalStepFor(31, 1);
    assert.equal(jonah1.eraId, "divided-kingdom");

    const gal1 = chronologicalStepFor(47, 1);
    const acts14 = chronologicalStepFor(43, 14);
    const acts15 = chronologicalStepFor(43, 15);
    assert.ok(gal1.step > acts14.step && gal1.step < acts15.step);

    const firstStep = chronologicalStepByNumber(1);
    assert.equal(firstStep.bookIndex, 0);
    assert.equal(firstStep.chapter, 1);
    assert.equal(nextChronologicalChapter(firstStep.bookIndex, firstStep.chapter, -1), null);

    const lastStep = chronologicalStepByNumber(1189);
    assert.equal(BOOKS[lastStep.bookIndex].id, "rev");
    assert.equal(lastStep.chapter, 22);
    assert.equal(nextChronologicalChapter(lastStep.bookIndex, lastStep.chapter, 1), null);

    assert.equal(canonicalStepNumber(0, 1), 1);
    assert.equal(canonicalStepNumber(65, 22), 1189);
    const exFirst = firstStepInEra("exile");
    assert.ok(exFirst);
    assert.equal(exFirst.eraId, "exile");
  });

  it("sanitizes readingOrder and backwards-compatibly reads Phase 3 prefs", (t) => {
    assert.equal(sanitizeReadingOrder("chronological"), "chronological");
    assert.equal(sanitizeReadingOrder("invalid"), "canonical");

    const prevWindow = (globalThis as { window?: unknown }).window;
    const store = new Map<string, string>();
    (globalThis as { window?: unknown }).window = {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
      },
    };
    t.after(() => {
      if (prevWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = prevWindow;
      }
    });

    store.set(
      "stream-of-time-v1",
      JSON.stringify({
        translation: "WEB",
        bookIndex: 0,
        chapter: 1,
        verse: null,
        originIndex: -24,
        pxPerYear: 0.5,
        mode: "split",
        split: 58,
      }),
    );
    const legacy = readPrefs();
    assert.ok(legacy);
    assert.equal(legacy.readingOrder, "canonical");
    assert.equal(legacy.quranArabic, false);

    store.set(
      "stream-of-time-v1",
      JSON.stringify({
        translation: "KJV",
        bookIndex: 17,
        chapter: 1,
        verse: null,
        originIndex: -24,
        pxPerYear: 0.5,
        mode: "split",
        split: 58,
        readingOrder: "chronological",
        quranArabic: true,
      }),
    );
    const modern = readPrefs();
    assert.ok(modern);
    assert.equal(modern.readingOrder, "chronological");
    assert.equal(modern.quranArabic, true);
  });
});
