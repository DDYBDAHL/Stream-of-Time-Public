import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseRef } from "../lib/refs.ts";
import { GUIDED_JOURNEYS, journeyById } from "./journeys.ts";
import { recordById } from "./timeline.ts";

describe("GUIDED_JOURNEYS integrity", () => {
  it("contains unique journey IDs and resolves every step record, compare target, and passage ref", () => {
    assert.ok(GUIDED_JOURNEYS.length >= 6);
    const seen = new Set<string>();
    for (const journey of GUIDED_JOURNEYS) {
      assert.ok(!seen.has(journey.id), `Duplicate journey id: ${journey.id}`);
      seen.add(journey.id);
      assert.equal(journeyById(journey.id)?.id, journey.id);
      assert.ok(journey.steps.length >= 4, `Journey ${journey.id} should have at least 4 steps`);

      for (const step of journey.steps) {
        assert.ok(recordById(step.recordId), `Missing recordId ${step.recordId} in ${journey.id}`);
        if (step.compareId) {
          assert.ok(
            recordById(step.compareId),
            `Missing compareId ${step.compareId} in ${journey.id}`,
          );
          assert.notEqual(step.compareId, step.recordId);
        }
        if (step.passageRef) {
          assert.ok(
            parseRef(step.passageRef),
            `Unparsed passageRef ${step.passageRef} in ${journey.id}`,
          );
        }
        if (step.pinnedYear != null) {
          assert.ok(step.pinnedYear >= -4004 && step.pinnedYear <= 1900 && step.pinnedYear !== 0);
        }
      }
    }
    assert.equal(journeyById("unknown-journey"), undefined);
  });
});
