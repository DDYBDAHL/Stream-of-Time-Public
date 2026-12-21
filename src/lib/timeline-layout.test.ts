import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { BANDS } from "../data/bands.ts";
import type { TimelineRecord } from "../data/timeline.ts";
import {
  LANE_GAP_X,
  MIN_BAND_H,
  MIN_BAND_LANES,
  computeTimelineLayout,
  precomputeTimelineTracks,
  projectTimelineLayout,
} from "./timeline-layout.ts";
import { toIndex } from "./years.ts";

function rec(
  partial: Partial<TimelineRecord> & Pick<TimelineRecord, "id" | "name" | "startYear">,
): TimelineRecord {
  return {
    type: "event",
    endYear: null,
    band: "patriarchs",
    summary: "",
    refs: [],
    relatedIds: [],
    spanKind: "point",
    rank: 1,
    ...partial,
  };
}

function assertNoBandOverlaps(layout: ReturnType<typeof computeTimelineLayout>) {
  for (const band of layout.bands) {
    const boxes = [
      ...band.items.map((item) => ({
        id: item.record.id,
        lane: item.lane,
        left: item.left,
        right: item.right,
      })),
      ...band.clusters.map((cluster) => ({
        id: cluster.id,
        lane: cluster.lane,
        left: cluster.left,
        right: cluster.right,
      })),
    ];
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i];
        const b = boxes[j];
        if (a.lane !== b.lane) continue;
        const separated =
          a.right + LANE_GAP_X <= b.left + 0.01 || b.right + LANE_GAP_X <= a.left + 0.01;
        assert.ok(
          separated,
          `Overlap in band ${band.id} lane ${a.lane}: ${a.id} [${a.left}, ${a.right}] vs ${b.id} [${b.left}, ${b.right}]`,
        );
      }
    }
  }
}

const CREATION_RECORDS: TimelineRecord[] = [
  rec({
    id: "patriarchs-nation",
    name: "Patriarchs",
    type: "nation",
    spanKind: "era",
    startYear: -4004,
    endYear: -1635,
  }),
  rec({
    id: "adam",
    name: "Adam",
    type: "person",
    spanKind: "life",
    startYear: -4004,
    endYear: -3074,
    rank: 1,
  }),
  rec({ id: "creation", name: "Creation", startYear: -4004, rank: 1 }),
  rec({ id: "fall", name: "The Fall", startYear: -4004, rank: 1 }),
  rec({ id: "eve-created", name: "Eve", startYear: -4004, rank: 2 }),
];

describe("computeTimelineLayout", () => {
  it("places Adam, Creation, The Fall, and Eve on distinct non-overlapping lanes at 4004 BC", () => {
    for (const pxPerYear of [18, 0.5]) {
      const layout = computeTimelineLayout({
        bands: BANDS,
        records: CREATION_RECORDS,
        originIndex: pxPerYear === 18 ? -4 : -24,
        pxPerYear,
        width: 720,
        selectedId: null,
        highlightedIds: ["creation"],
      });

      assertNoBandOverlaps(layout);
      const patriarchs = layout.bands.find((b) => b.id === "patriarchs");
      assert.ok(patriarchs);
      assert.equal(patriarchs.nation?.id, "patriarchs-nation");
      assert.equal(patriarchs.items.length, 4);
      const lanes = new Set(patriarchs.items.map((item) => item.lane));
      assert.equal(lanes.size, 4);
      assert.equal(patriarchs.clusters.length, 0);
    }
  });

  it("places same-year rank-1 points (Crucifixion and Resurrection) on separate lanes", () => {
    const gospels: TimelineRecord[] = [
      rec({
        id: "crucifixion",
        name: "Crucifixion",
        band: "judah",
        startYear: 33,
        rank: 1,
      }),
      rec({
        id: "resurrection",
        name: "Resurrection",
        band: "judah",
        startYear: 33,
        rank: 1,
      }),
    ];

    const layout = computeTimelineLayout({
      bands: BANDS,
      records: gospels,
      originIndex: toIndex(33) - 60,
      pxPerYear: 4,
      width: 720,
      selectedId: null,
      highlightedIds: [],
    });

    assertNoBandOverlaps(layout);
    const judah = layout.bands.find((b) => b.id === "judah");
    assert.ok(judah);
    assert.equal(judah.items.length, 2);
    assert.notEqual(judah.items[0].lane, judah.items[1].lane);
  });

  it("clusters overflow cleanly without +1 pills and always promotes selected/highlighted items", () => {
    const burst: TimelineRecord[] = Array.from({ length: 15 }, (_, idx) =>
      rec({
        id: `event-${idx}`,
        name: `Event ${idx}`,
        band: "later",
        startYear: 62,
        rank: idx < 4 ? 1 : 3,
      }),
    );

    const layout = computeTimelineLayout({
      bands: BANDS,
      records: burst,
      originIndex: toIndex(62) - 80,
      pxPerYear: 2.5,
      width: 720,
      selectedId: "event-14",
      highlightedIds: ["event-13"],
    });

    assertNoBandOverlaps(layout);
    const later = layout.bands.find((b) => b.id === "later");
    assert.ok(later);
    assert.ok(later.items.some((i) => i.record.id === "event-14"));
    assert.ok(later.items.some((i) => i.record.id === "event-13"));
    assert.ok(later.clusters.length >= 1);
    for (const cluster of later.clusters) {
      assert.ok(cluster.records.length >= 2, `Expected >=2 records in cluster, got ${cluster.records.length}`);
      assert.notEqual(cluster.label, "+1 more");
    }
  });

  it("flips point pills near the right viewport edge to right-aligned inside [4, width - 4]", () => {
    const edge: TimelineRecord[] = [
      rec({
        id: "edge-event",
        name: "Babylon falls to Cyrus",
        band: "persia",
        startYear: -539,
        rank: 1,
      }),
    ];

    const width = 720;
    const pxPerYear = 2;
    const originIndex = toIndex(-539) - (width - 12) / pxPerYear;

    const layout = computeTimelineLayout({
      bands: BANDS,
      records: edge,
      originIndex,
      pxPerYear,
      width,
      selectedId: null,
      highlightedIds: [],
    });

    const persia = layout.bands.find((b) => b.id === "persia");
    assert.ok(persia);
    assert.equal(persia.items.length, 1);
    const item = persia.items[0];
    assert.equal(item.align, "right");
    assert.ok(item.left >= 4);
    assert.ok(item.right <= width - 4);
  });

  it("produces contiguous cumulative band tops summing to totalHeight", () => {
    const layout = computeTimelineLayout({
      bands: BANDS,
      records: CREATION_RECORDS,
      originIndex: -24,
      pxPerYear: 0.5,
      width: 720,
      selectedId: null,
      highlightedIds: [],
    });

    let cursor = 0;
    for (const band of layout.bands) {
      assert.equal(band.top, cursor);
      assert.ok(band.height > 0);
      cursor += band.height;
    }
    assert.equal(layout.totalHeight, cursor);
  });

  it("enforces a generous minimum 4-track swimlane height even on empty or sparse bands", () => {
    assert.equal(MIN_BAND_LANES, 4);
    assert.equal(MIN_BAND_H, 116);

    const layout = computeTimelineLayout({
      bands: BANDS,
      records: [
        rec({ id: "single-pt", name: "Single Point", band: "egypt", startYear: -1500, rank: 1 }),
      ],
      originIndex: -24,
      pxPerYear: 0.5,
      width: 720,
      selectedId: null,
      highlightedIds: [],
    });

    for (const band of layout.bands) {
      assert.ok(band.laneCount >= MIN_BAND_LANES, `${band.id} laneCount ${band.laneCount} < 4`);
      assert.ok(band.height >= MIN_BAND_H, `${band.id} height ${band.height} < ${MIN_BAND_H}`);
    }
  });

  it("preserves full-timeline band heights and item vertical track offsets across horizontal pan and width changes without overlaps", () => {
    const denseSpanStart = -2500;
    const records: TimelineRecord[] = [
      // Long span that will cross left viewport edges during panning
      rec({
        id: "long-patriarch",
        name: "Long Span Patriarch",
        type: "person",
        spanKind: "life",
        band: "patriarchs",
        startYear: denseSpanStart,
        endYear: -1700,
        rank: 1,
      }),
      // Dense 7-event overlap in one region of patriarchs (forces 7+ tracks across full timeline)
      ...Array.from({ length: 7 }, (_, idx) =>
        rec({
          id: `dense-${idx}`,
          name: `Dense Event ${idx}`,
          band: "patriarchs",
          startYear: denseSpanStart + 50,
          rank: 1,
        }),
      ),
      // Sparse later events in the same band (including tight pair to stress right-edge flipping)
      rec({
        id: "sparse-left",
        name: "Sparse Preceding Event",
        band: "patriarchs",
        startYear: -1450,
        rank: 1,
      }),
      rec({
        id: "sparse-right",
        name: "Sparse Right Edge Event",
        band: "patriarchs",
        startYear: -1330,
        rank: 1,
      }),
    ];

    const pxPerYear = 1.5;
    const tracks = precomputeTimelineTracks({
      bands: BANDS,
      records,
      pxPerYear,
      selectedId: null,
      highlightedIds: [],
    });

    const patriarchsTrack = tracks.bands.find((b) => b.id === "patriarchs");
    assert.ok(patriarchsTrack);
    assert.ok(
      patriarchsTrack.laneCount >= 7,
      `Expected >=7 precomputed lanes, got ${patriarchsTrack.laneCount}`,
    );

    const baselineHeights = tracks.bands.map((b) => ({
      id: b.id,
      top: b.top,
      height: b.height,
      laneCount: b.laneCount,
    }));
    const expectedLanes = new Map<string, { lane: number; top: number }>();
    for (const item of patriarchsTrack.items) {
      expectedLanes.set(item.record.id, { lane: item.lane, top: item.top });
    }

    // Sweep originIndex across the full range (including far-away windows where dense cluster is off-screen,
    // mid-span left-edge clipping positions, and right-edge point flipping positions) across two widths.
    const widths = [320, 720];
    const startOrigin = toIndex(-3000);
    const endOrigin = toIndex(-1000);

    for (const width of widths) {
      for (let origin = startOrigin; origin <= endOrigin; origin += 60) {
        const layout = projectTimelineLayout(tracks, { originIndex: origin, width });
        assertNoBandOverlaps(layout);
        assert.equal(layout.totalHeight, tracks.totalHeight);

        assert.deepEqual(
          layout.bands.map((b) => ({
            id: b.id,
            top: b.top,
            height: b.height,
            laneCount: b.laneCount,
          })),
          baselineHeights,
        );

        const pBand = layout.bands.find((b) => b.id === "patriarchs");
        assert.ok(pBand);
        for (const placed of pBand.items) {
          const expected = expectedLanes.get(placed.record.id);
          assert.ok(expected);
          assert.equal(placed.lane, expected.lane);
          assert.equal(placed.top, expected.top);
        }
      }
    }
  });
});
