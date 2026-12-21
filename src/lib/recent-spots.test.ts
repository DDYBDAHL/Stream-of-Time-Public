import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { recordById } from "../data/timeline.ts";
import {
  MAX_RECENT_SPOTS,
  RECENT_SPOTS_STORAGE_KEY,
  makeBibleSpot,
  makeQuranSpot,
  makeRecordSpot,
  makeYearSpot,
  pushRecentSpot,
  readRecentSpots,
  sanitizeRecentSpots,
  writeRecentSpots,
  type RecentSpot,
} from "./recent-spots.ts";

describe("recent-spots", () => {
  it("deduplicates entries, moves revisited spots to the front, and caps at MAX_RECENT_SPOTS", () => {
    const abraham = recordById("abraham")!;
    const exodus = recordById("exodus")!;

    let spots: RecentSpot[] = [];
    spots = pushRecentSpot(spots, makeRecordSpot(abraham, 100));
    spots = pushRecentSpot(spots, makeYearSpot(-588, "Exile", 3.2, 200));
    spots = pushRecentSpot(spots, makeBibleSpot(0, 1, 3, 300));
    spots = pushRecentSpot(spots, makeQuranSpot(12, 4, 400));
    spots = pushRecentSpot(spots, makeRecordSpot(exodus, 500));
    assert.equal(spots.length, MAX_RECENT_SPOTS);

    // Updating another verse in Genesis 1 keeps the same chapter spot ID and moves it to front without dropping others
    spots = pushRecentSpot(spots, makeBibleSpot(0, 1, 26, 600));
    assert.equal(spots.length, MAX_RECENT_SPOTS);
    assert.equal(spots[0]?.id, "bible:0:1");
    assert.equal(spots[0]?.label, "Gen 1:26");

    // Adding a 6th distinct spot evicts the oldest
    spots = pushRecentSpot(spots, makeYearSpot(33, "Early church", undefined, 700));
    assert.equal(spots.length, MAX_RECENT_SPOTS);
    assert.equal(spots[0]?.id, "year:33");
    assert.ok(!spots.some((s) => s.id === "record:abraham"));
  });

  it("sanitizes invalid JSON, unknown record IDs, year 0, and out-of-range chapters/surahs", () => {
    assert.deepEqual(sanitizeRecentSpots("not-json{"), []);
    assert.deepEqual(sanitizeRecentSpots({}), []);

    const cleaned = sanitizeRecentSpots(
      JSON.stringify([
        { id: "record:missing", kind: "record", recordId: "not-a-record", visitedAt: 10 },
        { id: "year:0", kind: "year", year: 0, visitedAt: 20 },
        { id: "year:9999", kind: "year", year: 9999, visitedAt: 25 },
        { id: "bible:999:1", kind: "bible", bookIndex: 999, chapter: 1, visitedAt: 30 },
        { id: "bible:0:999", kind: "bible", bookIndex: 0, chapter: 999, visitedAt: 35 },
        { id: "quran:115", kind: "quran", surah: 115, visitedAt: 40 },
        { id: "record:david", kind: "record", recordId: "david", visitedAt: 50 },
        { id: "bible:0:12", kind: "bible", bookIndex: 0, chapter: 12, verse: 4, visitedAt: 60 },
        { id: "bible:0:12", kind: "bible", bookIndex: 0, chapter: 12, verse: 9, visitedAt: 65 },
        { id: "quran:2", kind: "quran", surah: 2, ayah: 999, visitedAt: 70 },
        { id: "year:-753", kind: "year", year: -753, label: "Rome", visitedAt: 80 },
      ]),
    );

    assert.equal(cleaned.length, 4);
    assert.equal(cleaned[0]?.id, "record:david");
    assert.equal(cleaned[1]?.id, "bible:0:12");
    if (cleaned[1]?.kind === "bible") {
      assert.equal(cleaned[1].verse, 4);
    }
    assert.equal(cleaned[2]?.id, "quran:2");
    if (cleaned[2]?.kind === "quran") {
      assert.equal(cleaned[2].ayah, null);
    }
    assert.equal(cleaned[3]?.id, "year:-753");
  });

  it("reads and writes recent spots via localStorage safely", () => {
    const store = new Map<string, string>();
    const prevWindow = (globalThis as { window?: unknown }).window;
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      writable: true,
      value: {
        localStorage: {
          getItem: (key: string) => store.get(key) ?? null,
          setItem: (key: string, value: string) => {
            store.set(key, value);
          },
        },
      },
    });
    try {
      assert.deepEqual(readRecentSpots(), []);
      const sample = [
        makeRecordSpot(recordById("moses")!, 100),
        makeBibleSpot(42, 2, 1, 200),
      ];
      writeRecentSpots(sample);
      assert.ok(store.has(RECENT_SPOTS_STORAGE_KEY));
      const readBack = readRecentSpots();
      assert.equal(readBack.length, 2);
      assert.equal(readBack[0]?.id, "record:moses");
      assert.equal(readBack[1]?.id, "bible:42:2");
    } finally {
      if (prevWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        Object.defineProperty(globalThis, "window", {
          configurable: true,
          writable: true,
          value: prevWindow,
        });
      }
    }
  });
});
