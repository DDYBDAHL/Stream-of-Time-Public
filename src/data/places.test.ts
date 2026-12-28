import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { RECORDS } from "./timeline.ts";
import {
  PLACES,
  RECORD_LOCATIONS,
  UNLOCATED_RECORD_IDS,
  mappedRecordCount,
  placeById,
  placeForRecord,
  recordsAtPlace,
} from "./places.ts";

describe("historical atlas places gazetteer", () => {
  it("contains unique places with valid coordinates", () => {
    const seen = new Set<string>();
    for (const place of PLACES) {
      assert.equal(seen.has(place.id), false, `Duplicate place id: ${place.id}`);
      seen.add(place.id);
      assert.ok(
        Number.isFinite(place.lat) && place.lat >= -80 && place.lat <= 82,
        `Invalid lat for ${place.id}: ${place.lat}`,
      );
      assert.ok(
        Number.isFinite(place.lon) && place.lon >= -180 && place.lon <= 180,
        `Invalid lon for ${place.id}: ${place.lon}`,
      );
      assert.ok(place.name.length > 0, `Empty name for ${place.id}`);
    }
  });

  it("maps only real timeline records and references only real places", () => {
    const recordIds = new Set(RECORDS.map((r) => r.id));
    for (const [recordId, location] of Object.entries(RECORD_LOCATIONS)) {
      assert.ok(recordIds.has(recordId), `Unknown record id in RECORD_LOCATIONS: ${recordId}`);
      assert.ok(
        placeById(location.placeId),
        `Unknown placeId ${location.placeId} for record ${recordId}`,
      );
      for (const wp of location.waypoints ?? []) {
        assert.ok(
          placeById(wp.placeId),
          `Unknown waypoint placeId ${wp.placeId} for record ${recordId}`,
        );
      }
    }
  });

  it("covers at least 350 records including all nations and key biblical and world entries", () => {
    assert.ok(mappedRecordCount() >= 350, `Expected >= 350 mapped records, got ${mappedRecordCount()}`);
    assert.ok(UNLOCATED_RECORD_IDS.length < 30);

    for (const record of RECORDS) {
      if (record.type === "nation") {
        assert.ok(placeForRecord(record.id), `Nation ${record.id} must have a place`);
      }
    }

    const mustHave = [
      "abraham",
      "exodus",
      "david",
      "jerusalem-falls",
      "jesus",
      "crucifixion",
      "paul",
      "nineveh",
      "pyramids",
      "alexander",
      "rome-falls",
      "luther",
      "columbus",
    ];
    for (const id of mustHave) {
      assert.ok(placeForRecord(id), `Expected ${id} to be mapped`);
    }

    assert.ok(recordsAtPlace("jerusalem").length >= 30, "Jerusalem should host many biblical records");
  });

  it("leaves pre-geographic and abstract entries honestly unlocated", () => {
    for (const id of ["creation", "adam", "eve-created", "fall", "intertestamental", "kingdom-gap"]) {
      assert.equal(placeForRecord(id), undefined, `Expected ${id} to remain unlocated`);
    }
  });
});
