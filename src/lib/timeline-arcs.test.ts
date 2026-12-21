import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { BANDS } from "../data/bands.ts";
import { RECORDS } from "../data/timeline.ts";
import { computeTimelineArcs } from "./timeline-arcs.ts";
import { createDefaultFilters } from "./timeline-filters.ts";
import { precomputeTimelineTracks } from "./timeline-layout.ts";
import { toIndex } from "./years.ts";

describe("timeline-arcs", () => {
  it("builds deduplicated kinship and related arcs for a selected figure", () => {
    const tracks = precomputeTimelineTracks({
      bands: BANDS,
      records: RECORDS,
      pxPerYear: 1.5,
      selectedId: "abraham",
      highlightedIds: [],
    });

    const originIndex = toIndex(-2150);
    const arcs = computeTimelineArcs({
      selectedId: "abraham",
      tracks,
      originIndex,
      width: 900,
    });

    const byTarget = new Map(arcs.map((arc) => [arc.targetId, arc]));
    assert.equal(byTarget.size, arcs.length);
    assert.equal(byTarget.get("terah")?.kind, "kin");
    assert.equal(byTarget.get("terah")?.relation, "Father");
    assert.equal(byTarget.get("sarah")?.kind, "kin");
    assert.equal(byTarget.get("sarah")?.relation, "Spouse");
    assert.equal(byTarget.get("isaac")?.kind, "kin");
    assert.equal(byTarget.get("isaac")?.relation, "Child");
    assert.equal(byTarget.get("ishmael")?.kind, "kin");
    assert.equal(byTarget.get("call-of-abraham")?.kind, "related");
    assert.ok(arcs.every((arc) => arc.path.startsWith("M ") && arc.path.includes(" C ")));
  });

  it("marks offscreen arcs on left or right edges when targets lie outside the viewport", () => {
    const tracks = precomputeTimelineTracks({
      bands: BANDS,
      records: RECORDS,
      pxPerYear: 2,
      selectedId: "abraham",
      highlightedIds: [],
    });

    const arcs = computeTimelineArcs({
      selectedId: "abraham",
      tracks,
      originIndex: toIndex(-2020),
      width: 320,
    });

    assert.ok(arcs.some((arc) => arc.targetId === "terah" && arc.offscreen === "left"));
    assert.ok(arcs.some((arc) => arc.targetId === "quran" && arc.offscreen === "right"));
  });

  it("omits targets excluded by active filters", () => {
    const filters = createDefaultFilters();
    filters.categories.events = false;
    filters.hiddenBands = ["later"];

    const tracks = precomputeTimelineTracks({
      bands: BANDS,
      records: RECORDS,
      pxPerYear: 1.5,
      selectedId: "abraham",
      highlightedIds: [],
      filters,
    });

    const arcs = computeTimelineArcs({
      selectedId: "abraham",
      tracks,
      originIndex: toIndex(-2150),
      width: 900,
    });

    assert.ok(!arcs.some((arc) => arc.targetId === "call-of-abraham"));
    assert.ok(!arcs.some((arc) => arc.targetId === "quran"));
    assert.ok(arcs.some((arc) => arc.targetId === "isaac"));
  });
});
