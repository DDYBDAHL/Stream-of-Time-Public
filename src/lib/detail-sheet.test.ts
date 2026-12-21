import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  SHEET_COLLAPSE_THRESHOLD,
  SHEET_DISMISS_THRESHOLD,
  SHEET_EXPAND_THRESHOLD,
  SHEET_EXPANDED_DISMISS_THRESHOLD,
  SHEET_TAP_SLOP,
  computeSheetDragVisuals,
  resolveDetailSheetDrag,
} from "./detail-sheet.ts";

describe("detail sheet drag & snap helpers", () => {
  it("toggles between tall and expanded on small taps within tap slop", () => {
    assert.equal(resolveDetailSheetDrag("tall", 0), "expanded");
    assert.equal(resolveDetailSheetDrag("tall", SHEET_TAP_SLOP), "expanded");
    assert.equal(resolveDetailSheetDrag("tall", -SHEET_TAP_SLOP), "expanded");

    assert.equal(resolveDetailSheetDrag("expanded", 0), "tall");
    assert.equal(resolveDetailSheetDrag("expanded", SHEET_TAP_SLOP), "tall");
    assert.equal(resolveDetailSheetDrag("expanded", -SHEET_TAP_SLOP), "tall");
  });

  it("expands, stays tall, or dismisses when dragging from tall state", () => {
    assert.equal(resolveDetailSheetDrag("tall", -SHEET_EXPAND_THRESHOLD), "expanded");
    assert.equal(resolveDetailSheetDrag("tall", -120), "expanded");
    assert.equal(resolveDetailSheetDrag("tall", -(SHEET_EXPAND_THRESHOLD - 1)), "tall");

    assert.equal(resolveDetailSheetDrag("tall", SHEET_TAP_SLOP + 1), "tall");
    assert.equal(resolveDetailSheetDrag("tall", SHEET_DISMISS_THRESHOLD - 1), "tall");
    assert.equal(resolveDetailSheetDrag("tall", SHEET_DISMISS_THRESHOLD), "dismiss");
    assert.equal(resolveDetailSheetDrag("tall", 180), "dismiss");
  });

  it("collapses to tall or dismisses cleanly when dragging down from expanded state", () => {
    assert.equal(resolveDetailSheetDrag("expanded", -60), "expanded");
    assert.equal(resolveDetailSheetDrag("expanded", SHEET_TAP_SLOP + 1), "expanded");
    assert.equal(resolveDetailSheetDrag("expanded", SHEET_COLLAPSE_THRESHOLD - 1), "expanded");

    assert.equal(resolveDetailSheetDrag("expanded", SHEET_COLLAPSE_THRESHOLD), "tall");
    assert.equal(
      resolveDetailSheetDrag("expanded", SHEET_EXPANDED_DISMISS_THRESHOLD - 1),
      "tall",
    );
    assert.equal(resolveDetailSheetDrag("expanded", SHEET_EXPANDED_DISMISS_THRESHOLD), "dismiss");
  });

  it("computes clamped live drag visuals without lifting the bottom edge off-screen", () => {
    assert.deepEqual(computeSheetDragVisuals("tall", 0), { translateY: 0, extraHeightPx: 0 });
    assert.deepEqual(computeSheetDragVisuals("tall", 45), { translateY: 45, extraHeightPx: 0 });
    assert.deepEqual(computeSheetDragVisuals("tall", 500), { translateY: 320, extraHeightPx: 0 });
    assert.deepEqual(computeSheetDragVisuals("tall", -30), { translateY: 0, extraHeightPx: 30 });
    assert.deepEqual(computeSheetDragVisuals("tall", -150), { translateY: 0, extraHeightPx: 96 });
    assert.deepEqual(computeSheetDragVisuals("expanded", -40), {
      translateY: 0,
      extraHeightPx: 0,
    });
    assert.deepEqual(computeSheetDragVisuals("expanded", 60), { translateY: 60, extraHeightPx: 0 });
  });
});
