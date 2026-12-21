import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { findKinshipPath } from "../data/kinship.ts";
import { RECORDS, recordById } from "../data/timeline.ts";
import { compareRecords } from "./compare-records.ts";

describe("compare-records and kinship pathfinding", () => {
  it("finds shortest kinship chains and returns null for unconnected or missing IDs", () => {
    const adamNoah = findKinshipPath("adam", "noah");
    assert.ok(adamNoah);
    assert.equal(adamNoah.degrees, 9);
    assert.equal(adamNoah.steps[0].member.id, "adam");
    assert.equal(adamNoah.steps[adamNoah.steps.length - 1].member.id, "noah");
    assert.match(adamNoah.summary, /9 generations apart/);

    const abeJoe = findKinshipPath("abraham", "joseph");
    assert.ok(abeJoe);
    assert.deepEqual(
      abeJoe.steps.map((s) => s.member.id),
      ["abraham", "isaac", "jacob", "joseph"],
    );

    const spouse = findKinshipPath("abraham", "sarah");
    assert.ok(spouse);
    assert.equal(spouse.degrees, 1);
    assert.equal(spouse.summary, "Spouses");

    assert.equal(findKinshipPath("abraham", "cyrus"), null);
    assert.equal(findKinshipPath("abraham", "abraham"), null);
  });

  it("computes exact overlap, outliving note, and kinship between Shem and Abraham", () => {
    const shem = recordById("shem")!;
    const abraham = recordById("abraham")!;
    const cmp = compareRecords(shem, abraham, RECORDS);

    assert.equal(cmp.first.id, "shem");
    assert.equal(cmp.second.id, "abraham");
    assert.equal(cmp.overlaps, true);
    assert.equal(cmp.overlapStart, -1996);
    assert.equal(cmp.overlapEnd, -1846);
    assert.equal(cmp.overlapYears, 150);
    assert.equal(cmp.gapYears, 0);
    assert.equal(cmp.headline, "Overlapped by 150 years");
    assert.equal(cmp.outlivedNote, "Abraham outlived Shem by 25 years");
    assert.ok(cmp.kinship);
    assert.equal(cmp.kinship.degrees, 9);
  });

  it("computes gap years, empires, and milestones between the Flood and the Exodus", () => {
    const flood = recordById("flood")!;
    const exodus = recordById("exodus")!;
    const cmp = compareRecords(flood, exodus, RECORDS);

    assert.equal(cmp.overlaps, false);
    assert.equal(cmp.gapYears, 857);
    assert.equal(cmp.headline, "857 years apart");
    assert.ok(cmp.empires.some((e) => e.id === "egypt-nation"));
    assert.ok(cmp.empires.some((e) => e.id === "patriarchs-nation"));
    assert.ok(cmp.milestones.some((m) => m.id === "babel"));
    assert.ok(cmp.milestones.some((m) => m.id === "call-of-abraham"));
  });

  it("respects no-year-0 arithmetic across BC to AD boundaries", () => {
    const david = recordById("david")!;
    const crucifixion = recordById("crucifixion")!;
    const cmp = compareRecords(david, crucifixion, RECORDS);

    assert.equal(cmp.overlaps, false);
    // David dies in 1015 BC, Crucifixion in AD 33 -> 1015 + 33 - 1 = 1047 years apart
    assert.equal(cmp.gapYears, 1047);
    assert.equal(cmp.startToStartYears, 1117);
  });
});
