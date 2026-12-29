import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { projectPoint } from "./atlas-viewport.ts";
import { computeVisibleTiles, parentTileCrop, tileUrlForStyle } from "./atlas-tiles.ts";

describe("atlas tiles", () => {
  it("builds Esri XYZ URLs for topography and satellite and returns null for classic", () => {
    assert.equal(tileUrlForStyle("classic", 5, 19, 12), null);
    assert.equal(
      tileUrlForStyle("topography", 5, 19, 12),
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/5/12/19",
    );
    assert.equal(
      tileUrlForStyle("satellite", 7, 76, 51),
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/7/51/76",
    );
  });

  it("aligns visible tiles with projectPoint and clamps vertical bounds", () => {
    const view = { lon: 35.23, lat: 31.78, zoom: 7.4 };
    const width = 960;
    const height = 640;
    const { tileZoom, tiles } = computeVisibleTiles(view, width, height);
    assert.equal(tileZoom, 7);
    assert.ok(tiles.length > 0);

    const n = Math.pow(2, tileZoom);
    // Verify top-left corner of each tile matches projectPoint of its northwest lon/lat.
    for (const tile of tiles) {
      assert.ok(tile.tx >= 0 && tile.tx < n);
      assert.ok(tile.ty >= 0 && tile.ty < n);
      const nwLon = (tile.tx / n) * 360 - 180;
      const mercN = Math.PI - (2 * Math.PI * tile.ty) / n;
      const nwLat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(mercN) - Math.exp(-mercN)));
      const projected = projectPoint(nwLon, nwLat, view, width, height);
      assert.ok(Math.abs(tile.sx - projected.x) < 0.01);
      assert.ok(Math.abs(tile.sy - projected.y) < 0.01);
    }
  });

  it("wraps tile X indices across the antimeridian", () => {
    const view = { lon: 179.5, lat: 20, zoom: 3 };
    const { tileZoom, tiles } = computeVisibleTiles(view, 900, 500);
    const n = Math.pow(2, tileZoom);
    const xs = new Set(tiles.map((t) => t.tx));
    assert.ok(xs.has(n - 1));
    assert.ok(xs.has(0));
  });

  it("computes accurate normalized parent tile crops", () => {
    assert.deepEqual(parentTileCrop(7, 77, 51, 6), {
      z: 6,
      tx: 38,
      ty: 25,
      cropX: 0.5,
      cropY: 0.5,
      cropSize: 0.5,
    });
    assert.deepEqual(parentTileCrop(8, 12, 14, 6), {
      z: 6,
      tx: 3,
      ty: 3,
      cropX: 0,
      cropY: 0.5,
      cropSize: 0.25,
    });
  });
});
