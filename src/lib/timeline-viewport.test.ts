import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  INERTIA_MAX_VELOCITY,
  INERTIA_STALE_MS,
  appendVelocitySample,
  clampOrigin,
  computeBandScrollTop,
  computeReleaseVelocity,
  originPreservingCenter,
  stepInertia,
  viewportCenterIndex,
  type VelocitySample,
} from "./timeline-viewport.ts";
import { SPAN, toIndex } from "./years.ts";

describe("originPreservingCenter", () => {
  it("preserves the horizontal viewport center when stage width shrinks and is reversible when it grows back", () => {
    const pairs: [number, number][] = [
      [614, 294],
      [1152, 832],
    ];
    const zooms = [0.2, 0.5, 2.4, 12];
    const anchors = [toIndex(-2500), toIndex(-588), toIndex(33), toIndex(1517)];

    for (const [prevWidth, nextWidth] of pairs) {
      for (const pxPerYear of zooms) {
        for (const anchor of anchors) {
          const origin = clampOrigin(anchor - prevWidth / 2 / pxPerYear, pxPerYear, prevWidth);
          const beforeCenter = viewportCenterIndex(origin, pxPerYear, prevWidth);

          const shrunkOrigin = originPreservingCenter(origin, pxPerYear, prevWidth, nextWidth);
          const shrunkCenter = viewportCenterIndex(shrunkOrigin, pxPerYear, nextWidth);

          assert.ok(
            Math.abs(shrunkCenter - beforeCenter) < 1e-6,
            `center drifted on shrink (${prevWidth}->${nextWidth}, px=${pxPerYear}): ${beforeCenter} vs ${shrunkCenter}`,
          );

          const restoredOrigin = originPreservingCenter(
            shrunkOrigin,
            pxPerYear,
            nextWidth,
            prevWidth,
          );
          const restoredCenter = viewportCenterIndex(restoredOrigin, pxPerYear, prevWidth);

          assert.ok(
            Math.abs(restoredOrigin - origin) < 1e-6,
            `origin not reversible (${prevWidth}->${nextWidth}, px=${pxPerYear}): ${origin} vs ${restoredOrigin}`,
          );
          assert.ok(Math.abs(restoredCenter - beforeCenter) < 1e-6);
        }
      }
    }
  });

  it("handles initial -24 origin near 4004 BC and far-right AD 1900 boundary positions", () => {
    // Initial default state: originIndex = -24, pxPerYear = 0.5
    for (const [prevWidth, nextWidth] of [
      [614, 294],
      [1152, 832],
    ]) {
      const px = 0.5;
      const beforeCenter = viewportCenterIndex(-24, px, prevWidth);
      const nextOrigin = originPreservingCenter(-24, px, prevWidth, nextWidth);
      const afterCenter = viewportCenterIndex(nextOrigin, px, nextWidth);
      assert.ok(Math.abs(afterCenter - beforeCenter) < 1e-6);
      assert.equal(originPreservingCenter(nextOrigin, px, nextWidth, prevWidth), -24);
    }

    // Far-right boundary near AD 1900 across zoom levels
    for (const px of [0.5, 2.4, 12]) {
      const prevWidth = 1152;
      const nextWidth = 832;
      const maxOrigin = clampOrigin(SPAN, px, prevWidth);
      const beforeCenter = viewportCenterIndex(maxOrigin, px, prevWidth);
      const shrunkOrigin = originPreservingCenter(maxOrigin, px, prevWidth, nextWidth);
      const afterCenter = viewportCenterIndex(shrunkOrigin, px, nextWidth);
      assert.ok(Math.abs(afterCenter - beforeCenter) < 1e-6);
      const restoredOrigin = originPreservingCenter(shrunkOrigin, px, nextWidth, prevWidth);
      assert.ok(Math.abs(restoredOrigin - maxOrigin) < 1e-6);
    }
  });
});

describe("computeBandScrollTop", () => {
  it("returns null when there is no vertical overflow", () => {
    assert.equal(
      computeBandScrollTop({
        bandTop: 100,
        bandHeight: 80,
        headerHeight: 57,
        scrollTop: 0,
        clientHeight: 700,
        scrollHeight: 700,
      }),
      null,
    );
  });

  it("returns null when the band is already completely visible below the sticky ruler", () => {
    assert.equal(
      computeBandScrollTop({
        bandTop: 120,
        bandHeight: 60,
        headerHeight: 57,
        scrollTop: 100,
        clientHeight: 500,
        scrollHeight: 900,
      }),
      null,
    );
  });

  it("aligns band top below the sticky ruler when clipped at the top", () => {
    assert.equal(
      computeBandScrollTop({
        bandTop: 80,
        bandHeight: 60,
        headerHeight: 57,
        scrollTop: 110,
        clientHeight: 500,
        scrollHeight: 900,
      }),
      80,
    );
  });

  it("aligns band top below the sticky ruler when the band is taller than the available viewport height", () => {
    assert.equal(
      computeBandScrollTop({
        bandTop: 220,
        bandHeight: 380,
        headerHeight: 57,
        scrollTop: 180,
        clientHeight: 400,
        scrollHeight: 900,
      }),
      220,
    );
  });

  it("scrolls down just enough to reveal the full band when clipped at the bottom, clamped to maxScrollTop", () => {
    assert.equal(
      computeBandScrollTop({
        bandTop: 420,
        bandHeight: 90,
        headerHeight: 57,
        scrollTop: 0,
        clientHeight: 500,
        scrollHeight: 900,
      }),
      // bandContentTop = 57 + 420 = 477, bandContentBottom = 567 -> 567 - 500 = 67
      67,
    );

    assert.equal(
      computeBandScrollTop({
        bandTop: 820,
        bandHeight: 90,
        headerHeight: 57,
        scrollTop: 100,
        clientHeight: 500,
        scrollHeight: 900,
      }),
      // raw target = 57 + 820 + 90 - 500 = 467, clamped to maxScrollTop = 900 - 500 = 400
      400,
    );
  });

  it("returns null when already within 1px of target", () => {
    assert.equal(
      computeBandScrollTop({
        bandTop: 80,
        bandHeight: 60,
        headerHeight: 57,
        scrollTop: 80.5,
        clientHeight: 500,
        scrollHeight: 900,
      }),
      null,
    );
  });
});

describe("computeReleaseVelocity", () => {
  it("computes steady horizontal, vertical, and diagonal release velocities", () => {
    let samples: VelocitySample[] = [];
    for (let i = 0; i <= 5; i++) {
      samples = appendVelocitySample(samples, { x: 100 + i * 20, y: 200 - i * 10, time: 1000 + i * 16 });
    }
    const v = computeReleaseVelocity(samples, 1088);
    assert.ok(Math.abs(v.vx - 1.25) < 1e-6);
    assert.ok(Math.abs(v.vy - -0.625) < 1e-6);
  });

  it("returns zero velocity when the user paused before lifting or moved too slowly", () => {
    const samples: VelocitySample[] = [
      { x: 100, y: 100, time: 1000 },
      { x: 200, y: 120, time: 1050 },
    ];
    assert.deepEqual(computeReleaseVelocity(samples, 1050 + INERTIA_STALE_MS + 5), { vx: 0, vy: 0 });

    const slow: VelocitySample[] = [
      { x: 100, y: 100, time: 1000 },
      { x: 102, y: 101, time: 1060 },
    ];
    assert.deepEqual(computeReleaseVelocity(slow, 1065), { vx: 0, vy: 0 });
  });

  it("clamps extreme flick velocities to INERTIA_MAX_VELOCITY while preserving direction", () => {
    const fast: VelocitySample[] = [
      { x: 0, y: 0, time: 1000 },
      { x: 300, y: 400, time: 1020 },
    ];
    const v = computeReleaseVelocity(fast, 1025);
    assert.ok(Math.abs(Math.hypot(v.vx, v.vy) - INERTIA_MAX_VELOCITY) < 1e-6);
    assert.ok(Math.abs(v.vy / v.vx - 4 / 3) < 1e-6);
  });
});

describe("stepInertia", () => {
  it("decelerates smoothly to rest with exponential damping", () => {
    let originIndex = 1000;
    let scrollTop = 150;
    let vx = -1.6;
    let vy = -0.8;
    let frames = 0;

    for (let i = 0; i < 200; i++) {
      const prevOrigin = originIndex;
      const prevScroll = scrollTop;
      const next = stepInertia({
        originIndex,
        scrollTop,
        vx,
        vy,
        dtMs: 16,
        pxPerYear: 1,
        viewWidth: 720,
        maxScrollTop: 800,
      });
      frames += 1;
      assert.ok(next.originIndex >= prevOrigin);
      assert.ok(next.scrollTop >= prevScroll);
      originIndex = next.originIndex;
      scrollTop = next.scrollTop;
      vx = next.vx;
      vy = next.vy;
      if (next.done) break;
    }

    assert.ok(frames > 10 && frames < 160);
    assert.equal(vx, 0);
    assert.equal(vy, 0);
    assert.ok(originIndex > 1000);
    assert.ok(scrollTop > 150);
  });

  it("clamps positions to valid timeline and scroll bounds and zeroes hit-axis velocity", () => {
    const px = 2;
    const width = 400;
    const minOrigin = clampOrigin(-999999, px, width);
    const hitLeft = stepInertia({
      originIndex: minOrigin + 1,
      scrollTop: 2,
      vx: 3.0,
      vy: 2.0,
      dtMs: 32,
      pxPerYear: px,
      viewWidth: width,
      maxScrollTop: 500,
    });
    assert.equal(hitLeft.originIndex, minOrigin);
    assert.equal(hitLeft.scrollTop, 0);
    assert.equal(hitLeft.vx, 0);
    assert.equal(hitLeft.vy, 0);
    assert.equal(hitLeft.done, true);

    const maxOrigin = clampOrigin(SPAN, px, width);
    const hitRight = stepInertia({
      originIndex: maxOrigin - 1,
      scrollTop: 498,
      vx: -3.0,
      vy: -2.0,
      dtMs: 32,
      pxPerYear: px,
      viewWidth: width,
      maxScrollTop: 500,
    });
    assert.equal(hitRight.originIndex, maxOrigin);
    assert.equal(hitRight.scrollTop, 500);
    assert.equal(hitRight.vx, 0);
    assert.equal(hitRight.vy, 0);
    assert.equal(hitRight.done, true);
  });

  it("matches analytical exponential integration across differing frame rates", () => {
    const single32 = stepInertia({
      originIndex: 1200,
      scrollTop: 200,
      vx: 1.5,
      vy: -0.9,
      dtMs: 32,
      pxPerYear: 1.5,
      viewWidth: 800,
      maxScrollTop: 900,
    });

    const first16 = stepInertia({
      originIndex: 1200,
      scrollTop: 200,
      vx: 1.5,
      vy: -0.9,
      dtMs: 16,
      pxPerYear: 1.5,
      viewWidth: 800,
      maxScrollTop: 900,
    });
    const second16 = stepInertia({
      originIndex: first16.originIndex,
      scrollTop: first16.scrollTop,
      vx: first16.vx,
      vy: first16.vy,
      dtMs: 16,
      pxPerYear: 1.5,
      viewWidth: 800,
      maxScrollTop: 900,
    });

    assert.ok(Math.abs(single32.originIndex - second16.originIndex) < 1e-9);
    assert.ok(Math.abs(single32.scrollTop - second16.scrollTop) < 1e-9);
    assert.ok(Math.abs(single32.vx - second16.vx) < 1e-9);
    assert.ok(Math.abs(single32.vy - second16.vy) < 1e-9);
  });
});
