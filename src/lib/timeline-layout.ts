import type { BandId } from "../data/bands.ts";
import type { TimelineRecord } from "../data/timeline.ts";
import {
  filterBands,
  isQuranParallelRecord,
  isRecordVisible,
  type MapFilters,
} from "./timeline-filters.ts";
import { toIndex, yearsBetween } from "./years.ts";

export const LANE_H = 26;
export const ITEM_H = 22;
export const TOUCH_LANE_H = 34;
export const TOUCH_ITEM_H = 28;
export const BAND_PAD_Y = 6;
export const MIN_BAND_LANES = 4;
export const MIN_BAND_H = BAND_PAD_Y * 2 + MIN_BAND_LANES * LANE_H;
export const LANE_GAP_X = 8;
export const CLUSTER_MERGE_X = 92;

export interface PlacedItem {
  record: TimelineRecord;
  kind: "person" | "era" | "point";
  lane: number;
  left: number;
  right: number;
  width: number;
  top: number;
  barLeft: number;
  barRight: number;
  anchorX: number;
  align: "left" | "right";
  label: string;
  clipsLeft: boolean;
  clipsRight: boolean;
}

export interface PlacedCluster {
  id: string;
  band: BandId;
  lane: number;
  left: number;
  right: number;
  width: number;
  top: number;
  anchorX: number;
  label: string;
  minYear: number;
  maxYear: number;
  records: TimelineRecord[];
}

export interface BandLayout {
  id: BandId;
  label: string;
  hint: string;
  nation: TimelineRecord | null;
  top: number;
  height: number;
  laneCount: number;
  items: PlacedItem[];
  clusters: PlacedCluster[];
}

export interface TimelineLayout {
  bands: BandLayout[];
  totalHeight: number;
}

export interface TrackInput {
  bands: readonly { readonly id: BandId; readonly label: string; readonly hint: string }[];
  records: readonly TimelineRecord[];
  pxPerYear: number;
  selectedId: string | null;
  highlightedIds: readonly string[];
  filters?: MapFilters;
  compareId?: string | null;
  touchCompact?: boolean;
}

export interface LayoutInput extends TrackInput {
  originIndex: number;
  width: number;
}

export interface PrecomputedItem {
  record: TimelineRecord;
  kind: "person" | "era" | "point";
  lane: number;
  top: number;
  worldStart: number;
  worldEnd: number;
  worldLeft: number;
  worldRight: number;
  worldBarLeft: number;
  worldBarRight: number;
  worldAnchorX: number;
  estPillW: number;
  label: string;
}

export interface PrecomputedCluster {
  id: string;
  band: BandId;
  lane: number;
  top: number;
  worldLeft: number;
  worldRight: number;
  width: number;
  worldAnchorX: number;
  label: string;
  minYear: number;
  maxYear: number;
  records: TimelineRecord[];
}

export interface PrecomputedBand {
  id: BandId;
  label: string;
  hint: string;
  nation: TimelineRecord | null;
  top: number;
  height: number;
  laneCount: number;
  items: PrecomputedItem[];
  clusters: PrecomputedCluster[];
}

export interface TimelineTracks {
  pxPerYear: number;
  bands: PrecomputedBand[];
  totalHeight: number;
}

interface Candidate {
  record: TimelineRecord;
  kind: "person" | "era" | "point";
  worldStart: number;
  worldEnd: number;
  isSpan: boolean;
  promoted: boolean;
  eligible: boolean;
  prio: number;
  worldLeft: number;
  worldRight: number;
  worldBarLeft: number;
  worldBarRight: number;
  worldAnchorX: number;
  estPillW: number;
  label: string;
}

interface Interval {
  left: number;
  right: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function maxLanesForZoom(pxPerYear: number): number {
  if (pxPerYear < 0.3) return 4;
  if (pxPerYear < 1.2) return 6;
  return 8;
}

function hasOverlap(intervals: Interval[], left: number, right: number): boolean {
  return intervals.some(
    (iv) => !(right + LANE_GAP_X <= iv.left || left >= iv.right + LANE_GAP_X),
  );
}

function findOpenLane(laneIntervals: Interval[][], left: number, right: number): number {
  for (let i = 0; i < laneIntervals.length; i++) {
    if (!hasOverlap(laneIntervals[i], left, right)) return i;
  }
  return -1;
}

function toPrecomputedItem(candidate: Candidate, lane: number, laneH: number): PrecomputedItem {
  return {
    record: candidate.record,
    kind: candidate.kind,
    lane,
    top: BAND_PAD_Y + lane * laneH + 2,
    worldStart: candidate.worldStart,
    worldEnd: candidate.worldEnd,
    worldLeft: candidate.worldLeft,
    worldRight: candidate.worldRight,
    worldBarLeft: candidate.worldBarLeft,
    worldBarRight: candidate.worldBarRight,
    worldAnchorX: candidate.worldAnchorX,
    estPillW: candidate.estPillW,
    label: candidate.label,
  };
}

export function precomputeTimelineTracks({
  bands,
  records,
  pxPerYear,
  selectedId,
  highlightedIds,
  filters,
  compareId,
  touchCompact = false,
}: TrackInput): TimelineTracks {
  const laneH = touchCompact ? TOUCH_LANE_H : LANE_H;
  const minBandH = BAND_PAD_Y * 2 + MIN_BAND_LANES * laneH;
  const highlightSet = new Set(highlightedIds);
  const maxLanes = maxLanesForZoom(pxPerYear);
  const activeBands = filterBands(bands, filters);

  const byBand = new Map<BandId, TimelineRecord[]>();
  for (const band of activeBands) byBand.set(band.id, []);
  for (const record of records) {
    byBand.get(record.band)?.push(record);
  }

  let runningTop = 0;
  const bandTracks: PrecomputedBand[] = [];

  for (const band of activeBands) {
    const bandRecords = byBand.get(band.id) ?? [];
    const nation = bandRecords.find((r) => r.type === "nation") ?? null;
    const candidates: Candidate[] = [];

    for (const record of bandRecords) {
      if (record.type === "nation") continue;
      if (filters && !isRecordVisible(record, filters)) continue;
      const worldStart = toIndex(record.startYear) * pxPerYear;
      const worldEnd = toIndex(record.endYear ?? record.startYear) * pxPerYear;

      const isSpan = record.endYear != null;
      const kind: Candidate["kind"] =
        isSpan && record.type === "person" ? "person" : isSpan ? "era" : "point";

      const isSelected = record.id === selectedId;
      const isCompared = record.id === compareId;
      const isHighlighted = highlightSet.has(record.id);
      const isQuranPromoted = filters?.lens === "quran" && isQuranParallelRecord(record);
      const promoted = isSelected || isCompared || isHighlighted || isQuranPromoted;
      const eligible =
        promoted ||
        record.rank === 1 ||
        (record.rank === 2 && (isSpan ? pxPerYear >= 0.35 : pxPerYear >= 0.6)) ||
        (record.rank === 3 && (isSpan ? pxPerYear >= 1.2 : pxPerYear >= 2.0));

      let label = record.name;
      if (record.type === "person" && record.spanKind === "life" && record.endYear != null) {
        if (Math.abs(worldEnd - worldStart) > 90) {
          label = `${record.name} · ${yearsBetween(record.startYear, record.endYear)}`;
        }
      }

      const estPillW = Math.min(
        isSpan ? 220 : 180,
        Math.max(56, Math.ceil(label.length * 7.4) + 28),
      );

      let worldLeft: number;
      let worldRight: number;
      let worldBarLeft: number;
      let worldBarRight: number;
      let worldAnchorX: number;

      if (isSpan) {
        const spanStart = Math.min(worldStart, worldEnd);
        const spanEnd = Math.max(worldStart, worldEnd);
        worldBarLeft = spanStart;
        worldBarRight = Math.max(spanStart + 10, spanEnd);
        worldLeft = worldBarLeft;
        worldRight = Math.max(worldBarRight, worldBarLeft + estPillW);
        worldAnchorX = worldBarLeft;
      } else {
        worldAnchorX = worldStart;
        worldLeft = worldAnchorX - 8;
        worldRight = worldLeft + estPillW;
        worldBarLeft = worldAnchorX;
        worldBarRight = worldAnchorX;
      }

      const prio = record.rank * 2 + (isSpan ? 0 : 1);

      candidates.push({
        record,
        kind,
        worldStart,
        worldEnd,
        isSpan,
        promoted,
        eligible,
        prio,
        worldLeft,
        worldRight,
        worldBarLeft,
        worldBarRight,
        worldAnchorX,
        estPillW,
        label,
      });
    }

    const byPriority = (a: Candidate, b: Candidate) =>
      a.prio - b.prio ||
      a.worldLeft - b.worldLeft ||
      a.record.startYear - b.record.startYear ||
      a.record.id.localeCompare(b.record.id);

    const eligibleItems = candidates.filter((c) => c.eligible).sort(byPriority);
    const deferredItems = candidates.filter((c) => !c.eligible).sort(byPriority);

    const laneIntervals: Interval[][] = [];
    const placed: PrecomputedItem[] = [];
    const overflow: Candidate[] = [];

    // Pass 1: Place eligible items, opening new lanes up to maxLanes (or unconditionally for selected/highlighted).
    for (const item of eligibleItems) {
      let lane = findOpenLane(laneIntervals, item.worldLeft, item.worldRight);
      if (lane === -1) {
        if (laneIntervals.length < maxLanes || item.promoted) {
          lane = laneIntervals.length;
          laneIntervals.push([]);
        } else {
          overflow.push(item);
          continue;
        }
      }
      laneIntervals[lane].push({ left: item.worldLeft, right: item.worldRight });
      placed.push(toPrecomputedItem(item, lane, laneH));
    }

    // Pass 2: Opportunistically fill unused space in already-open lanes (or lane 0) with deferred items.
    const pass2LaneCap = Math.max(1, laneIntervals.length);
    for (const item of deferredItems) {
      let lane = findOpenLane(laneIntervals, item.worldLeft, item.worldRight);
      if (lane === -1 && laneIntervals.length < pass2LaneCap) {
        lane = laneIntervals.length;
        laneIntervals.push([]);
      }
      if (lane !== -1) {
        laneIntervals[lane].push({ left: item.worldLeft, right: item.worldRight });
        placed.push(toPrecomputedItem(item, lane, laneH));
      } else {
        overflow.push(item);
      }
    }

    // Pass 3: Group remaining overflow items into horizontal clusters; promote singletons so "+1 more" never appears.
    overflow.sort((a, b) => a.worldAnchorX - b.worldAnchorX || a.record.rank - b.record.rank);
    const buckets: Candidate[][] = [];
    for (const item of overflow) {
      const lastBucket = buckets[buckets.length - 1];
      if (
        lastBucket &&
        Math.abs(item.worldAnchorX - lastBucket[0].worldAnchorX) <= CLUSTER_MERGE_X
      ) {
        lastBucket.push(item);
      } else {
        buckets.push([item]);
      }
    }

    const clusters: PrecomputedCluster[] = [];
    buckets.forEach((bucket, idx) => {
      if (bucket.length === 1) {
        const single = bucket[0];
        let lane = findOpenLane(laneIntervals, single.worldLeft, single.worldRight);
        if (lane === -1) {
          lane = laneIntervals.length;
          laneIntervals.push([]);
        }
        laneIntervals[lane].push({ left: single.worldLeft, right: single.worldRight });
        placed.push(toPrecomputedItem(single, lane, laneH));
        return;
      }

      const sortedRecords = bucket
        .map((b) => b.record)
        .sort((a, b) => a.startYear - b.startYear || a.rank - b.rank || a.name.localeCompare(b.name));
      const label = `+${sortedRecords.length} more`;
      const clusterW = Math.max(64, Math.ceil(label.length * 7.4) + 20);
      const avgAnchorX = bucket.reduce((sum, b) => sum + b.worldAnchorX, 0) / bucket.length;
      const worldLeft = avgAnchorX - clusterW / 2;
      const worldRight = worldLeft + clusterW;
      let lane = findOpenLane(laneIntervals, worldLeft, worldRight);
      if (lane === -1) {
        lane = laneIntervals.length;
        laneIntervals.push([]);
      }
      laneIntervals[lane].push({ left: worldLeft, right: worldRight });

      let minYear = Infinity;
      let maxYear = -Infinity;
      for (const r of sortedRecords) {
        if (r.startYear < minYear) minYear = r.startYear;
        const end = r.endYear ?? r.startYear;
        if (end > maxYear) maxYear = end;
      }

      clusters.push({
        id: `${band.id}-cluster-${idx}-${sortedRecords[0].id}`,
        band: band.id,
        lane,
        top: BAND_PAD_Y + lane * laneH + 2,
        worldLeft,
        worldRight,
        width: clusterW,
        worldAnchorX: avgAnchorX,
        label,
        minYear,
        maxYear,
        records: sortedRecords,
      });
    });

    const laneCount = Math.max(MIN_BAND_LANES, laneIntervals.length);
    const height = Math.max(minBandH, BAND_PAD_Y * 2 + laneCount * laneH);

    bandTracks.push({
      id: band.id,
      label: band.label,
      hint: band.hint,
      nation,
      top: runningTop,
      height,
      laneCount,
      items: placed,
      clusters,
    });

    runningTop += height;
  }

  return {
    pxPerYear,
    bands: bandTracks,
    totalHeight: runningTop,
  };
}

type LaneEntry =
  | { kind: "item"; item: PrecomputedItem; worldLeft: number }
  | { kind: "cluster"; cluster: PrecomputedCluster; worldLeft: number };

export function projectTimelineLayout(
  tracks: TimelineTracks,
  { originIndex, width }: { originIndex: number; width: number },
): TimelineLayout {
  const safeWidth = Math.max(120, width);
  const originX = originIndex * tracks.pxPerYear;
  const maxCap = Math.max(56, safeWidth - 8);

  const bands: BandLayout[] = tracks.bands.map((band) => {
    const byLane = new Map<number, LaneEntry[]>();
    const addToLane = (lane: number, entry: LaneEntry) => {
      const list = byLane.get(lane);
      if (list) list.push(entry);
      else byLane.set(lane, [entry]);
    };

    for (const item of band.items) {
      if (item.worldRight - originX < -40 || item.worldLeft - originX > safeWidth + 40) continue;
      addToLane(item.lane, { kind: "item", item, worldLeft: item.worldLeft });
    }

    for (const cluster of band.clusters) {
      if (cluster.worldRight - originX < -40 || cluster.worldLeft - originX > safeWidth + 40) {
        continue;
      }
      addToLane(cluster.lane, { kind: "cluster", cluster, worldLeft: cluster.worldLeft });
    }

    const items: PlacedItem[] = [];
    const clusters: PlacedCluster[] = [];

    for (const entries of byLane.values()) {
      entries.sort((a, b) => a.worldLeft - b.worldLeft);
      let prevRight = -Infinity;

      for (const entry of entries) {
        if (entry.kind === "cluster") {
          const { cluster } = entry;
          const left = cluster.worldLeft - originX;
          const right = cluster.worldRight - originX;
          const anchorX = cluster.worldAnchorX - originX;
          clusters.push({
            id: cluster.id,
            band: cluster.band,
            lane: cluster.lane,
            left,
            right,
            width: cluster.width,
            top: cluster.top,
            anchorX,
            label: cluster.label,
            minYear: cluster.minYear,
            maxYear: cluster.maxYear,
            records: cluster.records,
          });
          prevRight = right;
          continue;
        }

        const { item } = entry;
        const rawLeft = item.worldLeft - originX;
        const rawRight = item.worldRight - originX;
        const pillW = Math.min(maxCap, item.estPillW);

        if (item.kind !== "point") {
          const rawBarLeft = item.worldBarLeft - originX;
          const rawBarRight = item.worldBarRight - originX;
          let boxLeft: number;
          let boxRight: number;

          if (rawLeft < 4) {
            if (rawRight - 4 >= pillW) {
              boxLeft = 4;
              boxRight = Math.min(safeWidth - 4, rawRight);
            } else {
              boxRight = rawRight;
              boxLeft = Math.max(rawLeft, rawRight - pillW);
            }
          } else {
            boxLeft = rawLeft;
            if (rawLeft <= safeWidth - 4) {
              boxRight = Math.min(rawRight, Math.max(safeWidth - 4, rawLeft + pillW));
            } else {
              boxRight = Math.min(rawRight, rawLeft + pillW);
            }
          }

          const barLeft = clamp(rawBarLeft, boxLeft, boxRight);
          const barRight = clamp(rawBarRight, barLeft, boxRight);
          const clipsLeft = rawBarLeft < boxLeft;
          const clipsRight = rawBarRight > boxRight;

          items.push({
            record: item.record,
            kind: item.kind,
            lane: item.lane,
            left: boxLeft,
            right: boxRight,
            width: boxRight - boxLeft,
            top: item.top,
            barLeft,
            barRight,
            anchorX: barLeft,
            align: "left",
            label: item.label,
            clipsLeft,
            clipsRight,
          });
          prevRight = boxRight;
        } else {
          const rawAnchorX = item.worldAnchorX - originX;
          let align: "left" | "right" = "left";
          let boxLeft = rawLeft;
          let boxRight = rawLeft + pillW;
          let anchorX = rawAnchorX;

          if (rawAnchorX >= 8 && rawAnchorX <= safeWidth - 4 && boxRight > safeWidth - 4) {
            const flippedRight = Math.min(safeWidth - 4, rawAnchorX + 8);
            const flippedLeft = Math.max(4, flippedRight - pillW);
            if (flippedLeft >= prevRight + LANE_GAP_X) {
              align = "right";
              boxLeft = flippedLeft;
              boxRight = flippedRight;
              anchorX = clamp(rawAnchorX, 8, Math.max(8, safeWidth - 8));
            }
          }

          items.push({
            record: item.record,
            kind: item.kind,
            lane: item.lane,
            left: boxLeft,
            right: boxRight,
            width: boxRight - boxLeft,
            top: item.top,
            barLeft: anchorX,
            barRight: anchorX,
            anchorX,
            align,
            label: item.label,
            clipsLeft: false,
            clipsRight: false,
          });
          prevRight = boxRight;
        }
      }
    }

    return {
      id: band.id,
      label: band.label,
      hint: band.hint,
      nation: band.nation,
      top: band.top,
      height: band.height,
      laneCount: band.laneCount,
      items,
      clusters,
    };
  });

  return {
    bands,
    totalHeight: tracks.totalHeight,
  };
}

export function computeTimelineLayout(input: LayoutInput): TimelineLayout {
  return projectTimelineLayout(precomputeTimelineTracks(input), {
    originIndex: input.originIndex,
    width: input.width,
  });
}
