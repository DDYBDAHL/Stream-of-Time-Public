import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeftRight,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Compass,
  Link2,
  Search,
  StickyNote,
  X,
} from "lucide-react";
import { PassageStudyDock } from "@/components/passage-study-dock";
import { SplitParallelBeatsBar } from "@/components/parallel-beats-bar";
import { QuranReader } from "@/components/quran-reader";
import { ReaderTypographyPopover } from "@/components/reader-typography-popover";
import { ReadingPlansModal } from "@/components/reading-plans-modal";
import { VerseCompareModal } from "@/components/verse-compare-modal";
import { ModalShell } from "@/components/ui/modal-shell";
import { BOOKS } from "@/data/books";
import {
  CHRONOLOGICAL_ERAS,
  TOTAL_CHAPTERS,
  chronologicalStepFor,
  firstStepInEra,
  nextChronologicalChapter,
} from "@/data/chronological-plan";
import { kinMember } from "@/data/kinship";
import { readingPlanById, readingPlanEntryByDay } from "@/data/reading-plans";
import { buildReadingPlanNote } from "@/data/study-templates";
import { recordById, recordsForPassage } from "@/data/timeline";
import {
  dropBible,
  loadBible,
  searchBible,
  type BibleText,
  type TranslationId,
} from "@/lib/bible/load";
import { useScriptureCatalog } from "@/lib/scripture-store";
import {
  buildPassageShareUrl,
  buildReadingPlanShareUrl,
  copyShareUrl,
  getCurrentBaseUrl,
} from "@/lib/deep-link";
import { readerTypographyClasses } from "@/lib/reader-prefs";
import {
  formatBiblePassageCopy,
  formatBibleRangeLabel,
  scrollVerseIntoViewIfNeeded,
} from "@/lib/reader-selection";
import { isDayCompleted, planCompletionCount } from "@/lib/reading-plan-progress";
import { formatRefLabel } from "@/lib/refs";
import { buildAskPassagePrompt } from "@/lib/ask-prompts";
import { useAskWindow } from "@/lib/ask-window";
import { useAuthStore } from "@/lib/auth-store";
import { useStream } from "@/lib/store";
import { bibleVerseKey } from "@/lib/study-data";
import { useStudyStore } from "@/lib/study-store";
import { resolveBibleTimelineTarget } from "@/lib/timeline-navigation";
import { useReaderHeader } from "@/lib/use-reader-header";
import { useRovingGroup } from "@/lib/use-roving-group";
import { useVerseLongPress } from "@/lib/use-verse-long-press";
import { formatYear } from "@/lib/years";

export interface BibleReaderProps {
  hideMobileBackButton?: boolean;
  hideQuranSplit?: boolean;
  compactMobile?: boolean;
  topInset?: number;
  forceHeaderVisible?: boolean;
  onHeaderVisibilityChange?: (visible: boolean) => void;
  onHeaderHeightChange?: (height: number) => void;
  onDockOpenChange?: (open: boolean) => void;
  onOpenQuran?: () => void;
  onSelectRecord?: (id: string) => void;
  onViewOnTimeline?: () => void;
}

export function BibleReader({
  hideMobileBackButton = false,
  hideQuranSplit = false,
  compactMobile = false,
  topInset = 0,
  forceHeaderVisible = false,
  onHeaderVisibilityChange,
  onHeaderHeightChange,
  onDockOpenChange,
  onOpenQuran,
  onSelectRecord,
  onViewOnTimeline,
}: BibleReaderProps = {}) {
  const translation = useStream((state) => state.translation);
  const compareBibleTranslation = useStream((state) => state.compareBibleTranslation);
  const readerPrefs = useStream((state) => state.readerPrefs);
  const readingOrder = useStream((state) => state.readingOrder);
  const setReadingOrder = useStream((state) => state.setReadingOrder);
  const activeReadingPlanId = useStream((state) => state.activeReadingPlanId);
  const activeReadingPlanDay = useStream((state) => state.activeReadingPlanDay);
  const readingPlanCompleted = useStream((state) => state.readingPlanCompleted);
  const goToReadingPlanDay = useStream((state) => state.goToReadingPlanDay);
  const stepReadingPlan = useStream((state) => state.stepReadingPlan);
  const toggleReadingPlanDayComplete = useStream((state) => state.toggleReadingPlanDayComplete);
  const exitReadingPlan = useStream((state) => state.exitReadingPlan);
  const narrow = useStream((state) => state.narrow);
  const bookIndex = useStream((state) => state.bookIndex);
  const chapter = useStream((state) => state.chapter);
  const verse = useStream((state) => state.verse);
  const highlightVerses = useStream((state) => state.highlightVerses);
  const bibleSelection = useStream((state) => state.bibleSelection);
  const openPassage = useStream((state) => state.openPassage);
  const selectBibleVerse = useStream((state) => state.selectBibleVerse);
  const startBibleRangeSelection = useStream((state) => state.startBibleRangeSelection);
  const toggleBibleRangeMode = useStream((state) => state.toggleBibleRangeMode);
  const exitBibleRangeMode = useStream((state) => state.exitBibleRangeMode);
  const clearBibleSelection = useStream((state) => state.clearBibleSelection);
  const stepChapter = useStream((state) => state.stepChapter);
  const selectRecord = useStream((state) => state.selectRecord);
  const viewBibleOnTimeline = useStream((state) => state.viewBibleOnTimeline);
  const setMobilePane = useStream((state) => state.setMobilePane);
  const setCompareBibleTranslation = useStream((state) => state.setCompareBibleTranslation);
  const setTranslation = useStream((state) => state.setTranslation);
  const mode = useStream((state) => state.mode);
  const chartSurface = useStream((state) => state.chartSurface);
  const quranOpen = useStream((state) => state.quranOpen);
  const setQuranOpen = useStream((state) => state.setQuranOpen);
  const selectedId = useStream((state) => state.selectedId);
  const kinFocusId = useStream((state) => state.kinFocusId);
  const bibleNavNonce = useStream((state) => state.bibleNavNonce);
  const aiEnabled = useAuthStore((state) =>
    Boolean(state.config.ai?.enabled && state.config.ai.endpoints.length > 0),
  );
  const askLabel = aiEnabled ? "Ask AI" : "Ask";

  const highlights = useStudyStore((state) => state.data.highlights);
  const bookmarks = useStudyStore((state) => state.data.bookmarks);
  const notes = useStudyStore((state) => state.data.notes);
  const bibleCatalog = useScriptureCatalog((state) => state.bibles);
  const catalogVersion = useScriptureCatalog((state) => state.catalogVersion);

  const [bible, setBible] = useState<BibleText | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [picker, setPicker] = useState<"book" | "chapter" | null>(null);
  const [query, setQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [typographyOpen, setTypographyOpen] = useState(false);
  const [compareModalVerses, setCompareModalVerses] = useState<number[] | null>(null);
  const [plansModalOpen, setPlansModalOpen] = useState(false);
  const [dockOpen, setDockOpen] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [planLinkCopied, setPlanLinkCopied] = useState(false);
  const [mobilePlanExpanded, setMobilePlanExpanded] = useState(false);
  const [swipeAnnouncement, setSwipeAnnouncement] = useState("");
  const [narrowReaderTab, setNarrowReaderTab] = useState<"stacked" | "primary" | "secondary">(
    "stacked",
  );
  const { getItemProps: getSplitTabProps } = useRovingGroup(
    ["stacked", "primary", "secondary"] as const,
    narrowReaderTab,
    setNarrowReaderTab,
  );
  const { getItemProps: getReadingOrderProps } = useRovingGroup(
    ["canonical", "chronological"] as const,
    readingOrder,
    (next) => {
      if (next === "canonical") {
        setReadingOrder("canonical");
      } else {
        setReadingOrder("chronological");
        openPassage(bookIndex, chapter, verse, {
          pan: true,
          fallbackYear: chronologicalStepFor(bookIndex, chapter).year,
        });
      }
    },
  );
  const scroller = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const swipeStartRef = useRef<{ x: number; y: number; at: number } | null>(null);
  const prevNavKeyRef = useRef(`${bookIndex}-${chapter}`);
  const prevScrollNavRef = useRef(`${bookIndex}-${chapter}`);
  const prevVerseRef = useRef<number | null>(verse);
  const prevBibleNavNonceRef = useRef(bibleNavNonce);
  const prevDockOpenRef = useRef(dockOpen);
  const pendingChapterResetRef = useRef(false);
  const pendingVerseScrollRef = useRef(verse != null);
  const book = BOOKS[bookIndex];

  useEffect(() => {
    if (!compactMobile) return;
    const onScrollTop = () => {
      scroller.current?.scrollTo({ top: 0, behavior: "smooth" });
    };
    window.addEventListener("stream-scroll-top", onScrollTop);
    return () => window.removeEventListener("stream-scroll-top", onScrollTop);
  }, [compactMobile]);

  const selectedVerses = useMemo(() => {
    if (bibleSelection.verses.length > 0) return bibleSelection.verses;
    return verse != null ? [verse] : [];
  }, [bibleSelection.verses, verse]);
  const selectedSet = useMemo(() => new Set(selectedVerses), [selectedVerses]);
  const hasSelection = selectedVerses.length > 0;
  const isMultiSelect = selectedVerses.length >= 2;
  const anchorVerse = selectedVerses[0] ?? verse;
  const rangeLabel = useMemo(
    () => formatBibleRangeLabel(book.name, chapter, selectedVerses),
    [book.name, chapter, selectedVerses],
  );

  const showQuranSplit = quranOpen && !hideQuranSplit;
  const showParallelBible =
    !showQuranSplit &&
    !hideQuranSplit &&
    compareBibleTranslation != null &&
    compareBibleTranslation !== translation;
  const hasSecondColumn = showQuranSplit || showParallelBible;

  const {
    headerVisible,
    headerHeight,
    scrolled,
    revealHeader,
    toggleHeader,
    syncProgrammaticScroll,
  } = useReaderHeader({
    scrollerRef: scroller,
    headerRef,
    fallbackHeaderHeight: compactMobile ? topInset : topInset + 216,
    forceVisible:
      forceHeaderVisible ||
      picker !== null ||
      searchFocused ||
      query.trim().length > 0 ||
      typographyOpen ||
      compareModalVerses !== null ||
      plansModalOpen ||
      (compactMobile && dockOpen && hasSelection),
    onVisibilityChange: onHeaderVisibilityChange,
    onHeaderHeightChange,
  });

  const headerVisibleRef = useRef(headerVisible);
  headerVisibleRef.current = headerVisible;
  const headerHeightRef = useRef(headerHeight);
  headerHeightRef.current = headerHeight;
  const dockOpenRef = useRef(dockOpen);
  dockOpenRef.current = dockOpen;
  const hasSelectionRef = useRef(hasSelection);
  hasSelectionRef.current = hasSelection;

  const { getPressHandlers, consumeSuppressedClick } = useVerseLongPress({
    onLongPress: (number) => {
      startBibleRangeSelection(number);
      setDockOpen(true);
    },
    onCancelSwipe: () => {
      swipeStartRef.current = null;
    },
  });

  useEffect(() => {
    onDockOpenChange?.(dockOpen && hasSelection);
  }, [dockOpen, hasSelection, onDockOpenChange]);

  useEffect(() => {
    if (!hasSelection) {
      setDockOpen(false);
    }
  }, [hasSelection]);

  useEffect(() => {
    return () => onDockOpenChange?.(false);
  }, [onDockOpenChange]);

  useEffect(() => {
    if (
      !dockOpen ||
      (!bibleSelection.active && !isMultiSelect) ||
      compareModalVerses !== null ||
      plansModalOpen ||
      picker !== null
    ) {
      return;
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      clearBibleSelection();
      setDockOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    dockOpen,
    bibleSelection.active,
    isMultiSelect,
    compareModalVerses,
    plansModalOpen,
    picker,
    clearBibleSelection,
  ]);

  useEffect(() => {
    let cancelled = false;
    loadBible(translation)
      .then((text) => {
        if (!cancelled) {
          setError(null);
          setBible(text);
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setError(reason instanceof Error ? reason.message : "The translation did not open.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [translation, catalogVersion]);

  const activeBible = bible?.id === translation ? bible : null;

  useEffect(() => {
    const navKey = `${bookIndex}-${chapter}`;
    if (prevNavKeyRef.current !== navKey) {
      prevNavKeyRef.current = navKey;
      setDockOpen(false);
    }
  }, [bookIndex, chapter]);

  useEffect(() => {
    const navKey = `${bookIndex}-${chapter}`;
    if (prevScrollNavRef.current !== navKey) {
      prevScrollNavRef.current = navKey;
      pendingChapterResetRef.current = true;
      pendingVerseScrollRef.current = verse != null;
    }
    if (prevVerseRef.current !== verse) {
      prevVerseRef.current = verse;
      pendingVerseScrollRef.current = verse != null;
    }
    if (prevBibleNavNonceRef.current !== bibleNavNonce) {
      prevBibleNavNonceRef.current = bibleNavNonce;
      if (verse != null) pendingVerseScrollRef.current = true;
      else pendingChapterResetRef.current = true;
    }
    const dockJustOpened = !prevDockOpenRef.current && dockOpen;
    prevDockOpenRef.current = dockOpen;
    if (dockJustOpened && verse != null) {
      pendingVerseScrollRef.current = true;
    }

    if (!activeBible) return;

    const chapterChanged = pendingChapterResetRef.current;
    pendingChapterResetRef.current = false;
    const shouldCheckVerse = pendingVerseScrollRef.current;
    pendingVerseScrollRef.current = false;

    if (chapterChanged && verse == null) {
      syncProgrammaticScroll({ reveal: true });
      scroller.current?.scrollTo({ top: 0 });
      return;
    }

    if (verse != null && shouldCheckVerse) {
      const node = document.getElementById(`verse-${bookIndex}-${chapter}-${verse}`);
      const topOcclusion = compactMobile
        ? chapterChanged || (dockOpenRef.current && hasSelectionRef.current) || headerVisibleRef.current
          ? topInset
          : 0
        : chapterChanged || headerVisibleRef.current
          ? headerHeightRef.current
          : 0;
      const bottomOcclusion =
        compactMobile && !dockOpenRef.current && headerVisibleRef.current ? 92 : 0;

      const didScroll = scrollVerseIntoViewIfNeeded(scroller.current, node, {
        topInset: topOcclusion,
        bottomInset: bottomOcclusion,
        margin: 16,
        instant: chapterChanged,
      });
      if (didScroll || chapterChanged) {
        syncProgrammaticScroll({ reveal: chapterChanged, durationMs: 1200 });
      }
    }
  }, [
    bookIndex,
    chapter,
    verse,
    bibleNavNonce,
    activeBible,
    dockOpen,
    compactMobile,
    topInset,
    syncProgrammaticScroll,
  ]);

  const verses = activeBible?.books[bookIndex]?.[chapter - 1] ?? null;
  const chips = useMemo(
    () => recordsForPassage(bookIndex, chapter, null).filter((record) => !record.id.startsWith("book-")),
    [bookIndex, chapter],
  );
  const timelineTarget = useMemo(
    () => resolveBibleTimelineTarget(bookIndex, chapter, hasSelection ? (anchorVerse ?? null) : null),
    [bookIndex, chapter, hasSelection, anchorVerse],
  );
  const handleViewOnTimeline = (targetVerse: number | null = null) => {
    viewBibleOnTimeline({ bookIndex, chapter, verse: targetVerse });
    setDockOpen(false);
    onViewOnTimeline?.();
  };
  const hits = useMemo(
    () => (activeBible && query.trim().length >= 3 ? searchBible(activeBible, query) : []),
    [activeBible, query],
  );
  const meta = bibleCatalog.find((item) => item.id === translation);

  const selectedRecord = selectedId ? recordById(selectedId) : undefined;
  const focusedKin = kinFocusId ? kinMember(kinFocusId) : undefined;
  const selectedParallel =
    selectedRecord && selectedRecord.id !== "quran"
      ? selectedRecord.quran
      : focusedKin?.quran;

  const typo = readerTypographyClasses(readerPrefs);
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
  const planDoneCount = activePlan
    ? planCompletionCount(readingPlanCompleted, activePlan.id)
    : 0;
  const planDayDone =
    activePlan && activePlanEntry
      ? isDayCompleted(readingPlanCompleted, activePlan.id, activePlanEntry.day)
      : false;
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
  const prevDisabled =
    onPlanChapter && activePlanEntry
      ? activePlanEntry.day <= 1
      : isChronological
        ? prevChrono == null
        : bookIndex === 0 && chapter === 1;
  const nextDisabled =
    onPlanChapter && activePlan && activePlanEntry
      ? activePlanEntry.day >= activePlan.entries.length
      : isChronological
        ? nextChrono == null
        : bookIndex === BOOKS.length - 1 && chapter === BOOKS[bookIndex].chapters;

  const bibleColumnClass = !hasSecondColumn
    ? "relative flex min-h-0 flex-1 flex-col overflow-hidden"
    : narrowReaderTab === "secondary"
      ? "relative hidden min-h-0 flex-1 flex-col overflow-hidden @[30rem]:flex @[30rem]:border-r @[30rem]:border-border"
      : narrowReaderTab === "primary"
        ? "relative flex min-h-0 flex-1 flex-col overflow-hidden @[30rem]:border-r @[30rem]:border-border"
        : "relative flex min-h-0 flex-1 basis-1/2 flex-col overflow-hidden border-b border-border @[30rem]:basis-auto @[30rem]:border-b-0 @[30rem]:border-r @[30rem]:border-border";

  const secondaryColumnClass =
    narrowReaderTab === "primary"
      ? "relative hidden min-h-0 flex-1 flex-col overflow-hidden @[30rem]:flex"
      : narrowReaderTab === "secondary"
        ? "relative flex min-h-0 flex-1 flex-col overflow-hidden"
        : "relative flex min-h-0 flex-1 basis-1/2 flex-col overflow-hidden @[30rem]:basis-auto";

  return (
    <section
      id="bible-reader"
      className="@container relative flex h-full min-h-0 flex-col bg-surface text-fg"
      aria-label={
        showQuranSplit
          ? "Bible and Quran reader"
          : showParallelBible
            ? "Parallel Bible reader"
            : "Bible reader"
      }
    >
      {mode === "split" && !hideMobileBackButton ? (
        <button
          type="button"
          className="sticky top-0 z-20 mx-3 mt-2 inline-flex min-h-11 items-center self-start rounded-full border border-border bg-inset px-4 text-sm font-semibold text-fg hover:bg-subtle/70 desk:hidden"
          onClick={() => setMobilePane("map")}
        >
          Back to map
        </button>
      ) : null}

      {hasSecondColumn ? (
        <div
          className="flex items-center gap-2 border-b border-border bg-chrome px-3 py-2 @[30rem]:hidden"
          role="tablist"
          aria-label="Reader pane layout"
        >
          {(
            [
              { id: "stacked", label: "Stacked" },
              { id: "primary", label: showParallelBible ? translation : "Bible" },
              {
                id: "secondary",
                label: showParallelBible ? (compareBibleTranslation ?? "2nd") : "Quran",
              },
            ] as const
          ).map((tab, idx) => (
            <button
              key={tab.id}
              {...getSplitTabProps(tab.id, idx)}
              type="button"
              role="tab"
              aria-selected={narrowReaderTab === tab.id}
              className={`min-h-11 flex-1 rounded px-3 text-xs font-medium transition-colors desk:min-h-9 ${
                narrowReaderTab === tab.id
                  ? "bg-fg text-fg-inverse"
                  : "text-fg-soft hover:bg-inset hover:text-fg"
              }`}
              onClick={() => setNarrowReaderTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      ) : null}

      {showQuranSplit ? <SplitParallelBeatsBar /> : null}

      <div
        className={
          hasSecondColumn
            ? "flex min-h-0 flex-1 flex-col @[30rem]:grid @[30rem]:grid-cols-2 @[30rem]:grid-rows-[minmax(0,1fr)]"
            : "flex min-h-0 flex-1 flex-col"
        }
      >
        <div className={bibleColumnClass}>
          {!compactMobile ? (
            <header
              ref={headerRef}
              data-reader-header="bible"
              data-header-visible={headerVisible ? "true" : "false"}
              onFocus={revealHeader}
              style={{
                paddingTop: topInset + 12,
                transform: headerVisible ? "translate3d(0, 0, 0)" : "translate3d(0, -100%, 0)",
              }}
              className={`absolute inset-x-0 top-0 z-20 border-b border-border bg-surface px-4 pb-3 transition-transform duration-200 ease-out will-change-transform ${
                headerVisible ? (scrolled ? "shadow-sm" : "") : "pointer-events-none"
              }`}
            >
              <h2 className="font-serif text-xl leading-tight font-semibold text-balance text-fg">
                {book.name} {chapter}
                <span className="ml-2 font-sans text-sm font-normal text-fg-muted">
                  {translation}
                </span>
              </h2>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  aria-haspopup="dialog"
                  aria-expanded={picker === "book"}
                  className="min-h-10 rounded-md border border-border bg-inset px-3 py-2 text-sm font-medium text-fg hover:bg-subtle/70"
                  onClick={() => setPicker("book")}
                >
                  {book.name}
                </button>
                <button
                  type="button"
                  aria-haspopup="dialog"
                  aria-expanded={picker === "chapter"}
                  className="min-h-10 rounded-md border border-border bg-inset px-3 py-2 text-sm font-medium text-fg hover:bg-subtle/70"
                  onClick={() => setPicker("chapter")}
                >
                  Chapter {chapter}
                </button>
                <button
                  type="button"
                  disabled={prevDisabled}
                  className="inline-flex size-10 items-center justify-center rounded-md border border-border text-fg hover:bg-inset disabled:opacity-40"
                  aria-label="Previous chapter"
                  title={
                    prevChrono
                      ? `Previous chronologically: ${BOOKS[prevChrono.bookIndex].abbr} ${prevChrono.chapter}`
                      : "Previous chapter"
                  }
                  onClick={() => stepChapter(-1)}
                >
                  <ChevronLeft className="size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={nextDisabled}
                  className="inline-flex size-10 items-center justify-center rounded-md border border-border text-fg hover:bg-inset disabled:opacity-40"
                  aria-label="Next chapter"
                  title={
                    nextChrono
                      ? `Next chronologically: ${BOOKS[nextChrono.bookIndex].abbr} ${nextChrono.chapter}`
                      : "Next chapter"
                  }
                  onClick={() => stepChapter(1)}
                >
                  <ChevronRight className="size-4" aria-hidden="true" />
                </button>
                <div
                  role="radiogroup"
                  aria-label="Reading order"
                  data-reading-order-toggle="true"
                  className="inline-flex rounded-md border border-border bg-inset p-1"
                >
                  <button
                    type="button"
                    role="radio"
                    {...getReadingOrderProps("canonical", 0)}
                    aria-checked={!isChronological}
                    data-reading-order="canonical"
                    onClick={() => setReadingOrder("canonical")}
                    className={`min-h-9 rounded px-3 text-xs font-medium transition-colors ${
                      !isChronological ? "bg-fg text-fg-inverse" : "text-fg-soft hover:text-fg"
                    }`}
                  >
                    Canonical
                  </button>
                  <button
                    type="button"
                    role="radio"
                    {...getReadingOrderProps("chronological", 1)}
                    aria-checked={isChronological}
                    data-reading-order="chronological"
                    onClick={() => {
                      setReadingOrder("chronological");
                      openPassage(bookIndex, chapter, verse, {
                        pan: true,
                        fallbackYear: chronoStep.year,
                      });
                    }}
                    className={`min-h-9 rounded px-3 text-xs font-medium transition-colors ${
                      isChronological ? "bg-fg text-fg-inverse" : "text-fg-soft hover:text-fg"
                    }`}
                  >
                    Chronological
                  </button>
                </div>
                <button
                  type="button"
                  data-reading-plans-toggle="true"
                  aria-haspopup="dialog"
                  aria-expanded={plansModalOpen}
                  onClick={() => setPlansModalOpen(true)}
                  className={`inline-flex min-h-10 items-center gap-2 rounded-md border px-3 text-xs font-medium transition-colors ${
                    activePlan
                      ? "border-accent bg-highlight text-accent"
                      : "border-border bg-inset text-fg hover:bg-subtle/70"
                  }`}
                >
                  <Bookmark className="size-4" aria-hidden="true" />
                  <span>{activePlan ? "Active Plan" : "Study Plans"}</span>
                </button>
                <ReaderTypographyPopover onOpenChange={setTypographyOpen} />
                <button
                  type="button"
                  data-bible-share="true"
                  onClick={async () => {
                    const url = buildPassageShareUrl(
                      getCurrentBaseUrl(),
                      bookIndex,
                      chapter,
                      anchorVerse ?? null,
                      translation,
                    );
                    const ok = await copyShareUrl(url);
                    if (ok) {
                      setLinkCopied(true);
                      window.setTimeout(() => setLinkCopied(false), 1800);
                    }
                  }}
                  aria-label={linkCopied ? "Passage link copied" : "Copy link to this passage"}
                  title={linkCopied ? "Link copied!" : "Copy shareable link to this passage"}
                  className="inline-flex min-h-10 min-w-10 items-center justify-center gap-1 rounded-md border border-border bg-inset px-3 text-xs font-medium text-fg hover:bg-subtle/70"
                >
                  {linkCopied ? (
                    <Check className="size-4 text-accent" aria-hidden="true" />
                  ) : (
                    <Link2 className="size-4" aria-hidden="true" />
                  )}
                  <span className="hidden medium:inline" aria-live="polite">
                    {linkCopied ? "Copied" : "Share"}
                  </span>
                </button>
                {!showQuranSplit && !hideQuranSplit ? (
                  <select
                    aria-label="Parallel Bible translation"
                    data-parallel-bible-select="true"
                    value={compareBibleTranslation ?? ""}
                    onChange={(event) => {
                      const value = event.target.value;
                      setCompareBibleTranslation(value ? (value as TranslationId) : null);
                    }}
                    className="min-h-10 rounded-md border border-border bg-inset px-3 text-xs font-medium text-fg"
                  >
                    <option value="">2nd Bible: Off</option>
                    {bibleCatalog
                      .filter((item) => item.id !== translation)
                      .map((item) => (
                        <option key={item.id} value={item.id}>
                          2nd: {item.source === "local" ? `${item.label} (Local)` : item.label}
                        </option>
                      ))}
                  </select>
                ) : null}
                {!showQuranSplit ? (
                  <button
                    type="button"
                    className="ml-auto inline-flex min-h-10 items-center gap-2 rounded-md border border-border bg-inset px-3 text-xs font-medium text-accent hover:bg-subtle/70"
                    onClick={() => (onOpenQuran ? onOpenQuran() : setQuranOpen(true))}
                    title="Open parallel Quran translation side-by-side"
                  >
                    <Columns2 className="size-4" aria-hidden="true" />
                    <span>
                      {selectedParallel
                        ? `Compare · ${selectedParallel.quranicName.replace(/\s*\([^)]*\)/g, "")}`
                        : "Compare Quran"}
                    </span>
                  </button>
                ) : null}
              </div>

              {activePlan && activePlanEntry ? (
                <div
                  data-reading-plan-bar="true"
                  className="mt-2 rounded-lg border border-accent/50 bg-highlight/25 px-3 py-2 text-xs text-fg"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-fg">
                        <span className="text-accent">{activePlan.title}</span> · Reading{" "}
                        {activePlanEntry.day} of {activePlan.entries.length} ·{" "}
                        <span className="font-serif font-semibold">{activePlanEntry.title}</span>{" "}
                        <span className="text-fg-muted tabular-nums">
                          ({formatYear(activePlanEntry.year)})
                        </span>
                      </p>
                      <p className="mt-1 text-xs leading-4 text-fg-soft">{activePlanEntry.focus}</p>
                      <p className="mt-1 text-xs leading-snug text-fg">
                        <span className="font-semibold text-accent">Reflect: </span>
                        {activePlanEntry.reflectionPrompt}
                      </p>
                    </div>
                    <div className="flex max-w-full shrink-0 flex-wrap items-center gap-2">
                      <label className="sr-only" htmlFor="reading-plan-day-jump">
                        Jump to reading plan day
                      </label>
                      <select
                        id="reading-plan-day-jump"
                        data-reading-plan-day-select="true"
                        value={activePlanEntry.day}
                        onChange={(event) => goToReadingPlanDay(Number(event.target.value))}
                        className="min-h-9 max-w-44 rounded-md border border-border bg-surface px-2 text-xs text-fg"
                      >
                        {activePlan.entries.map((entry) => (
                          <option key={`${activePlan.id}-${entry.day}`} value={entry.day}>
                            Day {entry.day}: {formatRefLabel(entry.ref)} — {entry.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {!onPlanChapter ? (
                      <button
                        type="button"
                        onClick={() => goToReadingPlanDay(activePlanEntry.day)}
                        className="inline-flex min-h-9 items-center rounded-md bg-accent-solid px-3 text-xs font-semibold text-on-accent hover:opacity-95"
                      >
                        Resume Reading {activePlanEntry.day}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      data-reading-plan-complete="true"
                      aria-pressed={planDayDone}
                      onClick={() =>
                        toggleReadingPlanDayComplete(activePlan.id, activePlanEntry.day)
                      }
                      className={`inline-flex min-h-9 items-center gap-1 rounded-md border px-3 text-xs font-medium transition-colors ${
                        planDayDone
                          ? "border-accent bg-accent-solid text-on-accent"
                          : "border-border bg-surface text-fg hover:bg-inset"
                      }`}
                    >
                      <Check className="size-3" aria-hidden="true" />
                      <span>{planDayDone ? "Done" : "Mark done"}</span>
                    </button>
                    <button
                      type="button"
                      data-reading-plan-note="true"
                      onClick={() => {
                        const study = useStudyStore.getState();
                        study.openNewNoteEditor(buildReadingPlanNote(activePlan, activePlanEntry));
                        if (!narrow) study.openStudyDrawer();
                      }}
                      className="inline-flex min-h-9 items-center gap-1 rounded-md border border-accent/40 bg-highlight/40 px-3 text-xs font-medium text-accent hover:bg-highlight/70"
                    >
                      <StickyNote className="size-3" aria-hidden="true" />
                      <span>Study Note</span>
                    </button>
                    <button
                      type="button"
                      aria-label="Copy link to this reading plan day"
                      onClick={async () => {
                        const url = buildReadingPlanShareUrl(
                          getCurrentBaseUrl(),
                          activePlan.id,
                          activePlanEntry.day,
                        );
                        const ok = await copyShareUrl(url);
                        if (ok) {
                          setPlanLinkCopied(true);
                          window.setTimeout(() => setPlanLinkCopied(false), 1800);
                        }
                      }}
                      className="inline-flex min-h-9 items-center gap-1 rounded-md border border-border bg-surface px-3 text-xs font-medium text-fg-soft hover:bg-inset hover:text-fg"
                    >
                      {planLinkCopied ? (
                        <Check className="size-3 text-accent" aria-hidden="true" />
                      ) : (
                        <Link2 className="size-3" aria-hidden="true" />
                      )}
                      <span aria-live="polite">{planLinkCopied ? "Copied" : "Share"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPlansModalOpen(true)}
                      className="inline-flex min-h-9 items-center rounded-md border border-border bg-surface px-3 text-xs font-medium text-fg-soft hover:bg-inset hover:text-fg"
                    >
                      Change
                    </button>
                    <button
                      type="button"
                      onClick={() => exitReadingPlan()}
                      className="ml-auto inline-flex min-h-9 items-center gap-1 rounded-md border border-border bg-surface px-3 text-xs font-medium text-fg-soft hover:bg-inset hover:text-fg"
                    >
                      <X className="size-3" aria-hidden="true" />
                      <span>Exit</span>
                    </button>
                  </div>
                  <div
                    role="progressbar"
                    aria-label={`${activePlan.title} progress`}
                    aria-valuenow={planDoneCount}
                    aria-valuemin={0}
                    aria-valuemax={activePlan.entries.length}
                    className="mt-2 h-2 w-full overflow-hidden rounded-full bg-border/60"
                  >
                    <div
                      className="h-full rounded-full bg-accent transition-[width] duration-200"
                      style={{
                        width: `${Math.max(
                          planDoneCount > 0 ? 3 : 0,
                          (planDoneCount / activePlan.entries.length) * 100,
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              ) : isChronological ? (
                <div
                  data-chronological-bar="true"
                  className="mt-2 rounded-lg border border-border bg-inset/75 px-3 py-2 text-xs text-fg"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium text-fg tabular-nums">
                        Step {chronoStep.step.toLocaleString()} of {TOTAL_CHAPTERS.toLocaleString()}{" "}
                        · <span className="text-accent">{chronoStep.eraLabel}</span> ·{" "}
                        <span className="text-fg-muted">{formatYear(chronoStep.year)}</span>
                      </p>
                      {chronoStep.note ? (
                        <p className="mt-1 text-xs leading-4 text-fg-muted">{chronoStep.note}</p>
                      ) : null}
                    </div>
                    <div className="flex max-w-full items-center gap-2">
                      <label className="sr-only" htmlFor="chronological-era-jump">
                        Jump to chronological reading era
                      </label>
                      <select
                        id="chronological-era-jump"
                        data-chronological-era-select="true"
                        value={chronoStep.eraId}
                        onChange={(event) => {
                          const first = firstStepInEra(event.target.value);
                          if (!first) return;
                          openPassage(first.bookIndex, first.chapter, null, {
                            pan: true,
                            fallbackYear: first.year,
                          });
                        }}
                        className="min-h-9 max-w-full rounded-md border border-border bg-surface px-2 text-xs text-fg"
                      >
                        {CHRONOLOGICAL_ERAS.map((era) => (
                          <option key={era.id} value={era.id}>
                            {era.label} ({era.span})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div
                    role="progressbar"
                    aria-label="Chronological reading progress"
                    aria-valuenow={chronoStep.step}
                    aria-valuemin={1}
                    aria-valuemax={TOTAL_CHAPTERS}
                    className="mt-2 h-2 w-full overflow-hidden rounded-full bg-border/60"
                  >
                    <div
                      className="h-full rounded-full bg-accent transition-[width] duration-200"
                      style={{ width: `${Math.max(1, (chronoStep.step / TOTAL_CHAPTERS) * 100)}%` }}
                    />
                  </div>
                </div>
              ) : null}

              <div
                role="region"
                aria-label="On the map"
                className="mt-3 flex items-center gap-2 overflow-x-auto pb-1"
              >
                <button
                  type="button"
                  data-bible-view-timeline="true"
                  onClick={() => handleViewOnTimeline(hasSelection ? (anchorVerse ?? null) : null)}
                  title={
                    chartSurface === "atlas"
                      ? `Jump to ${timelineTarget.label} on the map`
                      : `Jump to ${timelineTarget.label} on the timeline`
                  }
                  className="inline-flex min-h-9 shrink-0 items-center gap-2 rounded-full border border-accent/40 bg-highlight/40 px-3 text-xs font-medium text-accent hover:bg-highlight/70"
                >
                  <Compass className="size-4" aria-hidden="true" />
                  <span>{chartSurface === "atlas" ? "View on Map" : "View on Timeline"}</span>
                </button>
                {chips.length === 0 ? (
                  <p className="text-xs text-fg-muted">
                    Nothing on the chart is tied to this chapter yet.
                  </p>
                ) : (
                  chips.map((record) => (
                    <button
                      key={record.id}
                      type="button"
                      className="min-h-9 shrink-0 rounded-full border border-border bg-inset px-3 text-xs text-fg hover:bg-subtle/70"
                      onClick={() =>
                        onSelectRecord
                          ? onSelectRecord(record.id)
                          : selectRecord(record.id, { keepBible: true })
                      }
                    >
                      {record.name}
                    </button>
                  ))
                )}
              </div>

              <form
                className="relative mt-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (hits[0]) {
                    openPassage(hits[0].bookIndex, hits[0].chapter, hits[0].verse, { pan: true });
                  }
                }}
              >
                <label className="sr-only" htmlFor="bible-search">
                  Search this translation
                </label>
                <Search
                  className="pointer-events-none absolute top-3 left-3 size-4 text-fg-muted"
                  aria-hidden="true"
                />
                <input
                  id="bible-search"
                  value={query}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => setSearchFocused(false)}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={`Search the ${translation}`}
                  className="min-h-10 w-full rounded-md border border-border bg-inset py-2 pr-10 pl-9 text-base text-fg placeholder:text-fg-muted desk:text-sm"
                />
                {query ? (
                  <button
                    type="button"
                    className="absolute top-0 right-0 inline-flex size-10 items-center justify-center text-fg-muted hover:text-fg"
                    aria-label="Clear Bible search"
                    onClick={() => setQuery("")}
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                ) : null}
                {query.trim().length >= 3 ? (
                  <div
                    role="region"
                    aria-label="Bible search results"
                    className="absolute inset-x-0 top-full z-30 mt-1 max-h-40 overflow-y-auto rounded-md border border-border bg-surface shadow-[var(--shadow-popover)]"
                  >
                    {hits.length === 0 ? (
                      <p className="px-3 py-2 text-sm text-fg-muted">
                        No verses contain that wording in the {translation}.
                      </p>
                    ) : (
                      <ul>
                        {hits.map((hit) => (
                          <li key={`${hit.bookIndex}-${hit.chapter}-${hit.verse}`}>
                            <button
                              type="button"
                              className="block min-h-11 w-full px-3 py-2 text-left text-sm hover:bg-highlight"
                              onClick={() =>
                                openPassage(hit.bookIndex, hit.chapter, hit.verse, { pan: true })
                              }
                            >
                              <span className="font-semibold">
                                {BOOKS[hit.bookIndex].abbr} {hit.chapter}:{hit.verse}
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
                ) : null}
              </form>
            </header>
          ) : null}
          <div
            ref={scroller}
            onClick={(event) => {
              if (!compactMobile || dockOpen) return;
              const target = event.target as HTMLElement | null;
              if (target?.closest('button, a, input, select, textarea, [role="button"]')) return;
              toggleHeader();
            }}
            onTouchStart={(event) => {
              if (!compactMobile || dockOpen || bibleSelection.active || event.touches.length !== 1) return;
              const t = event.touches[0];
              if (t.clientX < 24 || t.clientX > window.innerWidth - 24) return;
              swipeStartRef.current = { x: t.clientX, y: t.clientY, at: Date.now() };
            }}
            onTouchCancel={() => {
              swipeStartRef.current = null;
            }}
            onTouchEnd={(event) => {
              if (!compactMobile || !swipeStartRef.current || event.changedTouches.length !== 1) {
                swipeStartRef.current = null;
                return;
              }
              const start = swipeStartRef.current;
              swipeStartRef.current = null;
              if (Date.now() - start.at > 600) return;
              const t = event.changedTouches[0];
              const dx = t.clientX - start.x;
              const dy = t.clientY - start.y;
              if (Math.abs(dx) > 72 && Math.abs(dx) > Math.abs(dy) * 1.8) {
                if (dx < 0 && !nextDisabled) {
                  stepChapter(1);
                  const st = useStream.getState();
                  setSwipeAnnouncement(`Opened ${BOOKS[st.bookIndex].name} ${st.chapter}`);
                } else if (dx > 0 && !prevDisabled) {
                  stepChapter(-1);
                  const st = useStream.getState();
                  setSwipeAnnouncement(`Opened ${BOOKS[st.bookIndex].name} ${st.chapter}`);
                }
              }
            }}
            className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 medium:px-8"
            style={{
              paddingTop: (compactMobile ? topInset : headerHeight) + 16,
              paddingBottom: compactMobile && !(dockOpen && hasSelection) ? 92 : 24,
              scrollPaddingTop: (compactMobile ? topInset : headerHeight) + 16,
            }}
          >
            <span className="sr-only" aria-live="polite">
              {swipeAnnouncement}
            </span>
            {error ? (
              <div className="mx-auto max-w-[68ch]">
                <p role="alert" className="text-sm text-fg">
                  {error}
                </p>
                <button
                  type="button"
                  className="mt-3 inline-flex min-h-11 items-center rounded-md bg-accent-solid px-4 py-2 text-sm font-semibold text-on-accent active:opacity-80"
                  onClick={() => {
                    dropBible(translation);
                    setError(null);
                    setBible(null);
                    loadBible(translation)
                      .then(setBible)
                      .catch((reason: unknown) => {
                        setError(
                          reason instanceof Error
                            ? reason.message
                            : "The translation did not open.",
                        );
                      });
                  }}
                >
                  Try again
                </button>
              </div>
            ) : !verses ? (
              <div role="status" className="mx-auto max-w-[68ch] space-y-3">
                <p className="text-sm text-fg-soft">
                  Opening {meta?.label ?? translation}…
                </p>
                <div aria-hidden="true" className="space-y-3 pt-1">
                  <div className="h-6 w-2/3 animate-pulse rounded bg-inset" />
                  <div className="h-4 w-full animate-pulse rounded bg-inset" />
                  <div className="h-4 w-11/12 animate-pulse rounded bg-inset" />
                  <div className="h-4 w-4/5 animate-pulse rounded bg-inset" />
                  <div className="h-4 w-full animate-pulse rounded bg-inset" />
                  <div className="h-4 w-3/4 animate-pulse rounded bg-inset" />
                </div>
              </div>
            ) : (
              <article className="mx-auto max-w-[68ch]">
                {compactMobile ? (
                  <div data-mobile-chapter-intro="true" className="mb-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-serif text-xl leading-tight font-semibold text-fg">
                            {book.name} {chapter}
                          </h2>
                          <span className="rounded-full border border-border bg-inset px-2 py-1 text-xs font-medium text-fg-muted">
                            {translation}
                          </span>
                        </div>
                        {activePlan && activePlanEntry ? (
                          <p className="mt-1 text-xs leading-4 font-medium text-accent">
                            {activePlan.title} · Day {activePlanEntry.day} of{" "}
                            {activePlan.entries.length}
                          </p>
                        ) : isChronological ? (
                          <p className="mt-1 text-xs leading-4 font-medium text-accent">
                            {chronoStep.eraLabel} · {formatYear(chronoStep.year)}
                          </p>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        data-bible-view-timeline="true"
                        onClick={() =>
                          handleViewOnTimeline(hasSelection ? (anchorVerse ?? null) : null)
                        }
                        title={
                          chartSurface === "atlas"
                            ? `View ${timelineTarget.label} on the map`
                            : `View ${timelineTarget.label} on the timeline`
                        }
                        className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full border border-accent/40 bg-highlight/40 px-3 text-xs font-medium text-accent hover:bg-highlight/70 active:bg-highlight"
                      >
                        <Compass className="size-4" aria-hidden="true" />
                        <span>{chartSurface === "atlas" ? "Map" : "Timeline"}</span>
                      </button>
                    </div>
                    {activePlan && activePlanEntry ? (
                      <div
                        data-mobile-reading-plan-bar="true"
                        className="mt-3 rounded-xl border border-accent/40 bg-highlight/20 p-3 text-xs text-fg"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="min-w-0 flex-1 truncate font-serif text-sm leading-snug font-semibold text-fg">
                            {activePlanEntry.title}
                          </p>
                          <button
                            type="button"
                            aria-expanded={mobilePlanExpanded}
                            onClick={() => setMobilePlanExpanded((prev) => !prev)}
                            className="inline-flex min-h-11 shrink-0 items-center rounded-md border border-border bg-surface px-3 text-xs font-medium text-accent active:bg-inset"
                          >
                            {mobilePlanExpanded ? "Hide" : "Plan"}
                          </button>
                        </div>
                        {mobilePlanExpanded ? (
                          <>
                            <p className="mt-2 text-xs leading-4 text-fg-soft">
                              {activePlanEntry.focus}
                            </p>
                            <p className="mt-1 text-xs leading-snug text-fg">
                              <span className="font-semibold text-accent">Reflect: </span>
                              {activePlanEntry.reflectionPrompt}
                            </p>
                            <div className="mt-3 flex flex-wrap items-center gap-2">
                              {!onPlanChapter ? (
                                <button
                                  type="button"
                                  onClick={() => goToReadingPlanDay(activePlanEntry.day)}
                                  className="inline-flex min-h-11 items-center rounded-md bg-accent-solid px-3 text-xs font-semibold text-on-accent active:opacity-80"
                                >
                                  Resume Day {activePlanEntry.day}
                                </button>
                              ) : null}
                              <button
                                type="button"
                                data-mobile-plan-complete="true"
                                aria-pressed={planDayDone}
                                onClick={() =>
                                  toggleReadingPlanDayComplete(activePlan.id, activePlanEntry.day)
                                }
                                className={`inline-flex min-h-11 items-center gap-1 rounded-md border px-3 text-xs font-medium active:opacity-80 ${
                                  planDayDone
                                    ? "border-accent bg-accent-solid text-on-accent"
                                    : "border-border bg-surface text-fg"
                                }`}
                              >
                                <Check className="size-4" aria-hidden="true" />
                                <span>{planDayDone ? "Done" : "Mark done"}</span>
                              </button>
                              <button
                                type="button"
                                data-mobile-plan-note="true"
                                onClick={() => {
                                  const study = useStudyStore.getState();
                                  study.openNewNoteEditor(
                                    buildReadingPlanNote(activePlan, activePlanEntry),
                                  );
                                }}
                                className="inline-flex min-h-11 items-center gap-1 rounded-md border border-accent/40 bg-highlight/40 px-3 text-xs font-medium text-accent active:bg-highlight"
                              >
                                <StickyNote className="size-4" aria-hidden="true" />
                                <span>Note</span>
                              </button>
                              <button
                                type="button"
                                disabled={activePlanEntry.day <= 1}
                                aria-label="Previous plan reading"
                                onClick={() => stepReadingPlan(-1)}
                                className="inline-flex size-11 items-center justify-center rounded-md border border-border bg-surface text-fg active:bg-inset disabled:opacity-35"
                              >
                                <ChevronLeft className="size-4" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                disabled={activePlanEntry.day >= activePlan.entries.length}
                                aria-label="Next plan reading"
                                onClick={() => stepReadingPlan(1)}
                                className="inline-flex size-11 items-center justify-center rounded-md border border-border bg-surface text-fg active:bg-inset disabled:opacity-35"
                              >
                                <ChevronRight className="size-4" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setPlansModalOpen(true)}
                                className="inline-flex min-h-11 items-center rounded-md border border-border bg-surface px-3 text-xs font-medium text-fg-soft active:bg-inset"
                              >
                                Plans
                              </button>
                              <button
                                type="button"
                                onClick={() => exitReadingPlan()}
                                className="inline-flex min-h-11 items-center rounded-md border border-border bg-surface px-3 text-xs font-medium text-fg-soft active:bg-inset"
                              >
                                Exit
                              </button>
                            </div>
                          </>
                        ) : null}
                        <div
                          role="progressbar"
                          aria-label={`${activePlan.title} progress`}
                          aria-valuenow={planDoneCount}
                          aria-valuemin={0}
                          aria-valuemax={activePlan.entries.length}
                          className="mt-2 h-2 w-full overflow-hidden rounded-full bg-border/60"
                        >
                          <div
                            className="h-full rounded-full bg-accent transition-[width] duration-200"
                            style={{
                              width: `${Math.max(
                                planDoneCount > 0 ? 3 : 0,
                                (planDoneCount / activePlan.entries.length) * 100,
                              )}%`,
                            }}
                          />
                        </div>
                      </div>
                    ) : isChronological ? (
                      <div
                        role="progressbar"
                        aria-label="Chronological reading progress"
                        aria-valuenow={chronoStep.step}
                        aria-valuemin={1}
                        aria-valuemax={TOTAL_CHAPTERS}
                        className="mt-2 h-2 w-full overflow-hidden rounded-full bg-border/60"
                      >
                        <div
                          className="h-full rounded-full bg-accent transition-[width] duration-200"
                          style={{
                            width: `${Math.max(1, (chronoStep.step / TOTAL_CHAPTERS) * 100)}%`,
                          }}
                        />
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {readerPrefs.layout === "paragraph" ? (
                  <p
                    data-reader-layout="paragraph"
                    className={`${typo.fontClass} ${typo.sizeClass} ${typo.leadingClass} text-fg`}
                  >
                    {compactMobile ? (
                      <span
                        aria-hidden="true"
                        className="float-left mt-1 mr-3 font-serif text-5xl leading-none font-normal text-fg-muted select-none tabular-nums"
                      >
                        {chapter}
                      </span>
                    ) : null}
                    {verses.map((text, index) => {
                      const number = index + 1;
                      const active = selectedSet.has(number);
                      const marked = highlightVerses.includes(number);
                      const studyKey = bibleVerseKey(bookIndex, chapter, number);
                      const hl = highlights[studyKey];
                      const isBookmarked = Boolean(bookmarks[studyKey]);
                      const hasNote = Boolean(notes[studyKey]);
                      const pressHandlers = getPressHandlers(number);
                      const selectVerse = (shiftKey: boolean, toggleKey: boolean) => {
                        if (
                          compactMobile &&
                          dockOpen &&
                          active &&
                          !isMultiSelect &&
                          !bibleSelection.active &&
                          !shiftKey &&
                          !toggleKey
                        ) {
                          clearBibleSelection();
                          setDockOpen(false);
                          return;
                        }
                        selectBibleVerse(number, { shiftKey, toggleKey, pan: true });
                        setDockOpen(true);
                      };
                      const hideFirstNumber = compactMobile && number === 1;
                      return (
                        <span
                          key={number}
                          role="button"
                          tabIndex={0}
                          aria-pressed={active}
                          id={`verse-${bookIndex}-${chapter}-${number}`}
                          data-verse-selected={active ? "true" : undefined}
                          data-verse-highlight={hl?.color}
                          style={
                            hl
                              ? {
                                  backgroundColor: `var(--hl-${hl.color}-bg)`,
                                  boxShadow: `inset 0 -2px 0 var(--hl-${hl.color}-border)`,
                                }
                              : undefined
                          }
                          className={`verse-touch-target mr-1 inline box-decoration-clone cursor-pointer rounded px-1 py-1 text-left transition-colors ${
                            active
                              ? hl
                                ? "underline decoration-accent decoration-2 underline-offset-4"
                                : "bg-highlight underline decoration-accent/70 decoration-1 underline-offset-4"
                              : marked && !hl
                                ? "bg-inset"
                                : !hl
                                  ? "hover:bg-inset/50"
                                  : ""
                          }`}
                          {...pressHandlers}
                          onClick={(event) => {
                            if (consumeSuppressedClick()) return;
                            selectVerse(event.shiftKey, event.metaKey || event.ctrlKey);
                          }}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              selectVerse(event.shiftKey, event.metaKey || event.ctrlKey);
                            }
                          }}
                        >
                          {!hideFirstNumber || isBookmarked || hasNote ? (
                            <sup className="mr-1 font-sans text-xs text-accent tabular-nums">
                              {hideFirstNumber ? null : number}
                              {isBookmarked ? (
                                <Bookmark
                                  role="img"
                                  className="ml-1 inline size-3 fill-current text-accent"
                                  aria-label="Bookmarked"
                                />
                              ) : null}
                              {hasNote ? (
                                <StickyNote
                                  role="img"
                                  className="ml-1 inline size-3 text-accent"
                                  aria-label="Has note"
                                />
                              ) : null}
                            </sup>
                          ) : null}
                          {text ?? (
                            <span className="text-sm text-fg-muted italic">
                              [Verse omitted in {translation}]
                            </span>
                          )}
                        </span>
                      );
                    })}
                  </p>
                ) : (
                  <ol data-reader-layout="verses" className={typo.listSpacingClass}>
                    {verses.map((text, index) => {
                      const number = index + 1;
                      const active = selectedSet.has(number);
                      const marked = highlightVerses.includes(number);
                      const studyKey = bibleVerseKey(bookIndex, chapter, number);
                      const hl = highlights[studyKey];
                      const isBookmarked = Boolean(bookmarks[studyKey]);
                      const hasNote = Boolean(notes[studyKey]);
                      const pressHandlers = getPressHandlers(number);
                      return (
                        <li key={number}>
                          <button
                            type="button"
                            aria-pressed={active}
                            id={`verse-${bookIndex}-${chapter}-${number}`}
                            data-verse-selected={active ? "true" : undefined}
                            data-verse-highlight={hl?.color}
                            style={
                              hl
                                ? {
                                    backgroundColor: `var(--hl-${hl.color}-bg)`,
                                    borderLeft: `3px solid var(--hl-${hl.color}-border)`,
                                  }
                                : undefined
                            }
                            className={`verse-touch-target flex min-h-11 w-full items-start justify-between gap-2 rounded-md px-2 py-2 text-left transition-colors active:bg-highlight/70 ${typo.fontClass} ${typo.sizeClass} ${typo.leadingClass} ${
                              active
                                ? hl
                                  ? "ring-2 ring-accent"
                                  : "bg-highlight"
                                : marked && !hl
                                  ? "bg-inset"
                                  : !hl
                                    ? "hover:bg-inset/50"
                                    : ""
                            }`}
                            {...pressHandlers}
                            onClick={(event) => {
                              if (consumeSuppressedClick()) return;
                              const shiftKey = event.shiftKey;
                              const toggleKey = event.metaKey || event.ctrlKey;
                              if (
                                compactMobile &&
                                dockOpen &&
                                active &&
                                !isMultiSelect &&
                                !bibleSelection.active &&
                                !shiftKey &&
                                !toggleKey
                              ) {
                                clearBibleSelection();
                                setDockOpen(false);
                                return;
                              }
                              selectBibleVerse(number, {
                                shiftKey,
                                toggleKey,
                                pan: true,
                              });
                              setDockOpen(true);
                            }}
                          >
                            <span className="min-w-0 flex-1">
                              <sup className="mr-1 font-sans text-xs text-accent tabular-nums">
                                {number}
                              </sup>
                              {text ?? (
                                <span className="text-sm text-fg-muted italic">
                                  This verse is not in the {translation}. Some editions, including
                                  the KJV, print a verse here.
                                </span>
                              )}
                            </span>
                            {isBookmarked || hasNote ? (
                              <span className="mt-2 flex shrink-0 items-center gap-1 text-fg-muted">
                                {isBookmarked ? (
                                  <Bookmark
                                    role="img"
                                    className="size-3 fill-current text-accent"
                                    aria-label="Bookmarked"
                                  />
                                ) : null}
                                {hasNote ? (
                                  <StickyNote
                                    role="img"
                                    className="size-3 text-accent"
                                    aria-label="Has note"
                                  />
                                ) : null}
                              </span>
                            ) : null}
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                )}
                <footer className="mt-8 border-t border-border pt-3 text-xs leading-relaxed text-fg-muted">
                  {meta?.note} The chronology beside this text is the Ussher / Hebrew-text
                  tradition, not the only way these events have been dated.
                </footer>
                {compactMobile ? (
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={prevDisabled}
                      onClick={() => stepChapter(-1)}
                      className="inline-flex min-h-11 items-center justify-center gap-1 rounded-xl border border-border bg-inset px-3 text-xs font-semibold text-fg hover:bg-subtle/70 active:bg-subtle disabled:opacity-35"
                    >
                      <ChevronLeft className="size-4" aria-hidden="true" />
                      <span>Previous</span>
                    </button>
                    <button
                      type="button"
                      disabled={nextDisabled}
                      onClick={() => stepChapter(1)}
                      className="inline-flex min-h-11 items-center justify-center gap-1 rounded-xl border border-border bg-inset px-3 text-xs font-semibold text-fg hover:bg-subtle/70 active:bg-subtle disabled:opacity-35"
                    >
                      <span>Next</span>
                      <ChevronRight className="size-4" aria-hidden="true" />
                    </button>
                  </div>
                ) : null}
              </article>
            )}
          </div>

          {dockOpen && hasSelection && anchorVerse != null ? (
            <div
              className={
                compactMobile
                  ? "z-[35] shrink-0 bg-chrome medium:pb-[env(safe-area-inset-bottom)]"
                  : "z-20 shrink-0"
              }
            >
              <PassageStudyDock
                studyKey={bibleVerseKey(bookIndex, chapter, anchorVerse)}
                studyKeys={selectedVerses.map((v) => bibleVerseKey(bookIndex, chapter, v))}
                label={isMultiSelect ? rangeLabel : `${book.abbr} ${chapter}:${anchorVerse}`}
                anchorLabel={`${book.name} ${chapter}:${anchorVerse}`}
                unitLabel="verse"
                rangeMode={bibleSelection.active}
                onToggleRangeMode={toggleBibleRangeMode}
                getCopyText={() =>
                  formatBiblePassageCopy({
                    bookName: book.name,
                    chapter,
                    verses: selectedVerses,
                    verseTexts: selectedVerses.map((v) => verses?.[v - 1] ?? null),
                    translation,
                  })
                }
                onViewOnTimeline={() => handleViewOnTimeline(anchorVerse ?? null)}
                timelineTitle={
                  chartSurface === "atlas"
                    ? `View ${timelineTarget.label} on the map`
                    : `View ${timelineTarget.label} on the timeline`
                }
                onAsk={() => {
                  const passageLabel = isMultiSelect
                    ? rangeLabel
                    : `${book.name} ${chapter}:${anchorVerse}`;
                  useAskWindow
                    .getState()
                    .requestAskPrompt(buildAskPassagePrompt(passageLabel, "verse"));
                }}
                askLabel={askLabel}
                askTitle={`${askLabel} about ${
                  isMultiSelect ? rangeLabel : `${book.name} ${chapter}:${anchorVerse}`
                }`}
                onCompare={() => setCompareModalVerses([...selectedVerses])}
                compareLabel={`Compare ${bibleCatalog.length}`}
                compareTitle={
                  isMultiSelect
                    ? `Compare passage across all ${bibleCatalog.length} Bible translations`
                    : `Compare all ${bibleCatalog.length} Bible translations`
                }
                onClose={() => {
                  setDockOpen(false);
                  exitBibleRangeMode();
                }}
                onClear={() => {
                  clearBibleSelection();
                  setDockOpen(false);
                }}
              />
            </div>
          ) : null}

          {picker ? (
            <ModalShell
              size="md"
              height="tall"
              title={picker === "book" ? "Books" : `${book.name} chapters`}
              titleId="bible-picker-title"
              closeLabel="Close picker"
              onClose={() => setPicker(null)}
            >
              {picker === "book" ? (
                <div className="grid gap-4 medium:grid-cols-2">
                  {(["OT", "NT"] as const).map((testament) => (
                    <div key={testament}>
                      <h3 className="mb-2 text-xs font-semibold tracking-wider text-fg-muted uppercase">
                        {testament === "OT" ? "Old Testament" : "New Testament"}
                      </h3>
                      <ul className="space-y-1">
                        {BOOKS.map((item, index) =>
                          item.testament === testament ? (
                            <li key={item.id}>
                              <button
                                type="button"
                                aria-current={index === bookIndex ? "true" : undefined}
                                className={`min-h-11 w-full rounded-md px-3 py-2 text-left text-sm active:bg-inset ${
                                  index === bookIndex
                                    ? "bg-highlight font-semibold"
                                    : "hover:bg-inset"
                                }`}
                                onClick={() => {
                                  openPassage(index, 1, null, { pan: true });
                                  setPicker(null);
                                }}
                              >
                                {item.name}
                              </button>
                            </li>
                          ) : null,
                        )}
                      </ul>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-5 gap-2 medium:grid-cols-8">
                  {Array.from({ length: book.chapters }, (_, index) => index + 1).map((number) => (
                    <button
                      key={number}
                      type="button"
                      aria-current={number === chapter ? "true" : undefined}
                      className={`min-h-11 rounded-md border border-border text-sm font-medium tabular-nums active:opacity-80 ${
                        number === chapter ? "bg-highlight font-semibold" : "bg-inset hover:bg-subtle/70"
                      }`}
                      onClick={() => {
                        openPassage(bookIndex, number, null, { pan: true });
                        setPicker(null);
                      }}
                    >
                      {number}
                    </button>
                  ))}
                </div>
              )}
            </ModalShell>
          ) : null}
        </div>

        {showQuranSplit ? (
          <div className={secondaryColumnClass}>
            <QuranReader onViewOnTimeline={onViewOnTimeline} />
          </div>
        ) : showParallelBible && compareBibleTranslation ? (
          <div className={secondaryColumnClass}>
            <ParallelBibleColumn
              secondaryId={compareBibleTranslation}
              primaryId={translation}
              bookIndex={bookIndex}
              chapter={chapter}
              verse={verse}
              selectedVerses={selectedVerses}
              highlightVerses={highlightVerses}
              onSwap={() => {
                const prevPrimary = translation;
                const prevSecondary = compareBibleTranslation;
                setTranslation(prevSecondary);
                setCompareBibleTranslation(prevPrimary);
              }}
              onChangeTranslation={(id) => setCompareBibleTranslation(id)}
              onSelectVerse={(number, opts) => {
                selectBibleVerse(number, { ...opts, pan: true });
                setDockOpen(true);
              }}
              onLongPressVerse={(number) => {
                startBibleRangeSelection(number);
                setDockOpen(true);
              }}
              onClose={() => setCompareBibleTranslation(null)}
            />
          </div>
        ) : null}
      </div>

      {compareModalVerses != null && compareModalVerses.length > 0 ? (
        <VerseCompareModal
          bookIndex={bookIndex}
          chapter={chapter}
          verse={compareModalVerses[0]}
          verses={compareModalVerses}
          hideParallelOption={hideQuranSplit}
          onClose={() => setCompareModalVerses(null)}
        />
      ) : null}

      {plansModalOpen ? <ReadingPlansModal onClose={() => setPlansModalOpen(false)} /> : null}
    </section>
  );
}

function ParallelBibleColumn({
  secondaryId,
  primaryId,
  bookIndex,
  chapter,
  verse,
  selectedVerses,
  highlightVerses,
  onSwap,
  onChangeTranslation,
  onSelectVerse,
  onLongPressVerse,
  onClose,
}: {
  secondaryId: TranslationId;
  primaryId: TranslationId;
  bookIndex: number;
  chapter: number;
  verse: number | null;
  selectedVerses: number[];
  highlightVerses: number[];
  onSwap: () => void;
  onChangeTranslation: (id: TranslationId) => void;
  onSelectVerse: (verse: number, opts?: { shiftKey?: boolean; toggleKey?: boolean }) => void;
  onLongPressVerse: (verse: number) => void;
  onClose: () => void;
}) {
  const readerPrefs = useStream((state) => state.readerPrefs);
  const highlights = useStudyStore((state) => state.data.highlights);
  const bibleCatalog = useScriptureCatalog((state) => state.bibles);
  const catalogVersion = useScriptureCatalog((state) => state.catalogVersion);
  const [bible, setBible] = useState<BibleText | null>(null);
  const [error, setError] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const prevNavRef = useRef(`${bookIndex}-${chapter}`);
  const prevVerseRef = useRef<number | null>(verse);
  const pendingChapterResetRef = useRef(false);
  const pendingVerseScrollRef = useRef(verse != null);

  const selectedSet = useMemo(() => new Set(selectedVerses), [selectedVerses]);

  const { getPressHandlers, consumeSuppressedClick } = useVerseLongPress({
    onLongPress: onLongPressVerse,
  });

  useEffect(() => {
    let cancelled = false;
    loadBible(secondaryId)
      .then((text) => {
        if (!cancelled) {
          setError(null);
          setBible(text);
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setError(reason instanceof Error ? reason.message : "The translation did not open.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [secondaryId, catalogVersion]);

  const activeBible = bible?.id === secondaryId ? bible : null;

  useEffect(() => {
    const navKey = `${bookIndex}-${chapter}`;
    if (prevNavRef.current !== navKey) {
      prevNavRef.current = navKey;
      pendingChapterResetRef.current = true;
      pendingVerseScrollRef.current = verse != null;
    }
    if (prevVerseRef.current !== verse) {
      prevVerseRef.current = verse;
      pendingVerseScrollRef.current = verse != null;
    }

    if (!activeBible) return;

    const chapterChanged = pendingChapterResetRef.current;
    pendingChapterResetRef.current = false;
    const shouldCheckVerse = pendingVerseScrollRef.current;
    pendingVerseScrollRef.current = false;

    if (chapterChanged && verse == null) {
      scroller.current?.scrollTo({ top: 0 });
      return;
    }

    if (verse != null && shouldCheckVerse) {
      const node = document.getElementById(`parallel-verse-${bookIndex}-${chapter}-${verse}`);
      scrollVerseIntoViewIfNeeded(scroller.current, node, {
        topInset: 0,
        bottomInset: 0,
        margin: 16,
      });
    }
  }, [bookIndex, chapter, verse, activeBible]);

  const book = BOOKS[bookIndex];
  const verses = activeBible?.books[bookIndex]?.[chapter - 1] ?? null;
  const meta = bibleCatalog.find((item) => item.id === secondaryId);
  const typo = readerTypographyClasses(readerPrefs);

  return (
    <section
      data-parallel-bible="true"
      aria-label={`Parallel ${secondaryId} Bible reader`}
      className="@container relative flex h-full min-h-0 flex-col overflow-hidden bg-surface text-fg"
    >
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border bg-chrome/50 px-4 py-3">
        <div className="min-w-0">
          <h2 className="font-serif text-lg leading-tight font-semibold text-fg">
            {book.name} {chapter}
            <span className="ml-2 font-sans text-xs font-semibold text-accent">{secondaryId}</span>
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <select
            aria-label="Second Bible edition"
            value={secondaryId}
            onChange={(event) => onChangeTranslation(event.target.value as TranslationId)}
            className="min-h-9 rounded-md border border-border bg-surface px-2 text-xs text-fg"
          >
            {bibleCatalog
              .filter((item) => item.id !== primaryId)
              .map((item) => (
                <option key={item.id} value={item.id}>
                  {item.source === "local" ? `${item.label} (Local)` : item.label}
                </option>
              ))}
          </select>
          <button
            type="button"
            onClick={onSwap}
            title={`Swap ${primaryId} and ${secondaryId}`}
            className="inline-flex min-h-9 items-center gap-1 rounded-md border border-border bg-surface px-3 text-xs font-medium text-fg hover:bg-inset"
          >
            <ArrowLeftRight className="size-4" aria-hidden="true" />
            <span>Swap</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close parallel Bible"
            title="Close parallel Bible"
            className="inline-flex size-9 items-center justify-center rounded-md border border-border text-fg-soft hover:bg-inset hover:text-fg"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        {error ? (
          <p role="alert" className="mx-auto max-w-[68ch] text-sm text-fg">
            {error}
          </p>
        ) : !verses ? (
          <p role="status" className="mx-auto max-w-[68ch] text-sm text-fg-soft">
            Opening {meta?.note ?? secondaryId}…
          </p>
        ) : (
          <article className="mx-auto max-w-[68ch]">
            {readerPrefs.layout === "paragraph" ? (
              <p className={`${typo.fontClass} ${typo.sizeClass} ${typo.leadingClass} text-fg`}>
                {verses.map((text, index) => {
                  const number = index + 1;
                  const active = selectedSet.has(number);
                  const marked = highlightVerses.includes(number);
                  const hl = highlights[bibleVerseKey(bookIndex, chapter, number)];
                  const pressHandlers = getPressHandlers(number);
                  return (
                    <span
                      key={number}
                      role="button"
                      tabIndex={0}
                      aria-pressed={active}
                      id={`parallel-verse-${bookIndex}-${chapter}-${number}`}
                      data-verse-selected={active ? "true" : undefined}
                      style={
                        hl
                          ? {
                              backgroundColor: `var(--hl-${hl.color}-bg)`,
                              boxShadow: `inset 0 -2px 0 var(--hl-${hl.color}-border)`,
                            }
                          : undefined
                      }
                      className={`verse-touch-target mr-1 inline box-decoration-clone cursor-pointer rounded px-1 py-1 text-left transition-colors ${
                        active
                          ? hl
                            ? "ring-1 ring-accent"
                            : "bg-highlight"
                          : marked && !hl
                            ? "bg-inset"
                            : !hl
                              ? "hover:bg-inset/50"
                              : ""
                      }`}
                      {...pressHandlers}
                      onClick={(event) => {
                        if (consumeSuppressedClick()) return;
                        onSelectVerse(number, {
                          shiftKey: event.shiftKey,
                          toggleKey: event.metaKey || event.ctrlKey,
                        });
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          onSelectVerse(number, {
                            shiftKey: event.shiftKey,
                            toggleKey: event.metaKey || event.ctrlKey,
                          });
                        }
                      }}
                    >
                      <sup className="mr-1 font-sans text-xs text-accent tabular-nums">
                        {number}
                      </sup>
                      {text ?? (
                        <span className="text-sm text-fg-muted italic">
                          [Verse omitted in {secondaryId}]
                        </span>
                      )}
                    </span>
                  );
                })}
              </p>
            ) : (
              <ol className={typo.listSpacingClass}>
                {verses.map((text, index) => {
                  const number = index + 1;
                  const active = selectedSet.has(number);
                  const marked = highlightVerses.includes(number);
                  const hl = highlights[bibleVerseKey(bookIndex, chapter, number)];
                  const pressHandlers = getPressHandlers(number);
                  return (
                    <li key={number}>
                      <button
                        type="button"
                        aria-pressed={active}
                        id={`parallel-verse-${bookIndex}-${chapter}-${number}`}
                        data-verse-selected={active ? "true" : undefined}
                        style={
                          hl
                            ? {
                                backgroundColor: `var(--hl-${hl.color}-bg)`,
                                borderLeft: `3px solid var(--hl-${hl.color}-border)`,
                              }
                            : undefined
                        }
                        className={`verse-touch-target block min-h-11 w-full rounded-md px-2 py-2 text-left ${typo.fontClass} ${typo.sizeClass} ${typo.leadingClass} ${
                          active
                            ? hl
                              ? "ring-2 ring-accent"
                              : "bg-highlight"
                            : marked && !hl
                              ? "bg-inset"
                              : !hl
                                ? "hover:bg-inset/50"
                                : ""
                        }`}
                        {...pressHandlers}
                        onClick={(event) => {
                          if (consumeSuppressedClick()) return;
                          onSelectVerse(number, {
                            shiftKey: event.shiftKey,
                            toggleKey: event.metaKey || event.ctrlKey,
                          });
                        }}
                      >
                        <sup className="mr-1 font-sans text-xs text-accent tabular-nums">
                          {number}
                        </sup>
                        {text ?? (
                          <span className="text-sm text-fg-muted italic">
                            This verse is not in the {secondaryId}.
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ol>
            )}
            <footer className="mt-8 border-t border-border pt-3 text-xs leading-relaxed text-fg-muted">
              {meta?.note}
            </footer>
          </article>
        )}
      </div>
    </section>
  );
}
