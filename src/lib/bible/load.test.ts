import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { BOOKS } from "../../data/books.ts";
import { readPrefs } from "../prefs.ts";
import { searchBible, TRANSLATIONS, type BibleText } from "./load.ts";

const BSB_PATH = fileURLToPath(new URL("../../../scripture/bibles/bsb.json", import.meta.url));
const WEB_PATH = fileURLToPath(new URL("../../../scripture/bibles/web.json", import.meta.url));
const ASV_PATH = fileURLToPath(new URL("../../../scripture/bibles/asv.json", import.meta.url));
const KJV_PATH = fileURLToPath(new URL("../../../scripture/bibles/kjv.json", import.meta.url));

const bsb = JSON.parse(readFileSync(BSB_PATH, "utf8")) as BibleText;
const web = JSON.parse(readFileSync(WEB_PATH, "utf8")) as BibleText;
const asv = JSON.parse(readFileSync(ASV_PATH, "utf8")) as BibleText;
const kjv = JSON.parse(readFileSync(KJV_PATH, "utf8")) as BibleText;

describe("Public-domain Bible integrations", () => {
  it("registers only BSB, WEB, ASV, and KJV in TRANSLATIONS with labels and notes", () => {
    assert.deepEqual(
      TRANSLATIONS.map((item) => item.id),
      ["BSB", "WEB", "ASV", "KJV"],
    );
    for (const entry of TRANSLATIONS) {
      assert.equal(entry.label, entry.id);
      assert.ok(entry.note.length > 0);
    }
  });

  for (const [id, bible] of [
    ["BSB", bsb],
    ["WEB", web],
    ["ASV", asv],
    ["KJV", kjv],
  ] as const) {
    it(`${id} matches BibleText schema, 66 books, and 1,189 chapters with clean text`, () => {
      assert.equal(bible.id, id);
      assert.equal(bible.books.length, 66);

      let totalChapters = 0;
      let totalVerses = 0;
      for (let bi = 0; bi < BOOKS.length; bi += 1) {
        assert.equal(
          bible.books[bi].length,
          BOOKS[bi].chapters,
          `${id} book ${BOOKS[bi].name} chapter count mismatch`,
        );
        totalChapters += bible.books[bi].length;
        for (let ci = 0; ci < bible.books[bi].length; ci += 1) {
          const verses = bible.books[bi][ci];
          assert.ok(verses.length > 0, `${id} empty chapter ${BOOKS[bi].name} ${ci + 1}`);
          for (let vi = 0; vi < verses.length; vi += 1) {
            const text = verses[vi];
            if (text === null) continue;
            assert.equal(typeof text, "string");
            assert.ok(text.trim().length > 0, `${id} empty verse ${BOOKS[bi].name} ${ci + 1}:${vi + 1}`);
            totalVerses += 1;
          }
        }
      }
      assert.equal(totalChapters, 1189);
      assert.ok(totalVerses > 31000, `${id} expected > 31,000 verses, got ${totalVerses}`);
    });
  }

  it("supports searchBible across BSB, WEB, ASV, and KJV", () => {
    for (const bible of [bsb, web, asv, kjv]) {
      const hits = searchBible(bible, "In the beginning");
      assert.ok(
        hits.some((hit) => hit.bookIndex === 0 && hit.chapter === 1 && hit.verse === 1),
        `${bible.id} missing Genesis 1:1 search hit`,
      );
    }
  });

  it("readPrefs accepts built-in and valid custom translation IDs and rejects malformed IDs", () => {
    const originalWindow = (globalThis as { window?: unknown }).window;
    const makePrefs = (translation: string) =>
      JSON.stringify({
        translation,
        bookIndex: 0,
        chapter: 1,
        verse: 1,
        originIndex: -24,
        pxPerYear: 0.5,
        mode: "split",
        split: 58,
      });

    try {
      for (const id of ["BSB", "WEB", "ASV", "KJV", "ESV", "NLT"]) {
        (globalThis as { window?: unknown }).window = {
          localStorage: {
            getItem: (key: string) => (key === "stream-of-time-v1" ? makePrefs(id) : null),
          },
        };
        const prefs = readPrefs();
        assert.ok(prefs);
        assert.equal(prefs.translation, id);
      }

      for (const invalidId of ["../etc", "bad id", "", "lowercase"]) {
        (globalThis as { window?: unknown }).window = {
          localStorage: {
            getItem: (key: string) => (key === "stream-of-time-v1" ? makePrefs(invalidId) : null),
          },
        };
        assert.equal(readPrefs(), null);
      }
    } finally {
      if (originalWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = originalWindow;
      }
    }
  });
});
