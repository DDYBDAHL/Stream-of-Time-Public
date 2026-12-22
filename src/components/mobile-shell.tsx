import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { App as CapacitorApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { StatusBar, Style } from "@capacitor/status-bar";
import {
  BookMarked,
  BookOpen,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Columns2,
  Compass,
  Globe,
  History,
  Map as MapIcon,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Search,
  User,
  X,
} from "lucide-react";
import { AdminModal, type AdminTab } from "@/components/admin-modal";
import { AndroidAskPane } from "@/components/android-ask-pane";
import { AuthGate } from "@/components/auth-gate";
import { AuthModal } from "@/components/auth-modal";
import { BibleReader } from "@/components/bible-reader";
import { DetailPanel } from "@/components/detail-panel";
import { MobileDetailSheet } from "@/components/mobile-detail-sheet";
import { NoteEditor } from "@/components/note-editor";
import { QuranReader } from "@/components/quran-reader";
import { ReaderTypographyControls } from "@/components/reader-typography-popover";
import { ReadingPlansModal } from "@/components/reading-plans-modal";
import { StudyPanelContent } from "@/components/study-drawer";
import { TimelineMap } from "@/components/timeline-map";
import { WelcomeModal } from "@/components/welcome-modal";
import { YouPane } from "@/components/you-pane";
import { BOOKS } from "@/data/books";
import {
  CHRONOLOGICAL_ERAS,
  TOTAL_CHAPTERS,
  chronologicalStepFor,
  firstStepInEra,
  nextChronologicalChapter,
} from "@/data/chronological-plan";
import {
  GUIDED_JOURNEYS,
  JOURNEY_CATEGORIES,
  journeysByCategory,
  type JourneyCategory,
} from "@/data/journeys";
import { CustomTranslationsModal } from "@/components/custom-translations-modal";
import {
  BIBLE_READING_PLANS,
  readingPlanById,
  readingPlanEntryByDay,
} from "@/data/reading-plans";
import { SURAHS } from "@/data/surahs";
import { recordsForPassage, recordsForQuranPassage } from "@/data/timeline";
import { useAuthStore } from "@/lib/auth-store";
import { loadBible, searchBible, type BibleText, type TranslationId } from "@/lib/bible/load";
import {
  buildMobileBottomTabs,
  hiddenMobileTabs,
  type MobileTab,
} from "@/lib/mobile-nav";
import { loadQuran, searchQuran, type QuranText, type QuranTranslationId } from "@/lib/quran/load";
import { planCompletionCount } from "@/lib/reading-plan-progress";
import type { RecentSpot } from "@/lib/recent-spots";
import { useScriptureCatalog } from "@/lib/scripture-store";
import type { ScriptureCollection } from "@/lib/scripture-types";
import { searchChart, type SearchHit } from "@/lib/search";
import { useStream } from "@/lib/store";
import { countStudyItems, type StudyNoteReference, type StudyTarget } from "@/lib/study-data";
import { useStudyStore } from "@/lib/study-store";
import { THEME_COLORS, useTheme, type ThemeMode } from "@/lib/theme";
import { formatYear } from "@/lib/years";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export type { MobileTab };
type MobileSheet =
  | "search"
  | "eras"
  | "picker"
  | "translation"
  | "custom-translations"
  | "reader-options"
  | "timeline"
  | "plans"
  | "auth"
  | "admin"
  | null;

const MOBILE_TAB_META: Record<MobileTab, { label: string; icon: typeof MapIcon }> = {
  map: { label: "Map", icon: MapIcon },
  bible: { label: "Bible", icon: BookOpen },
  quran: { label: "Quran", icon: BookMarked },
  study: { label: "Study", icon: Bookmark },
  ask: { label: "Ask", icon: MessageCircle },
  you: { label: "You", icon: User },
};

const ERAS: { label: string; year: number; zoom?: number }[] = [
  { label: "Creation", year: -4004 },
  { label: "Flood", year: -2348 },
  { label: "Abraham", year: -1996 },
  { label: "Exodus", year: -1491 },
  { label: "Judges", year: -1250, zoom: 2.4 },
  { label: "Monarchy", year: -1055 },
  { label: "Divided kingdom", year: -860, zoom: 3.2 },
  { label: "Exile", year: -588, zoom: 3.2 },
  { label: "Greece", year: -490 },
  { label: "Gospels", year: -5 },
  { label: "Early church", year: 33 },
  { label: "Crusades", year: 1095 },
  { label: "Reformation", year: 1517 },
  { label: "Awakening", year: 1741 },
  { label: "1800s", year: 1800 },
];

const THEME_OPTIONS: { id: ThemeMode; label: string }[] = [
  { id: "light", label: "Parchment" },
  { id: "dark", label: "Dark" },
  { id: "darker", label: "OLED Black" },
];

export function MobileShell() {
  const [tab, setTab] = useState<MobileTab>(() => useStream.getState().mobilePane);
  const [sheet, setSheet] = useState<MobileSheet>(null);
  const [customModalCollection, setCustomModalCollection] =
    useState<ScriptureCollection>("bibles");
  const [adminInitialTab, setAdminInitialTab] = useState<AdminTab>("ai");
  const [journeyCategory, setJourneyCategory] = useState<JourneyCategory | "all">("all");
  const [authInitialMode, setAuthInitialMode] = useState<"login" | "register">("login");

  const [searchScope, setSearchScope] = useState<"chart" | "scripture">("chart");
  const [searchInput, setSearchInput] = useState("");
  const [loadedBibleForSearch, setLoadedBibleForSearch] = useState<BibleText | null>(null);
  const [loadedQuranForSearch, setLoadedQuranForSearch] = useState<QuranText | null>(null);

  const [pickerStep, setPickerStep] = useState<"book" | "chapter">("chapter");
  const [pickerBookIndex, setPickerBookIndex] = useState(0);
  const [bookFilter, setBookFilter] = useState("");
  const [surahFilter, setSurahFilter] = useState("");

  const [shellHeaderHeight, setShellHeaderHeight] = useState(52);
  const [readerHeaderVisible, setReaderHeaderVisible] = useState(true);
  const [readerDockOpen, setReaderDockOpen] = useState(false);

  const searchFieldRef = useRef<HTMLInputElement>(null);
  const shellHeaderRef = useRef<HTMLElement>(null);
  const [theme, setTheme] = useTheme();

  const user = useAuthStore((state) => state.user);
  const config = useAuthStore((state) => state.config);
  const checked = useAuthStore((state) => state.checked);
  const serverError = useAuthStore((state) => state.serverError);
  const pendingUserCount = useAuthStore((state) => state.pendingUserCount);
  const authBlocked =
    (config.accountsEnabled && config.requireLogin && !user) ||
    (Boolean(serverError) && !user);
  const studyData = useStudyStore((state) => state.data);
  const activeDraft = useStudyStore((state) => state.activeDraft);
  const studyCount = useMemo(() => countStudyItems(studyData), [studyData]);
  const bibleCatalog = useScriptureCatalog((state) => state.bibles);
  const quranCatalog = useScriptureCatalog((state) => state.quran);
  const mobileNavTabs = useStream((state) => state.mobileNavTabs);
  const bottomTabs = useMemo(() => buildMobileBottomTabs(mobileNavTabs), [mobileNavTabs]);
  const hasStudyTab = bottomTabs.includes("study");
  const hiddenTabs = useMemo(() => hiddenMobileTabs(mobileNavTabs), [mobileNavTabs]);

  const translation = useStream((state) => state.translation);
  const setTranslation = useStream((state) => state.setTranslation);
  const readingOrder = useStream((state) => state.readingOrder);
  const setReadingOrder = useStream((state) => state.setReadingOrder);
  const activeReadingPlanId = useStream((state) => state.activeReadingPlanId);
  const activeReadingPlanDay = useStream((state) => state.activeReadingPlanDay);
  const readingPlanCompleted = useStream((state) => state.readingPlanCompleted);
  const bookIndex = useStream((state) => state.bookIndex);
  const chapter = useStream((state) => state.chapter);
  const verse = useStream((state) => state.verse);
  const stepChapter = useStream((state) => state.stepChapter);
  const quranTranslation = useStream((state) => state.quranTranslation);
  const setQuranTranslation = useStream((state) => state.setQuranTranslation);
  const quranArabic = useStream((state) => state.quranArabic);
  const toggleQuranArabic = useStream((state) => state.toggleQuranArabic);
  const surah = useStream((state) => state.surah);
  const ayah = useStream((state) => state.ayah);
  const stepSurah = useStream((state) => state.stepSurah);
  const selectedId = useStream((state) => state.selectedId);
  const pickingCompare = useStream((state) => state.pickingCompare);
  const pinnedYear = useStream((state) => state.pinnedYear);
  const recentSpots = useStream((state) => state.recentSpots);
  const closeDetail = useStream((state) => state.closeDetail);
  const cancelPickingCompare = useStream((state) => state.cancelPickingCompare);
  const setPinnedYear = useStream((state) => state.setPinnedYear);
  const selectRecord = useStream((state) => state.selectRecord);
  const openPassage = useStream((state) => state.openPassage);
  const openQuranPassage = useStream((state) => state.openQuranPassage);
  const jumpToYear = useStream((state) => state.jumpToYear);
  const startJourney = useStream((state) => state.startJourney);
  const jumpToRecentSpot = useStream((state) => state.jumpToRecentSpot);
  const clearRecentSpots = useStream((state) => state.clearRecentSpots);
  const viewBibleOnTimeline = useStream((state) => state.viewBibleOnTimeline);
  const viewQuranOnTimeline = useStream((state) => state.viewQuranOnTimeline);
  const welcomeOpen = useStream((state) => state.welcomeOpen);
  const initWelcome = useStream((state) => state.initWelcome);
  const openWelcome = useStream((state) => state.openWelcome);
  const closeWelcome = useStream((state) => state.closeWelcome);
  const hydrate = useStream((state) => state.hydrate);
  const setNarrow = useStream((state) => state.setNarrow);
  const setMode = useStream((state) => state.setMode);

  useEffect(() => {
    hydrate();
    initWelcome();
    useStudyStore.getState().hydrate();
    void useScriptureCatalog.getState().hydrateLocal();
    void useAuthStore.getState().checkSession();
    setNarrow(true);
    try {
      if (Capacitor.isNativePlatform()) {
        setMode("map");
      }
    } catch {
      // Ignore non-Capacitor runtime
    }
  }, [hydrate, initWelcome, setNarrow, setMode]);

  useEffect(() => {
    setReaderHeaderVisible(true);
    setReaderDockOpen(false);
  }, [tab]);

  useIsomorphicLayoutEffect(() => {
    const header = shellHeaderRef.current;
    if (!header) return;
    let active = true;
    const measure = () => {
      if (!active) return;
      const rectHeight = header.getBoundingClientRect().height;
      const next = Math.max(header.offsetHeight, rectHeight > 0 ? Math.ceil(rectHeight) : 0);
      if (next > 0) {
        setShellHeaderHeight((prev) => (prev !== next ? next : prev));
      }
    };
    measure();
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(measure);
      try {
        observer.observe(header, { box: "border-box" });
      } catch {
        observer.observe(header);
      }
    }
    window.addEventListener("resize", measure);
    return () => {
      active = false;
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [tab]);

  useEffect(() => {
    try {
      if (!Capacitor.isNativePlatform()) return;
      const color = THEME_COLORS[theme];
      const style = theme === "light" ? Style.Light : Style.Dark;
      void StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {});
      void StatusBar.setBackgroundColor({ color }).catch(() => {});
      void StatusBar.setStyle({ style }).catch(() => {});
    } catch {
      // Non-native platform
    }
  }, [theme]);

  const navStateRef = useRef({
    welcomeOpen,
    sheet,
    pickingCompare,
    selectedId,
    pinnedYear,
    tab,
    readerDockOpen,
    closeWelcome,
    closeDetail,
    cancelPickingCompare,
    setPinnedYear,
  });
  navStateRef.current = {
    welcomeOpen,
    sheet,
    pickingCompare,
    selectedId,
    pinnedYear,
    tab,
    readerDockOpen,
    closeWelcome,
    closeDetail,
    cancelPickingCompare,
    setPinnedYear,
  };

  useEffect(() => {
    let isNative = false;
    try {
      isNative = Capacitor.isNativePlatform();
    } catch {
      isNative = false;
    }
    if (!isNative) return;
    const listenerPromise = CapacitorApp.addListener("backButton", () => {
      const current = navStateRef.current;
      if (current.welcomeOpen) {
        current.closeWelcome();
        return;
      }
      if (current.sheet !== null) {
        setSheet(null);
        return;
      }
      if (useStudyStore.getState().activeDraft) {
        useStudyStore.getState().closeActiveDraft();
        return;
      }
      if (current.tab === "bible" && current.readerDockOpen) {
        useStream.getState().clearBibleSelection();
        return;
      }
      if (current.tab === "quran" && current.readerDockOpen) {
        useStream.getState().clearQuranSelection();
        return;
      }
      if (current.tab === "map" && current.pickingCompare) {
        current.cancelPickingCompare();
        return;
      }
      if (current.tab === "map" && current.selectedId) {
        current.closeDetail();
        return;
      }
      if (current.tab === "map" && current.pinnedYear != null) {
        current.setPinnedYear(null);
        return;
      }
      if (current.tab !== "map") {
        setTab("map");
        return;
      }
      void CapacitorApp.exitApp();
    });
    return () => {
      void listenerPromise.then((handle) => handle.remove());
    };
  }, []);

  useEffect(() => {
    if (sheet === "search") {
      const timer = setTimeout(() => searchFieldRef.current?.focus(), 60);
      return () => clearTimeout(timer);
    }
  }, [sheet]);

  useEffect(() => {
    if (sheet !== "search" || searchScope !== "scripture") return;
    let cancelled = false;
    if (tab === "quran") {
      if (loadedQuranForSearch?.id !== quranTranslation) {
        void loadQuran(quranTranslation)
          .then((text) => {
            if (!cancelled) setLoadedQuranForSearch(text);
          })
          .catch(() => {});
      }
    } else if (loadedBibleForSearch?.id !== translation) {
      void loadBible(translation)
        .then((text) => {
          if (!cancelled) setLoadedBibleForSearch(text);
        })
        .catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, [
    sheet,
    searchScope,
    tab,
    translation,
    quranTranslation,
    loadedBibleForSearch?.id,
    loadedQuranForSearch?.id,
  ]);

  const isReaderTab = tab === "bible" || tab === "quran";
  const hasTopBar = tab === "map" || isReaderTab;
  const chromeVisible = !isReaderTab || sheet !== null || readerHeaderVisible || readerDockOpen;

  const book = BOOKS[bookIndex] ?? BOOKS[0];
  const surahMeta = SURAHS[surah - 1] ?? SURAHS[0];
  const quranMeta = quranCatalog.find((item) => item.id === quranTranslation);

  const isChronological = readingOrder === "chronological";
  const activePlan = useMemo(
    () => (activeReadingPlanId ? readingPlanById(activeReadingPlanId) : undefined),
    [activeReadingPlanId],
  );
  const activePlanEntry = useMemo(
    () =>
      activePlan ? readingPlanEntryByDay(activePlan.id, activeReadingPlanDay) : undefined,
    [activePlan, activeReadingPlanDay],
  );
  const onPlanChapter = Boolean(
    activePlanEntry &&
      activePlanEntry.bookIndex === bookIndex &&
      activePlanEntry.chapter === chapter,
  );
  const activePlanDoneCount = activePlan
    ? planCompletionCount(readingPlanCompleted, activePlan.id)
    : 0;
  const chronoStep = useMemo(
    () => chronologicalStepFor(bookIndex, chapter),
    [bookIndex, chapter],
  );
  const prevChrono = useMemo(
    () => (isChronological ? nextChronologicalChapter(bookIndex, chapter, -1) : null),
    [isChronological, bookIndex, chapter],
  );
  const nextChrono = useMemo(
    () => (isChronological ? nextChronologicalChapter(bookIndex, chapter, 1) : null),
    [isChronological, bookIndex, chapter],
  );
  const prevChapterDisabled =
    tab === "quran"
      ? surah <= 1
      : onPlanChapter && activePlanEntry
        ? activePlanEntry.day <= 1
        : isChronological
          ? prevChrono == null
          : bookIndex === 0 && chapter === 1;
  const nextChapterDisabled =
    tab === "quran"
      ? surah >= SURAHS.length
      : onPlanChapter && activePlan && activePlanEntry
        ? activePlanEntry.day >= activePlan.entries.length
        : isChronological
          ? nextChrono == null
          : bookIndex === BOOKS.length - 1 && chapter === BOOKS[bookIndex].chapters;

  const chapterChips = useMemo(() => {
    if (tab === "quran") {
      return recordsForQuranPassage(surah, null);
    }
    return recordsForPassage(bookIndex, chapter, null).filter(
      (record) => !record.id.startsWith("book-"),
    );
  }, [tab, bookIndex, chapter, surah]);

  const chartHits = useMemo(() => searchChart(searchInput), [searchInput]);
  const bibleHits = useMemo(() => {
    if (
      searchScope !== "scripture" ||
      tab === "quran" ||
      loadedBibleForSearch?.id !== translation ||
      searchInput.trim().length < 3
    ) {
      return [];
    }
    return searchBible(loadedBibleForSearch, searchInput);
  }, [searchScope, tab, loadedBibleForSearch, translation, searchInput]);
  const quranHits = useMemo(() => {
    if (
      searchScope !== "scripture" ||
      tab !== "quran" ||
      loadedQuranForSearch?.id !== quranTranslation ||
      searchInput.trim().length < 3
    ) {
      return [];
    }
    return searchQuran(loadedQuranForSearch, searchInput);
  }, [searchScope, tab, loadedQuranForSearch, quranTranslation, searchInput]);

  const filteredBooks = useMemo(() => {
    const needle = bookFilter.trim().toLowerCase();
    return BOOKS.map((item, idx) => ({ item, idx })).filter(
      ({ item }) =>
        !needle ||
        item.name.toLowerCase().includes(needle) ||
        item.abbr.toLowerCase().includes(needle),
    );
  }, [bookFilter]);

  const filteredSurahs = useMemo(() => {
    const needle = surahFilter.trim().toLowerCase();
    if (!needle) return SURAHS;
    return SURAHS.filter(
      (item) =>
        String(item.number) === needle ||
        item.name.toLowerCase().includes(needle) ||
        item.englishName.toLowerCase().includes(needle),
    );
  }, [surahFilter]);

  function openSearchSheet(defaultScope?: "chart" | "scripture") {
    setSearchScope(defaultScope ?? (isReaderTab ? "scripture" : "chart"));
    setSheet("search");
  }

  function openChapterPicker() {
    setPickerBookIndex(bookIndex);
    setPickerStep("chapter");
    setBookFilter("");
    setSurahFilter("");
    setSheet("picker");
  }

  function handleSearchSelect(hit: SearchHit) {
    if (hit.kind === "passage" && hit.bookIndex != null && hit.chapter != null) {
      openPassage(hit.bookIndex, hit.chapter, hit.verse ?? null, { pan: true });
      setTab("bible");
    } else if (hit.kind === "quran-passage" && hit.surah != null) {
      openQuranPassage(hit.surah, hit.ayahStart ?? null, hit.ayahEnd ?? null, {
        openReader: false,
      });
      setTab("quran");
    } else if (hit.kind === "year" && hit.year != null) {
      jumpToYear(hit.year);
      setTab("map");
    } else if (hit.recordId) {
      selectRecord(hit.recordId);
      setTab("map");
    }
    setSheet(null);
  }

  function handleStudyNavigate(target: StudyTarget) {
    if (target.kind === "note") return;
    if (target.kind === "bible" && target.bookIndex != null && target.chapter != null) {
      openPassage(target.bookIndex, target.chapter, target.verse ?? null, { pan: true });
      setTab("bible");
    } else if (target.kind === "quran" && target.surah != null) {
      openQuranPassage(target.surah, target.ayah ?? null, target.ayah ?? null, {
        openReader: false,
      });
      setTab("quran");
    } else if (target.kind === "record" && target.recordId) {
      selectRecord(target.recordId);
      setTab("map");
    }
    setSheet(null);
  }

  function handleStudyReferenceNavigate(ref: StudyNoteReference) {
    if (ref.kind === "bible") {
      openPassage(ref.bookIndex, ref.chapter, ref.verse ?? null, { pan: true });
      setTab("bible");
    } else if (ref.kind === "quran") {
      openQuranPassage(ref.surah, ref.ayah ?? null, ref.ayahEnd ?? ref.ayah ?? null, {
        openReader: false,
      });
      setTab("quran");
    } else if (ref.kind === "record") {
      selectRecord(ref.recordId);
      setTab("map");
    } else {
      jumpToYear(ref.year, undefined, ref.label);
      setTab("map");
    }
    setSheet(null);
  }

  function handleStudyTimelineNavigate(ref: StudyNoteReference) {
    if (ref.kind === "bible") {
      viewBibleOnTimeline({
        bookIndex: ref.bookIndex,
        chapter: ref.chapter,
        verse: ref.verse ?? null,
      });
    } else if (ref.kind === "quran") {
      viewQuranOnTimeline({ surah: ref.surah, ayah: ref.ayah ?? null });
    } else if (ref.kind === "record") {
      selectRecord(ref.recordId, { pan: true, keepPassage: true });
    } else {
      jumpToYear(ref.year, undefined, ref.label);
    }
    setTab("map");
    setSheet(null);
  }

  function handleRecentSpotNavigate(spot: RecentSpot) {
    jumpToRecentSpot(spot);
    if (spot.kind === "bible") setTab("bible");
    else if (spot.kind === "quran") setTab("quran");
    else setTab("map");
    setSheet(null);
  }

  function applyTheme(nextTheme: ThemeMode) {
    setTheme(nextTheme);
    useStream.setState((cur) => ({
      readingRevision: cur.readingRevision + 1,
      readingUpdatedAt: Date.now(),
    }));
  }

  const pickerBook = BOOKS[pickerBookIndex] ?? book;

  if (!checked) {
    return <AuthGate loading />;
  }

  if (authBlocked) {
    return <AuthGate />;
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-canvas text-fg">
      <div
        aria-hidden="true"
        data-android-safe-top="true"
        className={`z-50 shrink-0 pt-[env(safe-area-inset-top)] ${
          isReaderTab ? "bg-surface" : tab === "map" ? "bg-chrome" : "bg-chrome/60"
        }`}
      />

      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        {hasTopBar ? (
          <header
            ref={shellHeaderRef}
            data-mobile-header-visible={chromeVisible ? "true" : "false"}
            data-android-header-visible={chromeVisible ? "true" : "false"}
            aria-hidden={!chromeVisible}
            onFocus={() => setReaderHeaderVisible(true)}
            style={
              isReaderTab
                ? {
                    transform: chromeVisible
                      ? "translate3d(0, 0, 0)"
                      : `translate3d(0, -${shellHeaderHeight + 4}px, 0)`,
                  }
                : undefined
            }
            className={`${
              isReaderTab
                ? "absolute inset-x-0 top-0 bg-surface/95 backdrop-blur-md"
                : "relative shrink-0 border-b border-border bg-chrome"
            } z-40 select-none transition-transform duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${
              chromeVisible ? "" : "pointer-events-none"
            }`}
          >
            {tab === "map" ? (
              <div className="flex h-[52px] items-center justify-between gap-2 px-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <svg
                    viewBox="0 0 32 32"
                    className="size-7 shrink-0 rounded-md border border-border/60"
                    aria-hidden="true"
                  >
                    <rect width="32" height="32" rx="7" fill="#f4ead7" />
                    <rect x="3" y="20" width="26" height="2.4" rx="0.4" fill="#1a1614" />
                    <rect x="6" y="12" width="2" height="8" fill="#7a2e24" />
                    <rect x="12" y="9" width="2" height="11" fill="#1c1612" />
                    <rect x="18" y="13" width="2" height="7" fill="#6b7350" />
                    <rect x="24" y="11" width="2" height="9" fill="#4e5964" />
                  </svg>
                  <div className="min-w-0">
                    <h1 className="truncate font-serif text-lg leading-tight text-fg">
                      Stream of Time
                    </h1>
                    <p className="truncate text-[11px] leading-tight text-fg-muted">
                      {translation} · Ussher timeline
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    aria-label="Search chart and scripture"
                    onClick={() => openSearchSheet("chart")}
                    className="inline-flex size-10 items-center justify-center rounded-full text-fg hover:bg-inset"
                  >
                    <Search className="size-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Jump to era"
                    onClick={() => setSheet("eras")}
                    className="inline-flex size-10 items-center justify-center rounded-full text-fg hover:bg-inset"
                  >
                    <Compass className="size-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    data-about-toggle="true"
                    aria-expanded={welcomeOpen}
                    aria-label="About Stream of Time"
                    title="About Stream of Time"
                    onClick={() => openWelcome()}
                    className={`inline-flex size-10 items-center justify-center rounded-full transition-colors ${
                      welcomeOpen
                        ? "bg-highlight text-accent"
                        : "text-fg-soft hover:bg-inset hover:text-fg"
                    }`}
                  >
                    <CircleHelp className="size-5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex h-[52px] items-center justify-between gap-2 px-3">
                <div className="min-w-0">
                  {tab === "bible" && isChronological ? (
                    <button
                      type="button"
                      onClick={() => setSheet("reader-options")}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-inset px-2.5 py-1 text-[11px] font-semibold text-accent"
                    >
                      <span>Chrono · {chronoStep.step}/{TOTAL_CHAPTERS}</span>
                    </button>
                  ) : tab === "quran" ? (
                    <span className="text-xs font-medium text-fg-muted">
                      Surah {surahMeta.number}
                    </span>
                  ) : null}
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    data-mobile-timeline-context="true"
                    aria-label="Timeline figures in this passage"
                    title="Timeline figures & eras"
                    onClick={() => setSheet("timeline")}
                    className="relative inline-flex size-10 items-center justify-center rounded-full text-fg hover:bg-inset"
                  >
                    <Compass className="size-[19px]" aria-hidden="true" />
                    {chapterChips.length > 0 ? (
                      <span
                        aria-hidden="true"
                        className="absolute top-2 right-2 size-2 rounded-full bg-accent ring-2 ring-surface"
                      />
                    ) : null}
                  </button>

                  <button
                    type="button"
                    aria-label="Search chart and scripture"
                    onClick={() => openSearchSheet("scripture")}
                    className="inline-flex size-10 items-center justify-center rounded-full text-fg hover:bg-inset"
                  >
                    <Search className="size-[19px]" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    data-mobile-reader-options="true"
                    aria-label="Reading settings and order"
                    onClick={() => setSheet("reader-options")}
                    className="inline-flex size-10 items-center justify-center rounded-full text-fg hover:bg-inset"
                  >
                    <MoreHorizontal className="size-5" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    data-mobile-translation-pill="true"
                    aria-label={
                      tab === "quran"
                        ? `Quran translation (${quranMeta?.shortLabel ?? quranTranslation})`
                        : `Bible translation (${translation})`
                    }
                    onClick={() => setSheet("translation")}
                    className="ml-0.5 inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-inset px-3 text-xs font-semibold text-fg hover:bg-subtle/70"
                  >
                    <Globe className="size-3.5 text-fg-soft" aria-hidden="true" />
                    <span>{tab === "quran" ? (quranMeta?.shortLabel ?? quranTranslation) : translation}</span>
                  </button>
                </div>
              </div>
            )}
          </header>
        ) : null}

        <main className="relative min-h-0 flex-1 overflow-hidden">
          {tab === "map" ? (
            <div className="relative h-full w-full">
              <TimelineMap
                onNavigateSpot={handleRecentSpotNavigate}
                onOpenBible={() => setTab("bible")}
              />
            </div>
          ) : null}

          {tab === "bible" ? (
            <BibleReader
              compactMobile
              hideMobileBackButton
              hideQuranSplit
              topInset={shellHeaderHeight}
              forceHeaderVisible={sheet !== null}
              onHeaderVisibilityChange={setReaderHeaderVisible}
              onDockOpenChange={setReaderDockOpen}
              onOpenQuran={() => setTab("quran")}
              onViewOnTimeline={() => setTab("map")}
              onSelectRecord={(id) => {
                selectRecord(id, { keepBible: true });
                setTab("map");
              }}
            />
          ) : null}

          {tab === "quran" ? (
            <QuranReader
              compactMobile
              hideCloseButton
              topInset={shellHeaderHeight}
              forceHeaderVisible={sheet !== null}
              onHeaderVisibilityChange={setReaderHeaderVisible}
              onDockOpenChange={setReaderDockOpen}
              onViewOnTimeline={() => setTab("map")}
              onSelectRecord={(id) => {
                selectRecord(id, { keepQuran: true });
                setTab("map");
              }}
            />
          ) : null}

          {tab === "study" ? (
            <section
              id="mobile-study-pane"
              aria-label="Study bookmarks, highlights, and notes"
              className="flex h-full min-h-0 flex-col bg-surface text-fg"
            >
              <div className="shrink-0 border-b border-border bg-chrome/60 px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-serif text-2xl leading-tight">Study</h2>
                  {studyCount > 0 ? (
                    <span className="rounded-full border border-border bg-inset px-2.5 py-0.5 text-xs font-semibold text-fg-muted">
                      {studyCount} saved
                    </span>
                  ) : null}
                </div>
              </div>
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                <StudyPanelContent
                  onNavigateTarget={handleStudyNavigate}
                  onNavigateReference={handleStudyReferenceNavigate}
                  onViewOnTimeline={handleStudyTimelineNavigate}
                  editorPresentation="external"
                />
              </div>
            </section>
          ) : null}

          {tab === "ask" ? (
            <AndroidAskPane
              onSelectRecord={(id) => {
                selectRecord(id, { keepPassage: true });
                setTab("map");
              }}
              onOpenAuth={() => {
                setAuthInitialMode("login");
                setSheet("auth");
              }}
            />
          ) : null}

          {tab === "you" ? (
            <YouPane
              onNavigateTarget={handleStudyNavigate}
              onNavigateReference={handleStudyReferenceNavigate}
              onViewOnTimeline={handleStudyTimelineNavigate}
              onOpenAuth={(mode) => {
                setAuthInitialMode(mode);
                setSheet("auth");
              }}
              onOpenAbout={() => openWelcome()}
              hasStudyTab={hasStudyTab}
              hiddenTabs={hiddenTabs}
              onOpenTab={(nextTab) => setTab(nextTab)}
              onOpenAdmin={() => {
                setAdminInitialTab(pendingUserCount > 0 ? "users" : "ai");
                setSheet("admin");
              }}
              onOpenCustomTranslations={(collection) => {
                setCustomModalCollection(collection ?? "bibles");
                setSheet("custom-translations");
              }}
              editorPresentation="external"
            />
          ) : null}
        </main>

        {tab === "map" && selectedId && !pickingCompare ? (
          <MobileDetailSheet variant="android" onClose={closeDetail}>
            <DetailPanel
              onOpenBible={() => setTab("bible")}
              onOpenQuran={() => setTab("quran")}
              onFocusTimeline={closeDetail}
            />
          </MobileDetailSheet>
        ) : null}
      </div>

      <div
        data-mobile-bottom-chrome="true"
        data-chrome-visible={chromeVisible && !readerDockOpen ? "true" : "false"}
        aria-hidden={!chromeVisible || readerDockOpen}
        style={
          isReaderTab
            ? {
                transform:
                  chromeVisible && !readerDockOpen
                    ? "translate3d(0, 0, 0)"
                    : "translate3d(0, 100%, 0)",
              }
            : undefined
        }
        className={`${
          isReaderTab ? "fixed inset-x-0 bottom-0" : "relative shrink-0"
        } z-40 select-none transition-transform duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${
          chromeVisible && !readerDockOpen ? "" : "pointer-events-none"
        }`}
      >
        {isReaderTab ? (
          <div className="bg-gradient-to-t from-surface via-surface/90 to-transparent px-3 pt-4 pb-2">
            <div className="mx-auto flex max-w-md items-center gap-2.5">
              <button
                type="button"
                aria-label={
                  tab === "quran"
                    ? quranArabic
                      ? "Hide Arabic script"
                      : "Show Arabic script"
                    : "Timeline context & chronological order"
                }
                title={
                  tab === "quran"
                    ? "Toggle Uthmani Arabic script"
                    : "Timeline parallels & chronological order"
                }
                onClick={() => {
                  if (tab === "quran") toggleQuranArabic();
                  else setSheet("timeline");
                }}
                className={`inline-flex size-11 shrink-0 items-center justify-center rounded-full border shadow-sm backdrop-blur-md transition-colors ${
                  (tab === "quran" && quranArabic) || (tab === "bible" && isChronological)
                    ? "border-accent bg-highlight text-accent"
                    : "border-border bg-inset/95 text-fg hover:bg-subtle/70"
                }`}
              >
                {tab === "quran" ? (
                  <span dir="rtl" lang="ar" className="text-sm font-semibold">
                    ع
                  </span>
                ) : (
                  <Compass className="size-4" aria-hidden="true" />
                )}
              </button>

              <div
                data-mobile-chapter-pill="true"
                className="flex h-11 min-w-0 flex-1 items-center justify-between rounded-full border border-border bg-inset/95 px-1.5 shadow-sm backdrop-blur-md"
              >
                <button
                  type="button"
                  disabled={prevChapterDisabled}
                  aria-label={tab === "quran" ? "Previous surah" : "Previous chapter"}
                  onClick={() => (tab === "quran" ? stepSurah(-1) : stepChapter(-1))}
                  className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-fg hover:bg-surface disabled:opacity-35"
                >
                  <ChevronLeft className="size-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  data-mobile-chapter-picker="true"
                  onClick={openChapterPicker}
                  className="min-w-0 flex-1 truncate px-2 text-center text-sm font-semibold text-fg"
                >
                  {tab === "quran"
                    ? `${surahMeta.number}. ${surahMeta.name}`
                    : `${book.name} ${chapter}`}
                </button>

                <button
                  type="button"
                  disabled={nextChapterDisabled}
                  aria-label={tab === "quran" ? "Next surah" : "Next chapter"}
                  onClick={() => (tab === "quran" ? stepSurah(1) : stepChapter(1))}
                  className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-fg hover:bg-surface disabled:opacity-35"
                >
                  <ChevronRight className="size-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        ) : null}

        <nav
          aria-label="Primary navigation"
          className="border-t border-border bg-chrome/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md"
        >
          <div
            className="grid px-1 py-1"
            style={{ gridTemplateColumns: `repeat(${bottomTabs.length}, minmax(0, 1fr))` }}
          >
            {bottomTabs.map((tabId) => {
              const item = MOBILE_TAB_META[tabId];
              const Icon = item.icon;
              const active = tab === tabId;
              const showStudyDot =
                studyCount > 0 && (hasStudyTab ? tabId === "study" : tabId === "you");
              return (
                <button
                  key={tabId}
                  type="button"
                  data-mobile-tab={tabId}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setTab(tabId)}
                  className="relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-center transition-colors"
                >
                  <span
                    className={`relative inline-flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                      active ? "bg-highlight text-accent" : "text-fg-soft"
                    }`}
                  >
                    {tabId === "you" && user ? (
                      <span
                        className={`inline-flex size-5 items-center justify-center rounded-full font-serif text-[11px] font-semibold uppercase ${
                          active
                            ? "bg-accent-solid text-on-accent"
                            : "border border-border-strong bg-surface text-fg"
                        }`}
                      >
                        {(user.displayName || user.username).slice(0, 1)}
                      </span>
                    ) : (
                      <Icon className="size-[19px]" aria-hidden="true" />
                    )}
                    {showStudyDot ? (
                      <span
                        aria-hidden="true"
                        className="absolute top-0.5 right-2 size-2 rounded-full bg-accent ring-2 ring-chrome"
                      />
                    ) : null}
                  </span>
                  <span
                    className={`text-[11px] leading-none ${
                      active ? "font-semibold text-fg" : "font-medium text-fg-muted"
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {sheet === "search" ? (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-start bg-scrim pt-[env(safe-area-inset-top)]"
          role="presentation"
          onClick={() => setSheet(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Search chart and scripture"
            className="mx-3 mt-3 flex max-h-[82dvh] flex-col overflow-hidden rounded-2xl border border-border bg-surface p-4 shadow-[var(--shadow-popover)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-serif text-xl">Search</h2>
              <button
                type="button"
                aria-label="Close search"
                onClick={() => setSheet(null)}
                className="inline-flex size-10 items-center justify-center rounded-full text-fg hover:bg-inset"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-2 grid grid-cols-2 gap-1 rounded-lg bg-inset p-1" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={searchScope === "chart"}
                onClick={() => setSearchScope("chart")}
                className={`min-h-8 rounded-md text-xs font-semibold transition-colors ${
                  searchScope === "chart" ? "bg-fg text-fg-inverse" : "text-fg-soft hover:text-fg"
                }`}
              >
                Chart & References
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={searchScope === "scripture"}
                onClick={() => setSearchScope("scripture")}
                className={`min-h-8 rounded-md text-xs font-semibold transition-colors ${
                  searchScope === "scripture"
                    ? "bg-fg text-fg-inverse"
                    : "text-fg-soft hover:text-fg"
                }`}
              >
                In {tab === "quran" ? (quranMeta?.shortLabel ?? quranTranslation) : translation}
              </button>
            </div>

            <div className="relative mt-3">
              <Search
                className="pointer-events-none absolute top-3 left-3 size-4 text-fg-muted"
                aria-hidden="true"
              />
              <input
                ref={searchFieldRef}
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder={
                  searchScope === "chart"
                    ? "Names, dates, Genesis 6:14, Surah 12…"
                    : tab === "quran"
                      ? `Search words in ${quranMeta?.shortLabel ?? quranTranslation}…`
                      : `Search words in ${translation}…`
                }
                className="w-full rounded-lg border border-border bg-inset py-2.5 pr-10 pl-9 text-sm text-fg placeholder:text-fg-muted"
              />
              {searchInput ? (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearchInput("")}
                  className="absolute top-1.5 right-1.5 inline-flex size-8 items-center justify-center rounded-full text-fg-muted hover:text-fg"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            <div className="mt-3 min-h-0 flex-1 overflow-y-auto">
              {searchScope === "chart" ? (
                searchInput.trim().length < 2 ? (
                  <div className="space-y-4 py-2">
                    {recentSpots.length > 0 ? (
                      <section data-recent-spots="true" className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-fg-muted uppercase">
                            <History className="size-3.5" aria-hidden="true" />
                            <span>Recent spots</span>
                          </p>
                          <button
                            type="button"
                            onClick={() => clearRecentSpots()}
                            className="text-xs text-fg-muted hover:text-fg"
                          >
                            Clear
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {recentSpots.map((spot) => (
                            <button
                              key={spot.id}
                              type="button"
                              data-recent-spot-chip={spot.kind}
                              onClick={() => handleRecentSpotNavigate(spot)}
                              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-inset px-3 py-1.5 text-xs text-fg hover:bg-subtle/70"
                            >
                              {spot.kind === "bible" ? (
                                <BookOpen className="size-3.5 shrink-0 text-accent" aria-hidden="true" />
                              ) : spot.kind === "quran" ? (
                                <BookMarked className="size-3.5 shrink-0 text-accent" aria-hidden="true" />
                              ) : (
                                <MapPin className="size-3.5 shrink-0 text-accent" aria-hidden="true" />
                              )}
                              <span className="font-medium">{spot.label}</span>
                              {spot.sublabel ? (
                                <span className="text-[11px] text-fg-muted">· {spot.sublabel}</span>
                              ) : null}
                            </button>
                          ))}
                        </div>
                      </section>
                    ) : null}

                    <div className="space-y-2">
                      <p className="text-xs font-semibold tracking-wide text-fg-muted uppercase">
                        Examples
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {["Abraham", "Cyrus", "Gen 6:14", "Surah 12", "586 BC"].map((sample) => (
                          <button
                            key={sample}
                            type="button"
                            onClick={() => setSearchInput(sample)}
                            className="rounded-full border border-border bg-inset px-3 py-1.5 text-xs text-fg hover:bg-subtle/70"
                          >
                            {sample}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : chartHits.length === 0 ? (
                  <p className="py-4 text-sm text-fg-muted">Nothing on the chart matches that.</p>
                ) : (
                  <ul className="divide-y divide-border">
                    {chartHits.map((hit) => (
                      <li key={hit.id}>
                        <button
                          type="button"
                          onClick={() => handleSearchSelect(hit)}
                          className="block w-full px-2 py-3 text-left hover:bg-inset"
                        >
                          <span className="block text-sm font-semibold text-fg">{hit.title}</span>
                          <span className="block text-xs text-fg-muted">{hit.detail}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )
              ) : searchInput.trim().length < 3 ? (
                <p className="py-4 text-xs text-fg-muted">
                  Type at least 3 letters to search verses in{" "}
                  {tab === "quran" ? (quranMeta?.label ?? quranTranslation) : translation}.
                </p>
              ) : tab === "quran" ? (
                quranHits.length === 0 ? (
                  <p className="py-4 text-sm text-fg-muted">No ayahs match that wording.</p>
                ) : (
                  <ul className="divide-y divide-border">
                    {quranHits.map((hit) => (
                      <li key={`${hit.surah}-${hit.ayah}`}>
                        <button
                          type="button"
                          onClick={() => {
                            openQuranPassage(hit.surah, hit.ayah, hit.ayah, { openReader: false });
                            setTab("quran");
                            setSheet(null);
                          }}
                          className="block w-full px-2 py-2.5 text-left hover:bg-inset"
                        >
                          <span className="block text-sm font-semibold text-fg">
                            {SURAHS[hit.surah - 1].name} {hit.surah}:{hit.ayah}
                          </span>
                          <span className="mt-0.5 block text-xs text-fg-soft">{hit.text}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )
              ) : bibleHits.length === 0 ? (
                <p className="py-4 text-sm text-fg-muted">
                  No verses contain that wording in {translation}.
                </p>
              ) : (
                <ul className="divide-y divide-border">
                  {bibleHits.map((hit) => (
                    <li key={`${hit.bookIndex}-${hit.chapter}-${hit.verse}`}>
                      <button
                        type="button"
                        onClick={() => {
                          openPassage(hit.bookIndex, hit.chapter, hit.verse, { pan: true });
                          setTab("bible");
                          setSheet(null);
                        }}
                        className="block w-full px-2 py-2.5 text-left hover:bg-inset"
                      >
                        <span className="block text-sm font-semibold text-fg">
                          {BOOKS[hit.bookIndex].name} {hit.chapter}:{hit.verse}
                        </span>
                        <span className="mt-0.5 block text-xs text-fg-soft">{hit.text}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {sheet === "picker" ? (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end bg-scrim"
          role="presentation"
          onClick={() => setSheet(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={tab === "quran" ? "Choose a surah" : "Choose book and chapter"}
            className="flex h-[82dvh] flex-col rounded-t-2xl border-t border-border bg-surface px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-[var(--shadow-popover)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-2 flex justify-center" aria-hidden="true">
              <span className="h-1 w-10 rounded-full bg-border-strong" />
            </div>

            {tab === "quran" ? (
              <>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="font-serif text-xl">Surahs (1–114)</h2>
                  <button
                    type="button"
                    aria-label="Close surah picker"
                    onClick={() => setSheet(null)}
                    className="inline-flex size-10 items-center justify-center rounded-full text-fg hover:bg-inset"
                  >
                    <X className="size-5" aria-hidden="true" />
                  </button>
                </div>
                <input
                  value={surahFilter}
                  onChange={(event) => setSurahFilter(event.target.value)}
                  placeholder="Filter by number or surah name…"
                  aria-label="Filter surahs"
                  className="mb-3 w-full rounded-lg border border-border bg-inset px-3 py-2 text-sm text-fg placeholder:text-fg-muted"
                />
                <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto">
                  {filteredSurahs.map((item) => (
                    <li key={item.number}>
                      <button
                        type="button"
                        onClick={() => {
                          openQuranPassage(item.number, null, null, { openReader: false });
                          setSheet(null);
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm ${
                          item.number === surah ? "bg-highlight font-semibold" : "hover:bg-inset"
                        }`}
                      >
                        <span className="truncate">
                          <span className="font-semibold text-accent">{item.number}.</span>{" "}
                          {item.name}{" "}
                          <span className="text-xs font-normal text-fg-muted">
                            — {item.englishName}
                          </span>
                        </span>
                        <span className="ml-2 shrink-0 text-xs text-fg-muted">{item.ayahs}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {pickerStep === "chapter" ? (
                      <button
                        type="button"
                        onClick={() => setPickerStep("book")}
                        className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border bg-inset px-2.5 text-xs font-semibold text-fg hover:bg-subtle/70"
                      >
                        <ChevronLeft className="size-3.5" aria-hidden="true" />
                        Books
                      </button>
                    ) : null}
                    <h2 className="font-serif text-xl">
                      {pickerStep === "book" ? "Books" : pickerBook.name}
                    </h2>
                  </div>
                  <button
                    type="button"
                    aria-label="Close passage picker"
                    onClick={() => setSheet(null)}
                    className="inline-flex size-10 items-center justify-center rounded-full text-fg hover:bg-inset"
                  >
                    <X className="size-5" aria-hidden="true" />
                  </button>
                </div>

                {pickerStep === "book" ? (
                  <>
                    <input
                      value={bookFilter}
                      onChange={(event) => setBookFilter(event.target.value)}
                      placeholder="Filter books (e.g. Psalms, John)…"
                      aria-label="Filter Bible books"
                      className="mb-3 w-full rounded-lg border border-border bg-inset px-3 py-2 text-sm text-fg placeholder:text-fg-muted"
                    />
                    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pb-2">
                      {(["OT", "NT"] as const).map((testament) => {
                        const group = filteredBooks.filter(
                          ({ item }) => item.testament === testament,
                        );
                        if (group.length === 0) return null;
                        return (
                          <div key={testament}>
                            <h3 className="mb-1.5 text-xs font-semibold tracking-wide text-fg-muted uppercase">
                              {testament === "OT" ? "Old Testament" : "New Testament"}
                            </h3>
                            <ul className="grid grid-cols-2 gap-1.5">
                              {group.map(({ item, idx }) => (
                                <li key={item.id}>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setPickerBookIndex(idx);
                                      setPickerStep("chapter");
                                    }}
                                    className={`flex min-h-10 w-full items-center justify-between rounded-lg border px-2.5 py-2 text-left text-sm ${
                                      idx === bookIndex
                                        ? "border-accent bg-highlight font-semibold"
                                        : "border-border bg-inset hover:bg-subtle/70"
                                    }`}
                                  >
                                    <span className="truncate">{item.name}</span>
                                    <span className="ml-1 shrink-0 text-[11px] text-fg-muted">
                                      {item.chapters}
                                    </span>
                                  </button>
                                </li>
                              ))}
                            </ul>
                          </div>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <div className="min-h-0 flex-1 overflow-y-auto pb-2">
                    <div className="grid grid-cols-5 gap-2">
                      {Array.from({ length: pickerBook.chapters }, (_, i) => i + 1).map((num) => {
                        const active = pickerBookIndex === bookIndex && num === chapter;
                        return (
                          <button
                            key={num}
                            type="button"
                            onClick={() => {
                              openPassage(pickerBookIndex, num, null, { pan: true });
                              setSheet(null);
                            }}
                            className={`min-h-11 rounded-lg border text-sm font-medium ${
                              active
                                ? "border-accent bg-fg text-fg-inverse"
                                : "border-border bg-inset text-fg hover:bg-subtle/70"
                            }`}
                          >
                            {num}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      ) : null}

      {sheet === "translation" ? (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end bg-scrim"
          role="presentation"
          onClick={() => setSheet(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Choose translation"
            className="flex max-h-[75dvh] flex-col rounded-t-2xl border-t border-border bg-surface px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-[var(--shadow-popover)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-2 flex justify-center" aria-hidden="true">
              <span className="h-1 w-10 rounded-full bg-border-strong" />
            </div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-serif text-xl">
                {tab === "quran" ? "Quran Translation" : "Bible Translation"}
              </h2>
              <button
                type="button"
                aria-label="Close translation picker"
                onClick={() => setSheet(null)}
                className="inline-flex size-10 items-center justify-center rounded-full text-fg hover:bg-inset"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
            <div className="space-y-2 overflow-y-auto pb-2">
              {tab === "quran"
                ? quranCatalog.map((item) => {
                    const active = quranTranslation === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setQuranTranslation(item.id as QuranTranslationId);
                          setSheet(null);
                        }}
                        className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-left ${
                          active
                            ? "border-accent bg-highlight"
                            : "border-border bg-inset hover:bg-subtle/70"
                        }`}
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="text-sm font-semibold text-fg">{item.label}</p>
                            {item.source !== "builtin" ? (
                              <span className="rounded-full border border-border bg-surface px-1.5 py-0.5 text-[10px] font-semibold text-accent">
                                {item.source === "local" ? "Local" : "Server"}
                              </span>
                            ) : null}
                          </div>
                          <p className="text-xs text-fg-muted">{item.note}</p>
                        </div>
                        {active ? <Check className="size-4 shrink-0 text-accent" aria-hidden="true" /> : null}
                      </button>
                    );
                  })
                : bibleCatalog.map((item) => {
                    const active = translation === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setTranslation(item.id as TranslationId);
                          setSheet(null);
                        }}
                        className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-left ${
                          active
                            ? "border-accent bg-highlight"
                            : "border-border bg-inset hover:bg-subtle/70"
                        }`}
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="text-sm font-semibold text-fg">{item.label}</p>
                            {item.source !== "builtin" ? (
                              <span className="rounded-full border border-border bg-surface px-1.5 py-0.5 text-[10px] font-semibold text-accent">
                                {item.source === "local" ? "Local" : "Server"}
                              </span>
                            ) : null}
                          </div>
                          <p className="text-xs text-fg-muted">{item.note}</p>
                        </div>
                        {active ? <Check className="size-4 shrink-0 text-accent" aria-hidden="true" /> : null}
                      </button>
                    );
                  })}
              <button
                type="button"
                data-mobile-custom-translations="true"
                onClick={() => {
                  setCustomModalCollection(tab === "quran" ? "quran" : "bibles");
                  setSheet("custom-translations");
                }}
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border-strong bg-surface px-3.5 py-2.5 text-sm font-semibold text-accent hover:bg-inset"
              >
                <BookOpen className="size-4" aria-hidden="true" />
                <span>+ Import / manage custom JSON…</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {sheet === "reader-options" ? (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end bg-scrim"
          role="presentation"
          onClick={() => setSheet(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Reader options"
            className="flex max-h-[82dvh] flex-col rounded-t-2xl border-t border-border bg-surface px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-[var(--shadow-popover)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-2 flex justify-center" aria-hidden="true">
              <span className="h-1 w-10 rounded-full bg-border-strong" />
            </div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-serif text-xl">Reader Options</h2>
              <button
                type="button"
                aria-label="Close reader options"
                onClick={() => setSheet(null)}
                className="inline-flex size-10 items-center justify-center rounded-full text-fg hover:bg-inset"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto pb-2">
              {tab === "bible" ? (
                <section>
                  <h3 className="text-xs font-semibold tracking-wide text-fg-muted uppercase">
                    Reading order
                  </h3>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      aria-pressed={!isChronological}
                      onClick={() => setReadingOrder("canonical")}
                      className={`min-h-11 rounded-lg border px-3 text-sm font-medium ${
                        !isChronological
                          ? "border-accent bg-fg text-fg-inverse"
                          : "border-border bg-inset text-fg hover:bg-subtle/70"
                      }`}
                    >
                      Canonical
                    </button>
                    <button
                      type="button"
                      aria-pressed={isChronological}
                      onClick={() => {
                        setReadingOrder("chronological");
                        openPassage(bookIndex, chapter, verse, {
                          pan: true,
                          fallbackYear: chronoStep.year,
                        });
                      }}
                      className={`min-h-11 rounded-lg border px-3 text-sm font-medium ${
                        isChronological
                          ? "border-accent bg-fg text-fg-inverse"
                          : "border-border bg-inset text-fg hover:bg-subtle/70"
                      }`}
                    >
                      Chronological
                    </button>
                  </div>
                  {isChronological ? (
                    <div className="mt-2.5 rounded-xl border border-border bg-inset/70 p-3">
                      <p className="text-xs font-medium text-fg">
                        Step {chronoStep.step.toLocaleString()} of{" "}
                        {TOTAL_CHAPTERS.toLocaleString()} ·{" "}
                        <span className="text-accent">{chronoStep.eraLabel}</span> ·{" "}
                        <span className="text-fg-muted">{formatYear(chronoStep.year)}</span>
                      </p>
                      <select
                        aria-label="Jump to chronological reading era"
                        value={chronoStep.eraId}
                        onChange={(event) => {
                          const first = firstStepInEra(event.target.value);
                          if (!first) return;
                          openPassage(first.bookIndex, first.chapter, null, {
                            pan: true,
                            fallbackYear: first.year,
                          });
                        }}
                        className="mt-2 min-h-10 w-full rounded-lg border border-border bg-surface px-2.5 text-xs text-fg"
                      >
                        {CHRONOLOGICAL_ERAS.map((era) => (
                          <option key={era.id} value={era.id}>
                            {era.label} ({era.span})
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : null}
                  <button
                    type="button"
                    data-mobile-reading-plans="true"
                    onClick={() => setSheet("plans")}
                    className={`mt-2.5 flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors ${
                      activePlan
                        ? "border-accent/50 bg-highlight/25 text-fg"
                        : "border-border bg-inset/70 text-fg hover:bg-subtle/70"
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-semibold text-accent uppercase tracking-wide">
                        Thematic Study Plans
                      </span>
                      <span className="block truncate text-sm font-medium text-fg">
                        {activePlan
                          ? `${activePlan.title} (${activePlanDoneCount}/${activePlan.entries.length})`
                          : `Browse ${BIBLE_READING_PLANS.length} Bible study plans`}
                      </span>
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-accent" aria-hidden="true" />
                  </button>
                </section>
              ) : (
                <section>
                  <button
                    type="button"
                    aria-pressed={quranArabic}
                    onClick={toggleQuranArabic}
                    className={`flex min-h-11 w-full items-center justify-between rounded-lg border px-3 text-sm font-medium ${
                      quranArabic
                        ? "border-accent bg-fg text-fg-inverse"
                        : "border-border bg-inset text-fg hover:bg-subtle/70"
                    }`}
                  >
                    <span>Arabic Uthmani script</span>
                    <span dir="rtl" lang="ar" className="text-base leading-none">
                      العربية · {quranArabic ? "On" : "Off"}
                    </span>
                  </button>
                </section>
              )}

              <section>
                <h3 className="text-xs font-semibold tracking-wide text-fg-muted uppercase">
                  Typography & Layout
                </h3>
                <div className="mt-2 rounded-xl border border-border bg-canvas/50 p-3">
                  <ReaderTypographyControls />
                </div>
              </section>

              <section>
                <h3 className="text-xs font-semibold tracking-wide text-fg-muted uppercase">
                  Theme
                </h3>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {THEME_OPTIONS.map((item) => {
                    const active = theme === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => applyTheme(item.id)}
                        className={`min-h-11 rounded-lg border px-2 text-sm font-medium ${
                          active
                            ? "border-accent bg-fg text-fg-inverse"
                            : "border-border bg-inset text-fg hover:bg-subtle/70"
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </section>

              {tab === "bible" ? (
                <button
                  type="button"
                  onClick={() => {
                    setTab("quran");
                    setSheet(null);
                  }}
                  className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-border bg-inset text-sm font-medium text-accent hover:bg-subtle/70"
                >
                  <Columns2 className="size-4" aria-hidden="true" />
                  Open Quran Parallels
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {sheet === "timeline" ? (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end bg-scrim"
          role="presentation"
          onClick={() => setSheet(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Timeline context for this passage"
            className="flex max-h-[75dvh] flex-col rounded-t-2xl border-t border-border bg-surface px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-[var(--shadow-popover)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-2 flex justify-center" aria-hidden="true">
              <span className="h-1 w-10 rounded-full bg-border-strong" />
            </div>
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="font-serif text-xl">On the Timeline</h2>
                <p className="text-xs text-fg-muted">
                  {tab === "quran"
                    ? `Surah ${surahMeta.number} · ${surahMeta.name}`
                    : `${book.name} ${chapter}`}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close timeline context"
                onClick={() => setSheet(null)}
                className="inline-flex size-10 items-center justify-center rounded-full text-fg hover:bg-inset"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pb-2">
              <button
                type="button"
                data-sheet-view-timeline="true"
                onClick={() => {
                  if (tab === "quran") viewQuranOnTimeline({ surah, ayah });
                  else viewBibleOnTimeline({ bookIndex, chapter, verse });
                  setTab("map");
                  setSheet(null);
                }}
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-accent/40 bg-accent/10 px-4 py-2 text-sm font-semibold text-accent hover:bg-accent/15"
              >
                <Compass className="size-4" aria-hidden="true" />
                <span>View {tab === "quran" ? `${surahMeta.name} ${surah}` : `${book.name} ${chapter}`} on Timeline</span>
              </button>

              {chapterChips.length === 0 ? (
                <p className="rounded-xl border border-border bg-inset/60 px-3 py-3 text-sm text-fg-muted">
                  No chart figure or event is tied directly to this chapter yet.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {chapterChips.map((record) => (
                    <button
                      key={record.id}
                      type="button"
                      onClick={() => {
                        if (tab === "quran") selectRecord(record.id, { keepQuran: true });
                        else selectRecord(record.id, { keepBible: true });
                        setTab("map");
                        setSheet(null);
                      }}
                      className="rounded-full border border-border bg-inset px-3.5 py-2 text-xs font-medium text-fg hover:bg-subtle/70"
                    >
                      {record.name}
                    </button>
                  ))}
                </div>
              )}

              {recentSpots.length > 0 ? (
                <section data-recent-spots="true">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-fg-muted uppercase">
                      <History className="size-3.5" aria-hidden="true" />
                      Recent spots
                    </h3>
                    <button
                      type="button"
                      onClick={() => clearRecentSpots()}
                      className="text-xs text-fg-muted hover:text-fg"
                    >
                      Clear
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {recentSpots.map((spot) => (
                      <button
                        key={spot.id}
                        type="button"
                        data-recent-spot-chip={spot.kind}
                        onClick={() => handleRecentSpotNavigate(spot)}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-inset px-3 py-1.5 text-xs text-fg hover:bg-subtle/70"
                      >
                        {spot.kind === "bible" ? (
                          <BookOpen className="size-3.5 shrink-0 text-accent" aria-hidden="true" />
                        ) : spot.kind === "quran" ? (
                          <BookMarked className="size-3.5 shrink-0 text-accent" aria-hidden="true" />
                        ) : (
                          <MapPin className="size-3.5 shrink-0 text-accent" aria-hidden="true" />
                        )}
                        <span className="font-medium">{spot.label}</span>
                        {spot.sublabel ? (
                          <span className="text-[11px] text-fg-muted">· {spot.sublabel}</span>
                        ) : null}
                      </button>
                    ))}
                  </div>
                </section>
              ) : null}

              <section>
                <h3 className="mb-2 text-xs font-semibold tracking-wide text-fg-muted uppercase">
                  Jump to an era on the map
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  {ERAS.map((era) => (
                    <button
                      key={era.label}
                      type="button"
                      onClick={() => {
                        jumpToYear(era.year, era.zoom, era.label);
                        setTab("map");
                        setSheet(null);
                      }}
                      className="flex min-h-11 flex-col items-start justify-center rounded-lg border border-border bg-inset px-3 py-1.5 text-left hover:bg-subtle/70"
                    >
                      <span className="text-xs font-semibold text-fg">{era.label}</span>
                      <span className="text-[11px] text-fg-muted">{formatYear(era.year)}</span>
                    </button>
                  ))}
                </div>
              </section>
            </div>
          </div>
        </div>
      ) : null}

      {sheet === "eras" ? (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end bg-scrim"
          role="presentation"
          onClick={() => setSheet(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Jump to an era"
            className="flex max-h-[75dvh] flex-col rounded-t-2xl border-t border-border bg-surface px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-[var(--shadow-popover)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-2 flex justify-center" aria-hidden="true">
              <span className="h-1 w-10 rounded-full bg-border-strong" />
            </div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-serif text-xl">Jump to an era</h2>
              <button
                type="button"
                aria-label="Close era jump"
                onClick={() => setSheet(null)}
                className="inline-flex size-10 items-center justify-center rounded-full text-fg hover:bg-inset"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pb-2">
              <section>
                <p className="mb-2 text-[11px] font-semibold tracking-wider text-accent uppercase">
                  Guided Journeys &amp; Bible Studies
                </p>
                <div
                  className="mb-2.5 flex flex-wrap gap-1.5"
                  role="tablist"
                  aria-label="Journey categories"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={journeyCategory === "all"}
                    onClick={() => setJourneyCategory("all")}
                    className={`min-h-8 rounded-full px-3 text-xs font-medium transition-colors ${
                      journeyCategory === "all"
                        ? "bg-fg text-fg-inverse"
                        : "bg-inset text-fg-soft hover:text-fg"
                    }`}
                  >
                    All ({GUIDED_JOURNEYS.length})
                  </button>
                  {JOURNEY_CATEGORIES.map((category) => {
                    const active = journeyCategory === category.id;
                    const count = journeysByCategory(category.id).length;
                    return (
                      <button
                        key={category.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setJourneyCategory(category.id)}
                        className={`min-h-8 rounded-full px-3 text-xs font-medium transition-colors ${
                          active
                            ? "bg-fg text-fg-inverse"
                            : "bg-inset text-fg-soft hover:text-fg"
                        }`}
                      >
                        {category.shortLabel} ({count})
                      </button>
                    );
                  })}
                </div>
                <div className="space-y-1.5">
                  {journeysByCategory(journeyCategory).map((journey) => (
                    <button
                      key={journey.id}
                      type="button"
                      data-mobile-journey={journey.id}
                      onClick={() => {
                        startJourney(journey.id);
                        setTab("map");
                        setSheet(null);
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-lg border border-border bg-inset/70 px-3 py-2.5 text-left hover:bg-subtle/70"
                    >
                      <div className="min-w-0">
                        <span className="block truncate font-serif text-sm font-semibold text-fg">
                          {journey.title}
                        </span>
                        <span className="block truncate text-xs text-fg-muted">
                          {journey.subtitle}
                        </span>
                        <span className="mt-0.5 block text-[10px] font-medium text-fg-muted tabular-nums">
                          {journey.steps.length} steps · {journey.duration}
                        </span>
                      </div>
                      <Compass className="size-4 shrink-0 text-accent" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </section>
              <section>
                <p className="mb-2 text-[11px] font-semibold tracking-wider text-fg-muted uppercase">
                  Jump to Era
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {ERAS.map((era) => (
                    <button
                      key={era.label}
                      type="button"
                      onClick={() => {
                        jumpToYear(era.year, era.zoom, era.label);
                        setTab("map");
                        setSheet(null);
                      }}
                      className="flex min-h-12 flex-col items-start justify-center rounded-lg border border-border bg-inset px-3 py-2 text-left hover:bg-subtle/70"
                    >
                      <span className="text-sm font-semibold text-fg">{era.label}</span>
                      <span className="text-xs text-fg-muted">{formatYear(era.year)}</span>
                    </button>
                  ))}
                </div>
              </section>
            </div>
          </div>
        </div>
      ) : null}

      {sheet === "plans" ? (
        <ReadingPlansModal
          onClose={() => setSheet(null)}
          onPlanStarted={() => setTab("bible")}
        />
      ) : null}

      {sheet === "auth" ? (
        <AuthModal initialMode={authInitialMode} onClose={() => setSheet(null)} />
      ) : null}

      {sheet === "custom-translations" ? (
        <CustomTranslationsModal
          initialCollection={customModalCollection}
          onClose={() => setSheet(null)}
          onOpenAdminScripture={
            user?.role === "admin"
              ? () => {
                  setAdminInitialTab("scripture");
                  setSheet("admin");
                }
              : undefined
          }
        />
      ) : null}

      {sheet === "admin" && user?.role === "admin" ? (
        <AdminModal
          initialTab={adminInitialTab}
          onClose={() => setSheet(null)}
        />
      ) : null}

      {activeDraft ? (
        <NoteEditor
          presentation="fullscreen"
          onNavigateReference={handleStudyReferenceNavigate}
          onViewOnTimeline={handleStudyTimelineNavigate}
        />
      ) : null}

      {welcomeOpen ? <WelcomeModal /> : null}
    </div>
  );
}
