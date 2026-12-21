import { BOOKS } from "../data/books.ts";
import { SURAHS } from "../data/surahs.ts";
import { recordById, type TimelineRecord } from "../data/timeline.ts";
import { clamp } from "./timeline-viewport.ts";
import { formatSpan, formatYear } from "./years.ts";

export type RecentSpotKind = "record" | "year" | "bible" | "quran";

export type RecentSpot =
  | {
      id: string;
      kind: "record";
      recordId: string;
      label: string;
      sublabel: string;
      visitedAt: number;
    }
  | {
      id: string;
      kind: "year";
      year: number;
      zoom?: number;
      label: string;
      sublabel: string;
      visitedAt: number;
    }
  | {
      id: string;
      kind: "bible";
      bookIndex: number;
      chapter: number;
      verse: number | null;
      label: string;
      sublabel: string;
      visitedAt: number;
    }
  | {
      id: string;
      kind: "quran";
      surah: number;
      ayah: number | null;
      label: string;
      sublabel: string;
      visitedAt: number;
    };

export const RECENT_SPOTS_STORAGE_KEY = "stream-of-time-recent-spots-v1";
export const MAX_RECENT_SPOTS = 5;

export function makeRecordSpot(record: TimelineRecord, visitedAt = Date.now()): RecentSpot {
  return {
    id: `record:${record.id}`,
    kind: "record",
    recordId: record.id,
    label: record.name,
    sublabel: formatSpan(record.startYear, record.endYear),
    visitedAt,
  };
}

export function makeYearSpot(
  year: number,
  label?: string,
  zoom?: number,
  visitedAt = Date.now(),
): RecentSpot {
  const rounded = Math.round(year);
  const nonZero = rounded === 0 ? 1 : rounded;
  const safeYear = clamp(nonZero, -4004, 1900);
  const formatted = formatYear(safeYear);
  const customLabel = typeof label === "string" ? label.trim() : "";
  const safeZoom =
    typeof zoom === "number" && Number.isFinite(zoom) && zoom > 0 ? zoom : undefined;

  return {
    id: `year:${safeYear}`,
    kind: "year",
    year: safeYear,
    ...(safeZoom != null ? { zoom: safeZoom } : {}),
    label: customLabel || formatted,
    sublabel: customLabel ? formatted : "Timeline",
    visitedAt,
  };
}

export function makeBibleSpot(
  bookIndex: number,
  chapter: number,
  verse: number | null = null,
  visitedAt = Date.now(),
): RecentSpot {
  const safeBook = clamp(Math.round(bookIndex), 0, BOOKS.length - 1);
  const book = BOOKS[safeBook]!;
  const safeChapter = clamp(Math.round(chapter), 1, book.chapters);
  const safeVerse =
    verse != null && Number.isFinite(verse) && Math.round(verse) >= 1
      ? Math.round(verse)
      : null;

  return {
    id: `bible:${safeBook}:${safeChapter}`,
    kind: "bible",
    bookIndex: safeBook,
    chapter: safeChapter,
    verse: safeVerse,
    label: safeVerse != null ? `${book.abbr} ${safeChapter}:${safeVerse}` : `${book.abbr} ${safeChapter}`,
    sublabel: book.name,
    visitedAt,
  };
}

export function makeQuranSpot(
  surah: number,
  ayah: number | null = null,
  visitedAt = Date.now(),
): RecentSpot {
  const safeSurah = clamp(Math.round(surah), 1, SURAHS.length);
  const surahMeta = SURAHS[safeSurah - 1]!;
  const safeAyah =
    ayah != null && Number.isFinite(ayah)
      ? clamp(Math.round(ayah), 1, surahMeta.ayahs)
      : null;

  return {
    id: `quran:${safeSurah}`,
    kind: "quran",
    surah: safeSurah,
    ayah: safeAyah,
    label: safeAyah != null ? `Surah ${safeSurah}:${safeAyah}` : `Surah ${safeSurah}`,
    sublabel: surahMeta.name,
    visitedAt,
  };
}

export function pushRecentSpot(
  spots: readonly RecentSpot[],
  incoming: RecentSpot,
  limit = MAX_RECENT_SPOTS,
): RecentSpot[] {
  const filtered = spots.filter((spot) => spot.id !== incoming.id);
  return [incoming, ...filtered].slice(0, Math.max(1, limit));
}

export function sanitizeRecentSpots(raw: unknown, limit = MAX_RECENT_SPOTS): RecentSpot[] {
  let parsed: unknown = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(parsed)) return [];

  const out: RecentSpot[] = [];
  const seen = new Set<string>();

  for (const item of parsed) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const obj = item as Record<string, unknown>;
    const visitedAt =
      typeof obj.visitedAt === "number" && Number.isFinite(obj.visitedAt) && obj.visitedAt >= 0
        ? obj.visitedAt
        : 0;

    let spot: RecentSpot | null = null;

    if (obj.kind === "record" && typeof obj.recordId === "string") {
      const rec = recordById(obj.recordId);
      if (rec) {
        spot = makeRecordSpot(rec, visitedAt);
      }
    } else if (
      obj.kind === "year" &&
      typeof obj.year === "number" &&
      Number.isInteger(obj.year) &&
      obj.year !== 0 &&
      obj.year >= -4004 &&
      obj.year <= 1900
    ) {
      const label =
        typeof obj.label === "string" && obj.label.trim().length > 0
          ? obj.label.trim()
          : undefined;
      const zoom =
        typeof obj.zoom === "number" && Number.isFinite(obj.zoom) && obj.zoom > 0
          ? obj.zoom
          : undefined;
      spot = makeYearSpot(obj.year, label, zoom, visitedAt);
    } else if (
      obj.kind === "bible" &&
      typeof obj.bookIndex === "number" &&
      Number.isInteger(obj.bookIndex) &&
      obj.bookIndex >= 0 &&
      obj.bookIndex < BOOKS.length &&
      typeof obj.chapter === "number" &&
      Number.isInteger(obj.chapter) &&
      obj.chapter >= 1 &&
      obj.chapter <= BOOKS[obj.bookIndex]!.chapters
    ) {
      const verse =
        typeof obj.verse === "number" && Number.isInteger(obj.verse) && obj.verse >= 1
          ? obj.verse
          : null;
      spot = makeBibleSpot(obj.bookIndex, obj.chapter, verse, visitedAt);
    } else if (
      obj.kind === "quran" &&
      typeof obj.surah === "number" &&
      Number.isInteger(obj.surah) &&
      obj.surah >= 1 &&
      obj.surah <= SURAHS.length
    ) {
      const maxAyah = SURAHS[obj.surah - 1]!.ayahs;
      const ayah =
        typeof obj.ayah === "number" &&
        Number.isInteger(obj.ayah) &&
        obj.ayah >= 1 &&
        obj.ayah <= maxAyah
          ? obj.ayah
          : null;
      spot = makeQuranSpot(obj.surah, ayah, visitedAt);
    }

    if (spot && !seen.has(spot.id)) {
      seen.add(spot.id);
      out.push(spot);
      if (out.length >= Math.max(1, limit)) break;
    }
  }

  return out;
}

export function readRecentSpots(): RecentSpot[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECENT_SPOTS_STORAGE_KEY);
    if (!raw) return [];
    return sanitizeRecentSpots(raw);
  } catch {
    return [];
  }
}

export function writeRecentSpots(spots: readonly RecentSpot[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      RECENT_SPOTS_STORAGE_KEY,
      JSON.stringify(spots.slice(0, MAX_RECENT_SPOTS)),
    );
  } catch {
    // Ignore storage quota or private mode errors
  }
}
