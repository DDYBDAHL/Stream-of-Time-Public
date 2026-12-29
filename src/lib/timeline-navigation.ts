import { BOOKS } from "../data/books.ts";
import { chronologicalStepFor } from "../data/chronological-plan.ts";
import { placeForRecord } from "../data/places.ts";
import {
  recordById,
  recordsForPassage,
  recordsForQuranPassage,
  type TimelineRecord,
} from "../data/timeline.ts";
import { parseQuranRef } from "./quran/refs.ts";

export type TimelineTarget =
  | { kind: "record"; record: TimelineRecord; year: number; label: string }
  | { kind: "year"; year: number; label: string; bookRecordId?: string };

function typePriority(record: TimelineRecord): number {
  if (record.type === "event") return 0;
  if (record.type === "person") return 1;
  if (record.type === "book") return 2;
  return 3;
}

function pickBestRecord(
  records: readonly TimelineRecord[],
  opts?: { excludeIds?: Set<string>; preferSurah?: number },
): TimelineRecord | null {
  const pool = opts?.excludeIds
    ? records.filter((record) => !opts.excludeIds!.has(record.id))
    : [...records];
  if (pool.length === 0) return null;

  const nonBook = pool.filter((record) => !record.id.startsWith("book-"));
  const candidates = nonBook.length > 0 ? nonBook : pool;

  candidates.sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank;
    const typeDiff = typePriority(a) - typePriority(b);
    if (typeDiff !== 0) return typeDiff;
    if (opts?.preferSurah != null) {
      const aPrimary = a.quran?.surahRefs[0] ? parseQuranRef(a.quran.surahRefs[0])?.surah === opts.preferSurah : false;
      const bPrimary = b.quran?.surahRefs[0] ? parseQuranRef(b.quran.surahRefs[0])?.surah === opts.preferSurah : false;
      if (aPrimary !== bPrimary) return aPrimary ? -1 : 1;
    }
    return a.startYear - b.startYear || a.id.localeCompare(b.id);
  });

  return candidates[0] ?? null;
}

export function resolveBibleTimelineTarget(
  bookIndex: number,
  chapter: number,
  verse: number | null,
): TimelineTarget {
  const safeBook = Math.min(Math.max(Math.round(bookIndex), 0), BOOKS.length - 1);
  const safeChapter = Math.min(Math.max(Math.round(chapter), 1), BOOKS[safeBook].chapters);

  const verseHits = verse != null ? recordsForPassage(safeBook, safeChapter, verse) : [];
  const verseNonBook = verseHits.filter((record) => !record.id.startsWith("book-"));
  const bestVerse = pickBestRecord(verseNonBook);
  if (bestVerse) {
    return {
      kind: "record",
      record: bestVerse,
      year: bestVerse.startYear,
      label: bestVerse.name,
    };
  }

  const chapterHits = recordsForPassage(safeBook, safeChapter, null);
  const chapterNonBook = chapterHits.filter((record) => !record.id.startsWith("book-"));
  const bestChapter = pickBestRecord(chapterNonBook);
  if (bestChapter) {
    return {
      kind: "record",
      record: bestChapter,
      year: bestChapter.startYear,
      label: bestChapter.name,
    };
  }

  const step = chronologicalStepFor(safeBook, safeChapter);
  const bookRecord = recordById(`book-${BOOKS[safeBook].id}`);
  return {
    kind: "year",
    year: step.year,
    label: step.eraLabel,
    ...(bookRecord ? { bookRecordId: bookRecord.id } : {}),
  };
}

export function resolveQuranTimelineTarget(
  surah: number,
  ayah: number | null,
): TimelineTarget {
  const safeSurah = Math.min(Math.max(Math.round(surah), 1), 114);
  const excludeIds = new Set(["quran"]);

  const ayahHits = ayah != null ? recordsForQuranPassage(safeSurah, ayah) : [];
  const bestAyah = pickBestRecord(ayahHits, { excludeIds, preferSurah: safeSurah });
  if (bestAyah) {
    return {
      kind: "record",
      record: bestAyah,
      year: bestAyah.startYear,
      label: bestAyah.name,
    };
  }

  const surahHits = recordsForQuranPassage(safeSurah, null);
  const bestSurah = pickBestRecord(surahHits, { excludeIds, preferSurah: safeSurah });
  if (bestSurah) {
    return {
      kind: "record",
      record: bestSurah,
      year: bestSurah.startYear,
      label: bestSurah.name,
    };
  }

  const quranRecord = recordById("quran");
  if (quranRecord) {
    return {
      kind: "record",
      record: quranRecord,
      year: quranRecord.startYear,
      label: quranRecord.name,
    };
  }

  return {
    kind: "year",
    year: 610,
    label: "Quran revelation (AD 610–632)",
  };
}

function pickLocatedIds(
  records: readonly TimelineRecord[],
  excludeIds?: ReadonlySet<string>,
): string[] {
  const pool = excludeIds ? records.filter((r) => !excludeIds.has(r.id)) : records;
  const located = pool.filter((r) => Boolean(placeForRecord(r.id)));
  const nonBook = located.filter((r) => !r.id.startsWith("book-"));
  const chosen = nonBook.length > 0 ? nonBook : located;
  return [...new Set(chosen.map((r) => r.id))];
}

export function resolveAtlasRecordIdsForBible(
  bookIndex: number,
  chapter: number,
  verse: number | null,
): string[] {
  const safeBook = Math.min(Math.max(Math.round(bookIndex), 0), BOOKS.length - 1);
  const safeChapter = Math.min(Math.max(Math.round(chapter), 1), BOOKS[safeBook].chapters);

  if (verse != null) {
    const verseIds = pickLocatedIds(recordsForPassage(safeBook, safeChapter, verse));
    if (verseIds.length > 0) return verseIds;
  }

  const chapterIds = pickLocatedIds(recordsForPassage(safeBook, safeChapter, null));
  if (chapterIds.length > 0) return chapterIds;

  const bookRecord = recordById(`book-${BOOKS[safeBook].id}`);
  if (bookRecord && placeForRecord(bookRecord.id)) return [bookRecord.id];
  return [];
}

export function resolveAtlasRecordIdsForQuran(surah: number, ayah: number | null): string[] {
  const safeSurah = Math.min(Math.max(Math.round(surah), 1), 114);
  const excludeIds = new Set(["quran"]);

  if (ayah != null) {
    const ayahIds = pickLocatedIds(recordsForQuranPassage(safeSurah, ayah), excludeIds);
    if (ayahIds.length > 0) return ayahIds;
  }

  const surahIds = pickLocatedIds(recordsForQuranPassage(safeSurah, null), excludeIds);
  if (surahIds.length > 0) return surahIds;

  if (placeForRecord("quran")) return ["quran"];
  return [];
}
