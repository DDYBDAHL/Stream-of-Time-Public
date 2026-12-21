import { BOOKS, bookIndexFromKey } from "../data/books.ts";

export interface ParsedRef {
  bookIndex: number;
  chapter: number;
  verseStart: number | null;
  verseEnd: number | null;
}

export function parseRef(raw: string): ParsedRef | null {
  let s = raw.trim().toLowerCase().replace(/\s+/g, "");
  s = s.replace("songofsolomon", "song").replace("songofsongs", "song");
  const match = s.match(/^((?:\d)?[a-z]+)\.?(\d+)(?:[.:](\d+)(?:-(\d+))?)?$/);
  if (!match) return null;
  const bookIndex = bookIndexFromKey(match[1]);
  if (bookIndex == null) return null;
  const chapter = Number(match[2]);
  if (!Number.isInteger(chapter) || chapter < 1 || chapter > BOOKS[bookIndex].chapters) return null;
  const verseStart = match[3] ? Number(match[3]) : null;
  const verseEnd = match[4] ? Number(match[4]) : null;
  if (verseStart != null && (!Number.isInteger(verseStart) || verseStart < 1)) return null;
  if (verseEnd != null && (!Number.isInteger(verseEnd) || verseEnd < (verseStart ?? 1))) return null;
  return { bookIndex, chapter, verseStart, verseEnd };
}

export function refCovers(
  raw: string,
  bookIndex: number,
  chapter: number,
  verse: number | null,
): boolean {
  const parsed = parseRef(raw);
  if (!parsed || parsed.bookIndex !== bookIndex || parsed.chapter !== chapter) return false;
  if (verse == null || parsed.verseStart == null) return true;
  const end = parsed.verseEnd ?? parsed.verseStart;
  return verse >= parsed.verseStart && verse <= end;
}

export function formatParsedRef(ref: ParsedRef): string {
  const book = BOOKS[ref.bookIndex];
  if (ref.verseStart == null) return `${book.abbr} ${ref.chapter}`;
  if (ref.verseEnd != null && ref.verseEnd !== ref.verseStart) {
    return `${book.abbr} ${ref.chapter}:${ref.verseStart}–${ref.verseEnd}`;
  }
  return `${book.abbr} ${ref.chapter}:${ref.verseStart}`;
}

export function formatRefLabel(raw: string): string {
  const parsed = parseRef(raw);
  return parsed ? formatParsedRef(parsed) : raw;
}
