import { findKinshipPath, type KinshipPath } from "../data/kinship.ts";
import { RECORDS, type TimelineRecord } from "../data/timeline.ts";
import { formatYear, yearsBetween } from "./years.ts";

export interface RecordComparison {
  first: TimelineRecord;
  second: TimelineRecord;
  overlaps: boolean;
  overlapStart: number | null;
  overlapEnd: number | null;
  overlapYears: number;
  gapYears: number;
  startToStartYears: number;
  outlivedNote: string | null;
  headline: string;
  bridgeStartYear: number;
  bridgeEndYear: number;
  kinship: KinshipPath | null;
  empires: TimelineRecord[];
  milestones: TimelineRecord[];
}

export function compareRecords(
  a: TimelineRecord,
  b: TimelineRecord,
  allRecords: readonly TimelineRecord[] = RECORDS,
): RecordComparison {
  const aEnd = a.endYear ?? a.startYear;
  const bEnd = b.endYear ?? b.startYear;
  const aFirst =
    a.startYear < b.startYear ||
    (a.startYear === b.startYear && (aEnd < bEnd || (aEnd === bEnd && a.id <= b.id)));
  const first = aFirst ? a : b;
  const second = aFirst ? b : a;

  const fLo = Math.min(first.startYear, first.endYear ?? first.startYear);
  const fHi = Math.max(first.startYear, first.endYear ?? first.startYear);
  const sLo = Math.min(second.startYear, second.endYear ?? second.startYear);
  const sHi = Math.max(second.startYear, second.endYear ?? second.startYear);

  const bridgeStartYear = Math.min(fLo, sLo);
  const bridgeEndYear = Math.max(fHi, sHi);
  const startToStartYears = Math.abs(yearsBetween(first.startYear, second.startYear));

  const maxStart = Math.max(fLo, sLo);
  const minEnd = Math.min(fHi, sHi);
  const overlaps = maxStart <= minEnd;

  let overlapStart: number | null = null;
  let overlapEnd: number | null = null;
  let overlapYears = 0;
  let gapYears = 0;
  let outlivedNote: string | null = null;
  let headline: string;

  if (overlaps) {
    overlapStart = maxStart;
    overlapEnd = minEnd;
    overlapYears = Math.max(0, yearsBetween(overlapStart, overlapEnd));
    headline =
      overlapYears > 0
        ? `Overlapped by ${overlapYears} ${overlapYears === 1 ? "year" : "years"}`
        : `Same year (${formatYear(overlapStart)})`;

    if (first.endYear != null && second.endYear != null && fHi !== sHi) {
      const survivor = fHi > sHi ? first : second;
      const other = fHi > sHi ? second : first;
      const earlierEnd = Math.min(fHi, sHi);
      const laterEnd = Math.max(fHi, sHi);
      const diff = yearsBetween(earlierEnd, laterEnd);
      if (diff > 0) {
        outlivedNote =
          first.type === "person" && second.type === "person"
            ? `${survivor.name} outlived ${other.name} by ${diff} ${diff === 1 ? "year" : "years"}`
            : `${survivor.name} extended ${diff} ${diff === 1 ? "year" : "years"} past ${other.name}`;
      }
    }
  } else {
    gapYears = Math.max(0, yearsBetween(fHi, sLo));
    headline = `${gapYears} ${gapYears === 1 ? "year" : "years"} apart`;
  }

  const kinship = findKinshipPath(a.id, b.id);

  const empires = allRecords
    .filter((record) => {
      if (record.type !== "nation") return false;
      const rLo = Math.min(record.startYear, record.endYear ?? record.startYear);
      const rHi = Math.max(record.startYear, record.endYear ?? record.startYear);
      return rLo <= bridgeEndYear && rHi >= bridgeStartYear;
    })
    .sort((x, y) => x.startYear - y.startYear);

  const milestones = allRecords
    .filter((record) => {
      if (record.id === a.id || record.id === b.id) return false;
      if (record.type !== "event" || record.rank !== 1) return false;
      if (overlaps && overlapStart != null && overlapEnd != null) {
        return record.startYear >= overlapStart && record.startYear <= overlapEnd;
      }
      return record.startYear > fHi && record.startYear < sLo;
    })
    .sort((x, y) => x.startYear - y.startYear || x.name.localeCompare(y.name))
    .slice(0, 4);

  return {
    first,
    second,
    overlaps,
    overlapStart,
    overlapEnd,
    overlapYears,
    gapYears,
    startToStartYears,
    outlivedNote,
    headline,
    bridgeStartYear,
    bridgeEndYear,
    kinship,
    empires,
    milestones,
  };
}
