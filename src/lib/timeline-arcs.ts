import { childrenOf, kinMember, spousesOf } from "../data/kinship.ts";
import { recordById, type TimelineRecord } from "../data/timeline.ts";
import { ITEM_H, type TimelineTracks } from "./timeline-layout.ts";
import { clamp } from "./timeline-viewport.ts";
import { toIndex } from "./years.ts";

export type ArcKind = "kin" | "related";

export interface TimelineArc {
  id: string;
  sourceId: string;
  targetId: string;
  targetName: string;
  kind: ArcKind;
  relation: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  path: string;
  offscreen: "left" | "right" | null;
  edgeY: number;
}

interface Anchor {
  record: TimelineRecord;
  x: number;
  y: number;
}

export function computeTimelineArcs({
  selectedId,
  tracks,
  originIndex,
  width,
  maxArcs = 14,
}: {
  selectedId: string | null;
  tracks: TimelineTracks;
  originIndex: number;
  width: number;
  maxArcs?: number;
}): TimelineArc[] {
  if (!selectedId || tracks.bands.length === 0) return [];

  const safeWidth = Math.max(120, width);
  const originX = originIndex * tracks.pxPerYear;
  const anchors = new Map<string, Anchor>();

  for (const band of tracks.bands) {
    if (band.nation) {
      const nation = band.nation;
      const startIdx = toIndex(nation.startYear);
      const endIdx = toIndex(nation.endYear ?? nation.startYear);
      const midX = ((startIdx + endIdx) / 2) * tracks.pxPerYear - originX;
      anchors.set(nation.id, {
        record: nation,
        x: midX,
        y: band.top + band.height / 2,
      });
    }

    for (const item of band.items) {
      const x =
        item.kind === "point"
          ? item.worldAnchorX - originX
          : (item.worldBarLeft + item.worldBarRight) / 2 - originX;
      anchors.set(item.record.id, {
        record: item.record,
        x,
        y: band.top + item.top + ITEM_H / 2,
      });
    }

    for (const cluster of band.clusters) {
      const x = cluster.worldAnchorX - originX;
      const y = band.top + cluster.top + ITEM_H / 2;
      for (const rec of cluster.records) {
        if (!anchors.has(rec.id)) {
          anchors.set(rec.id, { record: rec, x, y });
        }
      }
    }
  }

  const sourceAnchor = anchors.get(selectedId);
  if (!sourceAnchor) return [];

  const sourceRecord = sourceAnchor.record ?? recordById(selectedId);
  const targets = new Map<string, { kind: ArcKind; relation: string }>();

  const addTarget = (id: string | undefined, kind: ArcKind, relation: string) => {
    if (!id || id === selectedId || targets.has(id) || !anchors.has(id)) return;
    targets.set(id, { kind, relation });
  };

  const kin = kinMember(selectedId);
  if (kin) {
    addTarget(kin.fatherId, "kin", "Father");
    addTarget(kin.motherId, "kin", "Mother");
    for (const spouse of spousesOf(selectedId)) {
      addTarget(spouse.id, "kin", "Spouse");
    }
    for (const child of childrenOf(selectedId)) {
      addTarget(child.id, "kin", "Child");
    }
  }

  for (const relId of sourceRecord?.relatedIds ?? []) {
    addTarget(relId, "related", "Related");
  }

  const candidates = [...targets.entries()]
    .map(([targetId, meta]) => {
      const target = anchors.get(targetId)!;
      const offscreen: TimelineArc["offscreen"] =
        target.x < 0 ? "left" : target.x > safeWidth ? "right" : null;
      return {
        targetId,
        target,
        kind: meta.kind,
        relation: meta.relation,
        offscreen,
        dist: Math.abs(target.x - sourceAnchor.x),
      };
    })
    .sort((a, b) => {
      const aOff = a.offscreen ? 1 : 0;
      const bOff = b.offscreen ? 1 : 0;
      if (aOff !== bOff) return aOff - bOff;
      if (a.kind !== b.kind) return a.kind === "kin" ? -1 : 1;
      return a.dist - b.dist || a.target.record.name.localeCompare(b.target.record.name);
    })
    .slice(0, maxArcs);

  return candidates.map(({ targetId, target, kind, relation, offscreen }) => {
    const x1 = sourceAnchor.x;
    const y1 = sourceAnchor.y;
    const x2 = target.x;
    const y2 = target.y;

    const dx1 = clamp(x1, 4, Math.max(4, safeWidth - 4));
    const dx2 =
      offscreen === "left" ? 6 : offscreen === "right" ? Math.max(6, safeWidth - 6) : x2;
    const dy2 = offscreen ? y1 + (y2 - y1) * 0.75 : y2;
    const edgeY = clamp(dy2, 16, Math.max(16, tracks.totalHeight - 16));

    let path: string;
    if (Math.abs(dy2 - y1) < 12) {
      const arch = y1 < 44 ? 26 : -26;
      const cx1 = dx1 + (dx2 - dx1) * 0.3;
      const cx2 = dx1 + (dx2 - dx1) * 0.7;
      path = `M ${dx1.toFixed(1)} ${y1.toFixed(1)} C ${cx1.toFixed(1)} ${(y1 + arch).toFixed(1)}, ${cx2.toFixed(1)} ${(dy2 + arch).toFixed(1)}, ${dx2.toFixed(1)} ${dy2.toFixed(1)}`;
    } else {
      const mx = (dx1 + dx2) / 2;
      path = `M ${dx1.toFixed(1)} ${y1.toFixed(1)} C ${mx.toFixed(1)} ${y1.toFixed(1)}, ${mx.toFixed(1)} ${dy2.toFixed(1)}, ${dx2.toFixed(1)} ${dy2.toFixed(1)}`;
    }

    return {
      id: `${selectedId}->${targetId}`,
      sourceId: selectedId,
      targetId,
      targetName: target.record.name,
      kind,
      relation,
      x1,
      y1,
      x2,
      y2,
      path,
      offscreen,
      edgeY,
    };
  });
}
