import { BOOKS } from "../data/books.ts";
import { SURAHS } from "../data/surahs.ts";
import type { SyncedReadingPrefs } from "./auth-types.ts";
import type { TranslationId } from "./bible/load.ts";
import {
  sanitizeMobileNavTabs,
  type CustomizableMobileTab,
} from "./mobile-nav.ts";
import type { QuranTranslationId } from "./quran/load.ts";
import { isValidQuranTranslationId, isValidTranslationId } from "./scripture-import.ts";
import { sanitizeReadingOrder, type ReadingOrder } from "../data/chronological-plan.ts";
import { sanitizeReaderPrefs, type ReaderPrefs } from "./reader-prefs.ts";
import { isThemeMode, type ThemeMode } from "./theme.ts";

export type ViewMode = "split" | "map" | "bible";
export type ChartSurface = "timeline" | "atlas";

export interface Prefs {
  translation: TranslationId;
  bookIndex: number;
  chapter: number;
  verse: number | null;
  originIndex: number;
  pxPerYear: number;
  mode: ViewMode;
  chartSurface?: ChartSurface;
  split: number;
  quranTranslation?: QuranTranslationId;
  quranOpen?: boolean;
  quranArabic?: boolean;
  surah?: number;
  ayah?: number | null;
  reader?: ReaderPrefs;
  readingOrder?: ReadingOrder;
  compareBibleTranslation?: TranslationId | null;
  showWorldHistory?: boolean;
  showFolklore?: boolean;
  mobileNavTabs?: CustomizableMobileTab[];
  readingUpdatedAt?: number;
}

const KEY = "stream-of-time-v1";

export function sanitizeSyncedReadingPrefs(raw: unknown): SyncedReadingPrefs | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const translation: TranslationId = isValidTranslationId(obj.translation) ? obj.translation : "WEB";
  const rawBook =
    typeof obj.bookIndex === "number" && Number.isInteger(obj.bookIndex) ? obj.bookIndex : 0;
  const bookIndex = Math.min(Math.max(rawBook, 0), BOOKS.length - 1);
  const rawChapter =
    typeof obj.chapter === "number" && Number.isInteger(obj.chapter) ? obj.chapter : 1;
  const chapter = Math.min(Math.max(rawChapter, 1), BOOKS[bookIndex].chapters);
  const verse =
    typeof obj.verse === "number" && Number.isInteger(obj.verse) && obj.verse >= 1
      ? obj.verse
      : null;

  const quranTranslation: QuranTranslationId = isValidQuranTranslationId(obj.quranTranslation)
    ? obj.quranTranslation
    : "ITANI";
  const quranArabic = typeof obj.quranArabic === "boolean" ? obj.quranArabic : false;
  const rawSurah = typeof obj.surah === "number" && Number.isInteger(obj.surah) ? obj.surah : 1;
  const surah = Math.min(Math.max(rawSurah, 1), SURAHS.length);
  const maxAyah = SURAHS[surah - 1].ayahs;
  const ayah =
    typeof obj.ayah === "number" && Number.isInteger(obj.ayah) && obj.ayah >= 1
      ? Math.min(obj.ayah, maxAyah)
      : null;

  const compareBibleTranslation =
    isValidTranslationId(obj.compareBibleTranslation) && obj.compareBibleTranslation !== translation
      ? obj.compareBibleTranslation
      : null;

  const theme: ThemeMode = isThemeMode(obj.theme) ? obj.theme : "light";
  const mobileNavTabs = sanitizeMobileNavTabs(obj.mobileNavTabs);
  const updatedAt =
    typeof obj.updatedAt === "number" && Number.isFinite(obj.updatedAt) && obj.updatedAt >= 0
      ? obj.updatedAt
      : 0;

  return {
    translation,
    compareBibleTranslation,
    reader: sanitizeReaderPrefs(obj.reader),
    readingOrder: sanitizeReadingOrder(obj.readingOrder),
    bookIndex,
    chapter,
    verse,
    quranTranslation,
    quranArabic,
    surah,
    ayah,
    theme,
    mobileNavTabs,
    updatedAt,
  };
}

export function readPrefs(): Prefs | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<Prefs>;
    if (!data || typeof data !== "object" || Array.isArray(data)) return null;
    if (!isValidTranslationId(data.translation)) {
      return null;
    }
    if (typeof data.bookIndex !== "number" || typeof data.chapter !== "number") return null;
    if (typeof data.originIndex !== "number" || typeof data.pxPerYear !== "number") return null;
    if (data.mode !== "split" && data.mode !== "map" && data.mode !== "bible") return null;
    const quranTranslation: QuranTranslationId = isValidQuranTranslationId(data.quranTranslation)
      ? data.quranTranslation
      : "ITANI";
    const quranOpen = typeof data.quranOpen === "boolean" ? data.quranOpen : false;
    const quranArabic = typeof data.quranArabic === "boolean" ? data.quranArabic : false;
    const surah =
      typeof data.surah === "number" && Number.isInteger(data.surah) && data.surah >= 1 && data.surah <= 114
        ? data.surah
        : 1;
    const ayah =
      typeof data.ayah === "number" && Number.isInteger(data.ayah) && data.ayah >= 1
        ? data.ayah
        : null;
    const compareBibleTranslation =
      isValidTranslationId(data.compareBibleTranslation) &&
      data.compareBibleTranslation !== data.translation
        ? data.compareBibleTranslation
        : null;
    const showWorldHistory =
      typeof data.showWorldHistory === "boolean" ? data.showWorldHistory : true;
    const showFolklore =
      typeof data.showFolklore === "boolean" ? data.showFolklore : true;
    const mobileNavTabs = sanitizeMobileNavTabs(data.mobileNavTabs);
    const chartSurface: ChartSurface = data.chartSurface === "atlas" ? "atlas" : "timeline";
    const readingUpdatedAt =
      typeof data.readingUpdatedAt === "number" && Number.isFinite(data.readingUpdatedAt)
        ? data.readingUpdatedAt
        : 0;
    return {
      translation: data.translation,
      bookIndex: data.bookIndex,
      chapter: data.chapter,
      verse: typeof data.verse === "number" ? data.verse : null,
      originIndex: data.originIndex,
      pxPerYear: data.pxPerYear,
      mode: data.mode,
      chartSurface,
      split: typeof data.split === "number" ? data.split : 58,
      quranTranslation,
      quranOpen,
      quranArabic,
      surah,
      ayah,
      reader: sanitizeReaderPrefs(data.reader),
      readingOrder: sanitizeReadingOrder(data.readingOrder),
      compareBibleTranslation,
      showWorldHistory,
      showFolklore,
      mobileNavTabs,
      readingUpdatedAt,
    };
  } catch {
    return null;
  }
}

export function writePrefs(prefs: Prefs) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors
  }
}
