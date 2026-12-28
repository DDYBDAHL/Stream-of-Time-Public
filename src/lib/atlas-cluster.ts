import type { BandId } from "../data/bands.ts";
import type { AtlasPlace } from "../data/places.ts";
import type { TimelineRecord } from "../data/timeline.ts";
import { isQuranParallelRecord, isRecordVisible, type MapFilters } from "./timeline-filters.ts";
import { projectPoint, recordMatchesAtlasEra, type AtlasEraId, type AtlasView } from "./atlas-viewport.ts";

export interface AtlasMarker {
  id: string;
  kind: "single" | "place-stack" | "region-cluster";
  x: number;
  y: number;
  lon: number;
  lat: number;
  records: TimelineRecord[];
  places: AtlasPlace[];
  primaryPlace: AtlasPlace;
  primaryRecord: TimelineRecord;
  hasSelected: boolean;
  hasCompared: boolean;
  hasHighlighted: boolean;
  hasSliceActive: boolean;
  hasQuranParallel: boolean;
  hasStudyMarked: boolean;
  bandId: BandId;
}

export interface BuildAtlasMarkersOptions {
  records: readonly TimelineRecord[];
  placeByRecordId: (recordId: string) => AtlasPlace | undefined;
  view: AtlasView;
  width: number;
  height: number;
  filters: MapFilters;
  eraId: AtlasEraId;
  selectedId: string | null;
  compareId: string | null;
  highlightedIds: readonly string[];
  sliceActiveIds?: ReadonlySet<string> | null;
  studyMarkedIds?: ReadonlySet<string> | null;
  onlyHighlighted?: boolean;
  onlySliceActive?: boolean;
  clusterRadiusPx?: number;
}

interface PlaceBucket {
  place: AtlasPlace;
  x: number;
  y: number;
  records: TimelineRecord[];
  hasSelected: boolean;
  hasCompared: boolean;
  hasHighlighted: boolean;
  hasSliceActive: boolean;
  hasQuranParallel: boolean;
  hasStudyMarked: boolean;
  primaryRecord: TimelineRecord;
  priority: number;
}

function compareForDisplay(a: TimelineRecord, b: TimelineRecord): number {
  const aIsNation = a.type === "nation" ? 1 : 0;
  const bIsNation = b.type === "nation" ? 1 : 0;
  if (aIsNation !== bIsNation) return aIsNation - bIsNation;
  return a.startYear - b.startYear || a.rank - b.rank || a.name.localeCompare(b.name);
}

function pickPrimaryRecord(
  records: TimelineRecord[],
  selectedId: string | null,
  compareId: string | null,
  highlightSet: ReadonlySet<string>,
): TimelineRecord {
  const selected = selectedId ? records.find((r) => r.id === selectedId) : undefined;
  if (selected) return selected;
  const compared = compareId ? records.find((r) => r.id === compareId) : undefined;
  if (compared) return compared;
  const highlighted = records
    .filter((r) => highlightSet.has(r.id) && r.type !== "nation")
    .sort((a, b) => a.rank - b.rank || a.startYear - b.startYear)[0];
  if (highlighted) return highlighted;
  const ranked = [...records].sort((a, b) => {
    const aIsNation = a.type === "nation" ? 1 : 0;
    const bIsNation = b.type === "nation" ? 1 : 0;
    if (aIsNation !== bIsNation) return aIsNation - bIsNation;
    const aIsBook = a.type === "book" ? 1 : 0;
    const bIsBook = b.type === "book" ? 1 : 0;
    if (aIsBook !== bIsBook) return aIsBook - bIsBook;
    return a.rank - b.rank || a.startYear - b.startYear;
  });
  return ranked[0];
}

export function buildAtlasMarkers(opts: BuildAtlasMarkersOptions): {
  markers: AtlasMarker[];
  totalVisibleCount: number;
} {
  const {
    records,
    placeByRecordId,
    view,
    width,
    height,
    filters,
    eraId,
    selectedId,
    compareId,
    highlightedIds,
    sliceActiveIds,
    studyMarkedIds,
    onlyHighlighted = false,
    onlySliceActive = false,
    clusterRadiusPx = 42,
  } = opts;

  const highlightSet = new Set(highlightedIds);
  const byPlace = new Map<string, { place: AtlasPlace; records: TimelineRecord[] }>();
  let totalVisibleCount = 0;

  for (const record of records) {
    const place = placeByRecordId(record.id);
    if (!place) continue;

    const isSelected = record.id === selectedId;
    const isCompared = record.id === compareId;
    const isPinnedKeep = isSelected || isCompared;

    if (!isPinnedKeep) {
      if (!isRecordVisible(record, filters)) continue;
      if (!recordMatchesAtlasEra(record, eraId)) continue;
      if (onlyHighlighted && !highlightSet.has(record.id)) continue;
      if (onlySliceActive && sliceActiveIds && !sliceActiveIds.has(record.id)) continue;
    }

    totalVisibleCount += 1;
    const existing = byPlace.get(place.id);
    if (existing) existing.records.push(record);
    else byPlace.set(place.id, { place, records: [record] });
  }

  const buckets: PlaceBucket[] = [];
  const cullPad = 64;
  for (const { place, records: placeRecords } of byPlace.values()) {
    const { x, y } = projectPoint(place.lon, place.lat, view, width, height);
    if (x < -cullPad || x > width + cullPad || y < -cullPad || y > height + cullPad) {
      continue;
    }
    const sorted = [...placeRecords].sort(compareForDisplay);
    const hasSelected = sorted.some((r) => r.id === selectedId);
    const hasCompared = sorted.some((r) => r.id === compareId);
    const hasHighlighted = sorted.some((r) => highlightSet.has(r.id));
    const hasSliceActive = sliceActiveIds ? sorted.some((r) => sliceActiveIds.has(r.id)) : false;
    const hasQuranParallel = sorted.some((r) => isQuranParallelRecord(r));
    const hasStudyMarked = studyMarkedIds ? sorted.some((r) => studyMarkedIds.has(r.id)) : false;
    const primaryRecord = pickPrimaryRecord(sorted, selectedId, compareId, highlightSet);
    const priority =
      (hasSelected ? 1_000_000 : 0) +
      (hasCompared ? 500_000 : 0) +
      (hasHighlighted ? 100_000 : 0) +
      (hasSliceActive ? 20_000 : 0) +
      sorted.length * 100 +
      (4 - primaryRecord.rank) * 10;

    buckets.push({
      place,
      x,
      y,
      records: sorted,
      hasSelected,
      hasCompared,
      hasHighlighted,
      hasSliceActive,
      hasQuranParallel,
      hasStudyMarked,
      primaryRecord,
      priority,
    });
  }

  // Sort high-priority buckets first so selected/compared/major cities anchor cleanly.
  buckets.sort((a, b) => b.priority - a.priority || a.place.name.localeCompare(b.place.name));

  const radiusSq = clusterRadiusPx * clusterRadiusPx;
  const used = new Set<number>();
  const markers: AtlasMarker[] = [];

  for (let i = 0; i < buckets.length; i += 1) {
    if (used.has(i)) continue;
    const anchor = buckets[i];
    used.add(i);

    const isProtected = anchor.hasSelected || anchor.hasCompared;
    const group: PlaceBucket[] = [anchor];

    // Never swallow a selected or compared city into another city's cluster,
    // and keep protected cities unmerged at their true coordinates.
    if (!isProtected && clusterRadiusPx > 0) {
      for (let j = i + 1; j < buckets.length; j += 1) {
        if (used.has(j)) continue;
        const candidate = buckets[j];
        if (candidate.hasSelected || candidate.hasCompared) continue;
        const dx = candidate.x - anchor.x;
        const dy = candidate.y - anchor.y;
        if (dx * dx + dy * dy <= radiusSq) {
          used.add(j);
          group.push(candidate);
        }
      }
    }

    if (group.length === 1) {
      markers.push({
        id: anchor.records.length === 1 ? `rec:${anchor.records[0].id}` : `place:${anchor.place.id}`,
        kind: anchor.records.length === 1 ? "single" : "place-stack",
        x: anchor.x,
        y: anchor.y,
        lon: anchor.place.lon,
        lat: anchor.place.lat,
        records: anchor.records,
        places: [anchor.place],
        primaryPlace: anchor.place,
        primaryRecord: anchor.primaryRecord,
        hasSelected: anchor.hasSelected,
        hasCompared: anchor.hasCompared,
        hasHighlighted: anchor.hasHighlighted,
        hasSliceActive: anchor.hasSliceActive,
        hasQuranParallel: anchor.hasQuranParallel,
        hasStudyMarked: anchor.hasStudyMarked,
        bandId: anchor.primaryRecord.band,
      });
    } else {
      const mergedRecords = group.flatMap((b) => b.records).sort(compareForDisplay);
      const mergedPlaces = group.map((b) => b.place);
      const totalWeight = group.reduce((acc, b) => acc + b.records.length, 0);
      const largestBucket = group.reduce((best, cur) =>
        cur.records.length > best.records.length ? cur : best,
      );
      const anchorDominates = largestBucket.records.length >= totalWeight * 0.65;
      const x = anchorDominates
        ? largestBucket.x
        : group.reduce((acc, b) => acc + b.x * b.records.length, 0) / totalWeight;
      const y = anchorDominates
        ? largestBucket.y
        : group.reduce((acc, b) => acc + b.y * b.records.length, 0) / totalWeight;
      const lon = anchorDominates
        ? largestBucket.place.lon
        : group.reduce((acc, b) => acc + b.place.lon * b.records.length, 0) / totalWeight;
      const lat = anchorDominates
        ? largestBucket.place.lat
        : group.reduce((acc, b) => acc + b.place.lat * b.records.length, 0) / totalWeight;
      const primaryRecord = pickPrimaryRecord(mergedRecords, selectedId, compareId, highlightSet);
      markers.push({
        id: `cluster:${mergedPlaces.map((p) => p.id).sort().join("+")}`,
        kind: "region-cluster",
        x,
        y,
        lon,
        lat,
        records: mergedRecords,
        places: mergedPlaces,
        primaryPlace: largestBucket.place,
        primaryRecord,
        hasSelected: group.some((b) => b.hasSelected),
        hasCompared: group.some((b) => b.hasCompared),
        hasHighlighted: group.some((b) => b.hasHighlighted),
        hasSliceActive: group.some((b) => b.hasSliceActive),
        hasQuranParallel: group.some((b) => b.hasQuranParallel),
        hasStudyMarked: group.some((b) => b.hasStudyMarked),
        bandId: largestBucket.primaryRecord.band,
      });
    }
  }

  return { markers, totalVisibleCount };
}
