import { create } from "zustand";
import { BANDS, type BandId } from "@/data/bands";
import { BOOKS } from "@/data/books";
import {
  chronologicalStepFor,
  nextChronologicalChapter,
  sanitizeReadingOrder,
  type ReadingOrder,
} from "@/data/chronological-plan";
import { journeyById } from "@/data/journeys";
import { nearbyKinIds, kinMember } from "@/data/kinship";
import { placeById, placeForRecord } from "@/data/places";
import type { ParallelBeat } from "@/data/quran";
import { readingPlanById, readingPlanEntryByDay } from "@/data/reading-plans";
import { SURAHS } from "@/data/surahs";
import { atThisTime, recordById, recordsForPassage, type TimelineRecord } from "@/data/timeline";
import type { TranslationId } from "@/lib/bible/load";
import type { DeepLinkTarget } from "@/lib/deep-link";
import type { QuranTranslationId } from "@/lib/quran/load";
import { ayahsIn, parseQuranRef } from "@/lib/quran/refs";
import type { SyncedReadingPrefs } from "@/lib/auth-types";
import {
  DEFAULT_MOBILE_NAV_TABS,
  sameMobileNavTabs,
  sanitizeMobileNavTabs,
  type CustomizableMobileTab,
} from "@/lib/mobile-nav";
import { readPrefs, writePrefs, type ChartSurface, type Prefs, type ViewMode } from "@/lib/prefs";
import {
  applyVerseTap,
  createEmptyVerseSelection,
  startRangeSelection,
  toggleRangeMode,
  type VerseSelectionState,
} from "@/lib/reader-selection";
import {
  DEFAULT_READER_PREFS,
  sanitizeReaderPrefs,
  type ReaderPrefs,
} from "@/lib/reader-prefs";
import {
  nextUnreadDay,
  readReadingPlanState,
  toggleCompletedDay,
  writeReadingPlanState,
} from "@/lib/reading-plan-progress";
import { parseRef } from "@/lib/refs";
import {
  createDefaultFilters,
  type MapFilters,
  type MapLens,
  type RecordCategory,
} from "@/lib/timeline-filters";
import {
  resolveAtlasRecordIdsForBible,
  resolveAtlasRecordIdsForQuran,
  resolveBibleTimelineTarget,
  resolveQuranTimelineTarget,
} from "@/lib/timeline-navigation";
import {
  makeBibleSpot,
  makeQuranSpot,
  makeRecordSpot,
  makeYearSpot,
  pushRecentSpot,
  readRecentSpots,
  writeRecentSpots,
  type RecentSpot,
} from "@/lib/recent-spots";
import {
  readWelcomeDismissed,
  shouldShowWelcomeOnFirstVisit,
  writeWelcomeDismissed,
} from "@/lib/welcome";
import { toIndex } from "@/lib/years";

export type MobilePane = "map" | "bible";

interface StreamState {
  mode: ViewMode;
  chartSurface: ChartSurface;
  mobilePane: MobilePane;
  mobileNavTabs: CustomizableMobileTab[];
  translation: TranslationId;
  compareBibleTranslation: TranslationId | null;
  readerPrefs: ReaderPrefs;
  readingOrder: ReadingOrder;
  bookIndex: number;
  chapter: number;
  verse: number | null;
  highlightVerses: number[];
  bibleSelection: VerseSelectionState;
  bibleNavNonce: number;
  quranOpen: boolean;
  quranArabic: boolean;
  quranTranslation: QuranTranslationId;
  surah: number;
  ayah: number | null;
  highlightAyahs: number[];
  quranSelection: VerseSelectionState;
  quranNavNonce: number;
  originIndex: number;
  pxPerYear: number;
  selectedId: string | null;
  /** An uncharted name open in the family tree. The map stays on selectedId. */
  kinFocusId: string | null;
  highlightedIds: string[];
  pendingFocusIndex: number | null;
  pendingRange: { startIndex: number; endIndex: number } | null;
  pendingAtlasPlaceId: string | null;
  pendingAtlasFitRecordIds: string[] | null;
  filters: MapFilters;
  showArcs: boolean;
  pinnedYear: number | null;
  compareId: string | null;
  pickingCompare: boolean;
  activeJourneyId: string | null;
  activeJourneyStep: number;
  activeReadingPlanId: string | null;
  activeReadingPlanDay: number;
  readingPlanCompleted: Record<string, number[]>;
  recentSpots: RecentSpot[];
  welcomeOpen: boolean;
  welcomeInitialized: boolean;
  welcomeFirstVisit: boolean;
  welcomeDontShow: boolean;
  split: number;
  search: string;
  searchOpen: boolean;
  hydrated: boolean;
  narrow: boolean;
  zoomCmd: number;
  zoomFactor: number;
  readingRevision: number;
  readingUpdatedAt: number;
  hydrate: () => void;
  initWelcome: (opts?: { suppressAutoOpen?: boolean }) => void;
  openWelcome: (opts?: { firstVisit?: boolean }) => void;
  setWelcomeDontShow: (dontShow: boolean) => void;
  closeWelcome: () => void;
  applySyncedReadingPrefs: (synced: SyncedReadingPrefs) => void;
  setNarrow: (narrow: boolean) => void;
  setMode: (mode: ViewMode) => void;
  setChartSurface: (surface: ChartSurface) => void;
  openPlaceOnAtlas: (placeId: string) => void;
  viewRecordOnAtlas: (recordId: string) => void;
  consumeAtlasFocus: () => void;
  setMobilePane: (pane: MobilePane) => void;
  setMobileNavTabs: (tabs: CustomizableMobileTab[]) => void;
  setTranslation: (translation: TranslationId) => void;
  setCompareBibleTranslation: (translation: TranslationId | null) => void;
  setReaderPrefs: (patch: Partial<ReaderPrefs>) => void;
  resetReaderPrefs: () => void;
  setReadingOrder: (order: ReadingOrder) => void;
  setQuranTranslation: (translation: QuranTranslationId | "OFF") => void;
  setQuranOpen: (open: boolean) => void;
  setQuranArabic: (enabled: boolean) => void;
  toggleQuranArabic: () => void;
  openQuranPassage: (
    surah: number,
    ayahStart: number | null,
    ayahEnd?: number | null,
    opts?: { openReader?: boolean; keepSelection?: boolean },
  ) => void;
  selectQuranAyah: (
    ayah: number,
    opts?: { shiftKey?: boolean; toggleKey?: boolean; openReader?: boolean },
  ) => void;
  startQuranRangeSelection: (ayah?: number) => void;
  toggleQuranRangeMode: () => void;
  exitQuranRangeMode: () => void;
  clearQuranSelection: () => void;
  openParallelBeat: (
    beat: ParallelBeat,
    opts?: { openSplit?: boolean; recordId?: string },
  ) => void;
  stepSurah: (delta: number) => void;
  setSearch: (search: string) => void;
  setSearchOpen: (open: boolean) => void;
  setSplit: (split: number) => void;
  setOriginIndex: (originIndex: number) => void;
  setPxPerYear: (pxPerYear: number) => void;
  consumeFocus: () => void;
  consumeRange: () => void;
  requestZoom: (factor: number) => void;
  toggleCategory: (category: RecordCategory) => void;
  toggleBand: (bandId: BandId) => void;
  soloBand: (bandId: BandId) => void;
  setMapLens: (lens: MapLens) => void;
  setShowWorldHistory: (show: boolean) => void;
  toggleWorldHistory: () => void;
  setShowFolklore: (show: boolean) => void;
  toggleFolklore: () => void;
  resetFilters: () => void;
  setShowArcs: (show: boolean) => void;
  toggleShowArcs: () => void;
  setPinnedYear: (year: number | null) => void;
  setCompareId: (id: string | null) => void;
  startPickingCompare: () => void;
  cancelPickingCompare: () => void;
  clearCompare: () => void;
  swapCompare: () => void;
  fitComparison: () => void;
  startJourney: (id: string) => void;
  stepJourney: (delta: number) => void;
  goToJourneyStep: (index: number) => void;
  exitJourney: () => void;
  startReadingPlan: (planId: string, day?: number) => void;
  goToReadingPlanDay: (day: number) => void;
  stepReadingPlan: (delta: -1 | 1) => void;
  toggleReadingPlanDayComplete: (planId: string, day: number) => void;
  exitReadingPlan: () => void;
  applyDeepLink: (target: DeepLinkTarget) => boolean;
  selectRecord: (
    id: string,
    opts?: { keepPassage?: boolean; keepBible?: boolean; keepQuran?: boolean; pan?: boolean },
  ) => void;
  selectKin: (id: string) => void;
  clearKinFocus: () => void;
  closeDetail: () => void;
  openPassage: (
    bookIndex: number,
    chapter: number,
    verse: number | null,
    opts?: { pan?: boolean; keepSelection?: boolean; fallbackYear?: number },
  ) => void;
  selectBibleVerse: (
    verse: number,
    opts?: { shiftKey?: boolean; toggleKey?: boolean; pan?: boolean },
  ) => void;
  startBibleRangeSelection: (verse?: number) => void;
  toggleBibleRangeMode: () => void;
  exitBibleRangeMode: () => void;
  clearBibleSelection: () => void;
  stepChapter: (delta: number) => void;
  jumpToYear: (year: number, pxPerYear?: number, label?: string) => void;
  viewBibleOnTimeline: (opts?: {
    bookIndex?: number;
    chapter?: number;
    verse?: number | null;
  }) => void;
  viewQuranOnTimeline: (opts?: { surah?: number; ayah?: number | null }) => void;
  recordRecentSpot: (spot: RecentSpot) => void;
  clearRecentSpots: () => void;
  jumpToRecentSpot: (spot: RecentSpot) => void;
}

function versesIn(refs: string[], bookIndex: number, chapter: number): number[] {
  const found = new Set<number>();
  for (const ref of refs) {
    const parsed = parseRef(ref);
    if (!parsed || parsed.bookIndex !== bookIndex || parsed.chapter !== chapter) continue;
    if (parsed.verseStart == null) continue;
    const end = parsed.verseEnd ?? parsed.verseStart;
    for (let verse = parsed.verseStart; verse <= end && verse < parsed.verseStart + 80; verse++) {
      found.add(verse);
    }
  }
  return [...found].sort((a, b) => a - b);
}

function midIndex(record: TimelineRecord): number {
  const start = toIndex(record.startYear);
  const end = toIndex(record.endYear ?? record.startYear);
  return (start + end) / 2;
}

function singleVerseSelection(verse: number | null): VerseSelectionState {
  return verse != null
    ? { active: false, anchor: verse, verses: [verse], rangeEstablished: false }
    : createEmptyVerseSelection();
}

function defaultParallelForState(state: StreamState): {
  surah: number;
  ayah: number | null;
  highlightAyahs: number[];
  quranSelection: VerseSelectionState;
} | null {
  if (state.quranOpen || state.surah !== 1 || state.ayah !== null) return null;
  const selected = state.selectedId ? recordById(state.selectedId) : undefined;
  const candidate =
    (selected?.quran?.surahRefs.length ? selected : undefined) ??
    recordsForPassage(state.bookIndex, state.chapter, state.verse).find(
      (record) => record.quran && record.quran.surahRefs.length > 0,
    );
  if (!candidate?.quran) return null;
  const parsed = candidate.quran.surahRefs.map((ref) => parseQuranRef(ref)).find((ref) => ref != null);
  if (!parsed) return null;
  return {
    surah: parsed.surah,
    ayah: parsed.ayahStart,
    highlightAyahs: ayahsIn(candidate.quran.surahRefs, parsed.surah),
    quranSelection: singleVerseSelection(parsed.ayahStart),
  };
}

const opening = recordsForPassage(0, 1, null);
let suppressReadingRevisionBump = false;

function appendSpot(existing: readonly RecentSpot[], spot: RecentSpot): RecentSpot[] {
  const next = pushRecentSpot(existing, spot);
  writeRecentSpots(next);
  return next;
}

export const useStream = create<StreamState>((set, get) => ({
  mode: "split",
  chartSurface: "timeline",
  mobilePane: "map",
  mobileNavTabs: [...DEFAULT_MOBILE_NAV_TABS],
  translation: "WEB",
  compareBibleTranslation: null,
  readerPrefs: { ...DEFAULT_READER_PREFS },
  readingOrder: "canonical",
  bookIndex: 0,
  chapter: 1,
  verse: null,
  highlightVerses: [],
  bibleSelection: createEmptyVerseSelection(),
  bibleNavNonce: 0,
  quranOpen: false,
  quranArabic: false,
  quranTranslation: "ITANI",
  surah: 1,
  ayah: null,
  highlightAyahs: [],
  quranSelection: createEmptyVerseSelection(),
  quranNavNonce: 0,
  originIndex: -24,
  pxPerYear: 0.5,
  selectedId: null,
  kinFocusId: null,
  highlightedIds: opening.map((record) => record.id),
  pendingFocusIndex: null,
  pendingRange: null,
  pendingAtlasPlaceId: null,
  pendingAtlasFitRecordIds: null,
  filters: createDefaultFilters(),
  showArcs: false,
  pinnedYear: null,
  compareId: null,
  pickingCompare: false,
  activeJourneyId: null,
  activeJourneyStep: 0,
  activeReadingPlanId: null,
  activeReadingPlanDay: 1,
  readingPlanCompleted: {},
  recentSpots: [],
  welcomeOpen: false,
  welcomeInitialized: false,
  welcomeFirstVisit: false,
  welcomeDontShow: true,
  split: 58,
  search: "",
  searchOpen: false,
  hydrated: false,
  narrow: false,
  zoomCmd: 0,
  zoomFactor: 1,
  readingRevision: 0,
  readingUpdatedAt: 0,

  initWelcome: (opts) => {
    if (get().welcomeInitialized) return;
    set({ welcomeInitialized: true });
    if (opts?.suppressAutoOpen) return;
    if (shouldShowWelcomeOnFirstVisit()) {
      set({ welcomeOpen: true, welcomeFirstVisit: true, welcomeDontShow: true });
    }
  },
  openWelcome: (opts) => {
    const firstVisit = Boolean(opts?.firstVisit);
    set({
      welcomeOpen: true,
      welcomeFirstVisit: firstVisit,
      welcomeDontShow: firstVisit ? true : readWelcomeDismissed(),
    });
  },
  setWelcomeDontShow: (welcomeDontShow) => set({ welcomeDontShow }),
  closeWelcome: () => {
    writeWelcomeDismissed(get().welcomeDontShow);
    set({ welcomeOpen: false, welcomeFirstVisit: false });
  },

  hydrate: () => {
    const prefs = readPrefs();
    const recentSpots = readRecentSpots();
    const planState = readReadingPlanState();
    if (!prefs) {
      set({
        recentSpots,
        activeReadingPlanId: planState.activePlanId,
        activeReadingPlanDay: planState.activeDay,
        readingPlanCompleted: planState.completedDays,
        hydrated: true,
      });
      return;
    }
    const bookIndex = Math.min(Math.max(prefs.bookIndex, 0), BOOKS.length - 1);
    const chapter = Math.min(Math.max(prefs.chapter, 1), BOOKS[bookIndex].chapters);
    const surah = Math.min(Math.max(prefs.surah ?? 1, 1), SURAHS.length);
    const maxAyah = SURAHS[surah - 1].ayahs;
    const ayah = prefs.ayah != null ? Math.min(Math.max(prefs.ayah, 1), maxAyah) : null;
    const matches = recordsForPassage(bookIndex, chapter, prefs.verse);
    const quranOpen = prefs.quranOpen ?? false;
    const compareBibleTranslation =
      !quranOpen &&
      prefs.compareBibleTranslation &&
      prefs.compareBibleTranslation !== prefs.translation
        ? prefs.compareBibleTranslation
        : null;
    set({
      translation: prefs.translation,
      compareBibleTranslation,
      readerPrefs: sanitizeReaderPrefs(prefs.reader),
      readingOrder: sanitizeReadingOrder(prefs.readingOrder),
      bookIndex,
      chapter,
      verse: prefs.verse,
      quranTranslation: prefs.quranTranslation ?? "ITANI",
      quranOpen,
      quranArabic: prefs.quranArabic ?? false,
      surah,
      ayah,
      highlightAyahs: ayah ? [ayah] : [],
      quranSelection: singleVerseSelection(ayah),
      originIndex: prefs.originIndex,
      pxPerYear: Math.min(Math.max(prefs.pxPerYear, 0.05), 36),
      mode: prefs.mode,
      chartSurface: prefs.chartSurface ?? "timeline",
      split: Math.min(Math.max(prefs.split, 24), 76),
      filters: {
        ...get().filters,
        showWorldHistory: prefs.showWorldHistory ?? true,
        showFolklore: prefs.showFolklore ?? true,
      },
      mobileNavTabs: sanitizeMobileNavTabs(prefs.mobileNavTabs),
      recentSpots,
      activeReadingPlanId: planState.activePlanId,
      activeReadingPlanDay: planState.activeDay,
      readingPlanCompleted: planState.completedDays,
      highlightedIds: matches.map((record) => record.id),
      highlightVerses: prefs.verse ? [prefs.verse] : [],
      bibleSelection: singleVerseSelection(prefs.verse),
      readingUpdatedAt: prefs.readingUpdatedAt ?? 0,
      hydrated: true,
    });
  },

  applySyncedReadingPrefs: (synced) => {
    const bookIndex = Math.min(Math.max(synced.bookIndex, 0), BOOKS.length - 1);
    const chapter = Math.min(Math.max(synced.chapter, 1), BOOKS[bookIndex].chapters);
    const surah = Math.min(Math.max(synced.surah, 1), SURAHS.length);
    const maxAyah = SURAHS[surah - 1].ayahs;
    const ayah = synced.ayah != null ? Math.min(Math.max(synced.ayah, 1), maxAyah) : null;
    const matches = recordsForPassage(bookIndex, chapter, synced.verse);
    const compareBibleTranslation =
      synced.compareBibleTranslation && synced.compareBibleTranslation !== synced.translation
        ? synced.compareBibleTranslation
        : null;
    suppressReadingRevisionBump = true;
    try {
      set({
        translation: synced.translation,
        compareBibleTranslation,
        readerPrefs: sanitizeReaderPrefs(synced.reader),
        readingOrder: sanitizeReadingOrder(synced.readingOrder),
        bookIndex,
        chapter,
        verse: synced.verse,
        highlightVerses: synced.verse ? [synced.verse] : [],
        bibleSelection: singleVerseSelection(synced.verse),
        highlightedIds: matches.map((record) => record.id),
        quranTranslation: synced.quranTranslation,
        quranArabic: synced.quranArabic,
        surah,
        ayah,
        highlightAyahs: ayah ? [ayah] : [],
        quranSelection: singleVerseSelection(ayah),
        mobileNavTabs: sanitizeMobileNavTabs(synced.mobileNavTabs),
        readingUpdatedAt: synced.updatedAt,
      });
    } finally {
      suppressReadingRevisionBump = false;
    }
    const current = get();
    writePrefs({
      translation: current.translation,
      compareBibleTranslation: current.compareBibleTranslation,
      reader: current.readerPrefs,
      readingOrder: current.readingOrder,
      bookIndex: current.bookIndex,
      chapter: current.chapter,
      verse: current.verse,
      quranTranslation: current.quranTranslation,
      quranOpen: current.quranOpen,
      quranArabic: current.quranArabic,
      surah: current.surah,
      ayah: current.ayah,
      originIndex: current.originIndex,
      pxPerYear: current.pxPerYear,
      mode: current.mode,
      chartSurface: current.chartSurface,
      split: current.split,
      showWorldHistory: current.filters.showWorldHistory,
      showFolklore: current.filters.showFolklore,
      mobileNavTabs: current.mobileNavTabs,
      readingUpdatedAt: current.readingUpdatedAt,
    });
  },

  setMode: (mode) => set({ mode }),
  setChartSurface: (chartSurface) =>
    set((state) => ({
      chartSurface,
      ...(chartSurface === "atlas" && state.mode === "bible" ? { mode: "split" as const } : {}),
    })),
  openPlaceOnAtlas: (placeId) => {
    if (!placeById(placeId)) return;
    set((state) => ({
      chartSurface: "atlas",
      pendingAtlasPlaceId: placeId,
      pendingAtlasFitRecordIds: null,
      searchOpen: false,
      ...(state.mode === "bible" ? { mode: "split" as const } : {}),
      ...(state.narrow ? { mobilePane: "map" as const } : {}),
    }));
  },
  viewRecordOnAtlas: (recordId) => {
    const place = placeForRecord(recordId);
    if (!place) return;
    const state = get();
    if (state.selectedId !== recordId) {
      get().selectRecord(recordId, { keepPassage: true, pan: false });
    }
    set((cur) => ({
      chartSurface: "atlas",
      pendingAtlasPlaceId: place.id,
      pendingAtlasFitRecordIds: null,
      ...(cur.mode === "bible" ? { mode: "split" as const } : {}),
      ...(cur.narrow ? { mobilePane: "map" as const } : {}),
    }));
  },
  consumeAtlasFocus: () => set({ pendingAtlasPlaceId: null, pendingAtlasFitRecordIds: null }),
  setMobilePane: (mobilePane) => set({ mobilePane }),
  setMobileNavTabs: (tabs) => set({ mobileNavTabs: sanitizeMobileNavTabs(tabs) }),
  setTranslation: (translation) =>
    set((state) => ({
      translation,
      compareBibleTranslation:
        state.compareBibleTranslation === translation ? null : state.compareBibleTranslation,
    })),
  setCompareBibleTranslation: (translation) => {
    const state = get();
    if (!translation || translation === state.translation) {
      set({ compareBibleTranslation: null });
      return;
    }
    set({
      compareBibleTranslation: translation,
      quranOpen: false,
      ...(state.mode === "map" ? { mode: "split" } : {}),
    });
  },
  setReaderPrefs: (patch) =>
    set((state) => ({
      readerPrefs: sanitizeReaderPrefs({ ...state.readerPrefs, ...patch }),
    })),
  resetReaderPrefs: () => set({ readerPrefs: { ...DEFAULT_READER_PREFS } }),
  setReadingOrder: (readingOrder) => set({ readingOrder: sanitizeReadingOrder(readingOrder) }),
  setQuranTranslation: (translation) => {
    if (translation === "OFF") {
      set({ quranOpen: false });
      return;
    }
    const state = get();
    const initial = defaultParallelForState(state);
    set({
      quranTranslation: translation,
      quranOpen: true,
      compareBibleTranslation: null,
      ...(initial ?? {}),
      ...(state.mode === "map" ? { mode: "split" } : {}),
    });
  },
  setQuranOpen: (open) => {
    const state = get();
    const initial = open ? defaultParallelForState(state) : null;
    set({
      quranOpen: open,
      ...(open ? { compareBibleTranslation: null } : {}),
      ...(initial ?? {}),
      ...(open && state.mode === "map" ? { mode: "split" } : {}),
    });
  },
  setQuranArabic: (quranArabic) => set({ quranArabic }),
  toggleQuranArabic: () => set((state) => ({ quranArabic: !state.quranArabic })),
  openQuranPassage: (surah, ayahStart, ayahEnd = null, opts) => {
    const safeSurah = Math.min(Math.max(Math.round(surah), 1), SURAHS.length);
    const maxAyah = SURAHS[safeSurah - 1].ayahs;
    const safeStart =
      ayahStart != null ? Math.min(Math.max(Math.round(ayahStart), 1), maxAyah) : null;
    const safeEnd =
      safeStart != null && ayahEnd != null
        ? Math.min(Math.max(Math.round(ayahEnd), safeStart), maxAyah)
        : safeStart;
    const highlightAyahs: number[] = [];
    if (safeStart != null && safeEnd != null) {
      for (let a = safeStart; a <= safeEnd && a < safeStart + 120; a++) {
        highlightAyahs.push(a);
      }
    }
    const state = get();
    const shouldOpen = opts?.openReader !== false;
    const preserveSelection =
      safeSurah === state.surah &&
      safeStart === state.ayah &&
      (safeEnd == null || safeEnd === safeStart) &&
      state.quranSelection.verses.length > 0;
    set({
      surah: safeSurah,
      ayah: safeStart,
      highlightAyahs: preserveSelection ? state.highlightAyahs : highlightAyahs,
      quranSelection: preserveSelection ? state.quranSelection : singleVerseSelection(safeStart),
      quranNavNonce: state.quranNavNonce + 1,
      recentSpots: appendSpot(state.recentSpots, makeQuranSpot(safeSurah, safeStart)),
      ...(shouldOpen ? { quranOpen: true, compareBibleTranslation: null } : {}),
      ...(shouldOpen && state.mode === "map" ? { mode: "split" } : {}),
      ...(shouldOpen && state.narrow ? { mobilePane: "bible" } : {}),
    });
  },
  selectQuranAyah: (ayah, opts) => {
    const state = get();
    const maxAyah = SURAHS[state.surah - 1].ayahs;
    const safeAyah = Math.min(Math.max(Math.round(ayah), 1), maxAyah);
    const nextSelection = applyVerseTap(state.quranSelection, safeAyah, {
      shiftKey: opts?.shiftKey,
      toggleKey: opts?.toggleKey,
      fallbackAnchor: state.ayah,
    });
    const nextAyah =
      nextSelection.verses.length === 0
        ? null
        : nextSelection.verses.includes(safeAyah)
          ? safeAyah
          : nextSelection.verses[0];
    const shouldOpen = opts?.openReader === true;
    set({
      quranSelection: nextSelection,
      ayah: nextAyah,
      highlightAyahs: nextSelection.verses,
      ...(shouldOpen ? { quranOpen: true, compareBibleTranslation: null } : {}),
      ...(shouldOpen && state.mode === "map" ? { mode: "split" } : {}),
      ...(shouldOpen && state.narrow ? { mobilePane: "bible" } : {}),
    });
  },
  startQuranRangeSelection: (ayah) => {
    const state = get();
    const maxAyah = SURAHS[state.surah - 1].ayahs;
    const rawTarget = ayah ?? state.quranSelection.verses[0] ?? state.ayah;
    if (rawTarget == null) return;
    const target = Math.min(Math.max(Math.round(rawTarget), 1), maxAyah);
    const nextSelection = startRangeSelection(target);
    set({
      quranSelection: nextSelection,
      ayah: target,
      highlightAyahs: nextSelection.verses,
    });
  },
  toggleQuranRangeMode: () => {
    const state = get();
    const nextSelection = toggleRangeMode(state.quranSelection, state.ayah);
    if (nextSelection === state.quranSelection) return;
    const nextAyah = nextSelection.verses[0] ?? state.ayah;
    set({
      quranSelection: nextSelection,
      ayah: nextAyah,
      highlightAyahs: nextSelection.verses,
    });
  },
  exitQuranRangeMode: () => {
    const state = get();
    if (!state.quranSelection.active) return;
    set({
      quranSelection: {
        ...state.quranSelection,
        active: false,
        rangeEstablished: state.quranSelection.verses.length > 1,
      },
    });
  },
  clearQuranSelection: () =>
    set({
      quranSelection: createEmptyVerseSelection(),
      ayah: null,
      highlightAyahs: [],
    }),
  openParallelBeat: (beat, opts) => {
    const parsedBible = parseRef(beat.bibleRef);
    const parsedQuran = parseQuranRef(beat.quranRef);
    const state = get();

    let nextBookIndex = state.bookIndex;
    let nextChapter = state.chapter;
    let nextVerse = state.verse;
    const highlightVerses: number[] = [];
    if (parsedBible) {
      nextBookIndex = parsedBible.bookIndex;
      nextChapter = parsedBible.chapter;
      nextVerse = parsedBible.verseStart;
      if (parsedBible.verseStart != null) {
        const endVerse = parsedBible.verseEnd ?? parsedBible.verseStart;
        for (let v = parsedBible.verseStart; v <= endVerse && v < parsedBible.verseStart + 120; v++) {
          highlightVerses.push(v);
        }
      }
    }

    let nextSurah = state.surah;
    let nextAyah = state.ayah;
    const highlightAyahs: number[] = [];
    if (parsedQuran) {
      nextSurah = Math.min(Math.max(Math.round(parsedQuran.surah), 1), SURAHS.length);
      const maxAyah = SURAHS[nextSurah - 1].ayahs;
      const startAyah =
        parsedQuran.ayahStart != null
          ? Math.min(Math.max(Math.round(parsedQuran.ayahStart), 1), maxAyah)
          : null;
      const endAyah =
        startAyah != null && parsedQuran.ayahEnd != null
          ? Math.min(Math.max(Math.round(parsedQuran.ayahEnd), startAyah), maxAyah)
          : startAyah;
      nextAyah = startAyah;
      if (startAyah != null && endAyah != null) {
        for (let a = startAyah; a <= endAyah && a < startAyah + 120; a++) {
          highlightAyahs.push(a);
        }
      }
    }

    const matches = recordsForPassage(nextBookIndex, nextChapter, nextVerse);
    const matchedIds = matches.map((record) => record.id);
    const targetRecord = opts?.recordId ? recordById(opts.recordId) : undefined;
    const activeId = targetRecord?.id ?? state.selectedId;
    const highlightedIds =
      activeId && !matchedIds.includes(activeId) ? [activeId, ...matchedIds] : matchedIds;
    const preferredMatch =
      matches.find((record) => record.type === "event" && record.rank === 1) ?? matches[0];
    const focusYear =
      preferredMatch?.startYear ??
      targetRecord?.startYear ??
      chronologicalStepFor(nextBookIndex, nextChapter).year;
    const shouldOpenSplit = opts?.openSplit !== false;

    set({
      bookIndex: nextBookIndex,
      chapter: nextChapter,
      verse: nextVerse,
      highlightVerses,
      bibleSelection: parsedBible ? singleVerseSelection(nextVerse) : state.bibleSelection,
      surah: nextSurah,
      ayah: nextAyah,
      highlightAyahs,
      quranSelection: parsedQuran ? singleVerseSelection(nextAyah) : state.quranSelection,
      highlightedIds,
      pendingFocusIndex: toIndex(focusYear),
      ...(shouldOpenSplit ? { quranOpen: true, compareBibleTranslation: null } : {}),
      ...(shouldOpenSplit && state.mode === "map" ? { mode: "split" } : {}),
      ...(shouldOpenSplit && state.narrow ? { mobilePane: "bible" } : {}),
    });
  },
  stepSurah: (delta) => {
    const state = get();
    const next = Math.min(Math.max(state.surah + delta, 1), SURAHS.length);
    if (next === state.surah) return;
    set({
      surah: next,
      ayah: null,
      highlightAyahs: [],
      quranSelection: createEmptyVerseSelection(),
      recentSpots: appendSpot(state.recentSpots, makeQuranSpot(next, null)),
    });
  },
  setSearch: (search) => set({ search, searchOpen: search.trim().length >= 2 }),
  setSearchOpen: (searchOpen) => set({ searchOpen }),
  setNarrow: (narrow) => set({ narrow }),
  setSplit: (split) => set({ split }),
  setOriginIndex: (originIndex) => set({ originIndex }),
  setPxPerYear: (pxPerYear) => set({ pxPerYear }),
  consumeFocus: () => set({ pendingFocusIndex: null }),
  consumeRange: () => set({ pendingRange: null }),
  requestZoom: (factor) => set((state) => ({ zoomCmd: state.zoomCmd + 1, zoomFactor: factor })),

  toggleCategory: (category) =>
    set((state) => ({
      filters: {
        ...state.filters,
        categories: {
          ...state.filters.categories,
          [category]: !state.filters.categories[category],
        },
      },
    })),

  toggleBand: (bandId) =>
    set((state) => {
      const hidden = state.filters.hiddenBands;
      const isHidden = hidden.includes(bandId);
      if (!isHidden && hidden.length >= BANDS.length - 1) return state;
      const nextHidden = isHidden
        ? hidden.filter((id) => id !== bandId)
        : [...hidden, bandId];
      return {
        filters: {
          ...state.filters,
          hiddenBands: nextHidden,
        },
      };
    }),

  soloBand: (bandId) =>
    set((state) => {
      const visible = BANDS.filter((band) => !state.filters.hiddenBands.includes(band.id));
      const alreadySolo = visible.length === 1 && visible[0].id === bandId;
      return {
        filters: {
          ...state.filters,
          hiddenBands: alreadySolo
            ? []
            : BANDS.filter((band) => band.id !== bandId).map((band) => band.id),
        },
      };
    }),

  setMapLens: (lens) =>
    set((state) => ({
      filters: {
        ...state.filters,
        lens,
      },
    })),

  setShowWorldHistory: (show) =>
    set((state) => ({
      filters: {
        ...state.filters,
        showWorldHistory: show,
      },
    })),

  toggleWorldHistory: () =>
    set((state) => ({
      filters: {
        ...state.filters,
        showWorldHistory: !state.filters.showWorldHistory,
      },
    })),

  setShowFolklore: (show) =>
    set((state) => ({
      filters: {
        ...state.filters,
        showFolklore: show,
      },
    })),

  toggleFolklore: () =>
    set((state) => ({
      filters: {
        ...state.filters,
        showFolklore: !state.filters.showFolklore,
      },
    })),

  resetFilters: () => set({ filters: createDefaultFilters() }),
  setShowArcs: (showArcs) => set({ showArcs }),
  toggleShowArcs: () => set((state) => ({ showArcs: !state.showArcs })),
  setPinnedYear: (pinnedYear) =>
    set((state) => ({
      pinnedYear,
      ...(pinnedYear != null
        ? { recentSpots: appendSpot(state.recentSpots, makeYearSpot(pinnedYear)) }
        : {}),
    })),

  setCompareId: (id) => {
    const state = get();
    if (!id || id === state.selectedId || !recordById(id)) {
      set({ compareId: null, pickingCompare: false });
      return;
    }
    set({ compareId: id, pickingCompare: false });
  },

  startPickingCompare: () => {
    if (!get().selectedId) return;
    set({ pickingCompare: true });
  },

  cancelPickingCompare: () => set({ pickingCompare: false }),
  clearCompare: () => set({ compareId: null, pickingCompare: false }),

  swapCompare: () => {
    const state = get();
    if (!state.selectedId || !state.compareId) return;
    const prevSelected = state.selectedId;
    const prevCompare = state.compareId;
    if (!recordById(prevSelected) || !recordById(prevCompare)) return;
    get().selectRecord(prevCompare, { pan: false, keepPassage: true });
    const updated = get();
    const highlighted = updated.highlightedIds.includes(prevSelected)
      ? updated.highlightedIds
      : [...updated.highlightedIds, prevSelected];
    set({
      compareId: prevSelected,
      pickingCompare: false,
      highlightedIds: highlighted,
    });
  },

  fitComparison: () => {
    const { selectedId, compareId } = get();
    const a = selectedId ? recordById(selectedId) : undefined;
    const b = compareId ? recordById(compareId) : undefined;
    if (!a || !b) return;
    const startIndex = Math.min(toIndex(a.startYear), toIndex(b.startYear));
    const endIndex = Math.max(
      toIndex(a.endYear ?? a.startYear),
      toIndex(b.endYear ?? b.startYear),
    );
    set({ pendingRange: { startIndex, endIndex } });
  },

  startJourney: (id) => {
    const journey = journeyById(id);
    if (!journey || journey.steps.length === 0) return;
    set({ activeJourneyId: journey.id, activeJourneyStep: 0 });
    get().goToJourneyStep(0);
  },

  stepJourney: (delta) => {
    const state = get();
    if (!state.activeJourneyId) return;
    const journey = journeyById(state.activeJourneyId);
    if (!journey) return;
    const nextIdx = Math.min(Math.max(state.activeJourneyStep + delta, 0), journey.steps.length - 1);
    get().goToJourneyStep(nextIdx);
  },

  goToJourneyStep: (index) => {
    const state = get();
    if (!state.activeJourneyId) return;
    const journey = journeyById(state.activeJourneyId);
    if (!journey || journey.steps.length === 0) return;
    const clampedIdx = Math.min(Math.max(Math.round(index), 0), journey.steps.length - 1);
    const step = journey.steps[clampedIdx];
    const record = recordById(step.recordId);
    if (!record) return;
    const compareRec = step.compareId ? recordById(step.compareId) : undefined;

    const needsWorld =
      (record.scope === "world" ||
        record.scope === "folklore" ||
        compareRec?.scope === "world" ||
        compareRec?.scope === "folklore") &&
      !state.filters.showWorldHistory;
    const needsFolklore =
      (record.scope === "folklore" || compareRec?.scope === "folklore") &&
      !state.filters.showFolklore;

    set({
      activeJourneyStep: clampedIdx,
      ...(state.mode === "bible" ? { mode: "split" as const } : {}),
      ...(state.narrow ? { mobilePane: "map" as const } : {}),
      filters: {
        ...state.filters,
        ...(needsWorld ? { showWorldHistory: true } : {}),
        ...(needsFolklore ? { showFolklore: true } : {}),
        ...(step.lens ? { lens: step.lens } : {}),
      },
      pinnedYear: step.pinnedYear ?? null,
      ...(step.zoom != null && !compareRec
        ? { pxPerYear: Math.min(Math.max(step.zoom, 0.05), 36) }
        : {}),
    });

    get().selectRecord(step.recordId, {
      keepPassage: !step.passageRef,
      pan: !compareRec,
    });

    if (step.passageRef) {
      const parsed = parseRef(step.passageRef);
      if (parsed) {
        get().openPassage(parsed.bookIndex, parsed.chapter, parsed.verseStart, {
          pan: false,
          keepSelection: true,
        });
      }
    }

    if (compareRec) {
      set({ compareId: compareRec.id, pickingCompare: false });
      get().fitComparison();
    } else {
      set({ compareId: null, pickingCompare: false });
    }
  },

  exitJourney: () => set({ activeJourneyId: null, activeJourneyStep: 0 }),

  startReadingPlan: (planId, day) => {
    const plan = readingPlanById(planId);
    if (!plan || plan.entries.length === 0) return;
    const state = get();
    const targetDay =
      day != null && Number.isInteger(day)
        ? Math.min(Math.max(day, 1), plan.entries.length)
        : nextUnreadDay(state.readingPlanCompleted, plan.id);
    const entry = plan.entries[targetDay - 1];
    set({
      activeReadingPlanId: plan.id,
      activeReadingPlanDay: entry.day,
      ...(state.mode === "map" ? { mode: "split" as const } : {}),
      ...(state.narrow ? { mobilePane: "bible" as const } : {}),
    });
    writeReadingPlanState({
      activePlanId: plan.id,
      activeDay: entry.day,
      completedDays: state.readingPlanCompleted,
    });
    get().openPassage(entry.bookIndex, entry.chapter, entry.verseStart, {
      pan: true,
      fallbackYear: entry.year,
    });
    if (entry.recordId && recordById(entry.recordId)) {
      const after = get();
      if (!after.highlightedIds.includes(entry.recordId)) {
        set({ highlightedIds: [entry.recordId, ...after.highlightedIds] });
      }
    }
  },

  goToReadingPlanDay: (day) => {
    const state = get();
    if (!state.activeReadingPlanId) return;
    const plan = readingPlanById(state.activeReadingPlanId);
    if (!plan || plan.entries.length === 0) return;
    const clampedDay = Math.min(Math.max(Math.round(day), 1), plan.entries.length);
    const entry = plan.entries[clampedDay - 1];
    set({ activeReadingPlanDay: entry.day });
    writeReadingPlanState({
      activePlanId: plan.id,
      activeDay: entry.day,
      completedDays: state.readingPlanCompleted,
    });
    get().openPassage(entry.bookIndex, entry.chapter, entry.verseStart, {
      pan: true,
      fallbackYear: entry.year,
    });
    if (entry.recordId && recordById(entry.recordId)) {
      const after = get();
      if (!after.highlightedIds.includes(entry.recordId)) {
        set({ highlightedIds: [entry.recordId, ...after.highlightedIds] });
      }
    }
  },

  stepReadingPlan: (delta) => {
    const state = get();
    if (!state.activeReadingPlanId) return;
    const plan = readingPlanById(state.activeReadingPlanId);
    if (!plan || plan.entries.length === 0) return;
    const nextDay = Math.min(Math.max(state.activeReadingPlanDay + delta, 1), plan.entries.length);
    if (nextDay === state.activeReadingPlanDay) return;
    get().goToReadingPlanDay(nextDay);
  },

  toggleReadingPlanDayComplete: (planId, day) => {
    const state = get();
    const nextCompleted = toggleCompletedDay(state.readingPlanCompleted, planId, day);
    if (nextCompleted === state.readingPlanCompleted) return;
    set({ readingPlanCompleted: nextCompleted });
    writeReadingPlanState({
      activePlanId: state.activeReadingPlanId,
      activeDay: state.activeReadingPlanDay,
      completedDays: nextCompleted,
    });
  },

  exitReadingPlan: () => {
    const state = get();
    set({ activeReadingPlanId: null });
    writeReadingPlanState({
      activePlanId: null,
      activeDay: state.activeReadingPlanDay,
      completedDays: state.readingPlanCompleted,
    });
  },

  applyDeepLink: (target) => {
    if (target.translation) {
      set({ translation: target.translation });
    }
    if (target.lens) {
      set((state) => ({ filters: { ...state.filters, lens: target.lens! } }));
    }
    if (target.view) {
      set((state) => ({
        chartSurface: target.view!,
        ...(target.view === "atlas" && state.mode === "bible" ? { mode: "split" as const } : {}),
      }));
    }
    if (target.journeyId && journeyById(target.journeyId)) {
      get().startJourney(target.journeyId);
      return true;
    }
    if (target.planId && readingPlanById(target.planId)) {
      get().startReadingPlan(target.planId, target.planDay);
      return true;
    }

    let applied = Boolean(target.view);
    if (target.placeId && placeById(target.placeId)) {
      get().openPlaceOnAtlas(target.placeId);
      applied = true;
    }
    if (target.recordId && recordById(target.recordId)) {
      const record = recordById(target.recordId)!;
      const compareRec =
        target.compareId && target.compareId !== target.recordId
          ? recordById(target.compareId)
          : undefined;
      if (compareRec && (compareRec.scope === "world" || compareRec.scope === "folklore")) {
        set((state) => ({
          filters: {
            ...state.filters,
            showWorldHistory: true,
            ...(compareRec.scope === "folklore" ? { showFolklore: true } : {}),
          },
        }));
      }
      set((state) => ({
        ...(state.mode === "bible" ? { mode: "split" as const } : {}),
        ...(state.narrow ? { mobilePane: "map" as const } : {}),
      }));
      get().selectRecord(record.id, {
        keepPassage: Boolean(target.passage || target.quran),
        pan: !compareRec && target.year == null,
      });
      if (compareRec) {
        set({ compareId: compareRec.id, pickingCompare: false });
        get().fitComparison();
      }
      applied = true;
    }

    if (target.year != null) {
      set((state) => ({
        pinnedYear: target.year!,
        ...(state.mode === "bible" ? { mode: "split" as const } : {}),
      }));
      if (!target.recordId) {
        get().jumpToYear(target.year, 1.5);
      }
      applied = true;
    }

    if (target.passage) {
      get().openPassage(
        target.passage.bookIndex,
        target.passage.chapter,
        target.passage.verse,
        { pan: !target.recordId && target.year == null },
      );
      if (!target.recordId && target.year == null) {
        set((state) => ({
          ...(state.mode === "map" ? { mode: "split" as const } : {}),
          ...(state.narrow ? { mobilePane: "bible" as const } : {}),
        }));
      }
      applied = true;
    }

    if (target.quran) {
      get().openQuranPassage(
        target.quran.surah,
        target.quran.ayahStart,
        target.quran.ayahEnd,
        { openReader: true, keepSelection: true },
      );
      applied = true;
    }

    return applied || Boolean(target.lens || target.translation);
  },

  selectRecord: (id, opts) => {
    const record = recordById(id);
    if (!record) return;
    const state = get();
    if (state.pickingCompare && state.selectedId) {
      if (id !== state.selectedId) {
        set({ compareId: id, pickingCompare: false, searchOpen: false });
      } else {
        set({ pickingCompare: false, searchOpen: false });
      }
      return;
    }
    const primary = record.refs.map((ref) => parseRef(ref)).find((ref) => ref != null) ?? null;
    const shouldPan = opts?.pan ?? true;
    const keepBible = opts?.keepBible ?? opts?.keepPassage ?? false;
    const keepQuran = opts?.keepQuran ?? opts?.keepPassage ?? false;
    const bookIndex = !keepBible && primary ? primary.bookIndex : state.bookIndex;
    const chapter = !keepBible && primary ? primary.chapter : state.chapter;
    const verse = !keepBible && primary ? primary.verseStart : state.verse;
    let surah = state.surah;
    let ayah = state.ayah;
    let highlightAyahs = state.highlightAyahs;
    if (!keepQuran) {
      if (record.quran?.surahRefs.length) {
        const qPrimary =
          record.quran.surahRefs.map((ref) => parseQuranRef(ref)).find((ref) => ref != null) ?? null;
        if (qPrimary) {
          surah = qPrimary.surah;
          ayah = qPrimary.ayahStart;
          highlightAyahs = ayahsIn(record.quran.surahRefs, qPrimary.surah);
        }
      } else {
        highlightAyahs = [];
      }
    } else if (!opts?.keepPassage && record.quran?.surahRefs.length) {
      const inSurah = ayahsIn(record.quran.surahRefs, state.surah);
      if (inSurah.length > 0) {
        ayah = inSurah[0];
        highlightAyahs = inSurah;
      }
    }
    const household = nearbyKinIds(id).filter((kinId) => kinId !== id && recordById(kinId));
    const company = atThisTime(record);
    const beside = [...company.reigns, ...company.people, ...company.events]
      .filter((item) => item.rank <= 2)
      .slice(0, 8)
      .map((item) => item.id);
    const bibleChanged =
      bookIndex !== state.bookIndex || chapter !== state.chapter || verse !== state.verse;
    const quranChanged = surah !== state.surah || ayah !== state.ayah;
    const needsWorld =
      (record.scope === "world" || record.scope === "folklore") &&
      !state.filters.showWorldHistory;
    const needsFolklore = record.scope === "folklore" && !state.filters.showFolklore;
    set({
      selectedId: id,
      kinFocusId: null,
      compareId: id === state.compareId ? null : state.compareId,
      pickingCompare: false,
      ...(needsWorld || needsFolklore
        ? {
            filters: {
              ...state.filters,
              ...(needsWorld ? { showWorldHistory: true } : {}),
              ...(needsFolklore ? { showFolklore: true } : {}),
            },
          }
        : {}),
      recentSpots: appendSpot(state.recentSpots, makeRecordSpot(record)),
      highlightedIds: [id, ...new Set([...household, ...beside])],
      pendingFocusIndex: shouldPan ? midIndex(record) : null,
      ...(shouldPan && state.chartSurface === "atlas"
        ? (() => {
            const place = placeForRecord(id);
            return place
              ? { pendingAtlasPlaceId: place.id, pendingAtlasFitRecordIds: null }
              : {};
          })()
        : {}),
      bookIndex,
      chapter,
      verse,
      highlightVerses: versesIn(record.refs, bookIndex, chapter),
      bibleSelection: bibleChanged ? singleVerseSelection(verse) : state.bibleSelection,
      surah,
      ayah,
      highlightAyahs,
      quranSelection: quranChanged ? singleVerseSelection(ayah) : state.quranSelection,
      searchOpen: false,
    });
  },

  selectKin: (id) => {
    if (recordById(id)) {
      get().selectRecord(id);
      return;
    }
    if (!kinMember(id)) return;
    set({ kinFocusId: id });
  },

  clearKinFocus: () => set({ kinFocusId: null }),

  closeDetail: () =>
    set({ selectedId: null, kinFocusId: null, compareId: null, pickingCompare: false }),

  openPassage: (bookIndex, chapter, verse, opts) => {
    const safeBook = Math.min(Math.max(bookIndex, 0), BOOKS.length - 1);
    const safeChapter = Math.min(Math.max(chapter, 1), BOOKS[safeBook].chapters);
    const matches = recordsForPassage(safeBook, safeChapter, verse);
    const state = get();
    const preserveSelection =
      safeBook === state.bookIndex &&
      safeChapter === state.chapter &&
      verse === state.verse &&
      state.bibleSelection.verses.length > 0;
    const next: Partial<StreamState> = {
      bookIndex: safeBook,
      chapter: safeChapter,
      verse,
      highlightVerses: preserveSelection ? state.highlightVerses : verse ? [verse] : [],
      bibleSelection: preserveSelection ? state.bibleSelection : singleVerseSelection(verse),
      bibleNavNonce: state.bibleNavNonce + 1,
      highlightedIds: matches.map((record) => record.id),
      recentSpots: appendSpot(state.recentSpots, makeBibleSpot(safeBook, safeChapter, verse)),
    };
    if (opts?.pan) {
      if (matches.length) {
        const preferred =
          matches.find((record) => record.type === "event" && record.rank === 1) ?? matches[0];
        next.pendingFocusIndex = toIndex(preferred.startYear);
      } else if (opts.fallbackYear != null || state.readingOrder === "chronological") {
        const year = opts.fallbackYear ?? chronologicalStepFor(safeBook, safeChapter).year;
        next.pendingFocusIndex = toIndex(year);
      }
      if (state.chartSurface === "atlas") {
        const atlasIds = resolveAtlasRecordIdsForBible(safeBook, safeChapter, verse);
        if (atlasIds.length > 0) {
          next.pendingAtlasFitRecordIds = atlasIds;
          next.pendingAtlasPlaceId = null;
        }
      }
    }
    if (opts?.keepSelection && state.selectedId && !next.highlightedIds?.includes(state.selectedId)) {
      next.highlightedIds = [state.selectedId, ...(next.highlightedIds ?? [])];
    }
    if (!opts?.keepSelection && state.selectedId && !matches.some((record) => record.id === state.selectedId)) {
      next.selectedId = null;
      next.kinFocusId = null;
      next.compareId = null;
      next.pickingCompare = false;
    }
    set(next);
  },

  selectBibleVerse: (verse, opts) => {
    const state = get();
    const safeVerse = Math.max(1, Math.round(verse));
    const nextSelection = applyVerseTap(state.bibleSelection, safeVerse, {
      shiftKey: opts?.shiftKey,
      toggleKey: opts?.toggleKey,
      fallbackAnchor: state.verse,
    });
    const nextVerse =
      nextSelection.verses.length === 0
        ? null
        : nextSelection.verses.includes(safeVerse)
          ? safeVerse
          : nextSelection.verses[0];
    const matches = recordsForPassage(state.bookIndex, state.chapter, nextVerse);
    const next: Partial<StreamState> = {
      bibleSelection: nextSelection,
      verse: nextVerse,
      highlightVerses: nextSelection.verses,
      highlightedIds: matches.map((record) => record.id),
    };
    if (opts?.pan && nextVerse != null) {
      if (matches.length) {
        const preferred =
          matches.find((record) => record.type === "event" && record.rank === 1) ?? matches[0];
        next.pendingFocusIndex = toIndex(preferred.startYear);
      } else if (state.readingOrder === "chronological") {
        const year = chronologicalStepFor(state.bookIndex, state.chapter).year;
        next.pendingFocusIndex = toIndex(year);
      }
    }
    if (state.selectedId && !matches.some((record) => record.id === state.selectedId)) {
      next.selectedId = null;
      next.kinFocusId = null;
      next.compareId = null;
      next.pickingCompare = false;
    }
    set(next);
  },

  startBibleRangeSelection: (verse) => {
    const state = get();
    const target =
      verse != null ? Math.max(1, Math.round(verse)) : (state.bibleSelection.verses[0] ?? state.verse);
    if (target == null) return;
    const nextSelection = startRangeSelection(target);
    const matches = recordsForPassage(state.bookIndex, state.chapter, target);
    set({
      bibleSelection: nextSelection,
      verse: target,
      highlightVerses: nextSelection.verses,
      highlightedIds: matches.map((record) => record.id),
    });
  },

  toggleBibleRangeMode: () => {
    const state = get();
    const nextSelection = toggleRangeMode(state.bibleSelection, state.verse);
    if (nextSelection === state.bibleSelection) return;
    const nextVerse = nextSelection.verses[0] ?? state.verse;
    set({
      bibleSelection: nextSelection,
      verse: nextVerse,
      highlightVerses: nextSelection.verses,
    });
  },

  exitBibleRangeMode: () => {
    const state = get();
    if (!state.bibleSelection.active) return;
    set({
      bibleSelection: {
        ...state.bibleSelection,
        active: false,
        rangeEstablished: state.bibleSelection.verses.length > 1,
      },
    });
  },

  clearBibleSelection: () => {
    const state = get();
    const matches = recordsForPassage(state.bookIndex, state.chapter, null);
    set({
      bibleSelection: createEmptyVerseSelection(),
      verse: null,
      highlightVerses: [],
      highlightedIds: matches.map((record) => record.id),
    });
  },

  stepChapter: (delta) => {
    const {
      bookIndex: currentBook,
      chapter: currentChapter,
      readingOrder,
      activeReadingPlanId,
      activeReadingPlanDay,
    } = get();
    if (activeReadingPlanId) {
      const planEntry = readingPlanEntryByDay(activeReadingPlanId, activeReadingPlanDay);
      if (
        planEntry &&
        planEntry.bookIndex === currentBook &&
        planEntry.chapter === currentChapter
      ) {
        get().stepReadingPlan(delta >= 0 ? 1 : -1);
        return;
      }
    }
    if (readingOrder === "chronological") {
      const nextStep = nextChronologicalChapter(
        currentBook,
        currentChapter,
        delta >= 0 ? 1 : -1,
      );
      if (!nextStep) return;
      get().openPassage(nextStep.bookIndex, nextStep.chapter, null, {
        pan: true,
        fallbackYear: nextStep.year,
      });
      return;
    }
    let bookIndex = currentBook;
    let chapter = currentChapter + delta;
    if (chapter < 1) {
      if (bookIndex === 0) return;
      bookIndex -= 1;
      chapter = BOOKS[bookIndex].chapters;
    } else if (chapter > BOOKS[bookIndex].chapters) {
      if (bookIndex >= BOOKS.length - 1) return;
      bookIndex += 1;
      chapter = 1;
    }
    get().openPassage(bookIndex, chapter, null, { pan: true });
  },

  jumpToYear: (year, pxPerYear, label) =>
    set((state) => ({
      pendingFocusIndex: toIndex(year),
      searchOpen: false,
      recentSpots: appendSpot(state.recentSpots, makeYearSpot(year, label, pxPerYear)),
      ...(pxPerYear ? { pxPerYear } : {}),
    })),

  viewBibleOnTimeline: (opts) => {
    const state = get();
    const targetBook = opts?.bookIndex ?? state.bookIndex;
    const targetChapter = opts?.chapter ?? state.chapter;
    const targetVerse = opts?.verse !== undefined ? opts.verse : state.verse;
    const target = resolveBibleTimelineTarget(targetBook, targetChapter, targetVerse);

    if (target.kind === "record") {
      get().selectRecord(target.record.id, {
        keepBible: true,
        keepQuran: true,
        pan: true,
      });
      const after = get();
      set({
        ...(after.mode === "bible" ? { mode: "split" } : {}),
        ...(after.narrow ? { mobilePane: "map" } : {}),
      });
      return;
    }

    get().jumpToYear(target.year, undefined, target.label);
    const after = get();
    const highlightedIds = target.bookRecordId
      ? [...new Set([target.bookRecordId, ...after.highlightedIds])]
      : after.highlightedIds;
    const atlasMatches =
      after.chartSurface === "atlas"
        ? highlightedIds.filter((id) => Boolean(placeForRecord(id)))
        : [];
    set({
      highlightedIds,
      ...(atlasMatches.length > 0
        ? { pendingAtlasFitRecordIds: atlasMatches, pendingAtlasPlaceId: null }
        : {}),
      ...(after.mode === "bible" ? { mode: "split" } : {}),
      ...(after.narrow ? { mobilePane: "map" } : {}),
    });
  },

  viewQuranOnTimeline: (opts) => {
    const state = get();
    const targetSurah = opts?.surah ?? state.surah;
    const targetAyah = opts?.ayah !== undefined ? opts.ayah : state.ayah;
    const target = resolveQuranTimelineTarget(targetSurah, targetAyah);

    if (target.kind === "record") {
      get().selectRecord(target.record.id, {
        keepBible: true,
        keepQuran: true,
        pan: true,
      });
      const after = get();
      set({
        ...(after.mode === "bible" ? { mode: "split" } : {}),
        ...(after.narrow ? { mobilePane: "map" } : {}),
      });
      return;
    }

    get().jumpToYear(target.year, undefined, target.label);
    const after = get();
    const atlasMatches =
      after.chartSurface === "atlas"
        ? after.highlightedIds.filter((id) => Boolean(placeForRecord(id)))
        : [];
    set({
      ...(atlasMatches.length > 0
        ? { pendingAtlasFitRecordIds: atlasMatches, pendingAtlasPlaceId: null }
        : {}),
      ...(after.mode === "bible" ? { mode: "split" } : {}),
      ...(after.narrow ? { mobilePane: "map" } : {}),
    });
  },

  recordRecentSpot: (spot) =>
    set((state) => ({
      recentSpots: appendSpot(state.recentSpots, spot),
    })),

  clearRecentSpots: () => {
    writeRecentSpots([]);
    set({ recentSpots: [] });
  },

  jumpToRecentSpot: (spot) => {
    const state = get();
    if (spot.kind === "record") {
      if (!recordById(spot.recordId)) return;
      get().selectRecord(spot.recordId, { keepPassage: true, pan: true });
      const after = get();
      set({
        ...(after.mode === "bible" ? { mode: "split" } : {}),
        ...(after.narrow ? { mobilePane: "map" } : {}),
      });
    } else if (spot.kind === "year") {
      get().jumpToYear(
        spot.year,
        spot.zoom,
        spot.sublabel !== "Timeline" ? spot.label : undefined,
      );
      const after = get();
      set({
        ...(after.mode === "bible" ? { mode: "split" } : {}),
        ...(after.narrow ? { mobilePane: "map" } : {}),
      });
    } else if (spot.kind === "bible") {
      get().openPassage(spot.bookIndex, spot.chapter, spot.verse ?? null, { pan: true });
      const after = get();
      set({
        ...(after.mode === "map" ? { mode: "split" } : {}),
        ...(after.narrow ? { mobilePane: "bible" } : {}),
      });
    } else if (spot.kind === "quran") {
      get().openQuranPassage(spot.surah, spot.ayah ?? null, spot.ayah ?? null, {
        openReader: !state.narrow,
        keepSelection: true,
      });
      const after = get();
      const target = resolveQuranTimelineTarget(spot.surah, spot.ayah ?? null);
      const atlasIds =
        after.chartSurface === "atlas"
          ? resolveAtlasRecordIdsForQuran(spot.surah, spot.ayah ?? null)
          : [];
      set({
        pendingFocusIndex: toIndex(target.year),
        ...(atlasIds.length > 0
          ? { pendingAtlasFitRecordIds: atlasIds, pendingAtlasPlaceId: null }
          : {}),
      });
    }
  },
}));

let saveTimer: ReturnType<typeof setTimeout> | null = null;

useStream.subscribe((state, previous) => {
  if (!state.hydrated || typeof window === "undefined") return;
  const readingChanged =
    state.translation !== previous.translation ||
    state.compareBibleTranslation !== previous.compareBibleTranslation ||
    state.readerPrefs !== previous.readerPrefs ||
    state.readingOrder !== previous.readingOrder ||
    state.bookIndex !== previous.bookIndex ||
    state.chapter !== previous.chapter ||
    state.verse !== previous.verse ||
    state.quranTranslation !== previous.quranTranslation ||
    state.quranArabic !== previous.quranArabic ||
    state.surah !== previous.surah ||
    state.ayah !== previous.ayah ||
    !sameMobileNavTabs(state.mobileNavTabs, previous.mobileNavTabs);

  if (readingChanged && !suppressReadingRevisionBump) {
    useStream.setState((cur) => ({
      readingRevision: cur.readingRevision + 1,
      readingUpdatedAt: Date.now(),
    }));
  }

  const changed =
    readingChanged ||
    state.quranOpen !== previous.quranOpen ||
    state.originIndex !== previous.originIndex ||
    state.pxPerYear !== previous.pxPerYear ||
    state.mode !== previous.mode ||
    state.chartSurface !== previous.chartSurface ||
    state.split !== previous.split ||
    state.filters.showWorldHistory !== previous.filters.showWorldHistory ||
    state.filters.showFolklore !== previous.filters.showFolklore;
  if (!changed) return;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const current = useStream.getState();
    const prefs: Prefs = {
      translation: current.translation,
      compareBibleTranslation: current.compareBibleTranslation,
      reader: current.readerPrefs,
      readingOrder: current.readingOrder,
      bookIndex: current.bookIndex,
      chapter: current.chapter,
      verse: current.verse,
      quranTranslation: current.quranTranslation,
      quranOpen: current.quranOpen,
      quranArabic: current.quranArabic,
      surah: current.surah,
      ayah: current.ayah,
      originIndex: current.originIndex,
      pxPerYear: current.pxPerYear,
      mode: current.mode,
      chartSurface: current.chartSurface,
      split: current.split,
      showWorldHistory: current.filters.showWorldHistory,
      showFolklore: current.filters.showFolklore,
      mobileNavTabs: current.mobileNavTabs,
      readingUpdatedAt: current.readingUpdatedAt,
    };
    writePrefs(prefs);
  }, 200);
});

export { recordById };
