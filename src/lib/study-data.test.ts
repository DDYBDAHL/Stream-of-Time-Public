import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { exportStudyNotes } from "./chart-notes.ts";
import {
  MAX_BIBLE_VERSE,
  MAX_STUDY_BOOKMARKS,
  MAX_STUDY_HIGHLIGHTS,
  MAX_STUDY_NOTES,
  MAX_STUDY_NOTE_LENGTH,
  MAX_STUDY_TOMBSTONES,
  bibleVerseKey,
  countStudyItems,
  createEmptyStudyData,
  createFreeformNoteKey,
  deriveNoteTitle,
  exportStudyJson,
  exportStudyMarkdown,
  formatStudyNoteReference,
  formatStudyTargetTitle,
  freeformNoteKey,
  getStudyNotePreview,
  getStudyNoteTitle,
  isFreeformNoteKey,
  mergeStudyData,
  parseStudyData,
  parseStudyKey,
  quranAyahKey,
  recordKey,
  sanitizeStudyNoteReference,
} from "./study-data.ts";

describe("offline study keys, parsing, merging, and export", () => {
  it("builds and validates Bible, Quran, and record study keys within dataset bounds", () => {
    const bKey = bibleVerseKey(0, 1, 1);
    assert.equal(bKey, "bible:0:1:1");
    const bTarget = parseStudyKey(bKey);
    assert.deepEqual(bTarget, { kind: "bible", key: "bible:0:1:1", bookIndex: 0, chapter: 1, verse: 1 });
    assert.equal(formatStudyTargetTitle(bTarget!), "Genesis 1:1");

    const qKey = quranAyahKey(2, 255);
    assert.equal(qKey, "quran:2:255");
    const qTarget = parseStudyKey(qKey);
    assert.deepEqual(qTarget, { kind: "quran", key: "quran:2:255", surah: 2, ayah: 255 });
    assert.match(formatStudyTargetTitle(qTarget!), /^Surah .* 2:255$/);

    const rKey = recordKey("abraham");
    assert.equal(rKey, "record:abraham");
    const rTarget = parseStudyKey(rKey);
    assert.deepEqual(rTarget, { kind: "record", key: "record:abraham", recordId: "abraham" });
    assert.equal(formatStudyTargetTitle(rTarget!), "Abraham");

    assert.equal(parseStudyKey(""), null);
    assert.equal(parseStudyKey("bible:999:1:1"), null);
    assert.equal(parseStudyKey("bible:0:999:1"), null);
    assert.equal(parseStudyKey("bible:0:1:0"), null);
    assert.equal(parseStudyKey("quran:0:1"), null);
    assert.equal(parseStudyKey("quran:115:1"), null);
    assert.equal(parseStudyKey("quran:1:99"), null);
    assert.equal(parseStudyKey("record:unknown-record-id"), null);
    assert.equal(parseStudyKey("other:1:2"), null);
  });

  it("builds and validates freeform note keys and rejects them outside note buckets", () => {
    const fKey = freeformNoteKey("my-note_1");
    assert.equal(fKey, "note:my-note_1");
    assert.equal(isFreeformNoteKey(fKey), true);
    assert.deepEqual(parseStudyKey(fKey), {
      kind: "note",
      key: "note:my-note_1",
      noteId: "my-note_1",
    });

    const generated = createFreeformNoteKey();
    assert.equal(isFreeformNoteKey(generated), true);
    assert.ok(parseStudyKey(generated)?.noteId);

    assert.equal(parseStudyKey("note:"), null);
    assert.equal(parseStudyKey("note:bad space"), null);
    assert.equal(parseStudyKey(`note:${"a".repeat(65)}`), null);
    assert.equal(isFreeformNoteKey(bibleVerseKey(0, 1, 1)), false);

    const parsed = parseStudyData({
      version: 1,
      highlights: {
        [fKey]: { key: fKey, color: "amber", updatedAt: 100 },
      },
      bookmarks: {
        [fKey]: { key: fKey, createdAt: 100 },
      },
      notes: {
        [fKey]: { key: fKey, text: "Freeform body", updatedAt: 200 },
      },
      deleted: {
        highlights: { [fKey]: 300 },
        bookmarks: { [fKey]: 300 },
        notes: { "note:deleted-1": 300 },
      },
    });

    assert.ok(parsed);
    assert.deepEqual(parsed.highlights, {});
    assert.deepEqual(parsed.bookmarks, {});
    assert.equal(parsed.notes[fKey]?.text, "Freeform body");
    assert.equal(parsed.deleted?.highlights, undefined);
    assert.equal(parsed.deleted?.bookmarks, undefined);
    assert.equal(parsed.deleted?.notes?.["note:deleted-1"], 300);
  });

  it("derives freeform note titles and previews cleanly", () => {
    assert.equal(deriveNoteTitle("# Covenant overview\n\nStarts with Abraham."), "Covenant overview");
    assert.equal(deriveNoteTitle("\n  - Key point\nSecond line"), "Key point");
    assert.equal(deriveNoteTitle("   \n  "), "Untitled note");

    const longLine = "A".repeat(95);
    const derivedLong = deriveNoteTitle(longLine);
    assert.equal(derivedLong.length, 80);
    assert.ok(derivedLong.endsWith("…"));

    const titled = {
      key: freeformNoteKey("titled"),
      title: "Explicit Title",
      text: "First line\nSecond line",
      updatedAt: 100,
    };
    assert.equal(getStudyNoteTitle(titled), "Explicit Title");
    assert.equal(getStudyNotePreview(titled), "First line\nSecond line");

    const untitled = {
      key: freeformNoteKey("untitled"),
      text: "# Heading line\nBody details here",
      updatedAt: 100,
    };
    assert.equal(getStudyNoteTitle(untitled), "Heading line");
    assert.equal(getStudyNotePreview(untitled), "Body details here");

    const singleLine = {
      key: freeformNoteKey("single"),
      text: "Single line note",
      updatedAt: 100,
    };
    assert.equal(getStudyNoteTitle(singleLine), "Single line note");
    assert.equal(getStudyNotePreview(singleLine), "");

    const anchorNote = {
      key: bibleVerseKey(0, 1, 1),
      text: "In the beginning",
      updatedAt: 100,
    };
    assert.equal(getStudyNoteTitle(anchorNote), "Genesis 1:1");
    assert.equal(getStudyNotePreview(anchorNote), "In the beginning");
  });

  it("sanitizes and formats optional note references and drops malformed refs safely", () => {
    const bibleChapter = sanitizeStudyNoteReference({ kind: "bible", bookIndex: 44, chapter: 8 });
    assert.deepEqual(bibleChapter, { kind: "bible", bookIndex: 44, chapter: 8 });
    assert.equal(formatStudyNoteReference(bibleChapter!), "Romans 8");

    const bibleRange = sanitizeStudyNoteReference({
      kind: "bible",
      bookIndex: 42,
      chapter: 3,
      verse: 16,
      verseEnd: 18,
    });
    assert.deepEqual(bibleRange, {
      kind: "bible",
      bookIndex: 42,
      chapter: 3,
      verse: 16,
      verseEnd: 18,
    });
    assert.equal(formatStudyNoteReference(bibleRange!), "John 3:16–18");

    const quranSurah = sanitizeStudyNoteReference({ kind: "quran", surah: 12 });
    assert.deepEqual(quranSurah, { kind: "quran", surah: 12 });
    assert.match(formatStudyNoteReference(quranSurah!), /^Surah .* \(12\)$/);

    const quranRange = sanitizeStudyNoteReference({ kind: "quran", surah: 2, ayah: 124, ayahEnd: 129 });
    assert.deepEqual(quranRange, { kind: "quran", surah: 2, ayah: 124, ayahEnd: 129 });
    assert.match(formatStudyNoteReference(quranRange!), /^Surah .* 2:124–129$/);

    const recRef = sanitizeStudyNoteReference({ kind: "record", recordId: "abraham" });
    assert.deepEqual(recRef, { kind: "record", recordId: "abraham" });
    assert.equal(formatStudyNoteReference(recRef!), "Abraham");

    const yearLabeled = sanitizeStudyNoteReference({ kind: "year", year: -586, label: "Exile" });
    assert.deepEqual(yearLabeled, { kind: "year", year: -586, label: "Exile" });
    assert.equal(formatStudyNoteReference(yearLabeled!), "Exile (586 BC)");

    const yearPlain = sanitizeStudyNoteReference({ kind: "year", year: 33 });
    assert.deepEqual(yearPlain, { kind: "year", year: 33 });
    assert.equal(formatStudyNoteReference(yearPlain!), "AD 33");

    assert.equal(sanitizeStudyNoteReference({ kind: "record", recordId: "nope" }), undefined);
    assert.equal(sanitizeStudyNoteReference({ kind: "year", year: 2500 }), undefined);
    assert.equal(sanitizeStudyNoteReference({ kind: "bible", bookIndex: 99, chapter: 1 }), undefined);

    const noteWithBadRef = parseStudyData({
      version: 1,
      highlights: {},
      bookmarks: {},
      notes: {
        [freeformNoteKey("bad-ref")]: {
          key: freeformNoteKey("bad-ref"),
          title: "Kept Note",
          text: "",
          updatedAt: 500,
          ref: { kind: "record", recordId: "missing" },
        },
        [freeformNoteKey("blank")]: {
          key: freeformNoteKey("blank"),
          title: "   ",
          text: "   ",
          updatedAt: 500,
        },
      },
    });
    assert.ok(noteWithBadRef);
    assert.equal(noteWithBadRef.notes[freeformNoteKey("bad-ref")]?.title, "Kept Note");
    assert.equal(noteWithBadRef.notes[freeformNoteKey("bad-ref")]?.ref, undefined);
    assert.equal(noteWithBadRef.notes[freeformNoteKey("blank")], undefined);
  });

  it("sanitizes imported payloads and counts unique study items", () => {
    assert.equal(parseStudyData("not json{"), null);
    assert.equal(parseStudyData({ version: 2 }), null);

    const bKey = bibleVerseKey(0, 1, 1);
    const rKey = recordKey("abraham");
    const parsed = parseStudyData(
      JSON.stringify({
        version: 1,
        highlights: {
          [bKey]: { key: bKey, color: "amber", updatedAt: 100 },
          "bible:0:1:2": { key: "bible:0:1:2", color: "purple", updatedAt: 100 },
        },
        bookmarks: {
          [bKey]: { key: bKey, createdAt: 150 },
          "record:bogus": { key: "record:bogus", createdAt: 50 },
        },
        notes: {
          [rKey]: { key: rKey, text: "Called from Ur", updatedAt: 200 },
          [bKey]: { key: bKey, text: "   ", updatedAt: 200 },
        },
      }),
    );

    assert.ok(parsed);
    assert.equal(Object.keys(parsed.highlights).length, 1);
    assert.equal(parsed.highlights[bKey].color, "amber");
    assert.equal(Object.keys(parsed.bookmarks).length, 1);
    assert.equal(Object.keys(parsed.notes).length, 1);
    assert.equal(parsed.notes[rKey].text, "Called from Ur");
    assert.equal(countStudyItems(parsed), 2);
  });

  it("merges incoming study data by newest timestamp and exports JSON/Markdown", () => {
    const bKey = bibleVerseKey(0, 1, 1);
    const qKey = quranAyahKey(1, 1);
    const rKey = recordKey("david");

    const current = createEmptyStudyData();
    current.highlights[bKey] = { key: bKey, color: "amber", updatedAt: 500 };
    current.notes[rKey] = { key: rKey, text: "Older local note", updatedAt: 100 };

    const incoming = createEmptyStudyData();
    incoming.highlights[bKey] = { key: bKey, color: "rose", updatedAt: 200 };
    incoming.bookmarks[qKey] = { key: qKey, createdAt: 300 };
    incoming.notes[rKey] = { key: rKey, text: "Newer remote note", updatedAt: 900 };

    const merged = mergeStudyData(current, incoming);
    assert.equal(merged.highlights[bKey].color, "amber");
    assert.equal(merged.bookmarks[qKey].createdAt, 300);
    assert.equal(merged.notes[rKey].text, "Newer remote note");
    assert.equal(countStudyItems(merged), 3);

    const json = exportStudyJson(merged);
    assert.deepEqual(parseStudyData(json), merged);

    const md = exportStudyMarkdown(merged);
    assert.match(md, /^# Stream of Time — Study Notes/);
    assert.match(md, /## Bookmarks/);
    assert.match(md, /## Margin Notes/);
    assert.match(md, /Newer remote note/);
    assert.match(md, /## Highlights/);
    assert.match(md, /Genesis 1:1.*Amber/);

    const emptyMd = exportStudyMarkdown(createEmptyStudyData());
    assert.match(emptyMd, /No bookmarks, notes, or highlights saved yet/);
  });

  it("merges freeform notes, honors tombstones, and exports freeform and margin notes cleanly", () => {
    const f1 = freeformNoteKey("study-1");
    const f2 = freeformNoteKey("study-2");
    const f3 = freeformNoteKey("study-3");
    const bKey = bibleVerseKey(0, 1, 1);

    const local = createEmptyStudyData();
    local.notes[f1] = {
      key: f1,
      title: "Old title",
      text: "Draft 1",
      createdAt: 100,
      updatedAt: 200,
    };
    local.notes[f2] = {
      key: f2,
      text: "First line becomes heading\nDetail line",
      createdAt: 150,
      updatedAt: 400,
    };

    const incoming = createEmptyStudyData();
    incoming.notes[f1] = {
      key: f1,
      title: "Updated title",
      text: "Updated body",
      createdAt: 100,
      updatedAt: 500,
      ref: { kind: "bible", bookIndex: 0, chapter: 1, verse: 1 },
    };
    incoming.notes[f3] = {
      key: f3,
      title: "Title only note",
      text: "",
      createdAt: 300,
      updatedAt: 300,
    };
    incoming.notes[bKey] = {
      key: bKey,
      text: "Creation margin note",
      updatedAt: 250,
    };
    incoming.deleted = { notes: { [f2]: 600 } };

    const merged = mergeStudyData(local, incoming);
    assert.equal(merged.notes[f1]?.title, "Updated title");
    assert.deepEqual(merged.notes[f1]?.ref, { kind: "bible", bookIndex: 0, chapter: 1, verse: 1 });
    assert.equal(merged.notes[f2], undefined);
    assert.equal(merged.notes[f3]?.title, "Title only note");
    assert.equal(merged.deleted?.notes?.[f2], 600);

    const roundTripped = parseStudyData(exportStudyJson(merged));
    assert.deepEqual(roundTripped, merged);

    // Also include an unreferenced untitled freeform note in markdown export
    merged.notes[f2] = {
      key: f2,
      text: "Unlinked thought\nMore context",
      createdAt: 700,
      updatedAt: 700,
    };
    delete merged.deleted;

    const md = exportStudyMarkdown(merged);
    assert.match(md, /## Notes/);
    assert.match(md, /### Unlinked thought\n\nUnlinked thought\nMore context/);
    assert.match(md, /### Updated title\n\n_Reference: Genesis 1:1_\n\nUpdated body/);
    assert.match(md, /### Title only note/);
    assert.match(md, /## Margin Notes\n\n### Genesis 1:1\n\nCreation margin note/);
  });

  it("propagates deletions via tombstones and allows newer edits to resurrect", () => {
    const bKey = bibleVerseKey(0, 1, 1);
    const qKey = quranAyahKey(2, 255);
    const rKey = recordKey("david");

    const local = createEmptyStudyData();
    local.highlights[bKey] = { key: bKey, color: "amber", updatedAt: 100 };
    local.notes[rKey] = { key: rKey, text: "Recreated note", updatedAt: 500 };
    local.deleted = {
      bookmarks: { [qKey]: 400 },
    };

    const remote = createEmptyStudyData();
    remote.bookmarks[qKey] = { key: qKey, createdAt: 200 };
    remote.deleted = {
      highlights: { [bKey]: 300 },
      notes: { [rKey]: 250 },
    };

    const merged = mergeStudyData(local, remote);
    assert.equal(merged.highlights[bKey], undefined);
    assert.equal(merged.bookmarks[qKey], undefined);
    assert.equal(merged.notes[rKey]?.text, "Recreated note");
    assert.equal(merged.deleted?.highlights?.[bKey], 300);
    assert.equal(merged.deleted?.bookmarks?.[qKey], 400);
    assert.equal(merged.deleted?.notes?.[rKey], undefined);

    const roundTripped = parseStudyData(exportStudyJson(merged));
    assert.deepEqual(roundTripped, merged);
  });

  it("packages dated JSON and Markdown note exports via exportStudyNotes", () => {
    const data = createEmptyStudyData();
    const rKey = recordKey("abraham");
    data.notes[rKey] = { key: rKey, text: "Journey from Ur to Haran", updatedAt: 1000 };
    const fixedDate = new Date("2026-12-14T12:00:00Z");

    const jsonExport = exportStudyNotes(data, "json", fixedDate);
    assert.equal(jsonExport.filename, "stream-of-time-study-2026-12-14.json");
    assert.equal(jsonExport.mime, "application/json");
    assert.deepEqual(parseStudyData(jsonExport.content), data);

    const mdExport = exportStudyNotes(data, "markdown", fixedDate);
    assert.equal(mdExport.filename, "stream-of-time-notes-2026-12-14.md");
    assert.equal(mdExport.mime, "text/markdown;charset=utf-8");
    assert.match(mdExport.content, /### Abraham \(1996 BC – 1821 BC\)/);
    assert.match(mdExport.content, /Journey from Ur to Haran/);
  });

  it("enforces Bible verse upper bounds, note length limits, and study bucket caps", () => {
    assert.equal(parseStudyKey(`bible:0:1:${MAX_BIBLE_VERSE + 1}`), null);
    assert.equal(
      sanitizeStudyNoteReference({
        kind: "bible",
        bookIndex: 0,
        chapter: 1,
        verse: MAX_BIBLE_VERSE + 1,
      }),
      undefined,
    );

    const fKey = freeformNoteKey("long-note");
    const highlights: Record<string, { key: string; color: "amber"; updatedAt: number }> = {};
    for (let i = 1; i <= MAX_STUDY_HIGHLIGHTS + 25; i += 1) {
      const book = Math.floor((i - 1) / 200);
      const verse = ((i - 1) % 200) + 1;
      const k = bibleVerseKey(book, 1, verse);
      highlights[k] = { key: k, color: "amber", updatedAt: i };
    }
    const bookmarks: Record<string, { key: string; createdAt: number }> = {};
    for (let i = 1; i <= MAX_STUDY_BOOKMARKS + 25; i += 1) {
      const book = Math.floor((i - 1) / 200);
      const verse = ((i - 1) % 200) + 1;
      const k = bibleVerseKey(book, 1, verse);
      bookmarks[k] = { key: k, createdAt: i };
    }
    const notes: Record<string, { key: string; text: string; updatedAt: number }> = {
      [fKey]: { key: fKey, text: "x".repeat(MAX_STUDY_NOTE_LENGTH + 500), updatedAt: 999 },
    };
    for (let i = 1; i <= MAX_STUDY_NOTES + 10; i += 1) {
      const nk = freeformNoteKey(`n-${i}`);
      notes[nk] = { key: nk, text: `Note ${i}`, updatedAt: i };
    }
    const deletedNotes: Record<string, number> = {};
    for (let i = 1; i <= MAX_STUDY_TOMBSTONES + 25; i += 1) {
      deletedNotes[freeformNoteKey(`del-${i}`)] = i;
    }

    const parsed = parseStudyData({
      version: 1,
      highlights,
      bookmarks,
      notes,
      deleted: { notes: deletedNotes },
    });
    assert.ok(parsed);
    assert.equal(Object.keys(parsed.highlights).length, MAX_STUDY_HIGHLIGHTS);
    assert.equal(Object.keys(parsed.bookmarks).length, MAX_STUDY_BOOKMARKS);
    assert.equal(Object.keys(parsed.notes).length, MAX_STUDY_NOTES);
    assert.equal(parsed.notes[fKey]?.text.length, MAX_STUDY_NOTE_LENGTH);
    assert.equal(Object.keys(parsed.deleted?.notes ?? {}).length, MAX_STUDY_TOMBSTONES);
  });
});
