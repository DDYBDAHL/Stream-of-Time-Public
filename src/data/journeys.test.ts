import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseRef } from "../lib/refs.ts";
import {
  GUIDED_JOURNEYS,
  JOURNEY_CATEGORIES,
  journeyById,
  journeysByCategory,
} from "./journeys.ts";
import { quranParallel } from "./quran.ts";
import { recordById } from "./timeline.ts";

describe("GUIDED_JOURNEYS integrity", () => {
  it("contains unique journey IDs, valid categories, and resolves every step record, compare target, and passage ref", () => {
    assert.ok(GUIDED_JOURNEYS.length >= 22);
    const validCategories = new Set(JOURNEY_CATEGORIES.map((category) => category.id));
    const categoryCounts = new Map<string, number>();
    const seen = new Set<string>();

    for (const journey of GUIDED_JOURNEYS) {
      assert.ok(!seen.has(journey.id), `Duplicate journey id: ${journey.id}`);
      seen.add(journey.id);
      assert.ok(
        validCategories.has(journey.category),
        `Invalid category ${journey.category} in ${journey.id}`,
      );
      categoryCounts.set(journey.category, (categoryCounts.get(journey.category) ?? 0) + 1);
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
        if (step.lens === "quran") {
          assert.ok(
            quranParallel(step.recordId),
            `Missing quranParallel for ${step.recordId} in ${journey.id}`,
          );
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
        if (step.studyPrompt !== undefined) {
          assert.ok(
            step.studyPrompt.trim().length > 0,
            `Empty studyPrompt in ${journey.id}: ${step.title}`,
          );
        }
      }
    }

    assert.equal(journeysByCategory("all").length, GUIDED_JOURNEYS.length);
    for (const category of JOURNEY_CATEGORIES) {
      const count = categoryCounts.get(category.id) ?? 0;
      assert.ok(count > 0, `Category ${category.id} should contain at least one journey`);
      assert.equal(journeysByCategory(category.id).length, count);
    }

    assert.equal(journeyById("unknown-journey"), undefined);
  });
});
