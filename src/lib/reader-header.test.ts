import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  READER_HEADER_HIDE_DELTA_PX,
  READER_HEADER_SHOW_DELTA_PX,
  READER_HEADER_TOGGLE_COOLDOWN_MS,
  READER_HEADER_TOP_REVEAL_PX,
  clampScrollTop,
  createReaderHeaderState,
  nextReaderHeaderState,
} from "./reader-header.ts";

describe("reader header scroll state machine", () => {
  it("always reveals at or near the top of the chapter (<= 60px)", () => {
    let state = { visible: false, lastScrollTop: 150, accumulatedDelta: 0, lastToggleAt: 0 };
    state = nextReaderHeaderState(state, {
      scrollTop: READER_HEADER_TOP_REVEAL_PX,
      maxScrollTop: 1500,
      nowMs: 100,
    });
    assert.equal(state.visible, true);
    assert.equal(state.accumulatedDelta, 0);
    assert.equal(state.lastToggleAt, 100);

    state = nextReaderHeaderState(
      { visible: false, lastScrollTop: 80, accumulatedDelta: 0, lastToggleAt: 0 },
      { scrollTop: -12, maxScrollTop: 1500, nowMs: 200 },
    );
    assert.equal(state.visible, true);
    assert.equal(state.lastScrollTop, 0);
  });

  it("hides only after scrolling below top reveal zone and past 36px downward dead-zone", () => {
    let state = createReaderHeaderState(0);

    // Inside top reveal zone (<= 60) accumulator stays reset
    state = nextReaderHeaderState(state, { scrollTop: 55, maxScrollTop: 1500 });
    assert.equal(state.visible, true);
    assert.equal(state.accumulatedDelta, 0);

    // Moving past 60 by delta <= 36 stays visible until cumulative downward delta exceeds 36
    state = nextReaderHeaderState(state, { scrollTop: 85, maxScrollTop: 1500 });
    assert.equal(state.visible, true);
    assert.equal(state.accumulatedDelta, 30);

    state = nextReaderHeaderState(state, {
      scrollTop: 55 + READER_HEADER_HIDE_DELTA_PX + 1,
      maxScrollTop: 1500,
    });
    assert.equal(state.visible, false);
    assert.equal(state.accumulatedDelta, 0);

    // Exact boundary check starting past top reveal zone
    let boundary = createReaderHeaderState(70);
    boundary = nextReaderHeaderState(boundary, {
      scrollTop: 70 + READER_HEADER_HIDE_DELTA_PX,
      maxScrollTop: 1500,
    });
    assert.equal(boundary.visible, true);
    boundary = nextReaderHeaderState(boundary, {
      scrollTop: 70 + READER_HEADER_HIDE_DELTA_PX + 2,
      maxScrollTop: 1500,
    });
    assert.equal(boundary.visible, false);
  });

  it("reveals immediately on deliberate upward pull (> 24px) anywhere mid-chapter", () => {
    let state = { visible: false, lastScrollTop: 1200, accumulatedDelta: 0, lastToggleAt: 0 };

    // Upward movement inside 24px dead-zone does not toggle prematurely
    state = nextReaderHeaderState(state, { scrollTop: 1185, maxScrollTop: 2000, nowMs: 500 });
    assert.equal(state.visible, false);
    assert.equal(state.accumulatedDelta, -15);

    // Crossing -24px threshold reveals immediately while remaining deep in chapter
    state = nextReaderHeaderState(state, {
      scrollTop: 1200 - READER_HEADER_SHOW_DELTA_PX - 1,
      maxScrollTop: 2000,
      nowMs: 550,
    });
    assert.equal(state.visible, true);
    assert.equal(state.accumulatedDelta, 0);
    assert.equal(state.lastToggleAt, 550);
    assert.ok(state.lastScrollTop > 1100);
  });

  it("ignores < 2px micro-jitter wobble without blocking steady 1px drags", () => {
    let state = { visible: false, lastScrollTop: 600, accumulatedDelta: 0, lastToggleAt: 0 };

    // Tiny +/- 1px wobble does not alter state or break anchor
    state = nextReaderHeaderState(state, { scrollTop: 599, maxScrollTop: 2000, nowMs: 500 });
    assert.equal(state.lastScrollTop, 600);
    state = nextReaderHeaderState(state, { scrollTop: 600.5, maxScrollTop: 2000, nowMs: 516 });
    assert.equal(state.lastScrollTop, 600);
    assert.equal(state.visible, false);

    // Slow steady 1px scroll events cross >= 2px from preserved anchor and still accumulate to reveal
    let top = 600;
    for (let i = 0; i < 30; i++) {
      top -= 1;
      state = nextReaderHeaderState(state, { scrollTop: top, maxScrollTop: 2000, nowMs: 600 + i * 16 });
    }
    assert.equal(state.visible, true);
    assert.equal(state.lastScrollTop, 570);
  });

  it("applies toggle cooldown against bounce but allows top-reveal and forceVisible overrides", () => {
    let state = createReaderHeaderState(100);
    state = nextReaderHeaderState(state, { scrollTop: 150, maxScrollTop: 2000, nowMs: 1000 });
    assert.equal(state.visible, false);
    assert.equal(state.lastToggleAt, 1000);

    // Large upward bounce inside 260ms cooldown window is absorbed cleanly
    state = nextReaderHeaderState(state, {
      scrollTop: 100,
      maxScrollTop: 2000,
      nowMs: 1000 + READER_HEADER_TOGGLE_COOLDOWN_MS - 10,
    });
    assert.equal(state.visible, false);
    assert.equal(state.accumulatedDelta, 0);

    // After cooldown expires, deliberate upward pull reveals normally
    state = nextReaderHeaderState(state, {
      scrollTop: 100 - READER_HEADER_SHOW_DELTA_PX - 1,
      maxScrollTop: 2000,
      nowMs: 1000 + READER_HEADER_TOGGLE_COOLDOWN_MS,
    });
    assert.equal(state.visible, true);

    // Top-of-chapter zone still reveals even inside cooldown
    const hiddenNow = { visible: false, lastScrollTop: 90, accumulatedDelta: 0, lastToggleAt: 1000 };
    const atTop = nextReaderHeaderState(hiddenNow, {
      scrollTop: 40,
      maxScrollTop: 2000,
      nowMs: 1050,
    });
    assert.equal(atTop.visible, true);

    // forceVisible still reveals even inside cooldown
    const forced = nextReaderHeaderState(hiddenNow, {
      scrollTop: 90,
      maxScrollTop: 2000,
      forceVisible: true,
      nowMs: 1050,
    });
    assert.equal(forced.visible, true);
  });

  it("resets accumulated delta when scroll direction reverses", () => {
    let state = { visible: true, lastScrollTop: 300, accumulatedDelta: 20, lastToggleAt: 0 };
    state = nextReaderHeaderState(state, { scrollTop: 290, maxScrollTop: 2000 });
    assert.equal(state.accumulatedDelta, -10);
    assert.equal(state.visible, true);

    state = nextReaderHeaderState(state, { scrollTop: 310, maxScrollTop: 2000 });
    assert.equal(state.accumulatedDelta, 20);
    assert.equal(state.visible, true);
  });

  it("ignores bottom rubber-band overscroll bounce and short passages", () => {
    let atBottom = { visible: false, lastScrollTop: 1000, accumulatedDelta: 0, lastToggleAt: 0 };
    atBottom = nextReaderHeaderState(atBottom, { scrollTop: 1040, maxScrollTop: 1000, nowMs: 1000 });
    assert.equal(atBottom.visible, false);
    assert.equal(atBottom.lastScrollTop, 1000);
    atBottom = nextReaderHeaderState(atBottom, { scrollTop: 1005, maxScrollTop: 1000, nowMs: 1050 });
    assert.equal(atBottom.visible, false);
    assert.equal(clampScrollTop(1005, 1000), 1000);

    const shortChapter = nextReaderHeaderState(
      { visible: false, lastScrollTop: 65, accumulatedDelta: 0, lastToggleAt: 0 },
      { scrollTop: 60, maxScrollTop: READER_HEADER_TOP_REVEAL_PX, nowMs: 1000 },
    );
    assert.equal(shortChapter.visible, true);
  });
});
