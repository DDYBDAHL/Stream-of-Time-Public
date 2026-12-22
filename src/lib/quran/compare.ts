import { diffAgainstBase, type DiffToken } from "../bible/compare.ts";
import type { QuranTranslationMeta } from "../scripture-types.ts";
import { QURAN_TRANSLATIONS, type QuranText, type QuranTranslationId } from "./load.ts";

export interface ComparedQuranAyah {
  ayah: number;
  text: string | null;
  tokens: DiffToken[];
}

export interface ComparedQuranEntry {
  id: QuranTranslationId;
  label: string;
  shortLabel: string;
  note: string;
  ayahs: ComparedQuranAyah[];
  isPrimary: boolean;
}

export function buildQuranComparison({
  qurans,
  primaryId,
  surah,
  ayahs,
  translations = QURAN_TRANSLATIONS,
}: {
  qurans: Partial<Record<QuranTranslationId, QuranText>>;
  primaryId: QuranTranslationId;
  surah: number;
  ayahs: number[];
  translations?: readonly Pick<QuranTranslationMeta, "id" | "label" | "shortLabel" | "note">[];
}): ComparedQuranEntry[] {
  const orderedMeta = [
    ...translations.filter((item) => item.id === primaryId),
    ...translations.filter((item) => item.id !== primaryId),
  ];
  const sortedAyahs = [...new Set(ayahs.filter((a) => Number.isInteger(a) && a >= 1))].sort(
    (a, b) => a - b,
  );
  const primaryQuran = qurans[primaryId];

  return orderedMeta.map((meta) => {
    const quran = qurans[meta.id];
    const isPrimary = meta.id === primaryId;
    const comparedAyahs: ComparedQuranAyah[] = sortedAyahs.map((ayah) => {
      const baseText = primaryQuran?.surahs[surah - 1]?.[ayah - 1] ?? null;
      const text = quran?.surahs[surah - 1]?.[ayah - 1] ?? null;
      return {
        ayah,
        text,
        tokens: isPrimary
          ? text != null
            ? [{ text, changed: false }]
            : []
          : diffAgainstBase(baseText, text),
      };
    });
    return {
      id: meta.id,
      label: meta.label,
      shortLabel: meta.shortLabel,
      note: meta.note,
      ayahs: comparedAyahs,
      isPrimary,
    };
  });
}
