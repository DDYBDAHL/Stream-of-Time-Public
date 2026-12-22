import type { BibleTranslationMeta } from "../scripture-types.ts";
import { TRANSLATIONS, type BibleText, type TranslationId } from "./load.ts";

export interface DiffToken {
  text: string;
  changed: boolean;
}

export interface ComparedVerseEntry {
  id: TranslationId;
  label: string;
  note: string;
  text: string | null;
  tokens: DiffToken[];
  isPrimary: boolean;
}

function normalizeWord(raw: string): string {
  return raw.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
}

export function diffAgainstBase(baseText: string | null, targetText: string | null): DiffToken[] {
  if (targetText == null) return [];
  if (baseText == null) return [{ text: targetText, changed: false }];

  const baseRuns = baseText.match(/\S+|\s+/g) ?? [];
  const targetRuns = targetText.match(/\S+|\s+/g) ?? [];

  const baseWords: string[] = [];
  for (const run of baseRuns) {
    if (/^\s+$/.test(run)) continue;
    const norm = normalizeWord(run);
    if (norm) baseWords.push(norm);
  }

  const targetWordRuns: { runIndex: number; norm: string }[] = [];
  for (let i = 0; i < targetRuns.length; i += 1) {
    const run = targetRuns[i];
    if (/^\s+$/.test(run)) continue;
    const norm = normalizeWord(run);
    if (norm) targetWordRuns.push({ runIndex: i, norm });
  }

  if (baseWords.length === 0 || targetWordRuns.length === 0) {
    return [{ text: targetText, changed: baseText !== targetText }];
  }

  const matchedRunIndices = new Set<number>();
  const m = baseWords.length;
  const n = targetWordRuns.length;

  if (m <= 250 && n <= 250) {
    const cols = n + 1;
    const dp = new Uint16Array((m + 1) * cols);
    for (let i = 1; i <= m; i += 1) {
      for (let j = 1; j <= n; j += 1) {
        if (baseWords[i - 1] === targetWordRuns[j - 1].norm) {
          dp[i * cols + j] = dp[(i - 1) * cols + (j - 1)] + 1;
        } else {
          const up = dp[(i - 1) * cols + j];
          const left = dp[i * cols + (j - 1)];
          dp[i * cols + j] = up >= left ? up : left;
        }
      }
    }

    let i = m;
    let j = n;
    while (i > 0 && j > 0) {
      if (baseWords[i - 1] === targetWordRuns[j - 1].norm) {
        matchedRunIndices.add(targetWordRuns[j - 1].runIndex);
        i -= 1;
        j -= 1;
      } else if (dp[(i - 1) * cols + j] >= dp[i * cols + (j - 1)]) {
        i -= 1;
      } else {
        j -= 1;
      }
    }
  } else {
    const counts = new Map<string, number>();
    for (const w of baseWords) counts.set(w, (counts.get(w) ?? 0) + 1);
    for (const item of targetWordRuns) {
      const rem = counts.get(item.norm) ?? 0;
      if (rem > 0) {
        counts.set(item.norm, rem - 1);
        matchedRunIndices.add(item.runIndex);
      }
    }
  }

  return targetRuns.map((run, idx) => {
    if (/^\s+$/.test(run) || !normalizeWord(run)) {
      return { text: run, changed: false };
    }
    return {
      text: run,
      changed: !matchedRunIndices.has(idx),
    };
  });
}

export interface ComparedPassageVerse {
  verse: number;
  text: string | null;
  tokens: DiffToken[];
}

export interface ComparedPassageEntry {
  id: TranslationId;
  label: string;
  note: string;
  verses: ComparedPassageVerse[];
  isPrimary: boolean;
}

export function buildVerseComparison({
  bibles,
  primaryId,
  bookIndex,
  chapter,
  verse,
  translations = TRANSLATIONS,
}: {
  bibles: Partial<Record<TranslationId, BibleText>>;
  primaryId: TranslationId;
  bookIndex: number;
  chapter: number;
  verse: number;
  translations?: readonly Pick<BibleTranslationMeta, "id" | "label" | "note">[];
}): ComparedVerseEntry[] {
  const orderedMeta = [
    ...translations.filter((item) => item.id === primaryId),
    ...translations.filter((item) => item.id !== primaryId),
  ];

  const primaryBible = bibles[primaryId];
  const baseText = primaryBible?.books[bookIndex]?.[chapter - 1]?.[verse - 1] ?? null;

  return orderedMeta.map((meta) => {
    const bible = bibles[meta.id];
    const text = bible?.books[bookIndex]?.[chapter - 1]?.[verse - 1] ?? null;
    const isPrimary = meta.id === primaryId;
    return {
      id: meta.id,
      label: meta.label,
      note: meta.note,
      text,
      tokens: isPrimary ? (text != null ? [{ text, changed: false }] : []) : diffAgainstBase(baseText, text),
      isPrimary,
    };
  });
}

export function buildPassageComparison({
  bibles,
  primaryId,
  bookIndex,
  chapter,
  verses,
  translations = TRANSLATIONS,
}: {
  bibles: Partial<Record<TranslationId, BibleText>>;
  primaryId: TranslationId;
  bookIndex: number;
  chapter: number;
  verses: number[];
  translations?: readonly Pick<BibleTranslationMeta, "id" | "label" | "note">[];
}): ComparedPassageEntry[] {
  const orderedMeta = [
    ...translations.filter((item) => item.id === primaryId),
    ...translations.filter((item) => item.id !== primaryId),
  ];
  const sortedVerses = [...new Set(verses.filter((v) => Number.isInteger(v) && v >= 1))].sort(
    (a, b) => a - b,
  );
  const primaryBible = bibles[primaryId];

  return orderedMeta.map((meta) => {
    const bible = bibles[meta.id];
    const isPrimary = meta.id === primaryId;
    const comparedVerses: ComparedPassageVerse[] = sortedVerses.map((verse) => {
      const baseText = primaryBible?.books[bookIndex]?.[chapter - 1]?.[verse - 1] ?? null;
      const text = bible?.books[bookIndex]?.[chapter - 1]?.[verse - 1] ?? null;
      return {
        verse,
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
      note: meta.note,
      verses: comparedVerses,
      isPrimary,
    };
  });
}
