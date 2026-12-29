import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  ATLAS_BASEMAP_OPTIONS,
  DEFAULT_ATLAS_LAYERS,
  hasCustomAtlasLayers,
  isAtlasBasemapStyle,
  sanitizeAtlasLayers,
} from "./atlas-layers.ts";

describe("atlas layers settings", () => {
  it("defaults to offline classic basemap with empires, roads, and terrain on", () => {
    assert.deepEqual(DEFAULT_ATLAS_LAYERS, {
      basemap: "classic",
      showEmpires: true,
      showRoads: true,
      showTerrain: true,
      showModernBorders: false,
    });
    assert.equal(hasCustomAtlasLayers(DEFAULT_ATLAS_LAYERS), false);
    assert.equal(ATLAS_BASEMAP_OPTIONS.length, 3);
    assert.equal(ATLAS_BASEMAP_OPTIONS[0].requiresNetwork, false);
    assert.equal(ATLAS_BASEMAP_OPTIONS[1].requiresNetwork, true);
    assert.equal(ATLAS_BASEMAP_OPTIONS[2].requiresNetwork, true);
  });

  it("validates basemap style strings strictly", () => {
    assert.equal(isAtlasBasemapStyle("classic"), true);
    assert.equal(isAtlasBasemapStyle("topography"), true);
    assert.equal(isAtlasBasemapStyle("satellite"), true);
    assert.equal(isAtlasBasemapStyle("streets"), false);
    assert.equal(isAtlasBasemapStyle(null), false);
    assert.equal(isAtlasBasemapStyle(123), false);
  });

  it("sanitizes invalid or partial stored objects safely", () => {
    assert.deepEqual(sanitizeAtlasLayers(null), DEFAULT_ATLAS_LAYERS);
    assert.deepEqual(sanitizeAtlasLayers([]), DEFAULT_ATLAS_LAYERS);
    assert.deepEqual(sanitizeAtlasLayers("bad"), DEFAULT_ATLAS_LAYERS);
    assert.deepEqual(
      sanitizeAtlasLayers({
        basemap: "terrain",
        showRoads: false,
        showModernBorders: true,
        showTerrain: "yes",
      }),
      {
        basemap: "classic",
        showEmpires: true,
        showRoads: false,
        showTerrain: true,
        showModernBorders: true,
      },
    );
    assert.equal(
      hasCustomAtlasLayers({ ...DEFAULT_ATLAS_LAYERS, basemap: "satellite" }),
      true,
    );
    assert.equal(
      hasCustomAtlasLayers({ ...DEFAULT_ATLAS_LAYERS, showModernBorders: true }),
      true,
    );
  });
});
