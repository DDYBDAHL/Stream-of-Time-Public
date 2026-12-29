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
  Clock,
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
import { CustomTranslationsModal } from "@/components/custom-translations-modal";
import { DetailPanel } from "@/components/detail-panel";
import { GeoAtlas } from "@/components/geo-atlas";
import { MobileDetailSheet } from "@/components/mobile-detail-sheet";
import { NoteEditor } from "@/components/note-editor";
import { QuranReader } from "@/components/quran-reader";
import { ReaderTypographyControls } from "@/components/reader-typography-popover";
import { ReadingPlansModal } from "@/components/reading-plans-modal";
import { StudyPanelContent } from "@/components/study-drawer";
import { TimelineMap } from "@/components/timeline-map";
import { ModalShell } from "@/components/ui/modal-shell";
import { StreamCrest } from "@/components/ui/stream-crest";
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
import {
  BIBLE_READING_PLANS,
  readingPlanById,
  readingPlanEntryByDay,
} from "@/data/reading-plans";
import { SURAHS } from "@/data/surahs";
import { recordsForPassage, recordsForQuranPassage } from "@/data/timeline";
import { useAskWindow } from "@/lib/ask-window";
import { useAuthStore } from "@/lib/auth-store";
import { loadBible, searchBible, type BibleText, type TranslationId } from "@/lib/bible/load";
import {
  MOBILE_PRIMARY_TABS,
  MOBILE_RAIL_TABS,
  MOBILE_TAB_LABELS,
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
import { useRovingGroup } from "@/lib/use-roving-group";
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

const MOBILE_TAB_ICONS: Record<MobileTab, typeof MapIcon> = {
  map: MapIcon,
  bible: BookOpen,
  quran: BookMarked,
  study: Bookmark,
  ask: MessageCircle,
  you: User,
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

const SEARCH_SCOPES = ["chart", "scripture"] as const;
const MOBILE_SURFACES = ["timeline", "atlas"] as const;

export function MobileShell() {
  const [tab, setTabState] = useState<MobileTab>(() => useStream.getState().mobilePane);
  const lastSourceTabRef = useRef<MobileTab>("map");
  const [isMedium, setIsMedium] = useState(false);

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
  const [bookTestament, setBookTestament] = useState<"all" | "OT" | "NT">("all");
  const [surahFilter, setSurahFilter] = useState("");

  const [shellHeaderHeight, setShellHeaderHeight] = useState(56);
  const [readerHeaderVisible, setReaderHeaderVisible] = useState(true);
  const [readerDockOpen, setReaderDockOpen] = useState(false);
  const [detailSheetOpen, setDetailSheetOpen] = useState(false);
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const searchFieldRef = useRef<HTMLInputElement>(null);
  const shellHeaderRef = useRef<HTMLElement>(null);
  const activeBookItemRef = useRef<HTMLButtonElement>(null);
  const activeChapterItemRef = useRef<HTMLButtonElement>(null);
  const activeSurahItemRef = useRef<HTMLButtonElement>(null);
  const prevSelectedIdRef = useRef<string | null>(null);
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

  const mobilePane = useStream((state) => state.mobilePane);
  const chartSurface = useStream((state) => state.chartSurface);
  const setChartSurface = useStream((state) => state.setChartSurface);
  const openPlaceOnAtlas = useStream((state) => state.openPlaceOnAtlas);
  const prevMobilePaneRef = useRef(mobilePane);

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
  const activeJourneyId = useStream((state) => state.activeJourneyId);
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

  const journeyCategoryIds = useMemo<readonly (JourneyCategory | "all")[]>(
    () => ["all", ...JOURNEY_CATEGORIES.map((c) => c.id)],
    [],
  );
  const { getItemProps: getSearchScopeProps } = useRovingGroup(
    SEARCH_SCOPES,
    searchScope,
    setSearchScope,
  );
  const { getItemProps: getJourneyTabProps } = useRovingGroup(
    journeyCategoryIds,
    journeyCategory,
    setJourneyCategory,
  );
  const { getItemProps: getSurfaceProps } = useRovingGroup(
    MOBILE_SURFACES,
    chartSurface,
    setChartSurface,
  );

  function showToast(msg: { ok: boolean; text: string }) {
    setToast(msg);
    if (toastTimerRef.current != null) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2500);
  }

  useEffect(() => {
    return () => {
      if (toastTimerRef.current != null) clearTimeout(toastTimerRef.current);
    };
  }, []);

  function setTab(next: MobileTab) {
    if (next !== "you") {
      lastSourceTabRef.current = next;
    }
    setTabState(next);
  }

  function handleTabPress(tabId: MobileTab) {
    if (tabId !== tab) {
      setTab(tabId);
      return;
    }
    if (tabId === "map") {
      if (detailSheetOpen) {
        setDetailSheetOpen(false);
      } else if (pickingCompare) {
        cancelPickingCompare();
      }
      return;
    }
    setReaderHeaderVisible(true);
    window.dispatchEvent(new Event("stream-scroll-top"));
  }

  const pendingPromptNonce = useAskWindow((state) => state.pendingPromptNonce);
  const lastHandledAskNonceRef = useRef(pendingPromptNonce);

  useEffect(() => {
    if (pendingPromptNonce === lastHandledAskNonceRef.current) return;
    lastHandledAskNonceRef.current = pendingPromptNonce;
    if (!useAskWindow.getState().pendingPrompt) return;
    setDetailSheetOpen(false);
    setSheet(null);
    setTab("ask");
  }, [pendingPromptNonce]);

  useEffect(() => {
    const prev = prevSelectedIdRef.current;
    prevSelectedIdRef.current = selectedId;
    if (!selectedId) {
      setDetailSheetOpen(false);
    } else if (selectedId !== prev && !activeJourneyId) {
      setDetailSheetOpen(true);
    }
  }, [selectedId, activeJourneyId]);

  useEffect(() => {
    if (mobilePane !== prevMobilePaneRef.current) {
      prevMobilePaneRef.current = mobilePane;
      setTab(mobilePane);
    }
  }, [mobilePane]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const media = window.matchMedia("(min-width: 600px)");
    const apply = () => setIsMedium(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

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

  useEffect(() => {
    if (sheet !== "picker") return;
    const frame = window.requestAnimationFrame(() => {
      if (tab === "quran") {
        activeSurahItemRef.current?.scrollIntoView({ block: "center" });
      } else if (pickerStep === "book") {
        activeBookItemRef.current?.scrollIntoView({ block: "center" });
      } else {
        activeChapterItemRef.current?.scrollIntoView({ block: "center" });
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [sheet, tab, pickerStep]);

  useEffect(() => {
    if (sheet !== null || welcomeOpen || activeDraft) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (tab === "bible" && readerDockOpen) {
        event.preventDefault();
        useStream.getState().clearBibleSelection();
      } else if (tab === "quran" && readerDockOpen) {
        event.preventDefault();
        useStream.getState().clearQuranSelection();
      } else if (tab === "map" && pickingCompare) {
        event.preventDefault();
        cancelPickingCompare();
      } else if (tab === "map" && detailSheetOpen) {
        event.preventDefault();
        setDetailSheetOpen(false);
      } else if (tab === "map" && pinnedYear != null) {
        event.preventDefault();
        setPinnedYear(null);
      } else if (tab === "you") {
        event.preventDefault();
        setTab(lastSourceTabRef.current);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    sheet,
    welcomeOpen,
    activeDraft,
    tab,
    readerDockOpen,
    pickingCompare,
    detailSheetOpen,
    pinnedYear,
    cancelPickingCompare,
    setPinnedYear,
  ]);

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
  const hasShellHeader = tab === "map" || isReaderTab || tab === "study";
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
        (bookTestament === "all" || item.testament === bookTestament) &&
        (!needle ||
          item.name.toLowerCase().includes(needle) ||
          item.abbr.toLowerCase().includes(needle)),
    );
  }, [bookFilter, bookTestament]);

  const filteredSurahs = useMemo(() => {
    const rawNeedle = surahFilter.trim();
    const needle = rawNeedle.toLowerCase();
    if (!needle) return SURAHS;
    return SURAHS.filter(
      (item) =>
        String(item.number) === needle ||
        item.name.toLowerCase().includes(needle) ||
        item.englishName.toLowerCase().includes(needle) ||
        item.arabicName.includes(rawNeedle),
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
    setBookTestament("all");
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
    } else if (hit.kind === "place" && hit.placeId) {
      openPlaceOnAtlas(hit.placeId);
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

  const compactYouButton = !isMedium ? (
    <button
      type="button"
      data-mobile-tab="you"
      aria-current={tab === "you" ? "page" : undefined}
      aria-label={user ? `Account and settings (${user.displayName})` : "Account and settings"}
      title="Account & Settings"
      onClick={() => handleTabPress("you")}
      className={`relative inline-flex size-11 shrink-0 items-center justify-center rounded-full transition-colors active:bg-inset ${
        tab === "you" ? "bg-highlight text-accent" : "text-fg hover:bg-inset"
      }`}
    >
      {user ? (
        <span className="inline-flex size-7 items-center justify-center rounded-full bg-accent-solid font-serif text-xs font-semibold text-on-accent uppercase">
          {(user.displayName || user.username).slice(0, 1)}
        </span>
      ) : (
        <User className="size-5" aria-hidden="true" />
      )}
      {pendingUserCount > 0 ? (
        <span
          aria-hidden="true"
          className="absolute top-2 right-2 size-2 rounded-full bg-accent ring-2 ring-chrome"
        />
      ) : null}
    </button>
  ) : null;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-canvas text-fg medium:flex-row">
      {/* Medium (600px–839px): Persistent Leading Navigation Rail with all 6 destinations */}
      {isMedium ? (
        <nav
          aria-label="Primary navigation"
          className="z-40 flex w-20 shrink-0 flex-col items-center justify-between gap-1 overflow-y-auto overscroll-contain border-r border-border bg-chrome py-2 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-[calc(0.5rem+env(safe-area-inset-bottom))] pl-[env(safe-area-inset-left)]"
        >
          <div className="flex w-full shrink-0 flex-col items-center gap-1">
            {MOBILE_RAIL_TABS.filter((id) => id !== "you").map((tabId) => {
              const Icon = MOBILE_TAB_ICONS[tabId];
              const active = tab === tabId;
              const showDot = tabId === "study" && studyCount > 0;
              return (
                <button
                  key={tabId}
                  type="button"
                  data-mobile-tab={tabId}
                  aria-current={active ? "page" : undefined}
                  onClick={() => handleTabPress(tabId)}
                  className="relative flex min-h-14 w-16 shrink-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1 text-center transition-colors hover:bg-inset/70 active:bg-inset"
                >
                  <span
                    className={`relative inline-flex h-8 w-14 items-center justify-center rounded-full transition-colors ${
                      active ? "bg-highlight text-accent" : "text-fg-soft"
                    }`}
                  >
                    <Icon className="size-5" aria-hidden="true" />
                    {showDot ? (
                      <span
                        aria-hidden="true"
                        className="absolute top-1 right-2 size-2 rounded-full bg-accent ring-2 ring-chrome"
                      />
                    ) : null}
                  </span>
                  <span
                    className={`text-xs leading-4 ${
                      active ? "font-semibold text-fg" : "font-medium text-fg-muted"
                    }`}
                  >
                    {MOBILE_TAB_LABELS[tabId]}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            data-mobile-tab="you"
            aria-current={tab === "you" ? "page" : undefined}
            aria-label={user ? `You (${user.displayName})` : "You: account and settings"}
            onClick={() => handleTabPress("you")}
            className="relative flex min-h-14 w-16 shrink-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1 text-center transition-colors hover:bg-inset/70 active:bg-inset"
          >
            <span
              className={`relative inline-flex h-8 w-14 items-center justify-center rounded-full transition-colors ${
                tab === "you" ? "bg-highlight text-accent" : "text-fg-soft"
              }`}
            >
              {user ? (
                <span className="inline-flex size-6 items-center justify-center rounded-full bg-accent-solid font-serif text-xs font-semibold text-on-accent uppercase">
                  {(user.displayName || user.username).slice(0, 1)}
                </span>
              ) : (
                <User className="size-5" aria-hidden="true" />
              )}
              {pendingUserCount > 0 ? (
                <span
                  aria-hidden="true"
                  className="absolute top-1 right-2 size-2 rounded-full bg-accent ring-2 ring-chrome"
                />
              ) : null}
            </span>
            <span
              className={`text-xs leading-4 ${
                tab === "you" ? "font-semibold text-fg" : "font-medium text-fg-muted"
              }`}
            >
              {MOBILE_TAB_LABELS.you}
            </span>
          </button>
        </nav>
      ) : null}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <div
          aria-hidden="true"
          data-android-safe-top="true"
          className={`z-50 shrink-0 pt-[env(safe-area-inset-top)] ${
            isReaderTab ? "bg-surface" : "bg-chrome"
          }`}
        />

        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
          {hasShellHeader ? (
            <header
              ref={shellHeaderRef}
              data-mobile-header-visible={chromeVisible ? "true" : "false"}
              data-android-header-visible={chromeVisible ? "true" : "false"}
              inert={isReaderTab && !chromeVisible ? true : undefined}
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
                  ? "absolute inset-x-0 top-0 border-b border-border/60 bg-surface/95 backdrop-blur-md"
                  : "relative shrink-0 border-b border-border bg-chrome"
              } z-40 select-none transition-transform duration-200 ease-out will-change-transform ${
                chromeVisible ? "" : "pointer-events-none"
              }`}
            >
              {tab === "map" ? (
                <div className="flex h-14 items-center justify-between gap-1 px-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <StreamCrest className="size-8 shrink-0 rounded-lg border border-border" />
                    <div className="hidden min-w-0 medium:block">
                      <h1 className="truncate font-serif text-base leading-tight font-semibold text-fg medium:text-lg">
                        Stream of Time
                      </h1>
                      <p className="truncate text-xs leading-4 text-fg-muted">
                        {translation} · {chartSurface === "atlas" ? "Historical map" : "Ussher timeline"}
                      </p>
                    </div>
                    <div
                      role="radiogroup"
                      aria-label="Chart view"
                      data-mobile-surface-toggle="true"
                      className="flex shrink-0 items-center rounded-lg border border-border bg-surface p-1"
                    >
                      <button
                        type="button"
                        role="radio"
                        data-mobile-surface="timeline"
                        aria-checked={chartSurface === "timeline"}
                        aria-label="Timeline view"
                        {...getSurfaceProps("timeline", 0)}
                        onClick={() => setChartSurface("timeline")}
                        className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-md px-2 text-xs font-semibold transition-colors ${
                          chartSurface === "timeline"
                            ? "bg-accent-solid text-on-accent"
                            : "text-fg-soft hover:bg-inset hover:text-fg"
                        }`}
                      >
                        <Clock className="hidden size-4 shrink-0 min-[420px]:inline" aria-hidden="true" />
                        <span>Timeline</span>
                      </button>
                      <button
                        type="button"
                        role="radio"
                        data-mobile-surface="atlas"
                        aria-checked={chartSurface === "atlas"}
                        aria-label="Historical map"
                        {...getSurfaceProps("atlas", 1)}
                        onClick={() => setChartSurface("atlas")}
                        className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-md px-2 text-xs font-semibold transition-colors ${
                          chartSurface === "atlas"
                            ? "bg-accent-solid text-on-accent"
                            : "text-fg-soft hover:bg-inset hover:text-fg"
                        }`}
                      >
                        <MapIcon className="hidden size-4 shrink-0 min-[420px]:inline" aria-hidden="true" />
                        <span>Map</span>
                      </button>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center">
                    <button
                      type="button"
                      aria-label="Search chart and scripture"
                      onClick={() => openSearchSheet("chart")}
                      className="inline-flex size-11 items-center justify-center rounded-full text-fg transition-colors hover:bg-inset active:bg-inset"
                    >
                      <Search className="size-5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label="Jump to era or guided journey"
                      onClick={() => setSheet("eras")}
                      className="inline-flex size-11 items-center justify-center rounded-full text-fg transition-colors hover:bg-inset active:bg-inset"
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
                      className={`inline-flex size-11 items-center justify-center rounded-full transition-colors active:bg-inset ${
                        welcomeOpen
                          ? "bg-highlight text-accent"
                          : "text-fg-soft hover:bg-inset hover:text-fg"
                      }`}
                    >
                      <CircleHelp className="size-5" aria-hidden="true" />
                    </button>
                    {compactYouButton}
                  </div>
                </div>
              ) : tab === "study" ? (
                <div className="flex h-14 items-center justify-between gap-2 px-4">
                  <div className="flex min-w-0 items-center gap-2">
                    <h1 className="truncate font-serif text-xl leading-tight font-semibold text-fg">
                      Study
                    </h1>
                    {studyCount > 0 ? (
                      <span className="shrink-0 rounded-full border border-border bg-inset px-2 py-1 text-xs leading-none font-semibold text-fg-muted tabular-nums">
                        {studyCount} saved
                      </span>
                    ) : null}
                  </div>
                  {compactYouButton}
                </div>
              ) : (
                <div className="flex h-14 items-center justify-between gap-1 px-3">
                  <div className="min-w-0">
                    {tab === "bible" && isChronological ? (
                      <button
                        type="button"
                        onClick={() => setSheet("reader-options")}
                        className="inline-flex min-h-11 items-center gap-1 rounded-full border border-border bg-inset px-3 text-xs font-semibold text-accent tabular-nums active:bg-subtle/70"
                      >
                        <span className="truncate">
                          Chrono {chronoStep.step}/{TOTAL_CHAPTERS}
                        </span>
                      </button>
                    ) : (
                      <h1 className="truncate font-serif text-xl leading-tight font-semibold text-fg">
                        {tab === "quran" ? "Quran" : "Bible"}
                      </h1>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center">
                    {tab === "quran" ? (
                      <button
                        type="button"
                        data-mobile-timeline-context="true"
                        aria-label="Timeline figures in this passage"
                        title="Timeline figures & eras"
                        onClick={() => setSheet("timeline")}
                        className="relative inline-flex size-11 items-center justify-center rounded-full text-fg transition-colors hover:bg-inset active:bg-inset"
                      >
                        <Compass className="size-5" aria-hidden="true" />
                        {chapterChips.length > 0 ? (
                          <span
                            aria-hidden="true"
                            className="absolute top-2 right-2 size-2 rounded-full bg-accent ring-2 ring-surface"
                          />
                        ) : null}
                      </button>
                    ) : null}

                    <button
                      type="button"
                      aria-label="Search chart and scripture"
                      onClick={() => openSearchSheet("scripture")}
                      className="inline-flex size-11 items-center justify-center rounded-full text-fg transition-colors hover:bg-inset active:bg-inset"
                    >
                      <Search className="size-5" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      data-mobile-reader-options="true"
                      aria-label="Reading settings and order"
                      onClick={() => setSheet("reader-options")}
                      className="inline-flex size-11 items-center justify-center rounded-full text-fg transition-colors hover:bg-inset active:bg-inset"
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
                      className="inline-flex min-h-11 items-center gap-1 rounded-full border border-border bg-inset px-3 text-xs font-semibold text-fg transition-colors hover:bg-subtle/70 active:bg-subtle"
                    >
                      <Globe className="size-4 shrink-0 text-fg-soft" aria-hidden="true" />
                      <span className="max-w-16 truncate">
                        {tab === "quran" ? (quranMeta?.shortLabel ?? quranTranslation) : translation}
                      </span>
                    </button>

                    {compactYouButton}
                  </div>
                </div>
              )}
            </header>
          ) : null}

          <main className="relative min-h-0 flex-1 overflow-hidden">
            {tab === "map" ? (
              <div className="relative h-full w-full">
                {chartSurface === "atlas" ? (
                  <GeoAtlas
                    onNavigateSpot={handleRecentSpotNavigate}
                    onOpenBible={() => setTab("bible")}
                    onAskAboutPlace={(prompt) => {
                      useAskWindow.getState().requestAskPrompt(prompt);
                      setTab("ask");
                    }}
                    detailSheetOpen={detailSheetOpen}
                    onOpenDetails={() => setDetailSheetOpen(true)}
                  />
                ) : (
                  <TimelineMap
                    onNavigateSpot={handleRecentSpotNavigate}
                    onOpenBible={() => setTab("bible")}
                    detailSheetOpen={detailSheetOpen}
                    onOpenDetails={() => setDetailSheetOpen(true)}
                  />
                )}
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
                aria-label="Study notes, Bible study plans, and guided lessons"
                className="flex h-full min-h-0 flex-col bg-surface text-fg"
              >
                <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                  <StudyPanelContent
                    inMobileTab
                    onNavigateTarget={handleStudyNavigate}
                    onNavigateReference={handleStudyReferenceNavigate}
                    onViewOnTimeline={handleStudyTimelineNavigate}
                    onPlanStarted={() => setTab("bible")}
                    onJourneyStarted={() => setTab("map")}
                    editorPresentation="external"
                  />
                </div>
              </section>
            ) : null}

            {tab === "ask" ? (
              <AndroidAskPane
                trailingHeaderAction={compactYouButton}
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
                onBack={() => setTab(lastSourceTabRef.current)}
                hasStudyTab
                hiddenTabs={[]}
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

            {/* Floating chapter pill sits strictly above the persistent nav and hides immediately when study dock opens */}
            {isReaderTab ? (
              <div
                data-chrome-visible={chromeVisible && !readerDockOpen ? "true" : "false"}
                inert={!chromeVisible || readerDockOpen ? true : undefined}
                style={{
                  transform:
                    chromeVisible && !readerDockOpen
                      ? "translate3d(0, 0, 0)"
                      : "translate3d(0, calc(100% + 16px), 0)",
                }}
                className={`pointer-events-none absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-surface via-surface/90 to-transparent px-3 pt-4 pb-3 transition-transform ease-out will-change-transform ${
                  readerDockOpen ? "duration-0" : "duration-200"
                } ${isMedium ? "pb-[calc(1rem+env(safe-area-inset-bottom))]" : ""}`}
              >
                <div
                  className={`mx-auto flex max-w-md items-center gap-2 ${
                    chromeVisible && !readerDockOpen ? "pointer-events-auto" : "pointer-events-none"
                  }`}
                >
                  <button
                    type="button"
                    aria-label={
                      tab === "quran"
                        ? quranArabic
                          ? "Hide Arabic script"
                          : "Show Arabic script"
                        : "Timeline context and chronological order"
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
                    className={`inline-flex size-12 shrink-0 items-center justify-center rounded-full border shadow-[var(--shadow-popover)] backdrop-blur-md transition-colors active:opacity-80 ${
                      (tab === "quran" && quranArabic) || (tab === "bible" && isChronological)
                        ? "border-accent bg-highlight text-accent"
                        : "border-border bg-inset/95 text-fg hover:bg-subtle/70"
                    }`}
                  >
                    {tab === "quran" ? (
                      <span dir="rtl" lang="ar" className="font-arabic text-base font-semibold">
                        ع
                      </span>
                    ) : (
                      <Compass className="size-5" aria-hidden="true" />
                    )}
                  </button>

                  <div
                    data-mobile-chapter-pill="true"
                    className="flex h-12 min-w-0 flex-1 items-center justify-between rounded-full border border-border bg-inset/95 px-1 shadow-[var(--shadow-popover)] backdrop-blur-md"
                  >
                    <button
                      type="button"
                      disabled={prevChapterDisabled}
                      aria-label={tab === "quran" ? "Previous surah" : "Previous chapter"}
                      onClick={() => (tab === "quran" ? stepSurah(-1) : stepChapter(-1))}
                      className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-fg transition-colors hover:bg-surface active:bg-surface disabled:opacity-35"
                    >
                      <ChevronLeft className="size-5" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      data-mobile-chapter-picker="true"
                      onClick={openChapterPicker}
                      className="min-h-11 min-w-0 flex-1 truncate rounded-full px-2 text-center text-sm font-semibold text-fg active:bg-surface/70"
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
                      className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-fg transition-colors hover:bg-surface active:bg-surface disabled:opacity-35"
                    >
                      <ChevronRight className="size-5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            ) : null}
          </main>

          {tab === "map" && selectedId && !pickingCompare && detailSheetOpen ? (
            <MobileDetailSheet variant="android" onClose={() => setDetailSheetOpen(false)}>
              <DetailPanel
                onOpenBible={() => setTab("bible")}
                onOpenQuran={() => setTab("quran")}
                onFocusTimeline={() => setDetailSheetOpen(false)}
                onFocusAtlas={() => setDetailSheetOpen(false)}
              />
            </MobileDetailSheet>
          ) : null}
        </div>

        {/* Compact (< 600px): ALWAYS-VISIBLE persistent Bottom Tab Bar with all 5 study sources */}
        {!isMedium ? (
          <nav
            aria-label="Primary navigation"
            data-mobile-bottom-chrome="true"
            className="relative z-40 shrink-0 border-t border-border bg-chrome/95 px-2 pt-1 pb-[calc(0.25rem+env(safe-area-inset-bottom))] backdrop-blur-md select-none"
          >
            <div className="grid grid-cols-5">
              {MOBILE_PRIMARY_TABS.map((tabId) => {
                const Icon = MOBILE_TAB_ICONS[tabId];
                const active = tab === tabId;
                const showStudyDot = tabId === "study" && studyCount > 0;
                return (
                  <button
                    key={tabId}
                    type="button"
                    data-mobile-tab={tabId}
                    aria-current={active ? "page" : undefined}
                    onClick={() => handleTabPress(tabId)}
                    className="relative flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1 text-center transition-colors active:bg-inset/70"
                  >
                    <span
                      className={`relative inline-flex h-8 w-14 items-center justify-center rounded-full transition-colors ${
                        active ? "bg-highlight text-accent" : "text-fg-soft"
                      }`}
                    >
                      <Icon className="size-5" aria-hidden="true" />
                      {showStudyDot ? (
                        <span
                          aria-hidden="true"
                          className="absolute top-1 right-2 size-2 rounded-full bg-accent ring-2 ring-chrome"
                        />
                      ) : null}
                    </span>
                    <span
                      className={`text-xs leading-4 ${
                        active ? "font-semibold text-fg" : "font-medium text-fg-muted"
                      }`}
                    >
                      {MOBILE_TAB_LABELS[tabId]}
                    </span>
                  </button>
                );
              })}
            </div>
          </nav>
        ) : null}
      </div>

      {/* Unified ModalShell dialogs */}
      {sheet === "search" ? (
        <ModalShell
          position="top"
          size="md"
          title="Search"
          titleId="mobile-search-title"
          closeLabel="Close search"
          initialFocusRef={searchFieldRef}
          onClose={() => setSheet(null)}
        >
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-inset p-1" role="tablist">
              <button
                type="button"
                role="tab"
                {...getSearchScopeProps("chart", 0)}
                aria-selected={searchScope === "chart"}
                onClick={() => setSearchScope("chart")}
                className={`min-h-11 rounded-md px-3 text-xs font-semibold transition-colors ${
                  searchScope === "chart" ? "bg-fg text-fg-inverse" : "text-fg-soft hover:text-fg"
                }`}
              >
                Chart &amp; References
              </button>
              <button
                type="button"
                role="tab"
                {...getSearchScopeProps("scripture", 1)}
                aria-selected={searchScope === "scripture"}
                onClick={() => setSearchScope("scripture")}
                className={`min-h-11 rounded-md px-3 text-xs font-semibold transition-colors ${
                  searchScope === "scripture"
                    ? "bg-fg text-fg-inverse"
                    : "text-fg-soft hover:text-fg"
                }`}
              >
                In {tab === "quran" ? (quranMeta?.shortLabel ?? quranTranslation) : translation}
              </button>
            </div>

            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-muted"
                aria-hidden="true"
              />
              <input
                ref={searchFieldRef}
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                aria-label="Search query"
                placeholder={
                  searchScope === "chart"
                    ? "Names, dates, Genesis 6:14, Surah 12…"
                    : tab === "quran"
                      ? `Search words in ${quranMeta?.shortLabel ?? quranTranslation}…`
                      : `Search words in ${translation}…`
                }
                className="min-h-11 w-full rounded-lg border border-border bg-inset py-2 pr-12 pl-9 text-base text-fg placeholder:text-fg-muted desk:text-sm"
              />
              {searchInput ? (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearchInput("")}
                  className="absolute top-0 right-0 inline-flex size-11 items-center justify-center rounded-full text-fg-muted hover:text-fg"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            <div>
              {searchScope === "chart" ? (
                searchInput.trim().length < 2 ? (
                  <div className="space-y-4 py-2">
                    {recentSpots.length > 0 ? (
                      <section data-recent-spots="true" className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="flex items-center gap-2 text-xs font-semibold tracking-wider text-fg-muted uppercase">
                            <History className="size-4" aria-hidden="true" />
                            <span>Recent spots</span>
                          </h3>
                          <button
                            type="button"
                            onClick={() => clearRecentSpots()}
                            className="min-h-11 rounded-md px-3 text-xs font-medium text-fg-muted hover:bg-inset hover:text-fg"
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
                              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-inset px-3 py-2 text-xs text-fg hover:bg-subtle/70"
                            >
                              {spot.kind === "bible" ? (
                                <BookOpen className="size-4 shrink-0 text-accent" aria-hidden="true" />
                              ) : spot.kind === "quran" ? (
                                <BookMarked className="size-4 shrink-0 text-accent" aria-hidden="true" />
                              ) : (
                                <MapPin className="size-4 shrink-0 text-accent" aria-hidden="true" />
                              )}
                              <span className="font-medium">{spot.label}</span>
                              {spot.sublabel ? (
                                <span className="text-xs text-fg-muted">· {spot.sublabel}</span>
                              ) : null}
                            </button>
                          ))}
                        </div>
                      </section>
                    ) : null}

                    <div className="space-y-2">
                      <h3 className="text-xs font-semibold tracking-wider text-fg-muted uppercase">
                        Examples
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {["Abraham", "Cyrus", "Gen 6:14", "Surah 12", "586 BC"].map((sample) => (
                          <button
                            key={sample}
                            type="button"
                            onClick={() => setSearchInput(sample)}
                            className="min-h-11 rounded-full border border-border bg-inset px-4 text-xs font-medium text-fg hover:bg-subtle/70"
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
                          className="block min-h-12 w-full px-2 py-3 text-left hover:bg-inset"
                        >
                          <span className="block text-sm font-semibold text-fg">{hit.title}</span>
                          <span className="block text-xs text-fg-muted">{hit.detail}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )
              ) : searchInput.trim().length < 3 ? (
                <p className="py-4 text-sm text-fg-muted">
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
                          className="block min-h-12 w-full px-2 py-3 text-left hover:bg-inset"
                        >
                          <span className="block text-sm font-semibold text-fg">
                            {SURAHS[hit.surah - 1].name} {hit.surah}:{hit.ayah}
                          </span>
                          <span className="mt-1 block text-xs leading-4 text-fg-soft">
                            {hit.text}
                          </span>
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
                        className="block min-h-12 w-full px-2 py-3 text-left hover:bg-inset"
                      >
                        <span className="block text-sm font-semibold text-fg">
                          {BOOKS[hit.bookIndex].name} {hit.chapter}:{hit.verse}
                        </span>
                        <span className="mt-1 block text-xs leading-4 text-fg-soft">
                          {hit.text}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </ModalShell>
      ) : null}

      {sheet === "picker" ? (
        <ModalShell
          size="md"
          height="tall"
          title={
            tab === "quran"
              ? "Surahs (1–114)"
              : pickerStep === "book"
                ? "Books"
                : pickerBook.name
          }
          titleId="mobile-picker-title"
          closeLabel={tab === "quran" ? "Close surah picker" : "Close passage picker"}
          headerActions={
            tab !== "quran" && pickerStep === "chapter" ? (
              <button
                type="button"
                onClick={() => setPickerStep("book")}
                className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-border bg-inset px-3 text-sm font-semibold text-fg hover:bg-subtle/70"
              >
                <ChevronLeft className="size-4" aria-hidden="true" />
                <span>Books</span>
              </button>
            ) : undefined
          }
          onClose={() => setSheet(null)}
        >
          {tab === "quran" ? (
            <div className="space-y-4">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-muted"
                  aria-hidden="true"
                />
                <input
                  value={surahFilter}
                  onChange={(event) => setSurahFilter(event.target.value)}
                  placeholder="Filter by number, Arabic, or English name…"
                  aria-label="Filter surahs"
                  className="min-h-11 w-full rounded-lg border border-border bg-inset py-2 pr-12 pl-9 text-base text-fg placeholder:text-fg-muted desk:text-sm"
                />
                {surahFilter ? (
                  <button
                    type="button"
                    aria-label="Clear surah filter"
                    onClick={() => setSurahFilter("")}
                    className="absolute top-0 right-0 inline-flex size-11 items-center justify-center rounded-full text-fg-muted hover:text-fg active:bg-surface/60"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
              {filteredSurahs.length === 0 ? (
                <p className="py-6 text-center text-sm text-fg-muted">
                  No surahs match “{surahFilter}”.
                </p>
              ) : (
                <ul className="space-y-1">
                  {filteredSurahs.map((item) => (
                    <li key={item.number}>
                      <button
                        ref={item.number === surah ? activeSurahItemRef : undefined}
                        type="button"
                        aria-current={item.number === surah ? "true" : undefined}
                        onClick={() => {
                          openQuranPassage(item.number, null, null, { openReader: false });
                          setSheet(null);
                        }}
                        className={`flex min-h-12 w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm active:bg-inset ${
                          item.number === surah ? "bg-highlight font-semibold" : "hover:bg-inset"
                        }`}
                      >
                        <span className="min-w-0 flex-1 truncate">
                          <span className="font-semibold text-accent tabular-nums">
                            {item.number}.
                          </span>{" "}
                          {item.name}{" "}
                          <span className="text-xs font-normal text-fg-muted">
                            — {item.englishName}
                          </span>
                        </span>
                        <span className="flex shrink-0 items-center gap-2">
                          <span
                            dir="rtl"
                            lang="ar"
                            className="font-arabic text-base leading-none text-accent"
                          >
                            {item.arabicName}
                          </span>
                          <span className="min-w-7 text-right text-xs text-fg-muted tabular-nums">
                            {item.ayahs}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : pickerStep === "book" ? (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-1 rounded-lg bg-inset p-1" role="group" aria-label="Testament filter">
                {(
                  [
                    { id: "all", label: "All" },
                    { id: "OT", label: "Old Testament" },
                    { id: "NT", label: "New Testament" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={bookTestament === opt.id}
                    onClick={() => setBookTestament(opt.id)}
                    className={`min-h-11 rounded-md px-2 text-xs font-semibold transition-colors active:opacity-80 ${
                      bookTestament === opt.id
                        ? "bg-fg text-fg-inverse"
                        : "text-fg-soft hover:text-fg"
                    }`}
                  >
                    {opt.id === "all" ? "All" : opt.id}
                  </button>
                ))}
              </div>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-muted"
                  aria-hidden="true"
                />
                <input
                  value={bookFilter}
                  onChange={(event) => setBookFilter(event.target.value)}
                  placeholder="Filter books (e.g. Psalms, John)…"
                  aria-label="Filter Bible books"
                  className="min-h-11 w-full rounded-lg border border-border bg-inset py-2 pr-12 pl-9 text-base text-fg placeholder:text-fg-muted desk:text-sm"
                />
                {bookFilter ? (
                  <button
                    type="button"
                    aria-label="Clear book filter"
                    onClick={() => setBookFilter("")}
                    className="absolute top-0 right-0 inline-flex size-11 items-center justify-center rounded-full text-fg-muted hover:text-fg active:bg-surface/60"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
              {filteredBooks.length === 0 ? (
                <p className="py-6 text-center text-sm text-fg-muted">
                  No books match “{bookFilter}”.
                </p>
              ) : (
                (["OT", "NT"] as const).map((testament) => {
                  const group = filteredBooks.filter(({ item }) => item.testament === testament);
                  if (group.length === 0) return null;
                  return (
                    <div key={testament}>
                      <h3 className="mb-2 text-xs font-semibold tracking-wider text-fg-muted uppercase">
                        {testament === "OT" ? "Old Testament" : "New Testament"}
                      </h3>
                      <ul className="grid grid-cols-2 gap-2 medium:grid-cols-3">
                        {group.map(({ item, idx }) => (
                          <li key={item.id}>
                            <button
                              ref={idx === bookIndex ? activeBookItemRef : undefined}
                              type="button"
                              aria-current={idx === bookIndex ? "true" : undefined}
                              onClick={() => {
                                setPickerBookIndex(idx);
                                setPickerStep("chapter");
                              }}
                              className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-sm active:bg-subtle ${
                                idx === bookIndex
                                  ? "border-accent bg-highlight font-semibold"
                                  : "border-border bg-inset hover:bg-subtle/70"
                              }`}
                            >
                              <span className="truncate">{item.name}</span>
                              <span className="shrink-0 text-xs text-fg-muted tabular-nums">
                                {item.chapters}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            <div className="grid grid-cols-5 gap-2 medium:grid-cols-8">
              {Array.from({ length: pickerBook.chapters }, (_, i) => i + 1).map((num) => {
                const active = pickerBookIndex === bookIndex && num === chapter;
                return (
                  <button
                    ref={active ? activeChapterItemRef : undefined}
                    key={num}
                    type="button"
                    aria-current={active ? "true" : undefined}
                    onClick={() => {
                      openPassage(pickerBookIndex, num, null, { pan: true });
                      setSheet(null);
                    }}
                    className={`min-h-11 rounded-lg border text-sm font-medium tabular-nums active:opacity-80 ${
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
          )}
        </ModalShell>
      ) : null}

      {sheet === "translation" ? (
        <ModalShell
          size="md"
          title={tab === "quran" ? "Quran Translation" : "Bible Translation"}
          titleId="mobile-translation-title"
          closeLabel="Close translation picker"
          onClose={() => setSheet(null)}
        >
          <div className="space-y-2">
            {tab === "quran"
              ? quranCatalog.map((item) => {
                  const active = quranTranslation === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setQuranTranslation(item.id as QuranTranslationId);
                        setSheet(null);
                      }}
                      className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left active:bg-subtle ${
                        active
                          ? "border-accent bg-highlight"
                          : "border-border bg-inset hover:bg-subtle/70"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-fg">{item.label}</p>
                          {item.source !== "builtin" ? (
                            <span className="rounded-full border border-border bg-surface px-2 py-1 text-xs leading-none font-semibold text-accent">
                              {item.source === "local" ? "Local" : "Server"}
                            </span>
                          ) : null}
                        </div>
                        <p className="text-xs leading-4 text-fg-muted">{item.note}</p>
                      </div>
                      {active ? (
                        <Check className="size-4 shrink-0 text-accent" aria-hidden="true" />
                      ) : null}
                    </button>
                  );
                })
              : bibleCatalog.map((item) => {
                  const active = translation === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setTranslation(item.id as TranslationId);
                        setSheet(null);
                      }}
                      className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left active:bg-subtle ${
                        active
                          ? "border-accent bg-highlight"
                          : "border-border bg-inset hover:bg-subtle/70"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-fg">{item.label}</p>
                          {item.source !== "builtin" ? (
                            <span className="rounded-full border border-border bg-surface px-2 py-1 text-xs leading-none font-semibold text-accent">
                              {item.source === "local" ? "Local" : "Server"}
                            </span>
                          ) : null}
                        </div>
                        <p className="text-xs leading-4 text-fg-muted">{item.note}</p>
                      </div>
                      {active ? (
                        <Check className="size-4 shrink-0 text-accent" aria-hidden="true" />
                      ) : null}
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
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border-strong bg-surface px-4 py-3 text-sm font-semibold text-accent hover:bg-inset active:bg-inset"
            >
              <BookOpen className="size-4" aria-hidden="true" />
              <span>+ Import / manage custom JSON…</span>
            </button>
          </div>
        </ModalShell>
      ) : null}

      {sheet === "reader-options" ? (
        <ModalShell
          size="md"
          title="Reader Options"
          titleId="mobile-reader-options-title"
          closeLabel="Close reader options"
          onClose={() => setSheet(null)}
        >
          <div className="space-y-6">
            {tab === "bible" ? (
              <section>
                <h3 className="text-xs font-semibold tracking-wider text-fg-muted uppercase">
                  Reading order
                </h3>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    aria-pressed={!isChronological}
                    onClick={() => setReadingOrder("canonical")}
                    className={`min-h-11 rounded-lg border px-3 text-sm font-medium active:opacity-80 ${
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
                    className={`min-h-11 rounded-lg border px-3 text-sm font-medium active:opacity-80 ${
                      isChronological
                        ? "border-accent bg-fg text-fg-inverse"
                        : "border-border bg-inset text-fg hover:bg-subtle/70"
                    }`}
                  >
                    Chronological
                  </button>
                </div>
                {isChronological ? (
                  <div className="mt-3 rounded-xl border border-border bg-inset/70 p-3">
                    <p className="text-xs font-medium text-fg tabular-nums">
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
                      className="mt-2 min-h-11 w-full rounded-lg border border-border bg-surface px-3 text-base text-fg desk:text-sm"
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
                  className={`mt-3 flex min-h-12 w-full items-center justify-between gap-2 rounded-xl border px-4 py-3 text-left transition-colors active:bg-subtle ${
                    activePlan
                      ? "border-accent/50 bg-highlight/25 text-fg"
                      : "border-border bg-inset/70 text-fg hover:bg-subtle/70"
                  }`}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-semibold tracking-wider text-accent uppercase">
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
                  className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border px-3 text-sm font-medium active:opacity-80 ${
                    quranArabic
                      ? "border-accent bg-fg text-fg-inverse"
                      : "border-border bg-inset text-fg hover:bg-subtle/70"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span>Arabic Uthmani script</span>
                    <span dir="rtl" lang="ar" className="font-arabic text-base leading-none">
                      العربية
                    </span>
                  </span>
                  <span className="shrink-0 rounded-full border border-current/25 px-2 py-1 text-xs font-semibold">
                    {quranArabic ? "On" : "Off"}
                  </span>
                </button>
              </section>
            )}

            <section>
              <h3 className="text-xs font-semibold tracking-wider text-fg-muted uppercase">
                Typography &amp; Layout
              </h3>
              <div className="mt-2 rounded-xl border border-border bg-canvas/50 p-4">
                <ReaderTypographyControls
                  showPreview
                  paragraphDisabledHint={
                    tab === "quran" && quranArabic
                      ? "Available when Arabic script is turned off."
                      : undefined
                  }
                />
              </div>
            </section>

            <section>
              <h3 className="text-xs font-semibold tracking-wider text-fg-muted uppercase">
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
                      className={`min-h-11 rounded-lg border px-2 text-sm font-medium active:opacity-80 ${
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
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-border bg-inset px-4 text-sm font-medium text-accent hover:bg-subtle/70 active:bg-subtle"
              >
                <Columns2 className="size-4" aria-hidden="true" />
                <span>Open Quran Parallels</span>
              </button>
            ) : null}
          </div>
        </ModalShell>
      ) : null}

      {sheet === "timeline" ? (
        <ModalShell
          size="md"
          title="On the Timeline"
          subtitle={
            tab === "quran"
              ? `Surah ${surahMeta.number} · ${surahMeta.name}`
              : `${book.name} ${chapter}`
          }
          titleId="mobile-timeline-title"
          subtitleId="mobile-timeline-subtitle"
          closeLabel="Close timeline context"
          onClose={() => setSheet(null)}
        >
          <div className="space-y-5">
            <button
              type="button"
              data-sheet-view-timeline="true"
              onClick={() => {
                if (tab === "quran") viewQuranOnTimeline({ surah, ayah });
                else viewBibleOnTimeline({ bookIndex, chapter, verse });
                setTab("map");
                setSheet(null);
              }}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-accent/50 bg-highlight/40 px-4 py-2 text-sm font-semibold text-accent hover:bg-highlight/70 active:bg-highlight"
            >
              <Compass className="size-4" aria-hidden="true" />
              <span>
                View {tab === "quran" ? `${surahMeta.name} ${surah}` : `${book.name} ${chapter}`} on
                Timeline
              </span>
            </button>

            {chapterChips.length === 0 ? (
              <p className="rounded-xl border border-border bg-inset/60 px-4 py-3 text-sm text-fg-muted">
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
                    className="min-h-11 rounded-full border border-border bg-inset px-4 text-xs font-medium text-fg hover:bg-subtle/70 active:bg-subtle"
                  >
                    {record.name}
                  </button>
                ))}
              </div>
            )}

            {recentSpots.length > 0 ? (
              <section data-recent-spots="true">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-xs font-semibold tracking-wider text-fg-muted uppercase">
                    <History className="size-4" aria-hidden="true" />
                    <span>Recent spots</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => clearRecentSpots()}
                    className="min-h-11 rounded-md px-3 text-xs font-medium text-fg-muted hover:bg-inset hover:text-fg active:bg-inset"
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
                      className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-inset px-3 py-2 text-xs text-fg hover:bg-subtle/70 active:bg-subtle"
                    >
                      {spot.kind === "bible" ? (
                        <BookOpen className="size-4 shrink-0 text-accent" aria-hidden="true" />
                      ) : spot.kind === "quran" ? (
                        <BookMarked className="size-4 shrink-0 text-accent" aria-hidden="true" />
                      ) : (
                        <MapPin className="size-4 shrink-0 text-accent" aria-hidden="true" />
                      )}
                      <span className="font-medium">{spot.label}</span>
                      {spot.sublabel ? (
                        <span className="text-xs text-fg-muted">· {spot.sublabel}</span>
                      ) : null}
                    </button>
                  ))}
                </div>
              </section>
            ) : null}

            <section>
              <h3 className="mb-2 text-xs font-semibold tracking-wider text-fg-muted uppercase">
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
                    className="flex min-h-12 flex-col items-start justify-center rounded-lg border border-border bg-inset px-3 py-2 text-left hover:bg-subtle/70 active:bg-subtle"
                  >
                    <span className="text-sm font-semibold text-fg">{era.label}</span>
                    <span className="text-xs text-fg-muted tabular-nums">
                      {formatYear(era.year)}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          </div>
        </ModalShell>
      ) : null}

      {sheet === "eras" ? (
        <ModalShell
          size="md"
          title="Jump to an era"
          titleId="mobile-eras-title"
          closeLabel="Close era jump"
          onClose={() => setSheet(null)}
        >
          <div className="space-y-5">
            <section>
              <h3 className="mb-2 text-xs font-semibold tracking-wider text-accent uppercase">
                Guided Journeys &amp; Bible Studies
              </h3>
              <div
                className="mb-3 flex flex-nowrap gap-2 overflow-x-auto pb-1 [scrollbar-width:none] medium:flex-wrap medium:overflow-visible medium:pb-0"
                role="tablist"
                aria-label="Journey categories"
              >
                <button
                  type="button"
                  role="tab"
                  {...getJourneyTabProps("all", 0)}
                  aria-selected={journeyCategory === "all"}
                  onClick={() => setJourneyCategory("all")}
                  className={`min-h-11 shrink-0 rounded-full px-3 text-xs font-medium transition-colors active:opacity-80 ${
                    journeyCategory === "all"
                      ? "bg-fg text-fg-inverse"
                      : "bg-inset text-fg-soft hover:text-fg"
                  }`}
                >
                  All ({GUIDED_JOURNEYS.length})
                </button>
                {JOURNEY_CATEGORIES.map((category, idx) => {
                  const active = journeyCategory === category.id;
                  const count = journeysByCategory(category.id).length;
                  return (
                    <button
                      key={category.id}
                      type="button"
                      role="tab"
                      {...getJourneyTabProps(category.id, idx + 1)}
                      aria-selected={active}
                      onClick={() => setJourneyCategory(category.id)}
                      className={`min-h-11 shrink-0 rounded-full px-3 text-xs font-medium transition-colors active:opacity-80 ${
                        active ? "bg-fg text-fg-inverse" : "bg-inset text-fg-soft hover:text-fg"
                      }`}
                    >
                      {category.shortLabel} ({count})
                    </button>
                  );
                })}
              </div>
              <div className="space-y-2">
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
                    className="flex min-h-14 w-full items-center justify-between gap-3 rounded-lg border border-border bg-inset/70 px-3 py-3 text-left hover:bg-subtle/70 active:bg-subtle"
                  >
                    <div className="min-w-0">
                      <span className="block truncate font-serif text-sm font-semibold text-fg">
                        {journey.title}
                      </span>
                      <span className="block truncate text-xs leading-4 text-fg-muted">
                        {journey.subtitle}
                      </span>
                      <span className="mt-1 block text-xs leading-4 font-medium text-fg-muted tabular-nums">
                        {journey.steps.length} steps · {journey.duration}
                      </span>
                    </div>
                    <Compass className="size-5 shrink-0 text-accent" aria-hidden="true" />
                  </button>
                ))}
              </div>
            </section>
            <section>
              <h3 className="mb-2 text-xs font-semibold tracking-wider text-fg-muted uppercase">
                Jump to Era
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
                    className="flex min-h-12 flex-col items-start justify-center rounded-lg border border-border bg-inset px-3 py-2 text-left hover:bg-subtle/70 active:bg-subtle"
                  >
                    <span className="text-sm font-semibold text-fg">{era.label}</span>
                    <span className="text-xs text-fg-muted tabular-nums">
                      {formatYear(era.year)}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          </div>
        </ModalShell>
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
        <AdminModal initialTab={adminInitialTab} onClose={() => setSheet(null)} />
      ) : null}

      {activeDraft ? (
        <NoteEditor
          presentation="fullscreen"
          onNavigateReference={handleStudyReferenceNavigate}
          onViewOnTimeline={handleStudyTimelineNavigate}
          onStatusMessage={showToast}
        />
      ) : null}

      {toast ? (
        <div
          role="status"
          aria-live="polite"
          data-mobile-toast="true"
          className="pointer-events-none fixed inset-x-4 top-[calc(4rem+env(safe-area-inset-top))] z-[60] flex justify-center"
        >
          <span
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold shadow-[var(--shadow-popover)] ${
              toast.ok
                ? "border-accent/40 bg-fg text-fg-inverse"
                : "border-accent bg-surface text-accent"
            }`}
          >
            {toast.ok ? <Check className="size-4 shrink-0" aria-hidden="true" /> : null}
            <span>{toast.text}</span>
          </span>
        </div>
      ) : null}

      {welcomeOpen ? <WelcomeModal /> : null}
    </div>
  );
}
