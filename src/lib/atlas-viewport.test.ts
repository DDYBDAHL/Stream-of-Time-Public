import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { recordById } from "../data/timeline.ts";
import {
  computeScaleBar,
  fitBoundsView,
  formatDistance,
  haversineKm,
  lonLatToWorld,
  projectPoint,
  recordMatchesAtlasEra,
  unprojectPoint,
  worldToLonLat,
  zoomAtlasAt,
} from "./atlas-viewport.ts";

describe("atlas viewport math", () => {
  it("round-trips lon/lat through normalized Mercator and screen projection", () => {
    const samples = [
      { lon: 35.2345, lat: 31.7767 }, // Jerusalem
      { lon: 44.4211, lat: 32.5422 }, // Babylon
      { lon: 12.4964, lat: 41.9028 }, // Rome
      { lon: -74.53, lat: 24.05 }, // San Salvador
    ];
    const view = { lon: 32, lat: 31, zoom: 4.5 };
    for (const sample of samples) {
      const world = lonLatToWorld(sample.lon, sample.lat);
      const back = worldToLonLat(world.wx, world.wy);
      assert.ok(Math.abs(back.lon - sample.lon) < 1e-6);
      assert.ok(Math.abs(back.lat - sample.lat) < 1e-6);

      const px = projectPoint(sample.lon, sample.lat, view, 960, 640);
      const un = unprojectPoint(px.x, px.y, view, 960, 640);
      assert.ok(Math.abs(un.lon - sample.lon) < 1e-4);
      assert.ok(Math.abs(un.lat - sample.lat) < 1e-4);
    }
  });

  it("keeps the geographic coordinate under the cursor fixed during zoomAtlasAt", () => {
    const view = { lon: 37.0, lat: 32.2, zoom: 4.35 };
    const cursorX = 620;
    const cursorY = 240;
    const before = unprojectPoint(cursorX, cursorY, view, 1000, 600);
    const zoomed = zoomAtlasAt(view, cursorX, cursorY, 1.8, 1000, 600);
    const after = unprojectPoint(cursorX, cursorY, zoomed, 1000, 600);
    assert.ok(zoomed.zoom > view.zoom);
    assert.ok(Math.abs(after.lon - before.lon) < 0.01);
    assert.ok(Math.abs(after.lat - before.lat) < 0.01);
  });

  it("frames all requested bounds inside fitBoundsView", () => {
    const pts = [
      { lon: 31.821, lat: 30.787 }, // Goshen
      { lon: 44.4211, lat: 32.5422 }, // Babylon
      { lon: 43.1528, lat: 36.3594 }, // Nineveh
    ];
    const width = 800;
    const height = 600;
    const view = fitBoundsView(pts, width, height, 48);
    for (const pt of pts) {
      const p = projectPoint(pt.lon, pt.lat, view, width, height);
      assert.ok(p.x >= 40 && p.x <= width - 40, `x out of bounds: ${p.x}`);
      assert.ok(p.y >= 40 && p.y <= height - 40, `y out of bounds: ${p.y}`);
    }
  });

  it("computes realistic haversine distances and readable scale bars", () => {
    const jerusalem = { lat: 31.7767, lon: 35.2345 };
    const babylon = { lat: 32.5422, lon: 44.4211 };
    const rome = { lat: 41.9028, lon: 12.4964 };

    const jb = haversineKm(jerusalem, babylon);
    const jr = haversineKm(jerusalem, rome);
    assert.ok(jb > 830 && jb < 910, `Jerusalem–Babylon km unexpected: ${jb}`);
    assert.ok(jr > 2240 && jr < 2360, `Jerusalem–Rome km unexpected: ${jr}`);
    assert.match(formatDistance(jb), /mi · .* km/);

    const scale = computeScaleBar(32, 5.0, 110);
    assert.ok(scale.widthPx >= 36 && scale.widthPx <= 110);
    assert.ok(scale.metricLabel.endsWith("km"));
    assert.ok(scale.imperialLabel.endsWith("mi"));
  });

  it("filters records by overlapping atlas era", () => {
    const david = recordById("david")!;
    const jesus = recordById("jesus")!;
    const luther = recordById("luther")!;
    assert.equal(recordMatchesAtlasEra(david, "kingdoms"), true);
    assert.equal(recordMatchesAtlasEra(david, "gospels-acts"), false);
    assert.equal(recordMatchesAtlasEra(jesus, "gospels-acts"), true);
    assert.equal(recordMatchesAtlasEra(luther, "later"), true);
    assert.equal(recordMatchesAtlasEra(luther, "all"), true);
  });
});
