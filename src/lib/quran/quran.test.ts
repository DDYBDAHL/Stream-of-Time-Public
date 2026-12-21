import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PARALLEL_BEAT_STORIES, QURAN_PARALLELS, quranParallel } from "../../data/quran.ts";
import { SURAHS, surahNumberFromKey } from "../../data/surahs.ts";
import { readPrefs } from "../prefs.ts";
import { parseRef } from "../refs.ts";
import { QURAN_TRANSLATIONS, searchQuran, type QuranArabicText, type QuranText } from "./load.ts";
import { buildQuranComparison } from "./compare.ts";
import {
  ayahsIn,
  formatQuranBadge,
  formatQuranRef,
  parseQuranRef,
  parseQuranSearchRef,
  quranRefCovers,
} from "./refs.ts";

const ITANI_PATH = fileURLToPath(new URL("../../../scripture/quran/itani.json", import.meta.url));
const PICKTHALL_PATH = fileURLToPath(new URL("../../../scripture/quran/pickthall.json", import.meta.url));
const ARABIC_PATH = fileURLToPath(new URL("../../../scripture/quran/arabic.json", import.meta.url));
const itani = JSON.parse(readFileSync(ITANI_PATH, "utf8")) as QuranText;
const pickthall = JSON.parse(readFileSync(PICKTHALL_PATH, "utf8")) as QuranText;
const arabic = JSON.parse(readFileSync(ARABIC_PATH, "utf8")) as QuranArabicText;

describe("Quran translation datasets", () => {
  it("registers ITANI and PICKTHALL in QURAN_TRANSLATIONS", () => {
    const itaniMeta = QURAN_TRANSLATIONS.find((item) => item.id === "ITANI");
    const pickthallMeta = QURAN_TRANSLATIONS.find((item) => item.id === "PICKTHALL");
    assert.ok(itaniMeta);
    assert.ok(pickthallMeta);
    assert.equal(itaniMeta.label, "Talal Itani (ClearQuran.com)");
    assert.equal(pickthallMeta.label, "Marmaduke Pickthall (1930)");
  });

  for (const [label, dataset, expectedId] of [
    ["Talal Itani (ClearQuran.com)", itani, "ITANI"],
    ["Marmaduke Pickthall (1930)", pickthall, "PICKTHALL"],
  ] as const) {
    it(`${label} matches 114 surahs and 6,236 clean ayahs`, () => {
      assert.equal(dataset.id, expectedId);
      assert.equal(dataset.surahs.length, 114);
      assert.equal(SURAHS.length, 114);

      let totalAyahs = 0;
      for (let si = 0; si < SURAHS.length; si++) {
        assert.equal(
          dataset.surahs[si].length,
          SURAHS[si].ayahs,
          `Surah ${SURAHS[si].number} (${SURAHS[si].name}) ayah count mismatch`,
        );
        for (let ai = 0; ai < dataset.surahs[si].length; ai++) {
          const text = dataset.surahs[si][ai];
          const ref = `${label} ${si + 1}:${ai + 1}`;
          assert.ok(text.length > 0, `Empty ayah at ${ref}`);
          assert.equal(text, text.trim(), `Untrimmed whitespace at ${ref}`);
          assert.equal(text.includes("  "), false, `Double space at ${ref}`);
          assert.equal(/ [,.;:!?)\]]/.test(text), false, `Space before punctuation at ${ref}`);
          assert.equal(/<[^>]+>/.test(text), false, `HTML tag left at ${ref}`);
          assert.equal(/&[#a-z0-9]+;/i.test(text), false, `HTML entity left at ${ref}`);
          totalAyahs += 1;
        }
      }
      assert.equal(totalAyahs, 6236);
    });
  }

  it("validates scripture/quran/arabic.json matches 114 surahs and 6,236 clean Uthmani ayahs", () => {
    assert.equal(arabic.id, "ARABIC");
    assert.equal(arabic.surahs.length, 114);

    let totalAyahs = 0;
    for (let si = 0; si < SURAHS.length; si++) {
      assert.equal(
        arabic.surahs[si].length,
        SURAHS[si].ayahs,
        `Arabic Surah ${SURAHS[si].number} ayah count mismatch`,
      );
      for (let ai = 0; ai < arabic.surahs[si].length; ai++) {
        const text = arabic.surahs[si][ai];
        const ref = `ARABIC ${si + 1}:${ai + 1}`;
        assert.ok(text.length > 0, `Empty ayah at ${ref}`);
        assert.equal(text, text.trim(), `Untrimmed whitespace at ${ref}`);
        assert.equal(text.includes("\ufeff"), false, `BOM leaked at ${ref}`);
        assert.equal(text.includes("  "), false, `Double space at ${ref}`);
        assert.equal(/<[^>]+>/.test(text), false, `HTML tag at ${ref}`);
        assert.equal(/&[#a-z0-9]+;/i.test(text), false, `HTML entity at ${ref}`);
        assert.match(text, /[\u0600-\u06FF]/, `Expected Arabic script at ${ref}`);
        totalAyahs += 1;
      }
    }
    assert.equal(totalAyahs, 6236);
    assert.ok(arabic.surahs[0][0].includes("بِس"));
    assert.ok(arabic.surahs[1][0].includes("الٓمٓ"));
  });

  it("passes ayah content spot-checks across both translations", () => {
    assert.ok(itani.surahs[0][0].includes("the Gracious, the Merciful"));
    assert.ok(pickthall.surahs[0][0].includes("the Beneficent, the Merciful"));
    assert.ok(itani.surahs[1][123].includes("tested Abraham"));
    assert.ok(pickthall.surahs[1][123].includes("tried Abraham"));
    assert.ok(itani.surahs[1][126].includes("raises the foundations of the House"));
    assert.ok(pickthall.surahs[1][126].includes("raising the foundations of the House"));
    assert.ok(itani.surahs[3][156].includes("nor did they crucify him"));
    assert.ok(pickthall.surahs[3][156].includes("nor crucified him"));
    assert.ok(itani.surahs[11][3].includes("Joseph"));
    assert.ok(pickthall.surahs[18][15].includes("Mary"));
    assert.ok(itani.surahs[113][5].includes("jinn and among people"));
    assert.ok(pickthall.surahs[113][5].includes("jinn and of mankind"));
  });

  it("supports searchQuran across Talal Itani and Marmaduke Pickthall", () => {
    const itaniHits = searchQuran(itani, "foundations of the House");
    assert.ok(itaniHits.some((hit) => hit.surah === 2 && hit.ayah === 127));

    const pickthallHits = searchQuran(pickthall, "leader for mankind");
    assert.ok(pickthallHits.some((hit) => hit.surah === 2 && hit.ayah === 124));
  });
});

describe("Quran citations and surah lookup", () => {
  it("resolves surah names with and without prefixes or punctuation", () => {
    assert.equal(surahNumberFromKey("Al-Baqarah"), 2);
    assert.equal(surahNumberFromKey("baqarah"), 2);
    assert.equal(surahNumberFromKey("Yusuf"), 12);
    assert.equal(surahNumberFromKey("Joseph"), 12);
    assert.equal(surahNumberFromKey("Joseph", { transliteratedOnly: true }), null);
    assert.equal(surahNumberFromKey("Maryam"), 19);
    assert.equal(surahNumberFromKey("An-Nisa’"), 4);
  });

  it("parses Surah:Ayah references and validates bounds", () => {
    assert.deepEqual(parseQuranRef("2:124–129"), { surah: 2, ayahStart: 124, ayahEnd: 129 });
    assert.deepEqual(parseQuranRef("14:35-41"), { surah: 14, ayahStart: 35, ayahEnd: 41 });
    assert.deepEqual(parseQuranRef("Surah 19:16"), { surah: 19, ayahStart: 16, ayahEnd: null });
    assert.deepEqual(parseQuranRef("71"), { surah: 71, ayahStart: null, ayahEnd: null });
    assert.equal(parseQuranRef("115:1"), null);
    assert.equal(parseQuranRef("2:290"), null);
    assert.equal(parseQuranRef("2:129-124"), null);
  });

  it("parses search bar Quran queries without colliding with years or Bible refs", () => {
    assert.deepEqual(parseQuranSearchRef("19:16"), { surah: 19, ayahStart: 16, ayahEnd: null });
    assert.deepEqual(parseQuranSearchRef("Surah 2:124-129"), { surah: 2, ayahStart: 124, ayahEnd: 129 });
    assert.deepEqual(parseQuranSearchRef("Quran 12:4"), { surah: 12, ayahStart: 4, ayahEnd: null });
    assert.deepEqual(parseQuranSearchRef("Al-Baqarah 124"), { surah: 2, ayahStart: 124, ayahEnd: null });
    assert.deepEqual(parseQuranSearchRef("Yusuf 4"), { surah: 12, ayahStart: 4, ayahEnd: null });
    assert.deepEqual(parseQuranSearchRef("Yunus 98"), { surah: 10, ayahStart: 98, ayahEnd: null });
    assert.equal(parseQuranSearchRef("1900"), null);
    assert.equal(parseQuranSearchRef("Gen 1:1"), null);
    assert.equal(parseQuranSearchRef("1 Sam 16:13"), null);
  });

  it("covers refs, formats badges, and expands ayah highlight ranges", () => {
    assert.equal(quranRefCovers("2:124–129", 2, 127), true);
    assert.equal(quranRefCovers("2:124–129", 2, 130), false);
    assert.equal(quranRefCovers("2:124–129", 2, null), true);

    assert.equal(formatQuranRef({ surah: 2, ayahStart: 124, ayahEnd: 129 }), "Surah 2:124–129");
    assert.deepEqual(formatQuranBadge("2:124–129"), { citation: "2:124–129", surahName: "Al-Baqarah" });
    assert.deepEqual(ayahsIn(["2:124–126", "2:126-127"], 2), [124, 125, 126, 127]);
  });
});

describe("Comparative Quranic parallels data", () => {
  const REQUIRED_FIGURES = [
    "adam",
    "noah",
    "abraham",
    "joseph",
    "moses",
    "david",
    "solomon",
    "jonah",
    "mary",
    "jesus",
  ];

  it("includes structured entries and valid parallel story beats for all 10 major figures", () => {
    assert.equal(PARALLEL_BEAT_STORIES.length, REQUIRED_FIGURES.length);

    for (const id of REQUIRED_FIGURES) {
      const entry = quranParallel(id);
      assert.ok(entry, `Missing comparative entry for ${id}`);
      assert.ok(entry.quranicName.length > 0);
      assert.ok(entry.arabicName && entry.arabicName.length > 0);
      assert.ok(entry.surahRefs.length > 0);
      assert.ok(entry.sharedTeachings.length > 0);
      assert.ok(entry.distinctions.length > 0);
      assert.ok(entry.beats && entry.beats.length >= 3, `${id} needs at least 3 parallel beats`);

      for (const beat of entry.beats) {
        assert.ok(beat.label.length > 0, `Empty beat label on ${id}`);
        assert.ok(beat.note.length > 0, `Empty beat note on ${id}`);
        assert.ok(parseRef(beat.bibleRef), `Invalid bibleRef ${beat.bibleRef} on ${id}`);
        assert.ok(parseQuranRef(beat.quranRef), `Invalid quranRef ${beat.quranRef} on ${id}`);
      }
    }

    for (const [id, entry] of Object.entries(QURAN_PARALLELS)) {
      assert.ok(entry.quranicName.length > 0, `${id} missing quranicName`);
      assert.ok(entry.surahRefs.length > 0, `${id} missing surahRefs`);
      assert.ok(entry.sharedTeachings.length >= 2, `${id} needs sharedTeachings`);
      assert.ok(entry.distinctions.length >= 2, `${id} needs distinctions`);
      for (const ref of entry.surahRefs) {
        assert.ok(parseQuranRef(ref), `Invalid surahRef ${ref} on ${id}`);
      }
    }
  });
});

describe("Quran preferences compatibility", () => {
  it("readPrefs preserves backwards compatibility and reads new Quran settings", () => {
    const originalWindow = (globalThis as { window?: unknown }).window;
    const legacy = JSON.stringify({
      translation: "WEB",
      bookIndex: 0,
      chapter: 1,
      verse: null,
      originIndex: -24,
      pxPerYear: 0.5,
      mode: "split",
      split: 58,
    });
    const updated = JSON.stringify({
      translation: "KJV",
      bookIndex: 0,
      chapter: 12,
      verse: 1,
      originIndex: 0,
      pxPerYear: 1,
      mode: "bible",
      split: 58,
      quranTranslation: "PICKTHALL",
      quranOpen: true,
      surah: 19,
      ayah: 16,
    });

    try {
      (globalThis as { window?: unknown }).window = {
        localStorage: {
          getItem: (key: string) => (key === "stream-of-time-v1" ? legacy : null),
        },
      };
      const legacyPrefs = readPrefs();
      assert.ok(legacyPrefs);
      assert.equal(legacyPrefs.quranTranslation, "ITANI");
      assert.equal(legacyPrefs.quranOpen, false);
      assert.equal(legacyPrefs.surah, 1);
      assert.equal(legacyPrefs.ayah, null);

      (globalThis as { window?: unknown }).window = {
        localStorage: {
          getItem: (key: string) => (key === "stream-of-time-v1" ? updated : null),
        },
      };
      const newPrefs = readPrefs();
      assert.ok(newPrefs);
      assert.equal(newPrefs.quranTranslation, "PICKTHALL");
      assert.equal(newPrefs.quranOpen, true);
      assert.equal(newPrefs.surah, 19);
      assert.equal(newPrefs.ayah, 16);
    } finally {
      if (originalWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = originalWindow;
      }
    }
  });

  it("compares multi-ayah Quran passages across Talal Itani and Marmaduke Pickthall", () => {
    const compared = buildQuranComparison({
      qurans: { ITANI: itani, PICKTHALL: pickthall },
      primaryId: "ITANI",
      surah: 2,
      ayahs: [257, 255, 256],
    });

    assert.equal(compared.length, 2);
    assert.equal(compared[0].id, "ITANI");
    assert.equal(compared[0].isPrimary, true);
    assert.equal(compared[1].id, "PICKTHALL");
    assert.equal(compared[1].isPrimary, false);
    assert.deepEqual(
      compared[0].ayahs.map((a) => a.ayah),
      [255, 256, 257],
    );
    assert.ok(compared[0].ayahs.every((a) => typeof a.text === "string" && a.tokens.every((t) => !t.changed)));
    assert.ok(compared[1].ayahs.some((a) => a.tokens.some((t) => t.changed)));
  });
});
