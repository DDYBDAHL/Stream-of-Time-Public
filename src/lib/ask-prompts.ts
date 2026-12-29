import type { AtlasPlace } from "../data/places.ts";
import type { TimelineRecord } from "../data/timeline.ts";
import { formatSpan, formatYear } from "./years.ts";

export function buildAskRecordPrompt(record: TimelineRecord, place?: AtlasPlace | null): string {
  const span = formatSpan(record.startYear, record.endYear);
  const placeClause = place ? ` associated with ${place.name}` : "";
  return `Give me the biblical and historical context for ${record.name} (${span})${placeClause}.`;
}

export function buildAskKinPrompt(kinName: string, anchorRecordName?: string): string {
  const cleanAnchor = anchorRecordName?.trim();
  if (cleanAnchor) {
    return `Give me the biblical context and family connections for ${kinName} (related to ${cleanAnchor}).`;
  }
  return `Give me the biblical context and family connections for ${kinName}.`;
}

export function buildAskComparePrompt(primary: TimelineRecord, secondary: TimelineRecord): string {
  const primarySpan = formatSpan(primary.startYear, primary.endYear);
  const secondarySpan = formatSpan(secondary.startYear, secondary.endYear);
  return `Compare ${primary.name} (${primarySpan}) and ${secondary.name} (${secondarySpan}) in biblical and historical context.`;
}

export function buildAskPassagePrompt(label: string, unit: "verse" | "ayah"): string {
  const trimmed = label.trim();
  if (unit === "ayah") {
    return `Explain the historical context and any biblical parallels for ${trimmed}.`;
  }
  return `Explain the biblical and historical context for ${trimmed}.`;
}

export function buildAskYearPrompt(year: number, topNames?: readonly string[]): string {
  const yearLabel = formatYear(year);
  const notable = (topNames ?? [])
    .map((name) => name.trim())
    .filter((name) => name.length > 0)
    .slice(0, 3);
  if (notable.length > 0) {
    return `What major biblical and historical events were happening around ${yearLabel}? Notable entries: ${notable.join(", ")}.`;
  }
  return `What major biblical and historical events were happening around ${yearLabel}?`;
}
