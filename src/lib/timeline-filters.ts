import type { BandId } from "../data/bands.ts";
import type { TimelineRecord, TimelineScope } from "../data/timeline.ts";

export type RecordCategory = "people" | "reigns" | "events" | "books";
export type MapLens = "all" | "quran";

export interface MapFilters {
  categories: Record<RecordCategory, boolean>;
  hiddenBands: BandId[];
  lens: MapLens;
  showWorldHistory: boolean;
  showFolklore: boolean;
}

export const ALL_CATEGORIES: readonly RecordCategory[] = ["people", "reigns", "events", "books"];

export function createDefaultFilters(): MapFilters {
  return {
    categories: {
      people: true,
      reigns: true,
      events: true,
      books: true,
    },
    hiddenBands: [],
    lens: "all",
    showWorldHistory: true,
    showFolklore: true,
  };
}

export function categoryOfRecord(record: TimelineRecord): RecordCategory | null {
  if (record.type === "nation") return null;
  if (record.spanKind === "reign") return "reigns";
  if (record.type === "person") return "people";
  if (record.type === "book") return "books";
  return "events";
}

export function scopeOfRecord(record: TimelineRecord): TimelineScope {
  return record.scope ?? "biblical";
}

export function isWorldHistoryRecord(record: TimelineRecord): boolean {
  return scopeOfRecord(record) === "world";
}

export function isFolkloreRecord(record: TimelineRecord): boolean {
  return scopeOfRecord(record) === "folklore";
}

export function isQuranParallelRecord(record: TimelineRecord): boolean {
  return Boolean(record.quran) || record.id === "quran";
}

export function hasActiveFilters(filters: MapFilters): boolean {
  return (
    filters.lens !== "all" ||
    !filters.showWorldHistory ||
    !filters.showFolklore ||
    filters.hiddenBands.length > 0 ||
    ALL_CATEGORIES.some((category) => !filters.categories[category])
  );
}

export function countActiveFilters(filters: MapFilters): number {
  let count = 0;
  for (const category of ALL_CATEGORIES) {
    if (!filters.categories[category]) count += 1;
  }
  if (filters.hiddenBands.length > 0) count += 1;
  if (filters.lens !== "all") count += 1;
  if (!filters.showWorldHistory) count += 1;
  if (!filters.showFolklore) count += 1;
  return count;
}

export function isRecordVisible(record: TimelineRecord, filters: MapFilters): boolean {
  if (filters.hiddenBands.includes(record.band)) return false;
  if (record.type === "nation") return true;
  const scope = scopeOfRecord(record);
  if (
    scope === "world" &&
    !filters.showWorldHistory &&
    !(filters.lens === "quran" && isQuranParallelRecord(record))
  ) {
    return false;
  }
  if (scope === "folklore" && (!filters.showFolklore || !filters.showWorldHistory)) {
    return false;
  }
  const category = categoryOfRecord(record);
  if (!category) return true;
  return filters.categories[category];
}

export function filterBands<T extends { readonly id: BandId }>(
  bands: readonly T[],
  filters?: MapFilters,
): T[] {
  if (!filters || filters.hiddenBands.length === 0) return [...bands];
  const hidden = new Set(filters.hiddenBands);
  const visible = bands.filter((band) => !hidden.has(band.id));
  return visible.length > 0 ? visible : [...bands];
}
