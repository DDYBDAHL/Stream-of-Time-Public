import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readPrefs } from "./prefs.ts";
import {
  DEFAULT_READER_PREFS,
  isDefaultReaderPrefs,
  readerTypographyClasses,
  sanitizeReaderPrefs,
} from "./reader-prefs.ts";

describe("reader typography prefs and persistence backwards compatibility", () => {
  it("sanitizes missing or malformed reader prefs back to safe defaults", () => {
    assert.deepEqual(sanitizeReaderPrefs(undefined), DEFAULT_READER_PREFS);
    assert.deepEqual(sanitizeReaderPrefs(null), DEFAULT_READER_PREFS);
    assert.deepEqual(sanitizeReaderPrefs(["lg"]), DEFAULT_READER_PREFS);
    assert.deepEqual(
      sanitizeReaderPrefs({
        fontSize: "huge",
        lineHeight: "relaxed",
        fontFamily: "mono",
        layout: "paragraph",
      }),
      {
        fontSize: "md",
        lineHeight: "relaxed",
        fontFamily: "serif",
        layout: "paragraph",
      },
    );
  });

  it("tracks default detection and resolves Tailwind typography classes", () => {
    assert.equal(isDefaultReaderPrefs({ ...DEFAULT_READER_PREFS }), true);
    assert.equal(
      isDefaultReaderPrefs({ ...DEFAULT_READER_PREFS, fontFamily: "sans" }),
      false,
    );

    const cls = readerTypographyClasses({
      fontSize: "xl",
      lineHeight: "compact",
      fontFamily: "sans",
      layout: "paragraph",
    });
    assert.equal(cls.fontClass, "font-sans");
    assert.match(cls.sizeClass, /text-xl/);
    assert.equal(cls.leadingClass, "leading-snug");
    assert.equal(cls.listSpacingClass, "space-y-1.5");
  });

  it("reads legacy prefs without reader fields and rejects duplicate compare translation", (t) => {
    const prevWindow = globalThis.window;
    const store = new Map<string, string>();
    globalThis.window = {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, val: string) => {
          store.set(key, val);
        },
        removeItem: (key: string) => {
          store.delete(key);
        },
      },
    } as unknown as Window & typeof globalThis;

    t.after(() => {
      if (prevWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        globalThis.window = prevWindow;
      }
    });

    store.set(
      "stream-of-time-v1",
      JSON.stringify({
        translation: "WEB",
        bookIndex: 0,
        chapter: 1,
        verse: 1,
        originIndex: 5,
        pxPerYear: 0.25,
        mode: "split",
        split: 58,
      }),
    );

    const legacy = readPrefs();
    assert.ok(legacy);
    assert.deepEqual(legacy.reader, DEFAULT_READER_PREFS);
    assert.equal(legacy.compareBibleTranslation, null);

    store.set(
      "stream-of-time-v1",
      JSON.stringify({
        translation: "ASV",
        bookIndex: 1,
        chapter: 3,
        verse: null,
        originIndex: 5,
        pxPerYear: 0.25,
        mode: "bible",
        split: 58,
        reader: { fontSize: "lg", lineHeight: "relaxed", fontFamily: "sans", layout: "paragraph" },
        compareBibleTranslation: "ASV",
      }),
    );

    const duplicateCompare = readPrefs();
    assert.ok(duplicateCompare);
    assert.deepEqual(duplicateCompare.reader, {
      fontSize: "lg",
      lineHeight: "relaxed",
      fontFamily: "sans",
      layout: "paragraph",
    });
    assert.equal(duplicateCompare.compareBibleTranslation, null);

    store.set(
      "stream-of-time-v1",
      JSON.stringify({
        translation: "ASV",
        bookIndex: 1,
        chapter: 3,
        verse: null,
        originIndex: 5,
        pxPerYear: 0.25,
        mode: "bible",
        split: 58,
        compareBibleTranslation: "KJV",
      }),
    );

    const validCompare = readPrefs();
    assert.ok(validCompare);
    assert.equal(validCompare.compareBibleTranslation, "KJV");
  });
});
