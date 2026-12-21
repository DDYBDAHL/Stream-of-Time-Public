import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildPassageComparison, buildVerseComparison, diffAgainstBase } from "./compare.ts";
import { TRANSLATIONS, type BibleText, type TranslationId } from "./load.ts";

describe("bible comparison and word diff", () => {
  it("handles null inputs and exact matches in diffAgainstBase", () => {
    assert.deepEqual(diffAgainstBase("In the beginning", null), []);
    assert.deepEqual(diffAgainstBase(null, "In the beginning"), [
      { text: "In the beginning", changed: false },
    ]);

    const same = diffAgainstBase("In the beginning God created", "In the beginning God created");
    assert.ok(same.length > 0);
    assert.ok(same.every((tok) => !tok.changed));
  });

  it("highlights changed words while preserving shared vocabulary and punctuation", () => {
    const tokens = diffAgainstBase(
      "In the beginning God created the heavens and the earth.",
      "In the beginning God made heaven and earth!",
    );
    const changedWords = tokens.filter((t) => t.changed).map((t) => t.text);
    const unchangedWords = tokens
      .filter((t) => !t.changed && /\S/.test(t.text))
      .map((t) => t.text);

    assert.ok(changedWords.includes("made"));
    assert.ok(changedWords.includes("heaven"));
    assert.ok(unchangedWords.includes("beginning"));
    assert.ok(unchangedWords.includes("God"));
    assert.equal(tokens.map((t) => t.text).join(""), "In the beginning God made heaven and earth!");
  });

  it("falls back cleanly on passages longer than the DP cap", () => {
    const baseWords = Array.from({ length: 260 }, (_, i) => `word${i}`).join(" ");
    const targetWords = `${Array.from({ length: 259 }, (_, i) => `word${i}`).join(" ")} altered`;
    const tokens = diffAgainstBase(baseWords, targetWords);
    assert.ok(tokens.some((t) => t.changed && t.text === "altered"));
    assert.ok(tokens.some((t) => !t.changed && t.text === "word0"));
  });

  it("compares all 4 bundled Bible translations and omits unavailable translations cleanly", () => {
    const bibles = {} as Partial<Record<TranslationId, BibleText>>;
    for (const meta of TRANSLATIONS) {
      const url = new URL(`../../../scripture/bibles/${meta.id.toLowerCase()}.json`, import.meta.url);
      bibles[meta.id] = JSON.parse(readFileSync(url, "utf8")) as BibleText;
    }

    const gen1 = buildVerseComparison({
      bibles,
      primaryId: "KJV",
      bookIndex: 0,
      chapter: 1,
      verse: 1,
    });

    assert.equal(gen1.length, 4);
    assert.equal(gen1[0].id, "KJV");
    assert.equal(gen1[0].isPrimary, true);
    assert.ok(gen1[0].tokens.every((t) => !t.changed));
    for (const entry of gen1) {
      assert.equal(typeof entry.text, "string");
      assert.ok((entry.text ?? "").length > 10);
    }

    const partial = buildVerseComparison({
      bibles: { WEB: bibles.WEB },
      primaryId: "WEB",
      bookIndex: 0,
      chapter: 1,
      verse: 1,
    });
    const kjvEntry = partial.find((entry) => entry.id === "KJV");
    assert.ok(kjvEntry);
    assert.equal(kjvEntry.text, null);
    assert.deepEqual(kjvEntry.tokens, []);
  });

  it("compares multi-verse passages across all 4 translations with per-verse diffs", () => {
    const bibles = {} as Partial<Record<TranslationId, BibleText>>;
    for (const meta of TRANSLATIONS) {
      const url = new URL(`../../../scripture/bibles/${meta.id.toLowerCase()}.json`, import.meta.url);
      bibles[meta.id] = JSON.parse(readFileSync(url, "utf8")) as BibleText;
    }

    const passage = buildPassageComparison({
      bibles,
      primaryId: "WEB",
      bookIndex: 0,
      chapter: 1,
      verses: [4, 7, 5, 6],
    });

    assert.equal(passage.length, 4);
    assert.equal(passage[0].id, "WEB");
    assert.equal(passage[0].isPrimary, true);
    for (const entry of passage) {
      assert.deepEqual(
        entry.verses.map((v) => v.verse),
        [4, 5, 6, 7],
      );
      for (const verseEntry of entry.verses) {
        assert.equal(typeof verseEntry.text, "string");
        if (entry.isPrimary) {
          assert.ok(verseEntry.tokens.every((tok) => !tok.changed));
        }
      }
    }
  });
});
