import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { BOOKS } from "../data/books.ts";
import {
  resolveAtlasRecordIdsForBible,
  resolveAtlasRecordIdsForQuran,
  resolveBibleTimelineTarget,
  resolveQuranTimelineTarget,
} from "./timeline-navigation.ts";

function bookIdx(id: string): number {
  const idx = BOOKS.findIndex((b) => b.id === id);
  assert.ok(idx >= 0, `Unknown book id: ${id}`);
  return idx;
}

describe("timeline-navigation", () => {
  it("resolves direct Bible verse and chapter matches to the primary timeline record", () => {
    const gen1 = resolveBibleTimelineTarget(bookIdx("gen"), 1, 1);
    assert.equal(gen1.kind, "record");
    if (gen1.kind === "record") {
      assert.equal(gen1.record.id, "creation");
      assert.equal(gen1.year, -4004);
    }

    const exod12 = resolveBibleTimelineTarget(bookIdx("exod"), 12, 1);
    assert.equal(exod12.kind, "record");
    if (exod12.kind === "record") {
      assert.equal(exod12.record.id, "exodus");
      assert.equal(exod12.year, -1491);
    }

    const exod12ChapterOnly = resolveBibleTimelineTarget(bookIdx("exod"), 12, null);
    assert.equal(exod12ChapterOnly.kind, "record");
    if (exod12ChapterOnly.kind === "record") {
      assert.equal(exod12ChapterOnly.record.id, "exodus");
    }
  });

  it("falls back to the chronological era and year when a Bible chapter has no direct chart event", () => {
    const ps23 = resolveBibleTimelineTarget(bookIdx("ps"), 23, 1);
    assert.equal(ps23.kind, "year");
    if (ps23.kind === "year") {
      assert.equal(ps23.label, "United Kingdom");
      assert.equal(ps23.year, -1048);
      assert.equal(ps23.bookRecordId, "book-ps");
    }

    // Even Psalms 1 (which hits book-ps via Ps.1.1) falls back cleanly to chronological era
    const ps1 = resolveBibleTimelineTarget(bookIdx("ps"), 1, null);
    assert.equal(ps1.kind, "year");
    if (ps1.kind === "year") {
      assert.equal(ps1.label, "United Kingdom");
      assert.equal(ps1.bookRecordId, "book-ps");
    }
  });

  it("resolves Quran ayahs and surahs to linked parallel records or falls back to the Quran span", () => {
    const qasasMoses = resolveQuranTimelineTarget(28, 3);
    assert.equal(qasasMoses.kind, "record");
    if (qasasMoses.kind === "record") {
      assert.equal(qasasMoses.record.id, "moses");
      assert.equal(qasasMoses.year, -1571);
    }

    const yusuf = resolveQuranTimelineTarget(12, 4);
    assert.equal(yusuf.kind, "record");
    if (yusuf.kind === "record") {
      assert.equal(yusuf.record.id, "joseph");
    }

    const fatiha = resolveQuranTimelineTarget(1, 1);
    assert.equal(fatiha.kind, "record");
    if (fatiha.kind === "record") {
      assert.equal(fatiha.record.id, "quran");
      assert.equal(fatiha.year, 610);
    }
  });

  it("resolves located Atlas record IDs for Bible verses, chapters, and book fallbacks", () => {
    assert.deepEqual(resolveAtlasRecordIdsForBible(bookIdx("jas"), 1, 1), ["james-brother"]);

    // Chapter-level fallback when the specific verse has no direct match
    assert.ok(resolveAtlasRecordIdsForBible(bookIdx("jas"), 1, 27).includes("james-brother"));

    // Book-level fallback for Psalms 23 (no direct event/person match on Ps 23)
    const ps23Ids = resolveAtlasRecordIdsForBible(bookIdx("ps"), 23, 1);
    assert.deepEqual(ps23Ids, ["book-ps"]);
  });

  it("resolves located Atlas record IDs for Quran passages and falls back to quran", () => {
    assert.ok(resolveAtlasRecordIdsForQuran(28, 3).includes("moses"));
    assert.deepEqual(resolveAtlasRecordIdsForQuran(65, null), ["quran"]);
  });
});
