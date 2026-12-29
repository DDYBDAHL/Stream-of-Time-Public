import { useEffect, useMemo, useRef, useState } from "react";
import { Bookmark, ChevronLeft, ChevronRight, Compass, Search, StickyNote, X } from "lucide-react";
import { PassageStudyDock } from "@/components/passage-study-dock";
import { QuranCompareModal } from "@/components/quran-compare-modal";
import { ReaderTypographyPopover } from "@/components/reader-typography-popover";
import { ModalShell } from "@/components/ui/modal-shell";
import { kinMember } from "@/data/kinship";
import { SURAHS } from "@/data/surahs";
import { recordById, recordsForQuranPassage } from "@/data/timeline";
import {
  dropQuran,
  dropQuranArabic,
  loadQuran,
  loadQuranArabic,
  searchQuran,
  type QuranArabicText,
  type QuranText,
  type QuranTranslationId,
} from "@/lib/quran/load";
import { useScriptureCatalog } from "@/lib/scripture-store";
import { formatQuranBadge, parseQuranRef } from "@/lib/quran/refs";
import { readerTypographyClasses } from "@/lib/reader-prefs";
import {
  formatQuranPassageCopy,
  formatQuranRangeLabel,
  scrollVerseIntoViewIfNeeded,
} from "@/lib/reader-selection";
import { buildAskPassagePrompt } from "@/lib/ask-prompts";
import { useAskWindow } from "@/lib/ask-window";
import { useAuthStore } from "@/lib/auth-store";
import { useStream } from "@/lib/store";
import { quranAyahKey } from "@/lib/study-data";
import { useStudyStore } from "@/lib/study-store";
import { resolveQuranTimelineTarget } from "@/lib/timeline-navigation";
import { useReaderHeader } from "@/lib/use-reader-header";
import { useVerseLongPress } from "@/lib/use-verse-long-press";

export interface QuranReaderProps {
  hideCloseButton?: boolean;
  compactMobile?: boolean;
  topInset?: number;
  forceHeaderVisible?: boolean;
  onHeaderVisibilityChange?: (visible: boolean) => void;
  onHeaderHeightChange?: (height: number) => void;
  onDockOpenChange?: (open: boolean) => void;
  onSelectRecord?: (id: string) => void;
  onViewOnTimeline?: () => void;
}

export function QuranReader({
  hideCloseButton = false,
  compactMobile = false,
  topInset = 0,
  forceHeaderVisible = false,
  onHeaderVisibilityChange,
  onHeaderHeightChange,
  onDockOpenChange,
  onSelectRecord,
  onViewOnTimeline,
}: QuranReaderProps = {}) {
  const quranTranslation = useStream((state) => state.quranTranslation);
  const quranArabic = useStream((state) => state.quranArabic);
  const toggleQuranArabic = useStream((state) => state.toggleQuranArabic);
  const readerPrefs = useStream((state) => state.readerPrefs);
  const surah = useStream((state) => state.surah);
  const ayah = useStream((state) => state.ayah);
  const highlightAyahs = useStream((state) => state.highlightAyahs);
  const quranSelection = useStream((state) => state.quranSelection);
  const selectedId = useStream((state) => state.selectedId);
  const kinFocusId = useStream((state) => state.kinFocusId);
  const setQuranTranslation = useStream((state) => state.setQuranTranslation);
  const setQuranOpen = useStream((state) => state.setQuranOpen);
  const openQuranPassage = useStream((state) => state.openQuranPassage);
  const selectQuranAyah = useStream((state) => state.selectQuranAyah);
  const startQuranRangeSelection = useStream((state) => state.startQuranRangeSelection);
  const toggleQuranRangeMode = useStream((state) => state.toggleQuranRangeMode);
  const exitQuranRangeMode = useStream((state) => state.exitQuranRangeMode);
  const clearQuranSelection = useStream((state) => state.clearQuranSelection);
  const stepSurah = useStream((state) => state.stepSurah);
  const selectRecord = useStream((state) => state.selectRecord);
  const viewQuranOnTimeline = useStream((state) => state.viewQuranOnTimeline);
  const quranNavNonce = useStream((state) => state.quranNavNonce);
  const aiEnabled = useAuthStore((state) =>
    Boolean(state.config.ai?.enabled && state.config.ai.endpoints.length > 0),
  );
  const askLabel = aiEnabled ? "Ask AI" : "Ask";

  const highlights = useStudyStore((state) => state.data.highlights);
  const bookmarks = useStudyStore((state) => state.data.bookmarks);
  const notes = useStudyStore((state) => state.data.notes);
  const quranCatalog = useScriptureCatalog((state) => state.quran);
  const catalogVersion = useScriptureCatalog((state) => state.catalogVersion);

  const [quran, setQuran] = useState<QuranText | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [arabic, setArabic] = useState<QuranArabicText | null>(null);
  const [arabicError, setArabicError] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [surahFilter, setSurahFilter] = useState("");
  const [query, setQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [typographyOpen, setTypographyOpen] = useState(false);
  const [compareModalAyahs, setCompareModalAyahs] = useState<number[] | null>(null);
  const [dockOpen, setDockOpen] = useState(false);
  const [swipeAnnouncement, setSwipeAnnouncement] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const swipeStartRef = useRef<{ x: number; y: number; at: number } | null>(null);
  const prevSurahRef = useRef(surah);
  const prevScrollSurahRef = useRef(surah);
  const prevAyahRef = useRef<number | null>(ayah);
  const prevQuranNavNonceRef = useRef(quranNavNonce);
  const prevDockOpenRef = useRef(dockOpen);
  const pendingSurahResetRef = useRef(false);
  const pendingAyahScrollRef = useRef(ayah != null);
  const surahMeta = SURAHS[surah - 1];
  const typo = readerTypographyClasses(readerPrefs);

  useEffect(() => {
    if (!compactMobile) return;
    const onScrollTop = () => {
      scroller.current?.scrollTo({ top: 0, behavior: "smooth" });
    };
    window.addEventListener("stream-scroll-top", onScrollTop);
    return () => window.removeEventListener("stream-scroll-top", onScrollTop);
  }, [compactMobile]);

  const selectedAyahs = useMemo(() => {
    if (quranSelection.verses.length > 0) return quranSelection.verses;
    return ayah != null ? [ayah] : [];
  }, [quranSelection.verses, ayah]);
  const selectedSet = useMemo(() => new Set(selectedAyahs), [selectedAyahs]);
  const hasSelection = selectedAyahs.length > 0;
  const isMultiSelect = selectedAyahs.length >= 2;
  const anchorAyah = selectedAyahs[0] ?? ayah;
  const rangeLabel = useMemo(
    () => formatQuranRangeLabel(surah, selectedAyahs),
    [surah, selectedAyahs],
  );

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
    fallbackHeaderHeight: compactMobile ? topInset : topInset + 260,
    forceVisible:
      forceHeaderVisible ||
      pickerOpen ||
      searchFocused ||
      query.trim().length > 0 ||
      typographyOpen ||
      compareModalAyahs !== null ||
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
      startQuranRangeSelection(number);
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
      (!quranSelection.active && !isMultiSelect) ||
      compareModalAyahs !== null ||
      pickerOpen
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
      clearQuranSelection();
      setDockOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    dockOpen,
    quranSelection.active,
    isMultiSelect,
    compareModalAyahs,
    pickerOpen,
    clearQuranSelection,
  ]);

  useEffect(() => {
    let cancelled = false;
    loadQuran(quranTranslation)
      .then((text) => {
        if (!cancelled) {
          setError(null);
          setQuran(text);
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setError(reason instanceof Error ? reason.message : "The Quran translation did not open.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [quranTranslation, catalogVersion]);

  useEffect(() => {
    if (!quranArabic || arabic) return;
    let cancelled = false;
    loadQuranArabic()
      .then((text) => {
        if (!cancelled) {
          setArabicError(null);
          setArabic(text);
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setArabicError(
            reason instanceof Error ? reason.message : "Could not load the Arabic Quran script.",
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [quranArabic, arabic]);

  const activeQuran = quran?.id === quranTranslation ? quran : null;
  const arabicAyahs = quranArabic && arabic ? (arabic.surahs[surah - 1] ?? null) : null;
  const arabicSizeClass =
    readerPrefs.fontSize === "sm"
      ? "text-xl"
      : readerPrefs.fontSize === "lg"
        ? "text-[1.625rem] @[34rem]:text-3xl"
        : readerPrefs.fontSize === "xl"
          ? "text-3xl @[34rem]:text-4xl"
          : "text-2xl";

  useEffect(() => {
    if (prevSurahRef.current !== surah) {
      prevSurahRef.current = surah;
      setDockOpen(false);
    }
  }, [surah]);

  useEffect(() => {
    if (prevScrollSurahRef.current !== surah) {
      prevScrollSurahRef.current = surah;
      pendingSurahResetRef.current = true;
      pendingAyahScrollRef.current = ayah != null;
    }
    if (prevAyahRef.current !== ayah) {
      prevAyahRef.current = ayah;
      pendingAyahScrollRef.current = ayah != null;
    }
    if (prevQuranNavNonceRef.current !== quranNavNonce) {
      prevQuranNavNonceRef.current = quranNavNonce;
      if (ayah != null) pendingAyahScrollRef.current = true;
      else pendingSurahResetRef.current = true;
    }
    const dockJustOpened = !prevDockOpenRef.current && dockOpen;
    prevDockOpenRef.current = dockOpen;
    if (dockJustOpened && ayah != null) {
      pendingAyahScrollRef.current = true;
    }

    if (!activeQuran) return;

    const surahChanged = pendingSurahResetRef.current;
    pendingSurahResetRef.current = false;
    const shouldCheckAyah = pendingAyahScrollRef.current;
    pendingAyahScrollRef.current = false;

    if (surahChanged && ayah == null) {
      syncProgrammaticScroll({ reveal: true });
      scroller.current?.scrollTo({ top: 0 });
      return;
    }

    if (ayah != null && shouldCheckAyah) {
      const node = document.getElementById(`ayah-${surah}-${ayah}`);
      const topOcclusion = compactMobile
        ? surahChanged || (dockOpenRef.current && hasSelectionRef.current) || headerVisibleRef.current
          ? topInset
          : 0
        : surahChanged || headerVisibleRef.current
          ? headerHeightRef.current
          : 0;
      const bottomOcclusion =
        compactMobile && !dockOpenRef.current && headerVisibleRef.current ? 92 : 0;

      const didScroll = scrollVerseIntoViewIfNeeded(scroller.current, node, {
        topInset: topOcclusion,
        bottomInset: bottomOcclusion,
        margin: 16,
        instant: surahChanged,
      });
      if (didScroll || surahChanged) {
        syncProgrammaticScroll({ reveal: surahChanged, durationMs: 1200 });
      }
    }
  }, [
    surah,
    ayah,
    quranNavNonce,
    activeQuran,
    dockOpen,
    compactMobile,
    topInset,
    syncProgrammaticScroll,
  ]);

  const ayahs = activeQuran?.surahs[surah - 1] ?? null;
  const chips = useMemo(() => recordsForQuranPassage(surah, null), [surah]);
  const timelineTarget = useMemo(
    () => resolveQuranTimelineTarget(surah, hasSelection ? (anchorAyah ?? null) : null),
    [surah, hasSelection, anchorAyah],
  );
  const handleViewOnTimeline = (targetAyah: number | null = null) => {
    viewQuranOnTimeline({ surah, ayah: targetAyah });
    setDockOpen(false);
    onViewOnTimeline?.();
  };
  const hits = useMemo(
    () => (activeQuran && query.trim().length >= 3 ? searchQuran(activeQuran, query) : []),
    [activeQuran, query],
  );
  const meta = quranCatalog.find((item) => item.id === quranTranslation);

  const selectedRecord = selectedId ? recordById(selectedId) : undefined;
  const focusedKin = kinFocusId ? kinMember(kinFocusId) : undefined;
  const selectedParallel =
    selectedRecord && selectedRecord.id !== "quran"
      ? selectedRecord.quran
      : focusedKin?.quran;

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

  return (
    <section
      id="quran-reader"
      className="@container relative flex h-full min-h-0 flex-col overflow-hidden bg-surface text-fg"
      aria-label="Quran parallel reader"
    >
      {!compactMobile ? (
        <header
          ref={headerRef}
          data-reader-header="quran"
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
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="font-serif text-xl leading-tight font-semibold text-balance text-fg">
                Surah {surahMeta.number} · {surahMeta.name}
                <span dir="rtl" lang="ar" className="font-arabic ml-2 text-base font-normal text-accent">
                  {surahMeta.arabicName}
                </span>
              </h2>
              <p className="mt-1 text-xs leading-4 text-fg-muted tabular-nums">
                {surahMeta.englishName} · {surahMeta.revelation} · {surahMeta.ayahs} ayahs
              </p>
            </div>
            {!hideCloseButton ? (
              <button
                type="button"
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-md border border-border text-fg-soft hover:bg-inset hover:text-fg"
                aria-label="Close Quran parallel"
                title="Close Quran parallel"
                onClick={() => setQuranOpen(false)}
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-haspopup="dialog"
              aria-expanded={pickerOpen}
              className="min-h-10 rounded-md border border-border bg-inset px-3 py-2 text-sm font-medium text-fg hover:bg-subtle/70"
              onClick={() => {
                setSurahFilter("");
                setPickerOpen(true);
              }}
            >
              {surahMeta.number}. {surahMeta.name}
            </button>
            <button
              type="button"
              className="inline-flex size-10 items-center justify-center rounded-md border border-border text-fg hover:bg-inset disabled:opacity-40"
              aria-label="Previous surah"
              disabled={surah <= 1}
              onClick={() => stepSurah(-1)}
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="inline-flex size-10 items-center justify-center rounded-md border border-border text-fg hover:bg-inset disabled:opacity-40"
              aria-label="Next surah"
              disabled={surah >= SURAHS.length}
              onClick={() => stepSurah(1)}
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
            <label className="sr-only" htmlFor="quran-reader-edition">
              Quran edition
            </label>
            <select
              id="quran-reader-edition"
              value={quranTranslation}
              onChange={(event) => setQuranTranslation(event.target.value as QuranTranslationId)}
              className="min-h-10 rounded-md border border-border bg-inset px-3 text-sm text-fg"
            >
              {quranCatalog.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.source === "local" ? `${item.label} (Local)` : item.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              data-quran-arabic-toggle="true"
              aria-pressed={quranArabic}
              aria-label={quranArabic ? "Hide Arabic script" : "Show Arabic script"}
              title={
                quranArabic
                  ? "Hide Uthmani Arabic script"
                  : "Show Uthmani Arabic script above English"
              }
              onClick={toggleQuranArabic}
              className={`inline-flex min-h-10 items-center gap-2 rounded-md border px-3 text-xs font-medium transition-colors ${
                quranArabic
                  ? "border-accent bg-fg text-fg-inverse"
                  : "border-border bg-inset text-fg hover:bg-subtle/70"
              }`}
            >
              <span dir="rtl" lang="ar" className="text-sm leading-none" aria-hidden="true">
                عربي
              </span>
              <span>Arabic</span>
            </button>
            <ReaderTypographyPopover onOpenChange={setTypographyOpen} />
          </div>

          {selectedParallel && selectedParallel.surahRefs.length > 0 ? (
            <div
              role="region"
              aria-label="Parallel passages"
              className="mt-3 flex items-center gap-2 overflow-x-auto pb-1"
            >
              <span className="shrink-0 text-xs font-semibold text-accent">
                {selectedParallel.quranicName.replace(/\s*\([^)]*\)/g, "")}:
              </span>
              {selectedParallel.surahRefs.map((ref) => {
                const parsed = parseQuranRef(ref);
                const badge = formatQuranBadge(ref);
                if (!parsed) return null;
                const isCurrent =
                  parsed.surah === surah &&
                  (parsed.ayahStart == null || ayah === parsed.ayahStart);
                return (
                  <button
                    key={ref}
                    type="button"
                    className={`min-h-9 shrink-0 rounded-md border px-3 text-xs transition-colors ${
                      isCurrent
                        ? "border-accent bg-highlight font-semibold text-fg"
                        : "border-border bg-inset text-accent hover:bg-subtle/70"
                    }`}
                    onClick={() =>
                      openQuranPassage(parsed.surah, parsed.ayahStart, parsed.ayahEnd, {
                        openReader: true,
                        keepSelection: true,
                      })
                    }
                  >
                    {badge ? badge.citation : ref}
                  </button>
                );
              })}
            </div>
          ) : null}

          <div
            role="region"
            aria-label="Quran parallels on the map"
            className="mt-2 flex items-center gap-2 overflow-x-auto pb-1"
          >
            <button
              type="button"
              data-quran-view-timeline="true"
              onClick={() => handleViewOnTimeline(hasSelection ? (anchorAyah ?? null) : null)}
              title={`Jump to ${timelineTarget.label} on the timeline`}
              className="inline-flex min-h-9 shrink-0 items-center gap-2 rounded-full border border-accent/40 bg-highlight/40 px-3 text-xs font-medium text-accent hover:bg-highlight/70"
            >
              <Compass className="size-4" aria-hidden="true" />
              <span>View on Timeline</span>
            </button>
            {chips.length === 0 ? (
              <>
                <span className="shrink-0 text-xs text-fg-muted">
                  No timeline figure in this surah.
                </span>
                {[
                  { surah: 2, label: "Surah 2 · Al-Baqarah" },
                  { surah: 12, label: "Surah 12 · Yusuf" },
                  { surah: 19, label: "Surah 19 · Maryam" },
                  { surah: 28, label: "Surah 28 · Al-Qasas" },
                ].map((target) => (
                  <button
                    key={target.surah}
                    type="button"
                    className="min-h-9 shrink-0 rounded-full border border-border bg-inset px-3 text-xs text-accent hover:bg-subtle/70"
                    onClick={() =>
                      openQuranPassage(target.surah, null, null, {
                        openReader: true,
                        keepSelection: true,
                      })
                    }
                  >
                    {target.label}
                  </button>
                ))}
              </>
            ) : (
              chips.map((record) => {
                const qShort = record.quran?.quranicName.replace(/\s*\([^)]*\)/g, "").trim();
                const showQuranName = qShort && qShort.toLowerCase() !== record.name.toLowerCase();
                return (
                  <button
                    key={record.id}
                    type="button"
                    className="min-h-9 shrink-0 rounded-full border border-border bg-inset px-3 text-xs text-fg hover:bg-subtle/70"
                    onClick={() =>
                      onSelectRecord
                        ? onSelectRecord(record.id)
                        : selectRecord(record.id, { keepQuran: true })
                    }
                  >
                    {record.name}
                    {showQuranName ? ` (${qShort})` : ""}
                  </button>
                );
              })
            )}
          </div>

          <form
            className="relative mt-2"
            onSubmit={(event) => {
              event.preventDefault();
              if (hits[0]) {
                openQuranPassage(hits[0].surah, hits[0].ayah, hits[0].ayah, {
                  openReader: true,
                  keepSelection: true,
                });
              }
            }}
          >
            <label className="sr-only" htmlFor="quran-search">
              Search this Quran translation
            </label>
            <Search
              className="pointer-events-none absolute top-3 left-3 size-4 text-fg-muted"
              aria-hidden="true"
            />
            <input
              id="quran-search"
              value={query}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={`Search ${meta?.shortLabel ?? quranTranslation}`}
              className="min-h-10 w-full rounded-md border border-border bg-inset py-2 pr-10 pl-9 text-base text-fg placeholder:text-fg-muted desk:text-sm"
            />
            {query ? (
              <button
                type="button"
                className="absolute top-0 right-0 inline-flex size-10 items-center justify-center text-fg-muted hover:text-fg"
                aria-label="Clear Quran search"
                onClick={() => setQuery("")}
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            ) : null}
            {query.trim().length >= 3 ? (
              <div
                role="region"
                aria-label="Quran search results"
                className="absolute inset-x-0 top-full z-30 mt-1 max-h-40 overflow-y-auto rounded-md border border-border bg-surface shadow-[var(--shadow-popover)]"
              >
                {hits.length === 0 ? (
                  <p className="px-3 py-2 text-sm text-fg-muted">
                    No ayahs contain that wording in {meta?.label ?? quranTranslation}.
                  </p>
                ) : (
                  <ul>
                    {hits.map((hit) => (
                      <li key={`${hit.surah}-${hit.ayah}`}>
                        <button
                          type="button"
                          className="block min-h-11 w-full px-3 py-2 text-left text-sm hover:bg-highlight"
                          onClick={() =>
                            openQuranPassage(hit.surah, hit.ayah, hit.ayah, {
                              openReader: true,
                              keepSelection: true,
                            })
                          }
                        >
                          <span className="font-semibold">
                            {SURAHS[hit.surah - 1].name} {hit.surah}:{hit.ayah}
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
          if (!compactMobile || dockOpen || quranSelection.active || event.touches.length !== 1) return;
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
            if (dx < 0 && surah < SURAHS.length) {
              stepSurah(1);
              const next = SURAHS[useStream.getState().surah - 1];
              if (next) setSwipeAnnouncement(`Opened Surah ${next.number} ${next.name}`);
            } else if (dx > 0 && surah > 1) {
              stepSurah(-1);
              const next = SURAHS[useStream.getState().surah - 1];
              if (next) setSwipeAnnouncement(`Opened Surah ${next.number} ${next.name}`);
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
                dropQuran(quranTranslation);
                setError(null);
                setQuran(null);
                loadQuran(quranTranslation)
                  .then(setQuran)
                  .catch((reason: unknown) => {
                    setError(
                      reason instanceof Error
                        ? reason.message
                        : "The Quran translation did not open.",
                    );
                  });
              }}
            >
              Try again
            </button>
          </div>
        ) : !ayahs ? (
          <div role="status" className="mx-auto max-w-[68ch] space-y-3">
            <p className="text-sm text-fg-soft">
              Opening {meta?.label ?? quranTranslation}…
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
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-serif text-xl leading-tight font-semibold text-fg">
                        {surahMeta.number}. {surahMeta.name}
                      </h2>
                      <span className="rounded-full border border-border bg-inset px-2 py-1 text-xs font-medium text-fg-muted">
                        {meta?.shortLabel ?? quranTranslation}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-4 text-fg-muted tabular-nums">
                      {surahMeta.englishName} · {surahMeta.revelation} · {surahMeta.ayahs} ayahs
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-2">
                    <span dir="rtl" lang="ar" className="font-arabic text-2xl leading-tight text-accent">
                      {surahMeta.arabicName}
                    </span>
                    <button
                      type="button"
                      data-quran-view-timeline="true"
                      onClick={() => handleViewOnTimeline(hasSelection ? (anchorAyah ?? null) : null)}
                      title={`View ${timelineTarget.label} on the timeline`}
                      className="inline-flex min-h-11 items-center gap-1 rounded-full border border-accent/40 bg-highlight/40 px-3 text-xs font-medium text-accent hover:bg-highlight/70 active:bg-highlight"
                    >
                      <Compass className="size-4" aria-hidden="true" />
                      <span>Timeline</span>
                    </button>
                  </div>
                </div>
                {selectedParallel && selectedParallel.surahRefs.length > 0 ? (
                  <div
                    role="region"
                    aria-label="Parallel passages"
                    className="mt-3 flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none]"
                  >
                    <span className="shrink-0 text-xs font-semibold text-accent">
                      {selectedParallel.quranicName.replace(/\s*\([^)]*\)/g, "")}:
                    </span>
                    {selectedParallel.surahRefs.map((ref) => {
                      const parsed = parseQuranRef(ref);
                      const badge = formatQuranBadge(ref);
                      if (!parsed) return null;
                      const isCurrent =
                        parsed.surah === surah &&
                        (parsed.ayahStart == null || ayah === parsed.ayahStart);
                      return (
                        <button
                          key={ref}
                          type="button"
                          className={`min-h-11 shrink-0 rounded-full border px-3 text-xs transition-colors active:opacity-80 ${
                            isCurrent
                              ? "border-accent bg-highlight font-semibold text-fg"
                              : "border-border bg-inset text-accent hover:bg-subtle/70"
                          }`}
                          onClick={() =>
                            openQuranPassage(parsed.surah, parsed.ayahStart, parsed.ayahEnd, {
                              openReader: false,
                              keepSelection: true,
                            })
                          }
                        >
                          {badge ? badge.citation : ref}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            ) : null}

            {quranArabic && arabicError ? (
              <div
                role="alert"
                className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-inset/70 px-3 py-2 text-xs text-fg"
              >
                <span>{arabicError}</span>
                <button
                  type="button"
                  className="min-h-11 rounded border border-border bg-surface px-3 font-medium text-accent hover:bg-inset active:bg-inset desk:min-h-9"
                  onClick={() => {
                    dropQuranArabic();
                    setArabicError(null);
                    setArabic(null);
                    loadQuranArabic()
                      .then(setArabic)
                      .catch((reason: unknown) => {
                        setArabicError(
                          reason instanceof Error
                            ? reason.message
                            : "Could not load the Arabic Quran script.",
                        );
                      });
                  }}
                >
                  Retry Arabic
                </button>
              </div>
            ) : quranArabic && !arabicAyahs ? (
              <p role="status" className="mb-3 text-xs text-fg-muted">
                Loading Uthmani Arabic script…
              </p>
            ) : null}

            {readerPrefs.layout === "paragraph" && !arabicAyahs ? (
              <p
                data-reader-layout="paragraph"
                className={`${typo.fontClass} ${typo.sizeClass} ${typo.leadingClass} text-fg`}
              >
                {ayahs.map((text, index) => {
                  const number = index + 1;
                  const active = selectedSet.has(number);
                  const marked = highlightAyahs.includes(number);
                  const studyKey = quranAyahKey(surah, number);
                  const hl = highlights[studyKey];
                  const isBookmarked = Boolean(bookmarks[studyKey]);
                  const hasNote = Boolean(notes[studyKey]);
                  const pressHandlers = getPressHandlers(number);
                  const selectAyah = (shiftKey: boolean, toggleKey: boolean) => {
                    if (
                      compactMobile &&
                      dockOpen &&
                      active &&
                      !isMultiSelect &&
                      !quranSelection.active &&
                      !shiftKey &&
                      !toggleKey
                    ) {
                      clearQuranSelection();
                      setDockOpen(false);
                      return;
                    }
                    selectQuranAyah(number, {
                      shiftKey,
                      toggleKey,
                      openReader: !hideCloseButton,
                    });
                    setDockOpen(true);
                  };
                  return (
                    <span
                      key={number}
                      role="button"
                      tabIndex={0}
                      aria-pressed={active}
                      id={`ayah-${surah}-${number}`}
                      data-ayah-selected={active ? "true" : undefined}
                      data-ayah-highlight={hl?.color}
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
                        selectAyah(event.shiftKey, event.metaKey || event.ctrlKey);
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          selectAyah(event.shiftKey, event.metaKey || event.ctrlKey);
                        }
                      }}
                    >
                      <sup className="mr-1 font-sans text-xs text-accent tabular-nums">
                        {number}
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
                      {text}
                    </span>
                  );
                })}
              </p>
            ) : (
              <ol data-reader-layout="verses" className={typo.listSpacingClass}>
                {ayahs.map((text, index) => {
                  const number = index + 1;
                  const active = selectedSet.has(number);
                  const marked = highlightAyahs.includes(number);
                  const studyKey = quranAyahKey(surah, number);
                  const hl = highlights[studyKey];
                  const isBookmarked = Boolean(bookmarks[studyKey]);
                  const hasNote = Boolean(notes[studyKey]);
                  const arabicText = arabicAyahs?.[index];
                  const pressHandlers = getPressHandlers(number);
                  return (
                    <li key={number}>
                      <button
                        type="button"
                        aria-pressed={active}
                        id={`ayah-${surah}-${number}`}
                        data-ayah-selected={active ? "true" : undefined}
                        data-ayah-highlight={hl?.color}
                        style={
                          hl
                            ? {
                                backgroundColor: `var(--hl-${hl.color}-bg)`,
                                borderLeft: `3px solid var(--hl-${hl.color}-border)`,
                              }
                            : undefined
                        }
                        className={`verse-touch-target block min-h-11 w-full rounded-md px-2 py-2 text-left transition-colors active:bg-highlight/70 ${typo.fontClass} ${typo.sizeClass} ${typo.leadingClass} ${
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
                            !quranSelection.active &&
                            !shiftKey &&
                            !toggleKey
                          ) {
                            clearQuranSelection();
                            setDockOpen(false);
                            return;
                          }
                          selectQuranAyah(number, {
                            shiftKey,
                            toggleKey,
                            openReader: !hideCloseButton,
                          });
                          setDockOpen(true);
                        }}
                      >
                        {arabicText ? (
                          <span
                            dir="rtl"
                            lang="ar"
                            data-quran-arabic-text="true"
                            className={`font-arabic ${arabicSizeClass} mb-3 block text-right text-fg`}
                          >
                            {arabicText}
                            <span className="mr-2 font-sans text-sm text-accent tabular-nums">
                              ﴿{number}﴾
                            </span>
                          </span>
                        ) : null}
                        <span className="flex items-start justify-between gap-2">
                          <span className="min-w-0 flex-1">
                            <sup className="mr-1 font-sans text-xs text-accent tabular-nums">
                              {number}
                            </sup>
                            {text}
                          </span>
                          {isBookmarked || hasNote ? (
                            <span className="mt-1 flex shrink-0 items-center gap-1 text-fg-muted">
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
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            )}
            <footer className="mt-8 border-t border-border pt-3 text-xs leading-relaxed text-fg-muted">
              {meta?.note} Arabic Uthmani script: Tanzil Project (tanzil.net), CC BY 3.0. Quranic
              parallels sit beside the Ussher / Hebrew-text chronology without altering its dates.
            </footer>
            {compactMobile ? (
              <div className="mt-4 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={surah <= 1}
                  onClick={() => stepSurah(-1)}
                  className="inline-flex min-h-11 items-center justify-center gap-1 rounded-xl border border-border bg-inset px-3 text-xs font-semibold text-fg hover:bg-subtle/70 active:bg-subtle disabled:opacity-35"
                >
                  <ChevronLeft className="size-4" aria-hidden="true" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  disabled={surah >= SURAHS.length}
                  onClick={() => stepSurah(1)}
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

      {dockOpen && hasSelection && anchorAyah != null ? (
        <div
          className={
            compactMobile
              ? "z-[35] shrink-0 bg-chrome medium:pb-[env(safe-area-inset-bottom)]"
              : "z-20 shrink-0"
          }
        >
          <PassageStudyDock
            studyKey={quranAyahKey(surah, anchorAyah)}
            studyKeys={selectedAyahs.map((a) => quranAyahKey(surah, a))}
            label={isMultiSelect ? rangeLabel : `${surahMeta.name} ${surah}:${anchorAyah}`}
            anchorLabel={`${surahMeta.name} ${surah}:${anchorAyah}`}
            unitLabel="ayah"
            rangeMode={quranSelection.active}
            onToggleRangeMode={toggleQuranRangeMode}
            getCopyText={() =>
              formatQuranPassageCopy({
                surah,
                surahName: surahMeta.name,
                ayahs: selectedAyahs,
                ayahTexts: selectedAyahs.map((a) => ayahs?.[a - 1] ?? ""),
                arabicTexts: arabicAyahs ? selectedAyahs.map((a) => arabicAyahs[a - 1] ?? "") : null,
                translationLabel: meta?.shortLabel ?? quranTranslation,
              })
            }
            onViewOnTimeline={() => handleViewOnTimeline(anchorAyah ?? null)}
            timelineTitle={`View ${timelineTarget.label} on the timeline`}
            onAsk={() => {
              const passageLabel = isMultiSelect
                ? rangeLabel
                : `${surahMeta.name} ${surah}:${anchorAyah}`;
              useAskWindow
                .getState()
                .requestAskPrompt(buildAskPassagePrompt(passageLabel, "ayah"));
            }}
            askLabel={askLabel}
            askTitle={`${askLabel} about ${
              isMultiSelect ? rangeLabel : `${surahMeta.name} ${surah}:${anchorAyah}`
            }`}
            onCompare={() => setCompareModalAyahs([...selectedAyahs])}
            compareLabel={`Compare ${quranCatalog.length}`}
            compareTitle={
              isMultiSelect
                ? `Compare passage across all ${quranCatalog.length} Quran translations`
                : `Compare all ${quranCatalog.length} Quran translations`
            }
            onClose={() => {
              setDockOpen(false);
              exitQuranRangeMode();
            }}
            onClear={() => {
              clearQuranSelection();
              setDockOpen(false);
            }}
          />
        </div>
      ) : null}

      {compareModalAyahs != null && compareModalAyahs.length > 0 ? (
        <QuranCompareModal
          surah={surah}
          ayahs={compareModalAyahs}
          onClose={() => setCompareModalAyahs(null)}
        />
      ) : null}

      {pickerOpen ? (
        <ModalShell
          size="md"
          height="tall"
          title="Surahs (1–114)"
          titleId="quran-surah-picker-title"
          closeLabel="Close surah picker"
          onClose={() => setPickerOpen(false)}
        >
          <div className="space-y-4">
            <label className="sr-only" htmlFor="surah-filter">
              Filter surahs
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-muted"
                aria-hidden="true"
              />
              <input
                id="surah-filter"
                value={surahFilter}
                onChange={(event) => setSurahFilter(event.target.value)}
                placeholder="Filter by number, Arabic, or English name"
                className="min-h-11 w-full rounded-md border border-border bg-inset py-2 pr-12 pl-9 text-base text-fg placeholder:text-fg-muted desk:text-sm"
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
                      type="button"
                      aria-current={item.number === surah ? "true" : undefined}
                      className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-sm active:bg-inset ${
                        item.number === surah ? "bg-highlight font-semibold" : "hover:bg-inset"
                      }`}
                      onClick={() => {
                        openQuranPassage(item.number, null, null, {
                          openReader: true,
                          keepSelection: true,
                        });
                        setPickerOpen(false);
                      }}
                    >
                      <span className="min-w-0 flex-1 truncate">
                        <span className="font-semibold text-accent tabular-nums">{item.number}.</span>{" "}
                        <span className="font-medium text-fg">{item.name}</span>{" "}
                        <span className="text-xs text-fg-muted">— {item.englishName}</span>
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
        </ModalShell>
      ) : null}
    </section>
  );
}
