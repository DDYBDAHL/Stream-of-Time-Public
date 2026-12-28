import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { RECORDS, recordById } from "../data/timeline.ts";
import { placeForRecord } from "../data/places.ts";
import { createDefaultFilters } from "./timeline-filters.ts";
import { buildAtlasMarkers } from "./atlas-cluster.ts";

describe("atlas marker stacking and clustering", () => {
  const filters = createDefaultFilters();

  it("stacks records at the same city into a single place-stack marker", () => {
    const subset = [
      recordById("david")!,
      recordById("solomon")!,
      recordById("crucifixion")!,
      recordById("nineveh")!,
    ];
    const { markers, totalVisibleCount } = buildAtlasMarkers({
      records: subset,
      placeByRecordId: placeForRecord,
      view: { lon: 39, lat: 34, zoom: 5.0 },
      width: 900,
      height: 600,
      filters,
      eraId: "all",
      selectedId: null,
      compareId: null,
      highlightedIds: [],
      clusterRadiusPx: 40,
    });
    assert.equal(totalVisibleCount, 4);
    const jerusalem = markers.find((m) => m.primaryPlace.id === "jerusalem");
    const nineveh = markers.find((m) => m.primaryPlace.id === "nineveh");
    assert.ok(jerusalem);
    assert.equal(jerusalem.kind, "place-stack");
    assert.equal(jerusalem.records.length, 3);
    assert.ok(nineveh);
    assert.equal(nineveh.kind, "single");
  });

  it("clusters nearby cities when zoomed out and splits them when zoomed in", () => {
    const subset = [
      recordById("crucifixion")!, // Jerusalem
      recordById("jesus-birth")!, // Bethlehem
      recordById("ruth-and-boaz")!, // Bethlehem
      recordById("sarah")!, // Hebron
    ];

    const zoomedOut = buildAtlasMarkers({
      records: subset,
      placeByRecordId: placeForRecord,
      view: { lon: 35.2, lat: 31.7, zoom: 4.0 },
      width: 900,
      height: 600,
      filters,
      eraId: "all",
      selectedId: null,
      compareId: null,
      highlightedIds: [],
      clusterRadiusPx: 42,
    });
    assert.equal(zoomedOut.markers.length, 1);
    assert.equal(zoomedOut.markers[0].kind, "region-cluster");

    const zoomedIn = buildAtlasMarkers({
      records: subset,
      placeByRecordId: placeForRecord,
      view: { lon: 35.2, lat: 31.7, zoom: 9.8 },
      width: 900,
      height: 600,
      filters,
      eraId: "all",
      selectedId: null,
      compareId: null,
      highlightedIds: [],
      clusterRadiusPx: 42,
    });
    assert.equal(zoomedIn.markers.length, 3);
  });

  it("never swallows selectedId or compareId into another city cluster", () => {
    const subset = [
      recordById("crucifixion")!, // Jerusalem
      recordById("jesus-birth")!, // Bethlehem (very close to Jerusalem)
      recordById("sarah")!, // Hebron
    ];

    const { markers } = buildAtlasMarkers({
      records: subset,
      placeByRecordId: placeForRecord,
      view: { lon: 35.2, lat: 31.7, zoom: 4.0 },
      width: 900,
      height: 600,
      filters,
      eraId: "all",
      selectedId: "jesus-birth",
      compareId: "crucifixion",
      highlightedIds: ["sarah"],
      clusterRadiusPx: 48,
    });

    const selectedMarker = markers.find((m) => m.hasSelected);
    const compareMarker = markers.find((m) => m.hasCompared);
    assert.ok(selectedMarker);
    assert.ok(compareMarker);
    assert.notEqual(selectedMarker.id, compareMarker.id);
    assert.equal(selectedMarker.primaryPlace.id, "bethlehem");
    assert.equal(compareMarker.primaryPlace.id, "jerusalem");
    assert.ok(markers.some((m) => m.hasHighlighted && m.primaryPlace.id === "hebron"));
  });

  it("propagates highlighted flags and handles full dataset without errors", () => {
    const { markers, totalVisibleCount } = buildAtlasMarkers({
      records: RECORDS,
      placeByRecordId: placeForRecord,
      view: { lon: 37, lat: 32.2, zoom: 4.35 },
      width: 960,
      height: 640,
      filters,
      eraId: "all",
      selectedId: null,
      compareId: null,
      highlightedIds: ["abraham"],
      clusterRadiusPx: 42,
    });
    assert.ok(totalVisibleCount >= 350);
    assert.ok(markers.length > 0);
    assert.ok(markers.some((m) => m.hasHighlighted));
  });
});
