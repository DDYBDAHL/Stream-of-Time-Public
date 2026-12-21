import { BOOKS } from "@/data/books";
import { SURAHS } from "@/data/surahs";
import { RECORDS } from "@/data/timeline";
import { formatQuranRef, parseQuranSearchRef } from "@/lib/quran/refs";
import { formatParsedRef, parseRef } from "@/lib/refs";
import { formatYear, parseYearQuery } from "@/lib/years";

export interface SearchHit {
  kind: "passage" | "quran-passage" | "record" | "year";
  id: string;
  title: string;
  detail: string;
  recordId?: string;
  bookIndex?: number;
  chapter?: number;
  verse?: number | null;
  surah?: number;
  ayahStart?: number | null;
  ayahEnd?: number | null;
  year?: number;
}

export function searchChart(query: string): SearchHit[] {
  const q = query.trim();
  if (q.length < 2) return [];
  const hits: SearchHit[] = [];
  const parsed = parseRef(q);
  if (parsed) {
    const book = BOOKS[parsed.bookIndex];
    hits.push({
      kind: "passage",
      id: `passage-${book.id}-${parsed.chapter}`,
      title: `Open ${formatParsedRef(parsed)}`,
      detail: "Bible passage",
      bookIndex: parsed.bookIndex,
      chapter: parsed.chapter,
      verse: parsed.verseStart,
    });
  }

  const quranParsed = !parsed ? parseQuranSearchRef(q) : null;
  const quranHit: SearchHit | null = quranParsed
    ? {
        kind: "quran-passage",
        id: `quran-${quranParsed.surah}-${quranParsed.ayahStart ?? 0}`,
        title: `Open ${formatQuranRef(quranParsed)} (${SURAHS[quranParsed.surah - 1].name})`,
        detail: "Quran passage",
        surah: quranParsed.surah,
        ayahStart: quranParsed.ayahStart,
        ayahEnd: quranParsed.ayahEnd,
      }
    : null;
  const quranIsExplicit =
    quranParsed != null &&
    (quranParsed.ayahStart != null || /^(?:surah|sura|quran|qur'an|qur’an|q\.?)\s+/i.test(q));
  if (quranHit && quranIsExplicit) {
    hits.push(quranHit);
  }

  const explicitYear = parseYearQuery(q);
  if (explicitYear != null && explicitYear >= -4004 && explicitYear <= 1900) {
    hits.push({
      kind: "year",
      id: `year-${explicitYear}`,
      title: `Center the map on ${formatYear(explicitYear)}`,
      detail: "Chronology",
      year: explicitYear,
    });
  } else if (/^\d{3,4}$/.test(q)) {
    const n = Number(q);
    if (n >= 1 && n <= 4004) {
      hits.push({
        kind: "year",
        id: `bc-${n}`,
        title: `Center the map on ${n} BC`,
        detail: "Chronology",
        year: -n,
      });
    }
    if (n >= 1 && n <= 1900) {
      hits.push({
        kind: "year",
        id: `ad-${n}`,
        title: `Center the map on AD ${n}`,
        detail: "Chronology",
        year: n,
      });
    }
  }

  const needle = q.toLowerCase();
  const compact = needle.replace(/\s+/g, "");
  const scored = [];
  for (const record of RECORDS) {
    const name = record.name.toLowerCase();
    const qFull = record.quran?.quranicName.toLowerCase() ?? "";
    const qBase = qFull.replace(/\s*\([^)]*\)/g, "").trim();
    const qArabic = record.quran?.arabicName ?? "";
    let score = 0;
    let matchedQuran = false;

    if (name === needle) score = 100;
    else if (qFull && (qFull === needle || qBase === needle)) {
      score = 94;
      matchedQuran = true;
    } else if (name.startsWith(needle)) score = 82;
    else if (qFull && (qFull.startsWith(needle) || qBase.startsWith(needle))) {
      score = 78;
      matchedQuran = true;
    } else if (qArabic && qArabic.includes(q)) {
      score = 78;
      matchedQuran = true;
    } else if (record.aka?.some((alias) => alias.toLowerCase().includes(needle))) score = 74;
    else if (qFull && qFull.includes(needle)) {
      score = 70;
      matchedQuran = true;
    } else if (name.includes(needle)) score = 64;
    else if (record.refs.some((ref) => ref.toLowerCase().replace(/\s+/g, "").includes(compact))) score = 48;
    else if (needle.length >= 4 && record.type !== "book" && record.summary.toLowerCase().includes(needle)) {
      score = 24;
    }
    if (explicitYear != null) {
      const end = record.endYear ?? record.startYear;
      if (Math.abs(record.startYear - explicitYear) <= 1 || Math.abs(end - explicitYear) <= 1) score += 36;
    }
    if (score > 0) scored.push({ record, score, matchedQuran });
  }
  scored.sort((a, b) => b.score - a.score || a.record.startYear - b.record.startYear);
  for (const { record, matchedQuran } of scored.slice(0, 16)) {
    const quranTag = matchedQuran && record.quran ? ` · Quran: ${record.quran.quranicName}` : "";
    const scopeTag = record.scope === "folklore" ? " · Myth & folklore" : "";
    hits.push({
      kind: "record",
      id: record.id,
      title: record.name,
      detail: `${labelType(record.type)} · ${formatYear(record.startYear)}${scopeTag}${quranTag}`,
      recordId: record.id,
    });
  }
  if (quranHit && !quranIsExplicit) {
    hits.push(quranHit);
  }
  return hits;
}

function labelType(type: string) {
  if (type === "person") return "Person";
  if (type === "event") return "Event";
  if (type === "nation") return "Nation";
  return "Book";
}
