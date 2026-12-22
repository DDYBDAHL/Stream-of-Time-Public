import { useEffect, useMemo, useRef, useState } from "react";
import { Bookmark, ChevronLeft, ChevronRight, Compass, Search, StickyNote, X } from "lucide-react";
import { PassageStudyDock } from "@/components/passage-study-dock";
import { QuranCompareModal } from "@/components/quran-compare-modal";
import { ReaderTypographyPopover } from "@/components/reader-typography-popover";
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
  const scroller = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const swipeStartRef = useRef<{ x: number; y: number; at: number } | null>(null);
  const prevSurahRef = useRef(surah);
  const prevScrollSurahRef = useRef(surah);
  const prevAyahRef = useRef<number | null>(ayah);
  const prevDockOpenRef = useRef(dockOpen);
  const pendingSurahResetRef = useRef(false);
  const pendingAyahScrollRef = useRef(ayah != null);
  const surahMeta = SURAHS[surah - 1];
  const typo = readerTypographyClasses(readerPrefs);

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
      ? "text-lg"
      : readerPrefs.fontSize === "lg"
        ? "text-2xl @[44rem]:text-[26px]"
        : readerPrefs.fontSize === "xl"
          ? "text-[26px] @[44rem]:text-[30px]"
          : "text-xl @[44rem]:text-2xl";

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
        compactMobile && !dockOpenRef.current && headerVisibleRef.current ? 132 : 0;

      const didScroll = scrollVerseIntoViewIfNeeded(scroller.current, node, {
        topInset: topOcclusion,
        bottomInset: bottomOcclusion,
        margin: 16,
      });
      if (didScroll || surahChanged) {
        syncProgrammaticScroll({ reveal: surahChanged, durationMs: 600 });
      }
    }
  }, [
    surah,
    ayah,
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
    const needle = surahFilter.trim().toLowerCase();
    if (!needle) return SURAHS;
    return SURAHS.filter(
      (item) =>
        String(item.number) === needle ||
        item.name.toLowerCase().includes(needle) ||
        item.englishName.toLowerCase().includes(needle),
    );
  }, [surahFilter]);

  return (
    <section
      id="quran-reader"
      className="relative flex h-full min-h-0 flex-col overflow-hidden bg-surface text-fg"
      aria-label="Quran parallel reader"
    >
      {!compactMobile ? (
        <header
          ref={headerRef}
          data-reader-header="quran"
          data-header-visible={headerVisible ? "true" : "false"}
          aria-hidden={!headerVisible}
          onFocus={revealHeader}
          style={{
            paddingTop: topInset + 12,
            transform: headerVisible ? "translate3d(0, 0, 0)" : "translate3d(0, -100%, 0)",
          }}
          className={`absolute inset-x-0 top-0 z-20 border-b border-border bg-surface px-4 pb-3 transition-transform duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${
            headerVisible ? (scrolled ? "shadow-sm" : "") : "pointer-events-none"
          }`}
        >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-serif text-xl text-balance">
              Surah {surahMeta.number} · {surahMeta.name}
              <span dir="rtl" lang="ar" className="ml-2 text-base font-normal text-accent">
                {surahMeta.arabicName}
              </span>
            </p>
            <p className="mt-0.5 text-xs text-fg-muted">
              {surahMeta.englishName} · {surahMeta.revelation} · {surahMeta.ayahs} ayahs
            </p>
          </div>
          {!hideCloseButton ? (
            <button
              type="button"
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-md border border-border text-fg-soft hover:bg-inset hover:text-fg"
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
            className="rounded-md border border-border bg-inset px-3 py-2 text-sm text-fg hover:bg-subtle/70"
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
            aria-label="Quran edition"
            value={quranTranslation}
            onChange={(event) => setQuranTranslation(event.target.value as QuranTranslationId)}
            className="min-h-10 rounded-md border border-border bg-inset px-2 text-sm text-fg"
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
            className={`inline-flex h-10 items-center gap-1 rounded-md border px-2.5 text-xs font-medium transition-colors ${
              quranArabic
                ? "border-accent bg-fg text-fg-inverse"
                : "border-border bg-inset text-fg hover:bg-subtle/70"
            }`}
          >
            <span dir="rtl" lang="ar" className="text-sm leading-none">
              عربي
            </span>
            <span>Arabic</span>
          </button>
          <ReaderTypographyPopover onOpenChange={setTypographyOpen} />
        </div>

        {selectedParallel && selectedParallel.surahRefs.length > 0 ? (
          <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-1" aria-label="Parallel passages">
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
                  className={`shrink-0 rounded-md border px-2 py-1 text-xs transition-colors ${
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

        <div className="mt-2 flex items-center gap-2 overflow-x-auto pb-1" aria-label="Quran parallels on the map">
          <button
            type="button"
            data-quran-view-timeline="true"
            onClick={() => handleViewOnTimeline(hasSelection ? (anchorAyah ?? null) : null)}
            title={`Jump to ${timelineTarget.label} on the timeline`}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-accent/40 bg-accent/10 px-3 py-1.5 text-xs font-medium text-accent hover:bg-accent/15"
          >
            <Compass className="size-3.5" aria-hidden="true" />
            <span>View on Timeline</span>
          </button>
          {chips.length === 0 ? (
            <>
              <span className="shrink-0 text-xs text-fg-muted">No timeline figure in this surah.</span>
              {[
                { surah: 2, label: "Surah 2 · Al-Baqarah" },
                { surah: 12, label: "Surah 12 · Yusuf" },
                { surah: 19, label: "Surah 19 · Maryam" },
                { surah: 28, label: "Surah 28 · Al-Qasas" },
              ].map((target) => (
                <button
                  key={target.surah}
                  type="button"
                  className="shrink-0 rounded-full border border-border bg-inset px-2.5 py-1 text-xs text-accent hover:bg-subtle/70"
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
                  className="shrink-0 rounded-full border border-border bg-inset px-3 py-1.5 text-xs text-fg hover:bg-subtle/70"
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
          <Search className="pointer-events-none absolute top-3 left-3 size-4 text-fg-muted" aria-hidden="true" />
          <input
            id="quran-search"
            value={query}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={`Search ${meta?.shortLabel ?? quranTranslation}`}
            className="w-full rounded-md border border-border bg-inset py-2 pr-10 pl-9 text-sm text-fg placeholder:text-fg-muted"
          />
          {query ? (
            <button
              type="button"
              className="absolute top-1 right-1 inline-flex size-9 items-center justify-center text-fg-muted hover:text-fg"
              aria-label="Clear Quran search"
              onClick={() => setQuery("")}
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          ) : null}
          {query.trim().length >= 3 ? (
            <div className="absolute inset-x-0 top-full z-30 mt-1 max-h-40 overflow-y-auto rounded-md border border-border bg-surface shadow-[var(--shadow-popover)]">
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
                        className="block w-full px-3 py-2 text-left text-sm hover:bg-highlight"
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
                        <span className="mt-0.5 block text-fg-soft">{hit.text}</span>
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
          if (!compactMobile || event.touches.length !== 1) return;
          const t = event.touches[0];
          swipeStartRef.current = { x: t.clientX, y: t.clientY, at: Date.now() };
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
            if (dx < 0 && surah < SURAHS.length) stepSurah(1);
            else if (dx > 0 && surah > 1) stepSurah(-1);
          }
        }}
        className="min-h-0 flex-1 overflow-y-auto px-4 pb-4"
        style={{
          paddingTop: (compactMobile ? topInset : headerHeight) + 16,
          paddingBottom: compactMobile && !(dockOpen && hasSelection) ? 148 : 20,
          scrollPaddingTop: (compactMobile ? topInset : headerHeight) + 12,
        }}
      >
        {error ? (
          <div className="mx-auto max-w-2xl">
            <p className="text-sm text-fg">{error}</p>
            <button
              type="button"
              className="mt-3 rounded-md bg-accent-solid px-3 py-2 text-sm font-semibold text-on-accent"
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
          <p className="mx-auto max-w-2xl text-sm text-fg-soft">
            Opening {meta?.label ?? quranTranslation}…
          </p>
        ) : (
          <article className="mx-auto max-w-2xl">
            {compactMobile ? (
              <div className="mb-4 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-serif text-base font-semibold italic text-fg-soft">
                    {surahMeta.englishName} · {surahMeta.revelation}
                  </p>
                  <p className="mt-0.5 flex items-baseline gap-2">
                    <span className="font-serif text-3xl leading-none font-normal text-fg-muted select-none">
                      {surahMeta.number}
                    </span>
                    <span className="font-serif text-xl text-fg">{surahMeta.name}</span>
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <span dir="rtl" lang="ar" className="text-xl text-accent">
                    {surahMeta.arabicName}
                  </span>
                  <button
                    type="button"
                    data-quran-view-timeline="true"
                    onClick={() => handleViewOnTimeline(hasSelection ? (anchorAyah ?? null) : null)}
                    title={`View ${timelineTarget.label} on the timeline`}
                    className="inline-flex min-h-8 items-center gap-1 rounded-full border border-accent/35 bg-accent/10 px-2.5 py-1 text-[11px] font-medium text-accent hover:bg-accent/15"
                  >
                    <Compass className="size-3" aria-hidden="true" />
                    <span>View on Timeline</span>
                  </button>
                </div>
              </div>
            ) : null}

            {quranArabic && arabicError ? (
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-inset/70 px-3 py-2 text-xs text-fg">
                <span>{arabicError}</span>
                <button
                  type="button"
                  className="rounded border border-border bg-surface px-2 py-1 font-medium text-accent hover:bg-inset"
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
              <p className="mb-3 text-xs text-fg-muted">Loading Uthmani Arabic script…</p>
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
                      className={`verse-touch-target mr-1.5 inline box-decoration-clone cursor-pointer rounded px-0.5 py-0.5 text-left transition-colors ${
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
                        selectAyah(event.shiftKey, event.metaKey || event.ctrlKey);
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          selectAyah(event.shiftKey, event.metaKey || event.ctrlKey);
                        }
                      }}
                    >
                      <sup className="mr-1 font-sans text-xs text-accent">
                        {number}
                        {isBookmarked ? (
                          <Bookmark
                            className="ml-0.5 inline size-2.5 fill-current text-accent"
                            aria-label="Bookmarked"
                          />
                        ) : null}
                        {hasNote ? (
                          <StickyNote
                            className="ml-0.5 inline size-2.5 text-accent"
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
                        className={`verse-touch-target flex w-full items-start justify-between gap-2 rounded-md px-2 py-1.5 text-left ${typo.fontClass} ${typo.sizeClass} ${typo.leadingClass} ${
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
                          selectQuranAyah(number, {
                            shiftKey: event.shiftKey,
                            toggleKey: event.metaKey || event.ctrlKey,
                            openReader: !hideCloseButton,
                          });
                          setDockOpen(true);
                        }}
                      >
                        <span className="min-w-0 flex-1">
                          {arabicText ? (
                            <span
                              dir="rtl"
                              lang="ar"
                              data-quran-arabic-text="true"
                              className={`font-arabic ${arabicSizeClass} mb-1 block text-right text-fg`}
                            >
                              {arabicText}
                            </span>
                          ) : null}
                          <sup className="mr-1 font-sans text-xs text-accent">{number}</sup>
                          {text}
                        </span>
                        {isBookmarked || hasNote ? (
                          <span className="mt-1.5 flex shrink-0 items-center gap-1 text-fg-muted">
                            {isBookmarked ? (
                              <Bookmark
                                className="size-3 fill-current text-accent"
                                aria-label="Bookmarked"
                              />
                            ) : null}
                            {hasNote ? (
                              <StickyNote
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
              {meta?.note} Arabic Uthmani script: Tanzil Project (tanzil.net), CC BY 3.0. Quranic parallels sit beside the Ussher / Hebrew-text chronology without altering its dates.
            </footer>
          </article>
        )}
      </div>

      {dockOpen && hasSelection && anchorAyah != null ? (
        <div
          className={
            compactMobile
              ? "z-30 shrink-0 bg-chrome pb-[max(env(safe-area-inset-bottom),0.5rem)]"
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
            onCompare={() => setCompareModalAyahs([...selectedAyahs])}
            compareLabel="Compare 2"
            compareTitle={
              isMultiSelect
                ? "Compare passage across Talal Itani & Pickthall"
                : "Compare Talal Itani & Pickthall"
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
        <div
          className="absolute inset-0 z-30 flex items-end bg-scrim desk:items-center desk:justify-center"
          role="presentation"
          onClick={() => setPickerOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Choose a surah"
            className="flex max-h-[82%] w-full flex-col rounded-t-lg border border-border bg-surface p-4 text-fg shadow-[var(--shadow-popover)] desk:max-w-lg desk:rounded-lg"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-serif text-xl">Surahs (1–114)</h2>
              <button
                type="button"
                className="inline-flex size-11 items-center justify-center rounded-md text-fg hover:bg-inset"
                aria-label="Close surah picker"
                onClick={() => setPickerOpen(false)}
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
            <label className="sr-only" htmlFor="surah-filter">
              Filter surahs
            </label>
            <input
              id="surah-filter"
              value={surahFilter}
              onChange={(event) => setSurahFilter(event.target.value)}
              placeholder="Filter by number, Arabic name, or English title"
              className="mb-3 w-full rounded-md border border-border bg-inset px-3 py-2 text-sm text-fg placeholder:text-fg-muted"
            />
            <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto">
              {filteredSurahs.map((item) => (
                <li key={item.number}>
                  <button
                    type="button"
                    className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-sm ${
                      item.number === surah ? "bg-highlight" : "hover:bg-inset"
                    }`}
                    onClick={() => {
                      openQuranPassage(item.number, null, null, {
                        openReader: true,
                        keepSelection: true,
                      });
                      setPickerOpen(false);
                    }}
                  >
                    <span className="min-w-0 truncate">
                      <span className="font-semibold text-accent">{item.number}.</span>{" "}
                      <span className="font-medium text-fg">{item.name}</span>{" "}
                      <span className="text-xs text-fg-muted">— {item.englishName}</span>
                    </span>
                    <span className="shrink-0 text-xs text-fg-muted">{item.ayahs}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}
    </section>
  );
}
