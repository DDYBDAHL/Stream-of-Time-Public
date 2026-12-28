import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ATLAS_EMPIRES, atlasEraForYear, empiresForAtlasContext } from "./atlas-empires.ts";
import { ATLAS_ERAS } from "../lib/atlas-viewport.ts";

describe("atlas-empires", () => {
  it("contains valid closed polygons with in-bounds coordinates and ordered years", () => {
    const seenIds = new Set<string>();
    for (const empire of ATLAS_EMPIRES) {
      assert.ok(!seenIds.has(empire.id), `Duplicate empire id: ${empire.id}`);
      seenIds.add(empire.id);
      assert.ok(empire.startYear <= empire.endYear, `Invalid span for ${empire.id}`);
      assert.ok(empire.eraIds.length > 0, `Missing eraIds for ${empire.id}`);
      assert.ok(empire.rings.length > 0, `Missing rings for ${empire.id}`);

      const [lx, ly] = empire.labelCoord;
      assert.ok(lx >= -180 && lx <= 180, `Label lon out of range for ${empire.id}`);
      assert.ok(ly >= -85 && ly <= 85, `Label lat out of range for ${empire.id}`);

      for (const ring of empire.rings) {
        assert.ok(ring.length >= 4, `Ring too short for ${empire.id}`);
        assert.deepEqual(ring[0], ring[ring.length - 1], `Unclosed ring for ${empire.id}`);
        for (const [lon, lat] of ring) {
          assert.ok(lon >= -180 && lon <= 180, `Lon out of range for ${empire.id}: ${lon}`);
          assert.ok(lat >= -85 && lat <= 85, `Lat out of range for ${empire.id}: ${lat}`);
        }
      }
    }
  });

  it("covers all six non-all atlas eras and stays empty for 'all' with no pinned year", () => {
    assert.equal(empiresForAtlasContext("all", null).length, 0);
    for (const era of ATLAS_ERAS) {
      if (era.id === "all") continue;
      const matches = empiresForAtlasContext(era.id, null);
      assert.ok(matches.length >= 2, `Expected at least 2 empires for era ${era.id}`);
    }
  });

  it("filters active empires by pinned year across key historical moments", () => {
    const y701 = empiresForAtlasContext("all", -701).map((e) => e.id);
    assert.ok(y701.includes("neo-assyria"));
    assert.ok(y701.includes("kingdom-judah"));
    assert.ok(!y701.includes("kingdom-israel"));

    const y539 = empiresForAtlasContext("all", -539).map((e) => e.id);
    assert.ok(y539.includes("neo-babylon"));
    assert.ok(y539.includes("achaemenid-persia"));

    const y30 = empiresForAtlasContext("all", 30).map((e) => e.id);
    assert.ok(y30.includes("roman-empire"));
    assert.ok(y30.includes("herodian-judaea"));
    assert.ok(y30.includes("parthian-empire"));

    const y1520 = empiresForAtlasContext("all", 1520).map((e) => e.id);
    assert.ok(y1520.includes("reformation-europe"));
  });

  it("maps representative years to the matching atlas era pill", () => {
    assert.equal(atlasEraForYear(-2000), "patriarchs");
    assert.equal(atlasEraForYear(-1446), "exodus-judges");
    assert.equal(atlasEraForYear(-722), "kingdoms");
    assert.equal(atlasEraForYear(-538), "exile-persia");
    assert.equal(atlasEraForYear(30), "gospels-acts");
    assert.equal(atlasEraForYear(1517), "later");
  });
});
