import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  CLICK_SUPPRESS_MS,
  MOUSE_DRAG_THRESHOLD_PX,
  TOUCH_DRAG_THRESHOLD_PX,
  dragThresholdForPointer,
  hasExceededDragThreshold,
  shouldIgnorePanStart,
  shouldSuppressClick,
} from "./timeline-gesture.ts";

describe("timeline gesture helpers", () => {
  it("uses separate movement thresholds for mouse/pen vs touch pointers", () => {
    assert.equal(dragThresholdForPointer("mouse"), MOUSE_DRAG_THRESHOLD_PX);
    assert.equal(dragThresholdForPointer("pen"), MOUSE_DRAG_THRESHOLD_PX);
    assert.equal(dragThresholdForPointer("touch"), TOUCH_DRAG_THRESHOLD_PX);

    assert.equal(hasExceededDragThreshold(3, 3, "mouse"), false);
    assert.equal(hasExceededDragThreshold(4, 3, "mouse"), true);

    assert.equal(hasExceededDragThreshold(5, 5, "touch"), false);
    assert.equal(hasExceededDragThreshold(6, 6, "touch"), true);
    assert.equal(hasExceededDragThreshold(0, -8, "touch"), true);
  });

  it("ignores pan start inside [data-timeline-popover] while allowing regular targets", () => {
    const insidePopover = {
      closest(selector: string) {
        return selector === "[data-timeline-popover]" ? { dataset: { timelinePopover: "true" } } : null;
      },
    } as unknown as EventTarget;

    const regularButton = {
      closest() {
        return null;
      },
    } as unknown as EventTarget;

    assert.equal(shouldIgnorePanStart(insidePopover), true);
    assert.equal(shouldIgnorePanStart(regularButton), false);
    assert.equal(shouldIgnorePanStart(null), false);
  });

  it("suppresses trailing click only while active and before expiration", () => {
    const start = 1000;
    const active = { active: true, expiresAt: start + CLICK_SUPPRESS_MS };

    assert.equal(shouldSuppressClick(active, start), true);
    assert.equal(shouldSuppressClick(active, start + CLICK_SUPPRESS_MS), true);
    assert.equal(shouldSuppressClick(active, start + CLICK_SUPPRESS_MS + 1), false);
    assert.equal(shouldSuppressClick({ active: false, expiresAt: start + 100 }, start), false);
  });
});
