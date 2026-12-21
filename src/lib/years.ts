/** 4004 BC is index 0. There is no year 0: AD 1 is index 4004. */
export const EPOCH_BC = 4004;
export const RANGE_START = -4004;
export const RANGE_END = 1900;

export function toIndex(year: number): number {
  if (year < 0) return year + EPOCH_BC;
  return year + EPOCH_BC - 1;
}

export function fromIndex(index: number): number {
  if (index < EPOCH_BC) return index - EPOCH_BC;
  return index - EPOCH_BC + 1;
}

/** Right edge after AD 1900, in index units. */
export const SPAN = toIndex(RANGE_END) + 1;

export function formatYear(year: number, digits = true): string {
  const rounded = Math.round(year);
  if (rounded < 0) return `${Math.abs(rounded)} BC`;
  if (rounded === 0) return "1 BC / AD 1";
  return digits ? `AD ${rounded}` : `AD ${rounded}`;
}

export function formatSpan(start: number, end: number | null): string {
  if (end == null || end === start) return formatYear(start);
  return `${formatYear(start)} – ${formatYear(end)}`;
}

/** Chart Anno Mundi: 4004 BC = AM 0, so the flood year 2348 BC is AM 1656. */
export function annoMundi(year: number): number {
  return Math.round(toIndex(year));
}

export function formatAnnoMundi(year: number): string {
  return `AM ${annoMundi(year)}`;
}

export function yearsBetween(start: number, end: number): number {
  if (start < 0 && end > 0) return end - start - 1;
  return end - start;
}

export function parseYearQuery(raw: string): number | null {
  const s = raw.trim().toLowerCase().replace(/\./g, "").replace(/\s+/g, " ");
  let m = s.match(/^(?:ad|ce)\s*(\d{1,4})$/);
  if (m) return Number(m[1]);
  m = s.match(/^(\d{1,4})\s*(?:ad|ce)$/);
  if (m) return Number(m[1]);
  m = s.match(/^(?:bc|bce)\s*(\d{1,4})$/);
  if (m) return -Number(m[1]);
  m = s.match(/^(\d{1,4})\s*(?:bc|bce)$/);
  if (m) return -Number(m[1]);
  return null;
}
