import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { BOOKS } from "./books.ts";
import {
  BIBLE_READING_PLANS,
  READING_PLAN_CATEGORIES,
  readingPlanById,
  readingPlanEntryByDay,
  readingPlansByCategory,
} from "./reading-plans.ts";
import { recordById } from "./timeline.ts";
import { parseRef } from "../lib/refs.ts";
import {
  READING_PLANS_STORAGE_KEY,
  createEmptyReadingPlanState,
  isDayCompleted,
  nextUnreadDay,
  planCompletionCount,
  readReadingPlanState,
  sanitizeReadingPlanState,
  toggleCompletedDay,
  writeReadingPlanState,
} from "../lib/reading-plan-progress.ts";

describe("BIBLE_READING_PLANS integrity", () => {
  it("contains 16 unique plans with valid categories, sequential days, refs, years, and recordIds", () => {
    assert.equal(BIBLE_READING_PLANS.length, 16);
    const validCategories = new Set(READING_PLAN_CATEGORIES.map((c) => c.id));
    const categoryCounts = new Map<string, number>();
    const seenIds = new Set<string>();

    for (const plan of BIBLE_READING_PLANS) {
      assert.ok(!seenIds.has(plan.id), `Duplicate plan id: ${plan.id}`);
      seenIds.add(plan.id);
      assert.ok(validCategories.has(plan.category), `Invalid category ${plan.category}`);
      categoryCounts.set(plan.category, (categoryCounts.get(plan.category) ?? 0) + 1);
      assert.equal(readingPlanById(plan.id)?.id, plan.id);
      assert.ok(plan.title.trim().length > 0);
      assert.ok(plan.subtitle.trim().length > 0);
      assert.ok(plan.durationLabel.trim().length > 0);
      assert.ok(plan.entries.length >= 7, `Plan ${plan.id} should have at least 7 entries`);

      for (let i = 0; i < plan.entries.length; i += 1) {
        const entry = plan.entries[i];
        assert.equal(entry.day, i + 1, `Non-sequential day in ${plan.id}`);
        assert.equal(readingPlanEntryByDay(plan.id, entry.day)?.ref, entry.ref);
        assert.ok(entry.title.trim().length > 0);
        assert.ok(entry.focus.trim().length > 0);
        assert.ok(entry.reflectionPrompt.trim().length > 0);
        assert.ok(entry.year !== 0, `Year 0 in ${plan.id} day ${entry.day}`);

        const parsed = parseRef(entry.ref);
        assert.ok(parsed, `Invalid ref ${entry.ref} in ${plan.id}`);
        assert.equal(entry.bookIndex, parsed.bookIndex);
        assert.equal(entry.chapter, parsed.chapter);
        const book = BOOKS[entry.bookIndex];
        assert.ok(book && entry.chapter >= 1 && entry.chapter <= book.chapters);

        if (entry.recordId) {
          assert.ok(
            recordById(entry.recordId),
            `Unknown recordId ${entry.recordId} in ${plan.id} day ${entry.day}`,
          );
        }
      }
    }

    assert.equal(readingPlansByCategory("all").length, BIBLE_READING_PLANS.length);
    for (const category of READING_PLAN_CATEGORIES) {
      const count = categoryCounts.get(category.id) ?? 0;
      assert.ok(count > 0, `Category ${category.id} should have at least one plan`);
      assert.equal(readingPlansByCategory(category.id).length, count);
    }

    assert.equal(readingPlanById("unknown-plan"), undefined);
    assert.equal(readingPlanEntryByDay("unknown-plan", 1), undefined);
    assert.equal(readingPlanEntryByDay("foundations-in-7", 99)?.day, 7);
    assert.equal(readingPlanEntryByDay("foundations-in-7", -5)?.day, 1);
  });
});

describe("reading-plan-progress helpers and persistence", () => {
  it("sanitizes, toggles completed days, computes completion counts, and finds next unread day", () => {
    assert.deepEqual(sanitizeReadingPlanState(null), createEmptyReadingPlanState());
    assert.deepEqual(
      sanitizeReadingPlanState({
        activePlanId: "non-existent",
        activeDay: 5,
        completedDays: { "non-existent": [1, 2] },
      }),
      createEmptyReadingPlanState(),
    );

    const sanitized = sanitizeReadingPlanState({
      activePlanId: "foundations-in-7",
      activeDay: 42,
      completedDays: {
        "foundations-in-7": [3, 1, 3, 99, 0, -1],
      },
    });
    assert.equal(sanitized.activePlanId, "foundations-in-7");
    assert.equal(sanitized.activeDay, 7);
    assert.deepEqual(sanitized.completedDays["foundations-in-7"], [1, 3]);

    let completed: Record<string, number[]> = {};
    assert.equal(nextUnreadDay(completed, "foundations-in-7"), 1);

    completed = toggleCompletedDay(completed, "foundations-in-7", 1);
    completed = toggleCompletedDay(completed, "foundations-in-7", 2);
    assert.equal(isDayCompleted(completed, "foundations-in-7", 1), true);
    assert.equal(isDayCompleted(completed, "foundations-in-7", 3), false);
    assert.equal(planCompletionCount(completed, "foundations-in-7"), 2);
    assert.equal(nextUnreadDay(completed, "foundations-in-7"), 3);

    completed = toggleCompletedDay(completed, "foundations-in-7", 1);
    completed = toggleCompletedDay(completed, "foundations-in-7", 2);
    assert.equal(planCompletionCount(completed, "foundations-in-7"), 0);
    assert.equal(completed["foundations-in-7"], undefined);
  });

  it("reads and writes state safely via localStorage", (t) => {
    const prevWindow = (globalThis as { window?: unknown }).window;
    const store = new Map<string, string>();
    (globalThis as { window?: unknown }).window = {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => {
          store.set(key, value);
        },
      },
    };
    t.after(() => {
      if (prevWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = prevWindow;
      }
    });

    assert.deepEqual(readReadingPlanState(), createEmptyReadingPlanState());

    writeReadingPlanState({
      activePlanId: "exodus-and-covenant",
      activeDay: 4,
      completedDays: { "exodus-and-covenant": [1, 2, 3] },
    });
    assert.ok(store.has(READING_PLANS_STORAGE_KEY));
    assert.deepEqual(readReadingPlanState(), {
      activePlanId: "exodus-and-covenant",
      activeDay: 4,
      completedDays: { "exodus-and-covenant": [1, 2, 3] },
    });

    store.set(READING_PLANS_STORAGE_KEY, "{not-valid-json");
    assert.deepEqual(readReadingPlanState(), createEmptyReadingPlanState());
  });
});
