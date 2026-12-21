import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  computeAnchorStartScrollTop,
  computeTargetScrollTop,
  distanceFromBottom,
  isUserScrollDeviation,
} from "./ask-scroll.ts";

describe("ask-scroll helpers", () => {
  it("keeps turn 1 pinned at scrollTop 0 while response streams past viewport height", () => {
    for (const scrollHeight of [120, 400, 900, 2000]) {
      assert.equal(
        computeAnchorStartScrollTop({
          scrollHeight,
          clientHeight: 400,
          anchorOffsetTop: 12,
        }),
        0,
      );
    }
  });

  it("advances turn N until the anchor reaches top of container and then stops", () => {
    const clientHeight = 400;
    const anchorOffsetTop = 1212;

    assert.equal(
      computeTargetScrollTop({
        mode: "anchor-start",
        scrollHeight: 1290,
        clientHeight,
        anchorOffsetTop,
      }),
      890,
    );
    assert.equal(
      computeTargetScrollTop({
        mode: "anchor-start",
        scrollHeight: 1500,
        clientHeight,
        anchorOffsetTop,
      }),
      1100,
    );
    assert.equal(
      computeTargetScrollTop({
        mode: "anchor-start",
        scrollHeight: 1612,
        clientHeight,
        anchorOffsetTop,
      }),
      1200,
    );
    // Once content streams past anchorOffsetTop - topPadding + clientHeight, it stops at 1200
    assert.equal(
      computeTargetScrollTop({
        mode: "anchor-start",
        scrollHeight: 2400,
        clientHeight,
        anchorOffsetTop,
      }),
      1200,
    );
  });

  it("respects manual and follow-bottom modes", () => {
    assert.equal(
      computeTargetScrollTop({
        mode: "manual",
        scrollHeight: 2400,
        clientHeight: 400,
        anchorOffsetTop: 12,
      }),
      null,
    );
    assert.equal(
      computeTargetScrollTop({
        mode: "anchor-start",
        scrollHeight: 2400,
        clientHeight: 400,
        anchorOffsetTop: null,
      }),
      null,
    );
    assert.equal(
      computeTargetScrollTop({
        mode: "follow-bottom",
        scrollHeight: 2400,
        clientHeight: 400,
        anchorOffsetTop: 12,
      }),
      2000,
    );
  });

  it("computes distance from bottom and detects manual user scroll deviations", () => {
    assert.equal(distanceFromBottom(1200, 700, 400), 100);
    assert.equal(distanceFromBottom(400, 0, 500), 0);

    assert.equal(isUserScrollDeviation(100, null), true);
    assert.equal(isUserScrollDeviation(102, 100), false);
    assert.equal(isUserScrollDeviation(80, 100), true);
  });
});
