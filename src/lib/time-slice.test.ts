import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { RECORDS } from "../data/timeline.ts";
import { recordsAtYear, stepSliceYear, yearFromStageX } from "./time-slice.ts";
import { createDefaultFilters } from "./timeline-filters.ts";
import { SPAN, toIndex } from "./years.ts";

describe("time-slice", () => {
  it("clamps stage X conversion within [-4004, 1900] and skips year 0", () => {
    assert.equal(yearFromStageX(-5000, 0, 1), -4004);
    assert.equal(yearFromStageX(0, 0, 1), -4004);
    assert.equal(yearFromStageX(100000, 0, 1), 1900);
    assert.equal(yearFromStageX(SPAN - 1, 0, 1), 1900);

    // 1 BC is index 4003, AD 1 is index 4004 — year 0 must never appear.
    assert.equal(yearFromStageX(4003, 0, 1), -1);
    assert.equal(yearFromStageX(4004, 0, 1), 1);
    assert.notEqual(yearFromStageX(toIndex(-1) + 0.4, 0, 1), 0);
  });

  it("steps cleanly across the 1 BC / AD 1 boundary and respects bounds", () => {
    assert.equal(stepSliceYear(-1, 1), 1);
    assert.equal(stepSliceYear(1, -1), -1);
    assert.equal(stepSliceYear(-1, 10), 10);
    assert.equal(stepSliceYear(1, -10), -10);
    assert.equal(stepSliceYear(-4004, -5), -4004);
    assert.equal(stepSliceYear(1900, 20), 1900);
  });

  it("snapshots active reigns, people, events, and nations at 701 BC and obeys filters", () => {
    const snap = recordsAtYear(-701, RECORDS);
    assert.ok(snap.reigns.some((r) => r.id === "hezekiah"));
    assert.ok(snap.reigns.some((r) => r.id === "sennacherib-reign"));
    assert.ok(snap.people.some((r) => r.id === "isaiah"));
    assert.ok(snap.events.some((r) => r.id === "sennacherib"));
    assert.ok(snap.nations.some((r) => r.id === "judah-nation"));
    assert.ok(snap.nations.some((r) => r.id === "assyria-nation"));
    assert.equal(snap.nearbyEvents.length, 0);

    const filters = createDefaultFilters();
    filters.categories.reigns = false;
    filters.hiddenBands = ["assyria"];
    const filtered = recordsAtYear(-701, RECORDS, filters);
    assert.equal(filtered.reigns.length, 0);
    assert.ok(!filtered.nations.some((r) => r.id === "assyria-nation"));
    assert.ok(filtered.people.some((r) => r.id === "isaiah"));
  });

  it("populates nearbyEvents within ±3 years when no exact event falls on the year", () => {
    const snap = recordsAtYear(-702, RECORDS);
    assert.equal(snap.events.length, 0);
    assert.ok(snap.nearbyEvents.some((r) => r.id === "sennacherib"));
    assert.ok(!snap.activeIds.includes("sennacherib"));
  });
});
