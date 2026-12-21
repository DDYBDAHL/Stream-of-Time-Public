import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { BANDS } from "../data/bands.ts";
import { RECORDS, recordById, type TimelineRecord } from "../data/timeline.ts";
import { parseQuranRef } from "./quran/refs.ts";
import { parseRef } from "./refs.ts";
import {
  categoryOfRecord,
  countActiveFilters,
  createDefaultFilters,
  filterBands,
  hasActiveFilters,
  isFolkloreRecord,
  isQuranParallelRecord,
  isRecordVisible,
  isWorldHistoryRecord,
  scopeOfRecord,
} from "./timeline-filters.ts";
import { precomputeTimelineTracks } from "./timeline-layout.ts";

function makeRec(partial: Partial<TimelineRecord> & Pick<TimelineRecord, "id" | "name">): TimelineRecord {
  return {
    type: "event",
    startYear: -1000,
    endYear: null,
    band: "israel",
    summary: "",
    refs: [],
    relatedIds: [],
    spanKind: "point",
    rank: 1,
    ...partial,
  };
}

describe("timeline-filters", () => {
  it("classifies records by category accurately", () => {
    assert.equal(categoryOfRecord(makeRec({ id: "p", name: "Person", type: "person", spanKind: "life" })), "people");
    assert.equal(categoryOfRecord(makeRec({ id: "m", name: "Ministry", type: "person", spanKind: "ministry" })), "people");
    assert.equal(categoryOfRecord(makeRec({ id: "r", name: "King", type: "person", spanKind: "reign" })), "reigns");
    assert.equal(categoryOfRecord(makeRec({ id: "e", name: "Event", type: "event", spanKind: "point" })), "events");
    assert.equal(categoryOfRecord(makeRec({ id: "b", name: "Book", type: "book", spanKind: "point" })), "books");
    assert.equal(categoryOfRecord(makeRec({ id: "n", name: "Nation", type: "nation", spanKind: "era" })), null);
  });

  it("filters records and bands while keeping at least one band visible", () => {
    const filters = createDefaultFilters();
    assert.equal(hasActiveFilters(filters), false);
    assert.equal(countActiveFilters(filters), 0);

    filters.categories.books = false;
    filters.hiddenBands = ["egypt", "rome"];
    filters.lens = "quran";

    assert.equal(hasActiveFilters(filters), true);
    assert.equal(countActiveFilters(filters), 3);

    const visibleBands = filterBands(BANDS, filters);
    assert.equal(visibleBands.length, BANDS.length - 2);
    assert.ok(!visibleBands.some((b) => b.id === "egypt" || b.id === "rome"));

    // Fallback when all bands are hidden
    const allHidden = createDefaultFilters();
    allHidden.hiddenBands = BANDS.map((b) => b.id);
    assert.equal(filterBands(BANDS, allHidden).length, BANDS.length);

    const bookInJudah = makeRec({ id: "bk", name: "Isaiah", type: "book", band: "judah" });
    const eventInEgypt = makeRec({ id: "ev", name: "Stele", type: "event", band: "egypt" });
    const nationInJudah = makeRec({ id: "nat", name: "Judah", type: "nation", band: "judah" });
    const nationInEgypt = makeRec({ id: "nat-e", name: "Egypt", type: "nation", band: "egypt" });

    assert.equal(isRecordVisible(bookInJudah, filters), false);
    assert.equal(isRecordVisible(eventInEgypt, filters), false);
    assert.equal(isRecordVisible(nationInJudah, filters), true);
    assert.equal(isRecordVisible(nationInEgypt, filters), false);
  });

  it("promotes all Quran-parallel records out of clusters when the Quran lens is active", () => {
    const filters = createDefaultFilters();
    filters.lens = "quran";

    const tracks = precomputeTimelineTracks({
      bands: BANDS,
      records: RECORDS,
      pxPerYear: 0.2,
      selectedId: null,
      highlightedIds: [],
      filters,
    });

    const quranRecords = RECORDS.filter(isQuranParallelRecord);
    assert.ok(quranRecords.length >= 19);

    const clusteredIds = new Set<string>();
    const placedIds = new Set<string>();
    for (const band of tracks.bands) {
      for (const item of band.items) placedIds.add(item.record.id);
      for (const cluster of band.clusters) {
        for (const rec of cluster.records) clusteredIds.add(rec.id);
      }
    }

    for (const rec of quranRecords) {
      if (rec.type === "nation") continue;
      assert.ok(placedIds.has(rec.id), `Expected Quran parallel ${rec.id} to be placed directly`);
      assert.ok(!clusteredIds.has(rec.id), `Expected Quran parallel ${rec.id} not to be clustered`);
    }
  });

  it("omits hidden categories and hidden bands from precomputed tracks", () => {
    const filters = createDefaultFilters();
    filters.categories.books = false;
    filters.hiddenBands = ["later", "greece"];

    const tracks = precomputeTimelineTracks({
      bands: BANDS,
      records: RECORDS,
      pxPerYear: 1.5,
      selectedId: null,
      highlightedIds: [],
      filters,
    });

    assert.ok(!tracks.bands.some((b) => b.id === "later" || b.id === "greece"));
    for (const band of tracks.bands) {
      assert.ok(!band.items.some((item) => item.record.type === "book"));
      for (const cluster of band.clusters) {
        assert.ok(!cluster.records.some((r) => r.type === "book"));
      }
    }
  });

  it("tags curated world history records with valid links and hides them when showWorldHistory is false", () => {
    const seenIds = new Set<string>();
    for (const record of RECORDS) {
      assert.ok(!seenIds.has(record.id), `Duplicate timeline id: ${record.id}`);
      seenIds.add(record.id);
      if (record.endYear != null) {
        assert.ok(record.endYear >= record.startYear, `Reversed span on ${record.id}`);
      }
      for (const relatedId of record.relatedIds) {
        assert.ok(recordById(relatedId), `Missing relatedId ${relatedId} on ${record.id}`);
      }
    }

    const expectedWorldIds = [
      "pyramids",
      "hammurabi",
      "indus-valley",
      "shang-dynasty",
      "bronze-age-collapse",
      "rome-founded",
      "marathon",
      "salamis",
      "buddha",
      "confucius",
      "golden-age-athens",
      "alexander",
      "library-alexandria",
      "qin",
      "silk-road",
      "fall-roman-republic",
      "pompeii",
    ];
    for (const id of expectedWorldIds) {
      const rec = recordById(id);
      assert.ok(rec, `Missing curated world history record: ${id}`);
      assert.equal(scopeOfRecord(rec), "world");
      assert.equal(isWorldHistoryRecord(rec), true);
    }

    const expectedBiblicalIds = ["abraham", "exodus", "david", "jesus", "sheba", "carmel"];
    for (const id of expectedBiblicalIds) {
      const rec = recordById(id);
      assert.ok(rec, `Missing biblical record: ${id}`);
      assert.equal(scopeOfRecord(rec), "biblical");
      assert.equal(isWorldHistoryRecord(rec), false);
    }

    const filters = createDefaultFilters();
    filters.showWorldHistory = false;
    assert.equal(hasActiveFilters(filters), true);
    assert.equal(countActiveFilters(filters), 1);

    for (const id of expectedWorldIds) {
      assert.equal(isRecordVisible(recordById(id)!, filters), false);
    }
    for (const id of expectedBiblicalIds) {
      assert.equal(isRecordVisible(recordById(id)!, filters), true);
    }

    const tracks = precomputeTimelineTracks({
      bands: BANDS,
      records: RECORDS,
      pxPerYear: 1.5,
      selectedId: null,
      highlightedIds: [],
      filters,
    });

    for (const band of tracks.bands) {
      for (const item of band.items) {
        assert.equal(scopeOfRecord(item.record), "biblical");
      }
      for (const cluster of band.clusters) {
        for (const r of cluster.records) {
          assert.equal(scopeOfRecord(r), "biblical");
        }
      }
    }
  });

  it("validates all folklore records, Bible refs, and Quran refs and supports toggling folklore independently", () => {
    for (const record of RECORDS) {
      for (const ref of record.refs) {
        assert.ok(parseRef(ref), `Unparsed Bible ref ${ref} on ${record.id}`);
      }
      for (const ref of record.quran?.surahRefs ?? []) {
        assert.ok(parseQuranRef(ref), `Unparsed Quran ref ${ref} on ${record.id}`);
      }
      for (const beat of record.quran?.beats ?? []) {
        assert.ok(parseRef(beat.bibleRef), `Unparsed beat Bible ref ${beat.bibleRef} on ${record.id}`);
        assert.ok(parseQuranRef(beat.quranRef), `Unparsed beat Quran ref ${beat.quranRef} on ${record.id}`);
      }
    }

    const folklore = RECORDS.filter(isFolkloreRecord);
    assert.equal(folklore.length, 12);

    const hideFolklore = createDefaultFilters();
    hideFolklore.showFolklore = false;
    assert.equal(hasActiveFilters(hideFolklore), true);
    assert.equal(countActiveFilters(hideFolklore), 1);

    for (const rec of folklore) {
      assert.equal(isRecordVisible(rec, hideFolklore), false);
    }
    assert.equal(isRecordVisible(recordById("pyramids")!, hideFolklore), true);
    assert.equal(isRecordVisible(recordById("abraham")!, hideFolklore), true);

    const hideWorld = createDefaultFilters();
    hideWorld.showWorldHistory = false;
    for (const rec of folklore) {
      assert.equal(isRecordVisible(rec, hideWorld), false);
    }
  });
});
