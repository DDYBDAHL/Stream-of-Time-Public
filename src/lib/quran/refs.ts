import { SURAHS, surahNumberFromKey } from "../../data/surahs.ts";

export interface ParsedQuranRef {
  surah: number;
  ayahStart: number | null;
  ayahEnd: number | null;
}

function validateSurahAndAyahs(
  surah: number,
  ayahStart: number | null,
  ayahEnd: number | null,
): ParsedQuranRef | null {
  if (!Number.isInteger(surah) || surah < 1 || surah > SURAHS.length) return null;
  const maxAyah = SURAHS[surah - 1].ayahs;
  if (ayahStart != null) {
    if (!Number.isInteger(ayahStart) || ayahStart < 1 || ayahStart > maxAyah) return null;
  }
  if (ayahEnd != null) {
    if (
      ayahStart == null ||
      !Number.isInteger(ayahEnd) ||
      ayahEnd < ayahStart ||
      ayahEnd > maxAyah
    ) {
      return null;
    }
  }
  return { surah, ayahStart, ayahEnd };
}

function parseAyahTail(tail: string): { ayahStart: number | null; ayahEnd: number | null } | null {
  if (!tail) return { ayahStart: null, ayahEnd: null };
  const match = tail.match(/^(\d+)(?:\s*[-–—]\s*(\d+))?$/);
  if (!match) return null;
  const ayahStart = Number(match[1]);
  const ayahEnd = match[2] ? Number(match[2]) : null;
  return { ayahStart, ayahEnd };
}

export function parseQuranRef(raw: string): ParsedQuranRef | null {
  const cleaned = raw.trim().replace(/\s+/g, " ");
  if (!cleaned) return null;

  const stripped = cleaned.replace(/^(?:surah|sura|quran|qur'an|qur’an|q)\.?\s+/i, "");

  // Numeric: "2", "2:124", "2:124-129", "2:124–129"
  const numMatch = stripped.match(/^(\d+)(?:\s*[:.]\s*(\d+(?:\s*[-–—]\s*\d+)?))?$/);
  if (numMatch) {
    const surah = Number(numMatch[1]);
    const tail = parseAyahTail(numMatch[2] ?? "");
    if (!tail) return null;
    return validateSurahAndAyahs(surah, tail.ayahStart, tail.ayahEnd);
  }

  // Named: "Al-Baqarah", "Al-Baqarah 124-129", "Al-Baqarah:124-129"
  const nameMatch = stripped.match(/^(.+?)(?:\s*[: ]\s*(\d+(?:\s*[-–—]\s*\d+)?))?$/);
  if (nameMatch) {
    const surah = surahNumberFromKey(nameMatch[1]);
    if (surah != null) {
      const tail = parseAyahTail(nameMatch[2] ?? "");
      if (!tail) return null;
      return validateSurahAndAyahs(surah, tail.ayahStart, tail.ayahEnd);
    }
  }

  return null;
}

export function parseQuranSearchRef(raw: string): ParsedQuranRef | null {
  const cleaned = raw.trim().replace(/\s+/g, " ");
  if (!cleaned) return null;

  // 1. Explicit prefix: "surah ...", "sura ...", "quran ...", "q. ...", "q ..."
  const prefixMatch = cleaned.match(/^(?:surah|sura|quran|qur'an|qur’an|q\.?)\s+(.+)$/i);
  if (prefixMatch) {
    const rest = prefixMatch[1].trim();
    const numMatch = rest.match(/^(\d+)(?:(?:\s*[:.]\s*|\s+)(\d+(?:\s*[-–—]\s*\d+)?))?$/);
    if (numMatch) {
      const tail = parseAyahTail(numMatch[2] ?? "");
      if (!tail) return null;
      return validateSurahAndAyahs(Number(numMatch[1]), tail.ayahStart, tail.ayahEnd);
    }
    const nameMatch = rest.match(/^(.+?)(?:(?:\s*[:.]\s*|\s+)(\d+(?:\s*[-–—]\s*\d+)?))?$/);
    if (nameMatch) {
      const surah = surahNumberFromKey(nameMatch[1]);
      if (surah != null) {
        const tail = parseAyahTail(nameMatch[2] ?? "");
        if (!tail) return null;
        return validateSurahAndAyahs(surah, tail.ayahStart, tail.ayahEnd);
      }
    }
    return null;
  }

  // 2. Bare Surah:Ayah or Surah:Ayah-Ayah (must include colon so years/numbers never collide)
  const colonMatch = cleaned.match(/^(\d+)\s*:\s*(\d+(?:\s*[-–—]\s*\d+)?)$/);
  if (colonMatch) {
    const tail = parseAyahTail(colonMatch[2]);
    if (!tail) return null;
    return validateSurahAndAyahs(Number(colonMatch[1]), tail.ayahStart, tail.ayahEnd);
  }

  // 3. Bare transliterated Surah name + optional ayah/range (e.g. "Al-Baqarah 124", "Maryam 16", "Yusuf 4", "Yunus 98")
  const nameMatch = cleaned.match(/^([A-Za-z'’‘`ʼ\s-]+?)(?:(?:\s*[:.]\s*|\s+)(\d+(?:\s*[-–—]\s*\d+)?))?$/);
  if (nameMatch) {
    const surah = surahNumberFromKey(nameMatch[1], { transliteratedOnly: true });
    if (surah != null) {
      const tail = parseAyahTail(nameMatch[2] ?? "");
      if (!tail) return null;
      return validateSurahAndAyahs(surah, tail.ayahStart, tail.ayahEnd);
    }
  }

  return null;
}

export function quranRefCovers(raw: string, surah: number, ayah: number | null): boolean {
  const parsed = parseQuranRef(raw);
  if (!parsed || parsed.surah !== surah) return false;
  if (ayah == null || parsed.ayahStart == null) return true;
  const end = parsed.ayahEnd ?? parsed.ayahStart;
  return ayah >= parsed.ayahStart && ayah <= end;
}

export function formatQuranRef(ref: ParsedQuranRef): string {
  if (ref.ayahStart == null) return `Surah ${ref.surah}`;
  if (ref.ayahEnd != null && ref.ayahEnd !== ref.ayahStart) {
    return `Surah ${ref.surah}:${ref.ayahStart}–${ref.ayahEnd}`;
  }
  return `Surah ${ref.surah}:${ref.ayahStart}`;
}

export function formatQuranBadge(raw: string): { citation: string; surahName: string } | null {
  const parsed = parseQuranRef(raw);
  if (!parsed) return null;
  const meta = SURAHS[parsed.surah - 1];
  const citation =
    parsed.ayahStart == null
      ? `Surah ${parsed.surah}`
      : parsed.ayahEnd != null && parsed.ayahEnd !== parsed.ayahStart
        ? `${parsed.surah}:${parsed.ayahStart}–${parsed.ayahEnd}`
        : `${parsed.surah}:${parsed.ayahStart}`;
  return { citation, surahName: meta.name };
}

export function ayahsIn(refs: string[], surah: number): number[] {
  const found = new Set<number>();
  for (const ref of refs) {
    const parsed = parseQuranRef(ref);
    if (!parsed || parsed.surah !== surah || parsed.ayahStart == null) continue;
    const end = parsed.ayahEnd ?? parsed.ayahStart;
    for (let ayah = parsed.ayahStart; ayah <= end && ayah < parsed.ayahStart + 120; ayah++) {
      found.add(ayah);
    }
  }
  return [...found].sort((a, b) => a - b);
}
