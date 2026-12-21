import type { TimelineRecord } from "../data/timeline.ts";
import { isRecordVisible, type MapFilters } from "./timeline-filters.ts";
import { clamp } from "./timeline-viewport.ts";
import { SPAN, fromIndex, toIndex } from "./years.ts";

export interface TimeSliceSnapshot {
  year: number;
  nations: TimelineRecord[];
  reigns: TimelineRecord[];
  people: TimelineRecord[];
  events: TimelineRecord[];
  books: TimelineRecord[];
  nearbyEvents: TimelineRecord[];
  activeIds: string[];
}

export function yearFromStageX(x: number, originIndex: number, pxPerYear: number): number {
  const safePx = Math.max(0.01, pxPerYear);
  const idx = clamp(Math.round(originIndex + x / safePx), 0, SPAN - 1);
  return fromIndex(idx);
}

export function stepSliceYear(year: number, delta: number): number {
  const idx = clamp(Math.round(toIndex(year) + delta), 0, SPAN - 1);
  return fromIndex(idx);
}

function byRankThenStart(a: TimelineRecord, b: TimelineRecord): number {
  return a.rank - b.rank || a.startYear - b.startYear || a.name.localeCompare(b.name);
}

export function recordsAtYear(
  year: number,
  records: readonly TimelineRecord[],
  filters?: MapFilters,
): TimeSliceSnapshot {
  const nations: TimelineRecord[] = [];
  const reigns: TimelineRecord[] = [];
  const people: TimelineRecord[] = [];
  const events: TimelineRecord[] = [];
  const books: TimelineRecord[] = [];

  for (const record of records) {
    if (filters && !isRecordVisible(record, filters)) continue;
    const isActive =
      record.endYear != null
        ? Math.min(record.startYear, record.endYear) <= year &&
          Math.max(record.startYear, record.endYear) >= year
        : record.startYear === year;
    if (!isActive) continue;

    if (record.type === "nation") nations.push(record);
    else if (record.spanKind === "reign") reigns.push(record);
    else if (record.type === "person") people.push(record);
    else if (record.type === "book") books.push(record);
    else events.push(record);
  }

  nations.sort(byRankThenStart);
  reigns.sort(byRankThenStart);
  people.sort(byRankThenStart);
  events.sort(byRankThenStart);
  books.sort(byRankThenStart);

  let nearbyEvents: TimelineRecord[] = [];
  if (events.length === 0) {
    const yearIdx = toIndex(year);
    nearbyEvents = records
      .filter((record) => {
        if (record.type !== "event") return false;
        if (filters && !isRecordVisible(record, filters)) return false;
        return Math.abs(toIndex(record.startYear) - yearIdx) <= 3;
      })
      .sort(
        (a, b) =>
          Math.abs(toIndex(a.startYear) - yearIdx) - Math.abs(toIndex(b.startYear) - yearIdx) ||
          byRankThenStart(a, b),
      )
      .slice(0, 4);
  }

  const activeIds = [
    ...nations.map((r) => r.id),
    ...reigns.map((r) => r.id),
    ...people.map((r) => r.id),
    ...events.map((r) => r.id),
    ...books.map((r) => r.id),
  ];

  return {
    year,
    nations,
    reigns,
    people,
    events,
    books,
    nearbyEvents,
    activeIds,
  };
}
