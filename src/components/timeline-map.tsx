import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  BookMarked,
  BookOpen,
  Crosshair,
  GitFork,
  Globe,
  History,
  Info,
  MapPin,
  Minus,
  Plus,
  Scale,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { ChronologyGuideModal } from "@/components/chronology-guide-modal";
import { DetailPanel } from "@/components/detail-panel";
import { JourneyBar } from "@/components/journey-bar";
import { TimeSliceInspector } from "@/components/time-slice-inspector";
import {
  TimelineFiltersBody,
  TimelineFiltersPopover,
  TimelineFiltersResetButton,
} from "@/components/timeline-filters-popover";
import { ModalShell } from "@/components/ui/modal-shell";
import { BANDS, RULER_H, type BandId } from "@/data/bands";
import { RECORDS, recordById } from "@/data/timeline";
import { compareRecords, type RecordComparison } from "@/lib/compare-records";
import type { RecentSpot } from "@/lib/recent-spots";
import { useStream } from "@/lib/store";
import { parseStudyKey } from "@/lib/study-data";
import { useStudyStore } from "@/lib/study-store";
import { recordsAtYear, yearFromStageX } from "@/lib/time-slice";
import { computeTimelineArcs, type TimelineArc } from "@/lib/timeline-arcs";
import { countActiveFilters, isQuranParallelRecord } from "@/lib/timeline-filters";
import {
  CLICK_SUPPRESS_MS,
  hasExceededDragThreshold,
  shouldIgnorePanStart,
  shouldSuppressClick,
  type ClickSuppressState,
} from "@/lib/timeline-gesture";
import {
  ITEM_H,
  TOUCH_ITEM_H,
  precomputeTimelineTracks,
  projectTimelineLayout,
  type BandLayout,
  type PlacedCluster,
  type PlacedItem,
} from "@/lib/timeline-layout";
import {
  MAX_PX,
  appendVelocitySample,
  clamp,
  clampOrigin,
  computeBandScrollTop,
  computeReleaseVelocity,
  minPx,
  originPreservingCenter,
  stepInertia,
  viewportCenterIndex,
  type VelocitySample,
} from "@/lib/timeline-viewport";
import { SPAN, formatAnnoMundi, formatSpan, formatYear, fromIndex, toIndex } from "@/lib/years";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
  );
}

function yearAt(index: number) {
  if (index < 4004) return index - 4004;
  return index - 4003;
}

export interface TimelineMapProps {
  onNavigateSpot?: (spot: RecentSpot) => void;
  onOpenBible?: () => void;
  detailSheetOpen?: boolean;
  onOpenDetails?: () => void;
}

export function TimelineMap({
  onNavigateSpot,
  onOpenBible,
  detailSheetOpen = false,
  onOpenDetails,
}: TimelineMapProps = {}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const panSurfaceRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const measuredWidthRef = useRef<number | null>(null);
  const [width, setWidth] = useState(960);
  const [openClusterId, setOpenClusterId] = useState<string | null>(null);
  const [chronologyOpen, setChronologyOpen] = useState(false);
  const [hoverYear, setHoverYear] = useState<number | null>(null);
  const [scrubYear, setScrubYear] = useState<number | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [pendingBandScroll, setPendingBandScroll] = useState<{ bandId: BandId; seq: number } | null>(
    null,
  );

  const originIndex = useStream((state) => state.originIndex);
  const pxPerYear = useStream((state) => state.pxPerYear);
  const selectedId = useStream((state) => state.selectedId);
  const narrow = useStream((state) => state.narrow);
  const highlightedIds = useStream((state) => state.highlightedIds);
  const pendingFocusIndex = useStream((state) => state.pendingFocusIndex);
  const pendingRange = useStream((state) => state.pendingRange);
  const filters = useStream((state) => state.filters);
  const showArcs = useStream((state) => state.showArcs);
  const pinnedYear = useStream((state) => state.pinnedYear);
  const compareId = useStream((state) => state.compareId);
  const pickingCompare = useStream((state) => state.pickingCompare);
  const activeJourneyId = useStream((state) => state.activeJourneyId);
  const recentSpots = useStream((state) => state.recentSpots);
  const zoomCmd = useStream((state) => state.zoomCmd);
  const setOriginIndex = useStream((state) => state.setOriginIndex);
  const setPxPerYear = useStream((state) => state.setPxPerYear);
  const selectRecord = useStream((state) => state.selectRecord);
  const closeDetail = useStream((state) => state.closeDetail);
  const jumpToYear = useStream((state) => state.jumpToYear);
  const consumeFocus = useStream((state) => state.consumeFocus);
  const consumeRange = useStream((state) => state.consumeRange);
  const setPinnedYear = useStream((state) => state.setPinnedYear);
  const toggleShowArcs = useStream((state) => state.toggleShowArcs);
  const toggleWorldHistory = useStream((state) => state.toggleWorldHistory);
  const jumpToRecentSpot = useStream((state) => state.jumpToRecentSpot);
  const clearRecentSpots = useStream((state) => state.clearRecentSpots);
  const setCompareId = useStream((state) => state.setCompareId);
  const cancelPickingCompare = useStream((state) => state.cancelPickingCompare);

  const itemH = narrow ? TOUCH_ITEM_H : ITEM_H;

  const originRef = useRef(originIndex);
  const pxRef = useRef(pxPerYear);
  const widthRef = useRef(width);
  const lastZoomCmd = useRef(zoomCmd);
  originRef.current = originIndex;
  pxRef.current = pxPerYear;
  widthRef.current = width;

  const inertiaRafRef = useRef<number | null>(null);
  const panAnimRef = useRef<number | null>(null);

  const cancelInertia = useCallback(() => {
    if (inertiaRafRef.current != null) {
      cancelAnimationFrame(inertiaRafRef.current);
      inertiaRafRef.current = null;
    }
  }, []);

  const cancelPanAnimation = useCallback(() => {
    if (panAnimRef.current != null) {
      cancelAnimationFrame(panAnimRef.current);
      panAnimRef.current = null;
    }
  }, []);

  const cancelAnimations = useCallback(() => {
    cancelInertia();
    cancelPanAnimation();
  }, [cancelInertia, cancelPanAnimation]);

  useEffect(() => cancelAnimations, [cancelAnimations]);

  const zoomAt = useCallback(
    (cursor: number, factor: number, viewWidth: number) => {
      const currentPx = pxRef.current;
      const nextPx = clamp(currentPx * factor, minPx(viewWidth), MAX_PX);
      const indexUnder = originRef.current + cursor / currentPx;
      const nextOrigin = indexUnder - cursor / nextPx;
      setPxPerYear(nextPx);
      setOriginIndex(clampOrigin(nextOrigin, nextPx, viewWidth));
    },
    [setOriginIndex, setPxPerYear],
  );

  const syncStageWidth = useCallback(() => {
    const stage = stageRef.current;
    if (!stage || stage.clientWidth <= 0) return;
    const nextWidth = Math.max(240, stage.clientWidth);
    const prevWidth = measuredWidthRef.current;
    measuredWidthRef.current = nextWidth;
    if (
      prevWidth !== null &&
      prevWidth !== nextWidth &&
      useStream.getState().pendingFocusIndex == null
    ) {
      cancelAnimations();
      const nextOrigin = originPreservingCenter(
        originRef.current,
        pxRef.current,
        prevWidth,
        nextWidth,
      );
      originRef.current = nextOrigin;
      setOriginIndex(nextOrigin);
    }
    widthRef.current = nextWidth;
    setWidth((current) => (current === nextWidth ? current : nextWidth));
  }, [setOriginIndex, cancelAnimations]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const observer = new ResizeObserver(() => {
      syncStageWidth();
    });
    observer.observe(stage);
    syncStageWidth();
    return () => observer.disconnect();
  }, [syncStageWidth]);

  useIsomorphicLayoutEffect(() => {
    syncStageWidth();
  }, [selectedId, narrow, syncStageWidth]);

  useEffect(() => {
    if (pendingFocusIndex == null) return;
    cancelAnimations();
    const stage = stageRef.current;
    const viewWidth =
      stage && stage.clientWidth > 0 ? Math.max(240, stage.clientWidth) : widthRef.current;
    if (stage && stage.clientWidth > 0) {
      measuredWidthRef.current = viewWidth;
      widthRef.current = viewWidth;
      setWidth((current) => (current === viewWidth ? current : viewWidth));
    }
    const targetOrigin = clampOrigin(
      pendingFocusIndex - (viewWidth * 0.36) / pxRef.current,
      pxRef.current,
      viewWidth,
    );
    const activeSelectedId = useStream.getState().selectedId;
    const activeRecord = activeSelectedId ? recordById(activeSelectedId) : undefined;
    if (activeRecord) {
      setPendingBandScroll((prev) => ({
        bandId: activeRecord.band,
        seq: (prev?.seq ?? 0) + 1,
      }));
    }
    consumeFocus();

    const startOrigin = originRef.current;
    const pixelDelta = Math.abs(targetOrigin - startOrigin) * pxRef.current;
    if (prefersReducedMotion() || pixelDelta < 2 || typeof requestAnimationFrame === "undefined") {
      originRef.current = targetOrigin;
      setOriginIndex(targetOrigin);
      return;
    }

    const durationMs = 380;
    const startTime = performance.now();
    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = clamp(elapsed / durationMs, 0, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = startOrigin + (targetOrigin - startOrigin) * eased;
      originRef.current = next;
      setOriginIndex(next);
      if (t < 1) {
        panAnimRef.current = requestAnimationFrame(tick);
      } else {
        panAnimRef.current = null;
      }
    };
    panAnimRef.current = requestAnimationFrame(tick);
  }, [pendingFocusIndex, setOriginIndex, consumeFocus, cancelAnimations]);

  useEffect(() => {
    if (!pendingRange) return;
    cancelAnimations();
    const stage = stageRef.current;
    const viewWidth =
      stage && stage.clientWidth > 0 ? Math.max(240, stage.clientWidth) : widthRef.current;
    if (stage && stage.clientWidth > 0) {
      measuredWidthRef.current = viewWidth;
      widthRef.current = viewWidth;
      setWidth((current) => (current === viewWidth ? current : viewWidth));
    }
    const spanYears = Math.max(30, pendingRange.endIndex - pendingRange.startIndex);
    const targetPx = clamp((viewWidth * 0.72) / spanYears, minPx(viewWidth), MAX_PX);
    const midIndex = (pendingRange.startIndex + pendingRange.endIndex) / 2;
    const nextOrigin = clampOrigin(midIndex - viewWidth / 2 / targetPx, targetPx, viewWidth);
    pxRef.current = targetPx;
    originRef.current = nextOrigin;
    setPxPerYear(targetPx);
    setOriginIndex(nextOrigin);
    consumeRange();
  }, [pendingRange, setPxPerYear, setOriginIndex, consumeRange, cancelAnimations]);

  useEffect(() => {
    if (!zoomCmd || zoomCmd === lastZoomCmd.current) return;
    cancelAnimations();
    lastZoomCmd.current = zoomCmd;
    const stage = stageRef.current;
    const viewWidth = stage?.clientWidth || widthRef.current;
    const factor = useStream.getState().zoomFactor;
    const currentPx = pxRef.current;
    const nextPx = clamp(currentPx * factor, minPx(viewWidth), MAX_PX);
    const center = viewportCenterIndex(originRef.current, currentPx, viewWidth);
    const nextOrigin = clampOrigin(center - viewWidth / 2 / nextPx, nextPx, viewWidth);
    setPxPerYear(nextPx);
    originRef.current = nextOrigin;
    setOriginIndex(nextOrigin);
  }, [zoomCmd, setOriginIndex, setPxPerYear, cancelAnimations]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      cancelAnimations();
      setOpenClusterId(null);
      const rect = stage.getBoundingClientRect();
      const cursor = event.clientX - rect.left;
      if (!event.ctrlKey && Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
        const next = originRef.current + event.deltaX / pxRef.current;
        setOriginIndex(clampOrigin(next, pxRef.current, rect.width));
        return;
      }
      const factor = Math.exp(-event.deltaY * 0.0014);
      zoomAt(cursor, factor, rect.width);
    };
    stage.addEventListener("wheel", onWheel, { passive: false });
    return () => stage.removeEventListener("wheel", onWheel);
  }, [setOriginIndex, zoomAt, cancelAnimations]);

  useEffect(() => {
    setOpenClusterId(null);
  }, [pxPerYear]);

  useEffect(() => {
    if (!openClusterId && !filtersOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setOpenClusterId(null);
        setFiltersOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openClusterId, filtersOpen]);

  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef<{
    pointerId: number;
    pointerType: string;
    x: number;
    y: number;
    origin: number;
    scrollTop: number;
    moved: boolean;
    captured: boolean;
    samples: VelocitySample[];
  } | null>(null);
  const pinchRef = useRef<{ dist: number; origin: number; px: number; mid: number } | null>(null);
  const gesturePinchedRef = useRef(false);
  const suppressClickRef = useRef<ClickSuppressState>({ active: false, expiresAt: 0 });

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    cancelAnimations();
    suppressClickRef.current = { active: false, expiresAt: 0 };
    if (shouldIgnorePanStart(event.target)) return;
    const now = performance.now();
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 1) {
      drag.current = {
        pointerId: event.pointerId,
        pointerType: event.pointerType,
        x: event.clientX,
        y: event.clientY,
        origin: originRef.current,
        scrollTop: scrollRef.current?.scrollTop ?? 0,
        moved: false,
        captured: false,
        samples: [{ x: event.clientX, y: event.clientY, time: now }],
      };
      return;
    }
    if (pointers.current.size >= 2) {
      gesturePinchedRef.current = true;
      drag.current = null;
      setOpenClusterId(null);
      setHoverYear(null);
      const pts = [...pointers.current.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const stageRect = (stageRef.current ?? event.currentTarget).getBoundingClientRect();
      const mid = (pts[0].x + pts[1].x) / 2 - stageRect.left;
      pinchRef.current =
        dist > 0 ? { dist, origin: originRef.current, px: pxRef.current, mid } : null;
      for (const pid of pointers.current.keys()) {
        try {
          if (!panSurfaceRef.current?.hasPointerCapture(pid)) {
            panSurfaceRef.current?.setPointerCapture(pid);
          }
        } catch {
          // Ignore synthetic or non-capturable pointers
        }
      }
    }
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size >= 2) {
      setOpenClusterId(null);
      const pts = [...pointers.current.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const last = pinchRef.current;
      const stageRect = (stageRef.current ?? event.currentTarget).getBoundingClientRect();
      const stageWidth = Math.max(240, stageRect.width);
      const mid = (pts[0].x + pts[1].x) / 2 - stageRect.left;
      if (!last || last.dist <= 0) {
        if (dist > 0) {
          pinchRef.current = { dist, origin: originRef.current, px: pxRef.current, mid };
        }
        return;
      }
      const nextPx = clamp((last.px * dist) / last.dist, minPx(stageWidth), MAX_PX);
      const indexUnder = last.origin + last.mid / last.px;
      const nextOrigin = clampOrigin(indexUnder - mid / nextPx, nextPx, stageWidth);
      pxRef.current = nextPx;
      originRef.current = nextOrigin;
      setPxPerYear(nextPx);
      setOriginIndex(nextOrigin);
      return;
    }
    if (!drag.current || drag.current.pointerId !== event.pointerId) return;
    const now = performance.now();
    const rawDx = event.clientX - drag.current.x;
    const rawDy = event.clientY - drag.current.y;
    const absDx = Math.abs(rawDx);
    const absDy = Math.abs(rawDy);
    const dx = absDy > absDx * 2.5 && absDy > 12 ? rawDx * 0.25 : rawDx;
    const dy = absDx > absDy * 2.5 && absDx > 12 ? rawDy * 0.25 : rawDy;
    drag.current.samples = appendVelocitySample(drag.current.samples, {
      x: event.clientX,
      y: event.clientY,
      time: now,
    });
    if (!drag.current.moved) {
      if (!hasExceededDragThreshold(rawDx, rawDy, drag.current.pointerType)) return;
      drag.current.moved = true;
      setOpenClusterId(null);
      setHoverYear(null);
      try {
        panSurfaceRef.current?.setPointerCapture(event.pointerId);
        drag.current.captured = true;
      } catch {
        // Ignore synthetic or non-capturable pointers
      }
    }
    const viewWidth = stageRef.current?.clientWidth || widthRef.current;
    const next = clampOrigin(drag.current.origin - dx / pxRef.current, pxRef.current, viewWidth);
    originRef.current = next;
    setOriginIndex(next);
    if (scrollRef.current) {
      scrollRef.current.scrollTop = drag.current.scrollTop - dy;
    }
  }

  function finishPointer(event: React.PointerEvent<HTMLDivElement>, allowInertia: boolean) {
    if (!pointers.current.has(event.pointerId)) return;
    try {
      if (panSurfaceRef.current?.hasPointerCapture(event.pointerId)) {
        panSurfaceRef.current.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore release errors
    }
    pointers.current.delete(event.pointerId);
    const finishedDrag = drag.current;
    const wasPinch = gesturePinchedRef.current;
    const wasGesture = Boolean(finishedDrag?.moved || wasPinch);
    if (pointers.current.size < 2) pinchRef.current = null;
    if (pointers.current.size === 1) {
      const [remId, remPos] = [...pointers.current.entries()][0]!;
      drag.current = {
        pointerId: remId,
        pointerType: event.pointerType,
        x: remPos.x,
        y: remPos.y,
        origin: originRef.current,
        scrollTop: scrollRef.current?.scrollTop ?? 0,
        moved: true,
        captured: true,
        samples: [{ x: remPos.x, y: remPos.y, time: performance.now() }],
      };
      return;
    }
    if (pointers.current.size === 0) {
      const now = performance.now();
      if (wasGesture) {
        suppressClickRef.current = {
          active: true,
          expiresAt: now + CLICK_SUPPRESS_MS,
        };
      }
      drag.current = null;
      pinchRef.current = null;
      gesturePinchedRef.current = false;

      if (
        allowInertia &&
        finishedDrag?.moved &&
        !wasPinch &&
        !prefersReducedMotion() &&
        typeof requestAnimationFrame !== "undefined"
      ) {
        const release = computeReleaseVelocity(finishedDrag.samples, now);
        if (release.vx !== 0 || release.vy !== 0) {
          let vx = release.vx;
          let vy = release.vy;
          let lastTime = now;

          const tick = (frameTime: number) => {
            const dtMs = Math.max(0, frameTime - lastTime);
            lastTime = frameTime;
            const scroller = scrollRef.current;
            const viewWidth = stageRef.current?.clientWidth || widthRef.current;
            const currentScroll = scroller?.scrollTop ?? 0;
            const maxScrollTop = scroller
              ? Math.max(0, scroller.scrollHeight - scroller.clientHeight)
              : 0;

            const step = stepInertia({
              originIndex: originRef.current,
              scrollTop: currentScroll,
              vx,
              vy,
              dtMs,
              pxPerYear: pxRef.current,
              viewWidth,
              maxScrollTop,
            });

            originRef.current = step.originIndex;
            setOriginIndex(step.originIndex);
            if (scroller && maxScrollTop > 0) {
              scroller.scrollTop = step.scrollTop;
            }
            vx = step.vx;
            vy = step.vy;

            if (step.done) {
              inertiaRafRef.current = null;
              return;
            }
            inertiaRafRef.current = requestAnimationFrame(tick);
          };

          inertiaRafRef.current = requestAnimationFrame(tick);
        }
      }
    }
  }

  function onClickCapture(event: React.MouseEvent<HTMLDivElement>) {
    if (!shouldSuppressClick(suppressClickRef.current, performance.now())) return;
    event.preventDefault();
    event.stopPropagation();
    suppressClickRef.current = { active: false, expiresAt: 0 };
  }

  function onKeyDownCapture() {
    suppressClickRef.current = { active: false, expiresAt: 0 };
  }

  const highlightSet = useMemo(() => new Set(highlightedIds), [highlightedIds]);
  const tracks = useMemo(
    () =>
      precomputeTimelineTracks({
        bands: BANDS,
        records: RECORDS,
        pxPerYear,
        selectedId,
        highlightedIds,
        filters,
        compareId,
        touchCompact: narrow,
      }),
    [pxPerYear, selectedId, highlightedIds, filters, compareId, narrow],
  );
  const layout = useMemo(
    () => projectTimelineLayout(tracks, { originIndex, width }),
    [tracks, originIndex, width],
  );

  const activeSliceYear = pinnedYear ?? hoverYear;
  const sliceSnapshot = useMemo(
    () => (activeSliceYear != null ? recordsAtYear(activeSliceYear, RECORDS, filters) : null),
    [activeSliceYear, filters],
  );
  const sliceActiveSet = useMemo(
    () => (sliceSnapshot ? new Set(sliceSnapshot.activeIds) : null),
    [sliceSnapshot],
  );

  const arcs = useMemo(
    () =>
      showArcs
        ? computeTimelineArcs({
            selectedId,
            tracks,
            originIndex,
            width,
          })
        : [],
    [showArcs, selectedId, tracks, originIndex, width],
  );

  const selectedRecord = selectedId ? recordById(selectedId) : undefined;
  const compareRecord = compareId ? recordById(compareId) : undefined;
  const activeComparison = useMemo(
    () =>
      selectedRecord && compareRecord
        ? compareRecords(selectedRecord, compareRecord, RECORDS)
        : null,
    [selectedRecord, compareRecord],
  );
  const activeFilterCount = countActiveFilters(filters);
  const studyBookmarks = useStudyStore((state) => state.data.bookmarks);
  const studyNotes = useStudyStore((state) => state.data.notes);
  const studyMarkedIds = useMemo(() => {
    const ids = new Set<string>();
    for (const key of Object.keys(studyBookmarks)) {
      const target = parseStudyKey(key);
      if (target?.kind === "record" && target.recordId) ids.add(target.recordId);
    }
    for (const key of Object.keys(studyNotes)) {
      const target = parseStudyKey(key);
      if (target?.kind === "record" && target.recordId) ids.add(target.recordId);
    }
    return ids;
  }, [studyBookmarks, studyNotes]);

  const openCluster = useMemo(() => {
    if (!openClusterId) return null;
    for (const band of layout.bands) {
      const cluster = band.clusters.find((c) => c.id === openClusterId);
      if (cluster) return { band, cluster };
    }
    return null;
  }, [layout, openClusterId]);

  const activeBandId = useMemo<BandId | null>(() => {
    if (!selectedId) return null;
    return layout.bands.find((band) => band.nation?.id === selectedId)?.id ?? null;
  }, [layout.bands, selectedId]);

  const compareBandId = useMemo<BandId | null>(() => {
    if (!compareId) return null;
    return layout.bands.find((band) => band.nation?.id === compareId)?.id ?? null;
  }, [layout.bands, compareId]);

  useEffect(() => {
    if (!pendingBandScroll) return;
    const stage = stageRef.current;
    if (stage && stage.clientWidth > 0 && Math.max(240, stage.clientWidth) !== width) {
      return;
    }
    const targetBandId = pendingBandScroll.bandId;
    setPendingBandScroll(null);
    const scroller = scrollRef.current;
    const band = layout.bands.find((item) => item.id === targetBandId);
    if (!scroller || !band) return;
    const headerHeight = headerRef.current?.offsetHeight ?? RULER_H + 1;
    const targetTop = computeBandScrollTop({
      bandTop: band.top,
      bandHeight: band.height,
      headerHeight,
      scrollTop: scroller.scrollTop,
      clientHeight: scroller.clientHeight,
      scrollHeight: scroller.scrollHeight,
    });
    if (targetTop === null) return;
    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    scroller.scrollTo({
      top: targetTop,
      left: scroller.scrollLeft,
      behavior: reduceMotion ? "auto" : "smooth",
    });
  }, [pendingBandScroll, layout.bands, width]);

  const xOf = (year: number) => (toIndex(year) - originIndex) * pxPerYear;

  return (
    <section id="timeline-map" className="flex h-full min-h-0" aria-label="Timeline map">
      <div className="relative flex min-w-0 flex-1 flex-col">
        <div className="relative flex min-h-0 flex-1">
          <div ref={scrollRef} className="min-h-0 min-w-0 flex-1 overflow-y-auto">
            <div
              ref={panSurfaceRef}
              onTouchStart={() => cancelAnimations()}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={(event) => finishPointer(event, true)}
              onPointerCancel={(event) => finishPointer(event, false)}
              onClickCapture={onClickCapture}
              onKeyDownCapture={onKeyDownCapture}
              onDragStart={(event) => event.preventDefault()}
            >
              <div
                ref={headerRef}
                className="sticky top-0 z-30 flex touch-none select-none border-b border-border bg-chrome"
              >
                <div
                  data-timeline-corner="true"
                  style={{ height: RULER_H }}
                  className="w-[84px] shrink-0 border-r border-border bg-chrome px-2 py-2 desk:w-32"
                >
                  <p className="font-serif text-xs leading-tight text-fg">Stream</p>
                  <p className="font-serif text-xs leading-tight text-fg-muted">of time</p>
                </div>
                <div
                  style={{ height: RULER_H }}
                  className="relative min-w-0 flex-1 cursor-crosshair overflow-hidden bg-canvas"
                  title="Click ruler to pin a vertical time slice"
                  onClick={(event) => {
                    if (shouldSuppressClick(suppressClickRef.current, performance.now())) return;
                    cancelAnimations();
                    const rect = event.currentTarget.getBoundingClientRect();
                    const clickedYear = yearFromStageX(
                      event.clientX - rect.left,
                      originRef.current,
                      pxRef.current,
                    );
                    setFiltersOpen(false);
                    setPinnedYear(clickedYear);
                  }}
                >
                  <RulerSvg width={width} origin={originIndex} px={pxPerYear} />
                  {activeComparison ? (
                    <RulerCompareOverlay
                      comparison={activeComparison}
                      width={width}
                      xOf={xOf}
                    />
                  ) : null}
                  <RulerSliceOverlay
                    width={width}
                    xOf={xOf}
                    pinnedYear={pinnedYear}
                    hoverYear={hoverYear}
                  />
                </div>
              </div>

              <div className="flex">
                <div
                  data-swimlane-rail="true"
                  className="w-[84px] shrink-0 touch-none select-none border-r border-border bg-chrome desk:w-32"
                >
                  {layout.bands.map((band) => {
                    const nation = band.nation;
                    const nationSelected = nation != null && selectedId === nation.id;
                    const nationCompared = nation != null && compareId === nation.id;
                    const nationActive =
                      nationSelected || (nation != null && highlightSet.has(nation.id));
                    return (
                      <button
                        key={band.id}
                        type="button"
                        data-band-label={band.id}
                        data-active={nationActive ? "true" : undefined}
                        aria-pressed={nationSelected}
                        style={{ height: band.height, scrollMarginTop: RULER_H + 1 }}
                        className={`swimlane-label flex w-full items-center border-b border-border px-2 py-0 text-left ${
                          nationActive
                            ? "bg-surface shadow-[inset_3px_0_0_var(--accent)]"
                            : nationCompared
                              ? "bg-surface shadow-[inset_3px_0_0_var(--compare-accent)]"
                              : "hover:bg-surface/60"
                        }`}
                        title={`${band.label}: ${band.hint}`}
                        onClick={(event) => {
                          cancelAnimations();
                          setOpenClusterId(null);
                          setPendingBandScroll((prev) => ({
                            bandId: band.id,
                            seq: (prev?.seq ?? 0) + 1,
                          }));
                          if (nation) {
                            if (event.shiftKey && selectedId && nation.id !== selectedId) {
                              setCompareId(nation.id);
                            } else {
                              selectRecord(nation.id, { pan: false, keepPassage: true });
                            }
                          }
                        }}
                      >
                        <span
                          className="mr-1 inline-block size-2 shrink-0 rounded-full desk:mr-2"
                          style={{ background: `var(--band-${band.id}-accent)` }}
                          aria-hidden="true"
                        />
                        <span className="truncate text-xs leading-tight font-semibold text-fg">
                          {band.label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="relative min-w-0 flex-1">
                  <div
                    ref={stageRef}
                    className="map-stage timeline-canvas relative w-full overflow-hidden"
                    onClick={() => setOpenClusterId(null)}
                    onPointerMove={(event) => {
                      if (
                        event.pointerType !== "mouse" ||
                        drag.current?.moved ||
                        pointers.current.size > 0
                      ) {
                        return;
                      }
                      const rect = event.currentTarget.getBoundingClientRect();
                      setHoverYear(
                        yearFromStageX(event.clientX - rect.left, originRef.current, pxRef.current),
                      );
                    }}
                    onPointerLeave={() => setHoverYear(null)}
                  >
                    <GridSvg width={width} origin={originIndex} px={pxPerYear} />

                    {hoverYear != null && hoverYear !== pinnedYear ? (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 z-[12] border-l border-dashed"
                        style={{
                          left: xOf(hoverYear),
                          borderLeftColor: "var(--slice-line)",
                        }}
                      />
                    ) : null}

                    {pinnedYear != null ? (
                      <div
                        aria-hidden="true"
                        data-pinned-slice-line="true"
                        className="pointer-events-none absolute inset-y-0 z-[12] w-[1.5px]"
                        style={{
                          left: xOf(pinnedYear),
                          backgroundColor: "var(--accent)",
                          boxShadow: "0 0 0 2px var(--slice-glow)",
                        }}
                      />
                    ) : null}

                    {activeComparison ? (
                      <CompareBridgeOverlay
                        comparison={activeComparison}
                        xOf={xOf}
                        width={width}
                        height={layout.totalHeight}
                      />
                    ) : null}

                    {arcs.length > 0 ? (
                      <RelationshipArcsSvg
                        arcs={arcs}
                        width={width}
                        height={layout.totalHeight}
                      />
                    ) : null}

                    <OffscreenArcIndicators
                      arcs={arcs}
                      totalHeight={layout.totalHeight}
                      onSelect={(id) => selectRecord(id)}
                    />

                    {layout.bands.map((band) => {
                      const isActiveBand = band.id === activeBandId;
                      const isCompareBand = band.id === compareBandId;
                      return (
                        <div
                          key={band.id}
                          data-band-row={band.id}
                          data-active={isActiveBand ? "true" : undefined}
                          className="swimlane-row relative w-full overflow-hidden border-b"
                          style={{
                            height: band.height,
                            backgroundColor: `var(--band-${band.id}-fill)`,
                            borderBottomColor: `var(--band-${band.id}-border)`,
                          }}
                        >
                          <BandRibbon band={band} xOf={xOf} width={width} />
                          {isActiveBand || isCompareBand ? (
                            <>
                              <div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0"
                                style={{
                                  backgroundColor: `var(--band-${band.id}-accent)`,
                                  opacity: 0.12,
                                }}
                              />
                              <div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-x-0 top-0 z-10 h-[1.5px]"
                                style={{
                                  backgroundColor: isActiveBand
                                    ? "var(--accent)"
                                    : "var(--compare-accent)",
                                  opacity: 0.65,
                                }}
                              />
                              <div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-[1.5px]"
                                style={{
                                  backgroundColor: isActiveBand
                                    ? "var(--accent)"
                                    : "var(--compare-accent)",
                                  opacity: 0.65,
                                }}
                              />
                            </>
                          ) : null}
                          <BandStemsSvg width={width} band={band} />
                          {band.items.map((item) => {
                            const isSel = item.record.id === selectedId;
                            const isCmp = item.record.id === compareId;
                            const isDimmed =
                              filters.lens === "quran" &&
                              !isQuranParallelRecord(item.record) &&
                              !isSel &&
                              !isCmp;
                            const hasQuranBadge =
                              filters.lens === "quran" && isQuranParallelRecord(item.record);
                            const isStudyMarked = studyMarkedIds.has(item.record.id);
                            const isSlice = sliceActiveSet?.has(item.record.id) ?? false;
                            const handleSelect = (event: React.MouseEvent<HTMLButtonElement>) => {
                              cancelAnimations();
                              setOpenClusterId(null);
                              if (event.shiftKey && selectedId && item.record.id !== selectedId) {
                                setCompareId(item.record.id);
                                return;
                              }
                              if (narrow && !pickingCompare && item.record.id === selectedId) {
                                onOpenDetails?.();
                                return;
                              }
                              selectRecord(item.record.id);
                            };
                            return item.kind === "point" ? (
                              <PointButton
                                key={item.record.id}
                                item={item}
                                itemH={itemH}
                                stageWidth={width}
                                selected={isSel}
                                compared={isCmp}
                                highlighted={highlightSet.has(item.record.id)}
                                sliceActive={isSlice}
                                dimmed={isDimmed}
                                quranBadge={hasQuranBadge}
                                studyMarked={isStudyMarked}
                                onSelect={handleSelect}
                              />
                            ) : (
                              <SpanButton
                                key={item.record.id}
                                item={item}
                                itemH={itemH}
                                xOf={xOf}
                                selected={isSel}
                                compared={isCmp}
                                highlighted={highlightSet.has(item.record.id)}
                                sliceActive={isSlice}
                                dimmed={isDimmed}
                                quranBadge={hasQuranBadge}
                                studyMarked={isStudyMarked}
                                onSelect={handleSelect}
                              />
                            );
                          })}
                          {band.clusters.map((cluster) => (
                            <ClusterButton
                              key={cluster.id}
                              cluster={cluster}
                              itemH={itemH}
                              isOpen={cluster.id === openClusterId}
                              onToggle={() => {
                                cancelAnimations();
                                setOpenClusterId((cur) => (cur === cluster.id ? null : cluster.id));
                              }}
                            />
                          ))}
                        </div>
                      );
                    })}
                  </div>

                  {openCluster ? (
                    <ClusterPopover
                      band={openCluster.band}
                      cluster={openCluster.cluster}
                      itemH={itemH}
                      stageWidth={width}
                      totalHeight={layout.totalHeight}
                      scrollTop={scrollRef.current?.scrollTop ?? 0}
                      viewportHeight={scrollRef.current?.clientHeight ?? layout.totalHeight}
                      pxPerYear={pxPerYear}
                      onClose={() => setOpenClusterId(null)}
                      onSelectRecord={(id) => {
                        setOpenClusterId(null);
                        selectRecord(id);
                      }}
                      onZoomIn={() => {
                        const midYear =
                          (openCluster.cluster.minYear + openCluster.cluster.maxYear) / 2;
                        setOpenClusterId(null);
                        jumpToYear(midYear, Math.min(MAX_PX, Math.max(pxPerYear * 2.5, 4)));
                      }}
                    />
                  ) : null}
                </div>
              </div>
            </div>
          </div>

          {!filtersOpen ? (
            pickingCompare && selectedRecord ? (
              <div
                role="status"
                data-timeline-popover="true"
                data-compare-picker-banner="true"
                onPointerDown={(event) => event.stopPropagation()}
                onClick={(event) => event.stopPropagation()}
                className="absolute top-[60px] left-1/2 z-40 flex max-w-[calc(100%-1rem)] -translate-x-1/2 items-center gap-2 rounded-2xl border border-compare bg-surface px-3 py-2 text-xs text-fg shadow-[var(--shadow-popover)] medium:rounded-full"
              >
                <Scale
                  className="size-4 shrink-0 text-compare"
                  aria-hidden="true"
                />
                <span className="truncate">
                  <span className="hidden medium:inline">Tap any entry to compare</span>
                  <span className="medium:hidden">Compare</span> with{" "}
                  <strong>{selectedRecord.name}</strong>
                </span>
                <button
                  type="button"
                  onClick={cancelPickingCompare}
                  className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-border bg-inset px-3 text-xs font-medium hover:bg-subtle/70 active:bg-subtle desk:min-h-9"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <JourneyBar onOpenBible={onOpenBible} onInspectRecord={onOpenDetails} />
            )
          ) : null}

          {!filtersOpen && pinnedYear != null ? <TimeSliceInspector /> : null}
        </div>

        <div
          data-timeline-footer="true"
          className="@container relative border-t border-border bg-chrome px-2 py-2 desk:px-3"
        >
          {filtersOpen ? (
            narrow ? (
              <ModalShell
                size="md"
                title="Filters & Lenses"
                titleId="mobile-filters-title"
                closeLabel="Close filters"
                headerTrailing={<TimelineFiltersResetButton />}
                dataAttributes={{
                  "data-filters-popover": "true",
                  "data-timeline-popover": "true",
                }}
                onClose={() => setFiltersOpen(false)}
              >
                <TimelineFiltersBody />
              </ModalShell>
            ) : (
              <TimelineFiltersPopover onClose={() => setFiltersOpen(false)} />
            )
          ) : null}
          {narrow && selectedRecord && !detailSheetOpen && !pickingCompare && !activeJourneyId ? (
            <div
              data-selection-peek="true"
              className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-border bg-surface px-2 py-1 shadow-sm"
            >
              <button
                type="button"
                onClick={() => onOpenDetails?.()}
                className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-left transition-colors active:bg-inset"
              >
                <span
                  aria-hidden="true"
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: `var(--band-${selectedRecord.band}-accent)` }}
                />
                <span className="truncate text-sm font-semibold text-fg">
                  {selectedRecord.name}
                  {compareRecord ? (
                    <span className="font-normal text-compare"> ↔ {compareRecord.name}</span>
                  ) : null}
                </span>
              </button>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  data-selection-peek-details="true"
                  onClick={() => onOpenDetails?.()}
                  className="inline-flex min-h-11 items-center rounded-lg border border-accent/35 bg-accent/10 px-3 text-xs font-semibold text-accent hover:bg-accent/15 active:bg-accent/20"
                >
                  Details
                </button>
                <button
                  type="button"
                  aria-label={`Clear selection (${selectedRecord.name})`}
                  onClick={closeDetail}
                  className="inline-flex size-11 items-center justify-center rounded-lg text-fg-muted hover:bg-inset hover:text-fg active:bg-inset"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ) : null}
          {recentSpots.length > 0 ? (
            <div
              role="region"
              data-recent-spots="true"
              aria-label="Recent spots"
              className="mb-2 hidden items-center gap-2 overflow-x-auto pb-1 medium:flex"
            >
              <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold tracking-wide text-fg-muted uppercase">
                <History className="size-4" aria-hidden="true" />
                <span>Recent</span>
              </span>
              {recentSpots.map((spot) => (
                <button
                  key={spot.id}
                  type="button"
                  data-recent-spot={spot.id}
                  onClick={() => {
                    cancelAnimations();
                    if (onNavigateSpot) onNavigateSpot(spot);
                    else jumpToRecentSpot(spot);
                  }}
                  title={`${spot.label} · ${spot.sublabel}`}
                  className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full border border-border bg-surface px-3 text-xs font-medium text-fg transition-colors hover:border-accent hover:bg-highlight active:bg-highlight desk:min-h-9"
                >
                  {spot.kind === "bible" ? (
                    <BookOpen className="size-4 shrink-0 text-accent" aria-hidden="true" />
                  ) : spot.kind === "quran" ? (
                    <BookMarked className="size-4 shrink-0 text-accent" aria-hidden="true" />
                  ) : (
                    <MapPin className="size-4 shrink-0 text-accent" aria-hidden="true" />
                  )}
                  <span className="max-w-32 truncate">{spot.label}</span>
                </button>
              ))}
              <button
                type="button"
                data-recent-spots-clear="true"
                aria-label="Clear recent spots"
                title="Clear recent spots"
                onClick={clearRecentSpots}
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-fg-muted hover:bg-surface hover:text-fg active:bg-surface desk:size-9"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
          ) : null}
          <div className="mb-1 flex items-center justify-between gap-1 @[38rem]:gap-2">
            <button
              type="button"
              data-chronology-toggle="true"
              aria-expanded={chronologyOpen}
              aria-label="Why these dates? Open chronology guide"
              onClick={() => setChronologyOpen(true)}
              className="flex min-h-11 min-w-11 shrink items-center justify-center gap-2 rounded-md px-2 text-left text-xs leading-tight text-fg-soft hover:bg-surface/60 hover:text-fg active:bg-surface/80 @[26rem]:justify-start desk:min-h-10"
            >
              <Info className="size-4 shrink-0 text-accent" aria-hidden="true" />
              <span className="hidden truncate font-medium @[26rem]:inline @[45rem]:hidden">
                Why these dates?
              </span>
              <span className="hidden truncate @[45rem]:inline">
                Ussher / Hebrew-text tradition · <span className="text-accent underline">Why these dates?</span>
              </span>
            </button>
            <div className="flex shrink-0 items-center gap-1 @[38rem]:gap-2">
              <button
                type="button"
                data-world-history-toggle="true"
                aria-pressed={filters.showWorldHistory}
                aria-label={
                  filters.showWorldHistory
                    ? "Hide broader world history events"
                    : "Show broader world history events"
                }
                title={
                  filters.showWorldHistory
                    ? "World history shown — click for biblical history only"
                    : "Biblical history only — click to show world history context"
                }
                onClick={() => {
                  cancelAnimations();
                  setFiltersOpen(false);
                  toggleWorldHistory();
                }}
                className={`inline-flex size-11 items-center justify-center gap-1 rounded-md border text-xs font-medium transition-colors active:opacity-80 desk:size-10 @[38rem]:size-auto @[38rem]:min-h-11 desk:@[38rem]:min-h-10 @[38rem]:px-3 ${
                  filters.showWorldHistory
                    ? "border-accent bg-highlight text-fg"
                    : "border-border bg-surface text-fg-soft hover:bg-inset hover:text-fg"
                }`}
              >
                <Globe className="size-4 shrink-0" aria-hidden="true" />
                <span className="hidden @[38rem]:inline">World</span>
              </button>
              <button
                type="button"
                data-filters-toggle="true"
                aria-haspopup="dialog"
                aria-controls={filtersOpen ? "timeline-filters-popover" : undefined}
                aria-expanded={filtersOpen}
                aria-label="Filters and lenses"
                title="Filters and lenses"
                onClick={() => setFiltersOpen((open) => !open)}
                className={`relative inline-flex size-11 items-center justify-center gap-1 rounded-md border text-xs font-medium transition-colors active:opacity-80 desk:size-10 @[38rem]:size-auto @[38rem]:min-h-11 desk:@[38rem]:min-h-10 @[38rem]:px-3 ${
                  filtersOpen || activeFilterCount > 0
                    ? "border-accent bg-highlight text-fg"
                    : "border-border bg-surface text-fg hover:bg-inset"
                }`}
              >
                <SlidersHorizontal className="size-4 shrink-0" aria-hidden="true" />
                <span className="hidden @[38rem]:inline">Filters</span>
                {activeFilterCount > 0 ? (
                  <span className="absolute -top-1 -right-1 inline-flex min-w-5 items-center justify-center rounded-full bg-accent-solid px-1 text-xs leading-4 font-semibold text-on-accent tabular-nums @[38rem]:static">
                    {activeFilterCount}
                  </span>
                ) : null}
              </button>
              <button
                type="button"
                data-slice-toggle="true"
                aria-pressed={pinnedYear != null}
                aria-label={pinnedYear != null ? "Unpin time slice" : "Pin time slice"}
                title={
                  pinnedYear != null
                    ? `Unpin time slice (${formatYear(pinnedYear)})`
                    : "Pin vertical time slice at center"
                }
                onClick={() => {
                  cancelAnimations();
                  setFiltersOpen(false);
                  if (pinnedYear != null) {
                    setPinnedYear(null);
                  } else {
                    const centerIdx = clamp(
                      Math.round(viewportCenterIndex(originRef.current, pxRef.current, widthRef.current)),
                      0,
                      SPAN - 1,
                    );
                    setPinnedYear(fromIndex(centerIdx));
                  }
                }}
                className={`inline-flex size-11 items-center justify-center gap-1 rounded-md border text-xs font-medium transition-colors active:opacity-80 desk:size-10 @[38rem]:size-auto @[38rem]:min-h-11 desk:@[38rem]:min-h-10 @[38rem]:px-3 ${
                  pinnedYear != null
                    ? "border-accent bg-highlight text-fg"
                    : "border-border bg-surface text-fg hover:bg-inset"
                }`}
              >
                <Crosshair className="size-4 shrink-0" aria-hidden="true" />
                <span className="hidden @[38rem]:inline">
                  {pinnedYear != null ? formatYear(pinnedYear) : "Slice"}
                </span>
              </button>
              <button
                type="button"
                data-arcs-toggle="true"
                aria-pressed={showArcs}
                aria-label="Toggle relationship arcs"
                title={
                  selectedId
                    ? "Toggle cross-band relationship arcs"
                    : "Select an item to view cross-band relationship arcs"
                }
                onClick={toggleShowArcs}
                className={`inline-flex size-11 items-center justify-center gap-1 rounded-md border text-xs font-medium transition-colors active:opacity-80 desk:size-10 @[38rem]:size-auto @[38rem]:min-h-11 desk:@[38rem]:min-h-10 @[38rem]:px-3 ${
                  showArcs
                    ? "border-accent bg-highlight text-fg"
                    : "border-border bg-surface text-fg hover:bg-inset"
                }`}
              >
                <GitFork className="size-4 shrink-0" aria-hidden="true" />
                <span className="hidden @[38rem]:inline">Links</span>
              </button>
              <button
                type="button"
                className="inline-flex size-11 items-center justify-center rounded-md border border-border bg-surface text-fg hover:bg-inset active:bg-inset desk:size-10"
                aria-label="Zoom out"
                onClick={() => useStream.getState().requestZoom(0.8)}
              >
                <Minus className="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                className="inline-flex size-11 items-center justify-center rounded-md border border-border bg-surface text-fg hover:bg-inset active:bg-inset desk:size-10"
                aria-label="Zoom in"
                onClick={() => useStream.getState().requestZoom(1.25)}
              >
                <Plus className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>
          {chronologyOpen ? (
            <ChronologyGuideModal onClose={() => setChronologyOpen(false)} />
          ) : null}
          {(() => {
            const centerYear = Math.round(
              yearAt(viewportCenterIndex(originIndex, pxPerYear, width)),
            );
            return (
              <div
                className="relative flex h-11 cursor-pointer touch-none select-none items-center desk:h-8"
                onPointerDown={(event) => {
                  const pointerId = event.pointerId;
                  cancelAnimations();
                  setOpenClusterId(null);
                  const rect = event.currentTarget.getBoundingClientRect();
                  const scrub = (clientX: number) => {
                    const ratio = clamp((clientX - rect.left) / rect.width, 0, 1);
                    const index = ratio * SPAN - width / 2 / pxRef.current;
                    const nextOrigin = clampOrigin(index, pxRef.current, width);
                    setOriginIndex(nextOrigin);
                    setScrubYear(Math.round(yearAt(viewportCenterIndex(nextOrigin, pxRef.current, width))));
                  };
                  scrub(event.clientX);
                  const move = (ev: PointerEvent) => {
                    if (ev.pointerId !== pointerId) return;
                    scrub(ev.clientX);
                  };
                  const up = (ev: PointerEvent) => {
                    if (ev.pointerId !== pointerId) return;
                    setScrubYear(null);
                    window.removeEventListener("pointermove", move);
                    window.removeEventListener("pointerup", up);
                    window.removeEventListener("pointercancel", up);
                  };
                  window.addEventListener("pointermove", move);
                  window.addEventListener("pointerup", up);
                  window.addEventListener("pointercancel", up);
                }}
                role="slider"
                aria-label="Century scrubber"
                aria-valuemin={-4004}
                aria-valuemax={1900}
                aria-valuenow={centerYear}
                aria-valuetext={formatYear(centerYear)}
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === "ArrowLeft") {
                    event.preventDefault();
                    cancelAnimations();
                    setOriginIndex(clampOrigin(originIndex - 80 / pxPerYear, pxPerYear, width));
                  } else if (event.key === "ArrowRight") {
                    event.preventDefault();
                    cancelAnimations();
                    setOriginIndex(clampOrigin(originIndex + 80 / pxPerYear, pxPerYear, width));
                  } else if (event.key === "PageUp") {
                    event.preventDefault();
                    cancelAnimations();
                    setOriginIndex(clampOrigin(originIndex - width / pxPerYear, pxPerYear, width));
                  } else if (event.key === "PageDown") {
                    event.preventDefault();
                    cancelAnimations();
                    setOriginIndex(clampOrigin(originIndex + width / pxPerYear, pxPerYear, width));
                  } else if (event.key === "Home") {
                    event.preventDefault();
                    cancelAnimations();
                    setOriginIndex(clampOrigin(0, pxPerYear, width));
                  } else if (event.key === "End") {
                    event.preventDefault();
                    cancelAnimations();
                    setOriginIndex(clampOrigin(SPAN, pxPerYear, width));
                  }
                }}
              >
                {scrubYear != null ? (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-9 left-1/2 z-30 -translate-x-1/2 rounded-full border border-accent bg-surface px-3 py-1 text-xs font-semibold text-fg shadow-[var(--shadow-popover)] tabular-nums"
                  >
                    {formatYear(scrubYear)}
                  </div>
                ) : null}
                <div className="relative h-7 w-full overflow-hidden rounded-md border border-border bg-chrome">
                  <MiniSvg
                    origin={originIndex}
                    px={pxPerYear}
                    viewWidth={width}
                    hiddenBands={filters.hiddenBands}
                    pinnedYear={pinnedYear}
                  />
                </div>
              </div>
            );
          })()}
        </div>
      </div>
      {!narrow && selectedId ? (
        <div className="hidden w-80 shrink-0 desk:block">
          <DetailPanel />
        </div>
      ) : null}
    </section>
  );
}

function RulerSvg({ width, origin, px }: { width: number; origin: number; px: number }) {
  const xOf = (year: number) => (toIndex(year) - origin) * px;
  const startYear = Math.floor(yearAt(origin) / 10) * 10 - 10;
  const endYear = Math.ceil(yearAt(origin + width / px) / 10) * 10 + 10;
  const ticks: ReactNode[] = [];

  for (let year = startYear; year <= endYear; year += 10) {
    if (year === 0) continue;
    const x = xOf(year);
    if (x < -20 || x > width + 20) continue;
    const century = year % 100 === 0;
    if (century) {
      ticks.push(
        <g key={year}>
          <line x1={x} y1={21} x2={x} y2={RULER_H - 2} stroke="var(--ruler-tick-major)" strokeWidth={1.5} />
          {px * 100 >= 42 ? (
            <text
              x={x}
              y={15}
              textAnchor="middle"
              fill="var(--text-primary)"
              fontFamily="Source Serif 4, Palatino, serif"
              fontSize={11}
              fontWeight={600}
            >
              {year < 0 ? String(Math.abs(year)) : `AD ${year}`}
            </text>
          ) : null}
        </g>,
      );
    } else if (px * 10 >= 7) {
      ticks.push(
        <g key={year}>
          <line x1={x} y1={35} x2={x} y2={38} stroke="var(--ruler-tick-minor)" strokeWidth={1} />
          {px * 10 >= 28 ? (
            <text
              x={x}
              y={33}
              textAnchor="middle"
              fill="var(--text-muted)"
              fontFamily="Source Sans 3, sans-serif"
              fontSize={10}
            >
              {Math.abs(year)}
            </text>
          ) : null}
        </g>,
      );
    }
  }

  return (
    <svg
      className="pointer-events-none absolute inset-0"
      width={width}
      height={RULER_H}
      aria-hidden="true"
    >
      <rect width={width} height={RULER_H} fill="var(--bg-canvas)" />
      <rect y={38} width={width} height={14} fill="var(--stream-bar)" />
      {ticks}
    </svg>
  );
}

function GridSvg({ width, origin, px }: { width: number; origin: number; px: number }) {
  const xOf = (year: number) => (toIndex(year) - origin) * px;

  const startCentury = Math.floor(yearAt(origin) / 100) * 100 - 100;
  const endCentury = Math.ceil(yearAt(origin + width / px) / 100) * 100 + 100;
  const gridLines: ReactNode[] = [];
  for (let year = startCentury; year <= endCentury; year += 100) {
    if (year === 0) continue;
    const x = xOf(year);
    if (x < -10 || x > width + 10) continue;
    gridLines.push(
      <line
        key={`grid-${year}`}
        x1={x}
        y1="0"
        x2={x}
        y2="100%"
        stroke="var(--grid-line)"
        strokeWidth={1}
      />,
    );
  }

  return (
    <svg
      className="pointer-events-none absolute inset-0 z-[5] h-full"
      width={width}
      aria-hidden="true"
    >
      {gridLines}
    </svg>
  );
}

function BandRibbon({
  band,
  xOf,
  width,
}: {
  band: BandLayout;
  xOf: (year: number) => number;
  width: number;
}) {
  const nation = band.nation;
  if (!nation || nation.endYear == null) return null;
  const x1 = xOf(nation.startYear);
  const x2 = xOf(nation.endYear);
  if (x2 < -4 || x1 > width + 4) return null;
  const left = Math.max(x1, -4);
  const right = Math.min(x2, width + 4);
  if (right <= left) return null;

  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute rounded"
        style={{
          left,
          width: right - left,
          top: 3,
          bottom: 3,
          backgroundColor: `var(--band-${band.id}-ribbon)`,
          border: `1px solid var(--band-${band.id}-ribbon-border)`,
        }}
      />
      {x1 >= 0 && x1 <= width ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute w-[1.5px]"
          style={{
            left: x1 - 0.75,
            top: 4,
            bottom: 4,
            backgroundColor: `var(--band-${band.id}-ribbon-edge)`,
          }}
        />
      ) : null}
      {x2 >= 0 && x2 <= width ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute w-[1.5px]"
          style={{
            left: x2 - 0.75,
            top: 4,
            bottom: 4,
            backgroundColor: `var(--band-${band.id}-ribbon-edge)`,
          }}
        />
      ) : null}
    </>
  );
}

function BandStemsSvg({ width, band }: { width: number; band: BandLayout }) {
  const groups = new Map<number, { anchorX: number; maxCenterY: number; count: number }>();
  for (const item of band.items) {
    if (item.kind !== "point") continue;
    const centerY = item.top + ITEM_H / 2;
    const existing = groups.get(item.record.startYear);
    if (existing) {
      existing.maxCenterY = Math.max(existing.maxCenterY, centerY);
      existing.count += 1;
    } else {
      groups.set(item.record.startYear, {
        anchorX: item.anchorX,
        maxCenterY: centerY,
        count: 1,
      });
    }
  }

  const stems: ReactNode[] = [];
  for (const [year, group] of groups) {
    if (group.count < 2 && group.maxCenterY <= ITEM_H) continue;
    stems.push(
      <line
        key={`stem-${band.id}-${year}`}
        x1={group.anchorX}
        y1={4}
        x2={group.anchorX}
        y2={group.maxCenterY}
        stroke={`var(--band-${band.id}-stem)`}
        strokeWidth={1}
      />,
    );
  }

  if (stems.length === 0) return null;

  return (
    <svg
      className="pointer-events-none absolute inset-0 z-10"
      width={width}
      height={band.height}
      aria-hidden="true"
    >
      {stems}
    </svg>
  );
}

function SpanButton({
  item,
  itemH,
  xOf,
  selected,
  compared,
  highlighted,
  sliceActive,
  dimmed,
  quranBadge,
  studyMarked,
  onSelect,
}: {
  item: PlacedItem;
  itemH: number;
  xOf: (year: number) => number;
  selected: boolean;
  compared: boolean;
  highlighted: boolean;
  sliceActive: boolean;
  dimmed: boolean;
  quranBadge: boolean;
  studyMarked: boolean;
  onSelect: (event: React.MouseEvent<HTMLButtonElement>) => void;
}) {
  const { record } = item;
  const label = `${record.name}, ${formatSpan(record.startYear, record.endYear)}`;
  const barOffset = Math.max(0, item.barLeft - item.left);
  const barWidth = Math.max(8, item.barRight - item.barLeft);
  const isFolklore = record.scope === "folklore";
  const tone = selected
    ? "bg-item-hover text-fg shadow-sm ring-2 ring-accent"
    : compared
      ? "bg-item-hover text-fg shadow-sm ring-2 ring-compare"
      : highlighted
        ? "bg-item-hover text-fg shadow-sm ring-2 ring-accent"
        : sliceActive
          ? "bg-item-hover text-fg shadow-sm ring-2 ring-accent/70"
          : isFolklore
            ? "border border-dashed border-accent/65 bg-item/90 text-fg italic hover:bg-item-hover hover:border-accent active:bg-item-hover"
            : "bg-item text-fg ring-1 ring-border-strong/75 hover:bg-item-hover hover:ring-fg/40 active:bg-item-hover";

  return (
    <button
      type="button"
      data-timeline-item={record.id}
      data-record-scope={record.scope ?? "biblical"}
      data-compare-item={compared ? "true" : undefined}
      data-quran-parallel={quranBadge ? "true" : undefined}
      className={`absolute z-20 select-none overflow-hidden rounded px-2 text-left text-xs font-medium transition-opacity transition-shadow ${tone} ${
        dimmed ? "opacity-55 hover:opacity-90" : ""
      }`}
      style={{
        left: item.left,
        top: item.top,
        width: item.width,
        height: itemH,
        ...(sliceActive && !selected && !compared && !highlighted
          ? { boxShadow: "0 0 0 2px var(--slice-glow)" }
          : null),
      }}
      title={label}
      aria-label={label}
      onClick={onSelect}
    >
      {item.kind === "era" ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0.5 h-1.5 rounded-sm"
          style={{
            left: barOffset,
            width: barWidth,
            backgroundColor: `var(--band-${record.band}-era)`,
            borderTop: `2px dashed var(--band-${record.band}-bar)`,
          }}
        />
      ) : (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0.5 h-1 rounded-full"
          style={{
            left: barOffset,
            width: barWidth,
            backgroundColor: `var(--band-${record.band}-bar)`,
          }}
        >
          {!item.clipsLeft ? (
            <span
              className="absolute -top-0.5 left-0 h-2 w-0.5 rounded-full"
              style={{ backgroundColor: `var(--band-${record.band}-accent)` }}
            />
          ) : null}
          {!item.clipsRight ? (
            <span
              className="absolute -top-0.5 right-0 h-2 w-0.5 rounded-full"
              style={{ backgroundColor: `var(--band-${record.band}-accent)` }}
            />
          ) : null}
          {(record.markers ?? []).map((marker) => {
            const mx = xOf(marker.year) - item.barLeft;
            if (mx < 1 || mx > barWidth - 1) return null;
            return (
              <span
                key={`${record.id}-${marker.year}-${marker.label}`}
                className="absolute -top-0.5 size-2 -translate-x-1/2 rounded-full border border-item-hover"
                style={{ left: mx, backgroundColor: `var(--band-${record.band}-accent)` }}
              />
            );
          })}
        </span>
      )}
      <span className="relative z-10 flex items-center gap-1 pb-1 leading-[16px] text-fg">
        {quranBadge ? (
          <span
            aria-hidden="true"
            className="inline-block size-1.5 shrink-0 rounded-full bg-accent"
          />
        ) : null}
        {studyMarked ? (
          <span
            aria-hidden="true"
            data-study-marked="true"
            className="inline-block size-1.5 shrink-0 rounded-full bg-[var(--hl-amber-border)]"
          />
        ) : null}
        <span className="truncate">{item.label}</span>
      </span>
    </button>
  );
}

function PointButton({
  item,
  itemH,
  stageWidth,
  selected,
  compared,
  highlighted,
  sliceActive,
  dimmed,
  quranBadge,
  studyMarked,
  onSelect,
}: {
  item: PlacedItem;
  itemH: number;
  stageWidth: number;
  selected: boolean;
  compared: boolean;
  highlighted: boolean;
  sliceActive: boolean;
  dimmed: boolean;
  quranBadge: boolean;
  studyMarked: boolean;
  onSelect: (event: React.MouseEvent<HTMLButtonElement>) => void;
}) {
  const { record } = item;
  const label = `${record.name}, ${formatYear(record.startYear)}`;
  const isFolklore = record.scope === "folklore";
  const tone = selected
    ? "bg-item-hover text-fg font-medium shadow-sm ring-2 ring-accent"
    : compared
      ? "bg-item-hover text-fg font-medium shadow-sm ring-2 ring-compare"
      : highlighted
        ? "bg-item-hover text-fg font-medium shadow-sm ring-2 ring-accent"
        : sliceActive
          ? "bg-item-hover text-fg font-medium shadow-sm ring-2 ring-accent/70"
          : isFolklore
            ? "border border-dashed border-accent/65 bg-item/90 text-fg italic hover:bg-item-hover hover:border-accent active:bg-item-hover"
            : "bg-item text-fg ring-1 ring-border-strong/80 hover:bg-item-hover hover:ring-fg/40 active:bg-item-hover";

  const posStyle =
    item.align === "right"
      ? {
          right: Math.max(4, stageWidth - item.right),
          top: item.top,
          maxWidth: item.width,
          height: itemH,
        }
      : {
          left: item.left,
          top: item.top,
          maxWidth: item.width,
          height: itemH,
        };

  return (
    <button
      type="button"
      data-timeline-item={record.id}
      data-record-scope={record.scope ?? "biblical"}
      data-compare-item={compared ? "true" : undefined}
      data-quran-parallel={quranBadge ? "true" : undefined}
      className={`absolute z-20 inline-flex select-none items-center gap-1 rounded-md text-xs whitespace-nowrap transition-opacity transition-shadow ${
        item.align === "right" ? "flex-row-reverse pr-1 pl-2" : "pr-2 pl-1"
      } ${tone} ${dimmed ? "opacity-55 hover:opacity-90" : ""}`}
      style={{
        ...posStyle,
        ...(sliceActive && !selected && !compared && !highlighted
          ? { boxShadow: "0 0 0 2px var(--slice-glow)" }
          : null),
      }}
      title={label}
      aria-label={label}
      onClick={onSelect}
    >
      <span
        aria-hidden="true"
        className={`size-2 shrink-0 ${record.type === "book" ? "rounded-[2px]" : "rotate-45"}`}
        style={{ backgroundColor: `var(--band-${record.band}-accent)` }}
      />
      <span className="truncate leading-none">{item.label}</span>
      {quranBadge ? (
        <span
          aria-hidden="true"
          className="inline-block size-1.5 shrink-0 rounded-full bg-accent"
        />
      ) : null}
      {studyMarked ? (
        <span
          aria-hidden="true"
          data-study-marked="true"
          className="inline-block size-1.5 shrink-0 rounded-full bg-[var(--hl-amber-border)]"
        />
      ) : null}
    </button>
  );
}

function ClusterButton({
  cluster,
  itemH,
  isOpen,
  onToggle,
}: {
  cluster: PlacedCluster;
  itemH: number;
  isOpen: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      data-timeline-cluster={cluster.id}
      className={`absolute z-20 inline-flex select-none items-center justify-center rounded-full px-2 text-xs font-semibold whitespace-nowrap transition-shadow ${
        isOpen
          ? "bg-item-hover text-fg shadow-sm ring-2 ring-accent"
          : "bg-subtle/95 text-fg-soft ring-1 ring-border-strong/75 hover:bg-item-hover hover:text-fg active:bg-item-hover"
      }`}
      style={{
        left: cluster.left,
        top: cluster.top,
        maxWidth: cluster.width,
        height: itemH,
      }}
      aria-haspopup="dialog"
      aria-controls={isOpen ? `cluster-popover-${cluster.id}` : undefined}
      aria-expanded={isOpen}
      aria-label={`${cluster.records.length} overlapping entries in ${cluster.band}`}
      onClick={(event) => {
        event.stopPropagation();
        onToggle();
      }}
    >
      {cluster.label}
    </button>
  );
}

function ClusterPopover({
  band,
  cluster,
  itemH,
  stageWidth,
  totalHeight,
  scrollTop,
  viewportHeight,
  onClose,
  onSelectRecord,
  onZoomIn,
}: {
  band: BandLayout;
  cluster: PlacedCluster;
  itemH: number;
  stageWidth: number;
  totalHeight: number;
  scrollTop: number;
  viewportHeight: number;
  pxPerYear: number;
  onClose: () => void;
  onSelectRecord: (id: string) => void;
  onZoomIn: () => void;
}) {
  const popWidth = Math.min(264, Math.max(200, stageWidth - 16));
  const left = clamp(cluster.left, 8, Math.max(8, stageWidth - popWidth - 8));
  const absTop = band.top + cluster.top;
  const popHeight = Math.min(264, 68 + cluster.records.length * 44);
  const minVisibleTop = clamp(scrollTop + RULER_H + 8, 8, Math.max(8, totalHeight - popHeight - 8));
  const maxVisibleTop = clamp(
    scrollTop + viewportHeight - popHeight - 8,
    minVisibleTop,
    Math.max(minVisibleTop, totalHeight - popHeight - 8),
  );
  const openBelow = absTop + itemH + popHeight + 8 <= scrollTop + viewportHeight || absTop < scrollTop + RULER_H + popHeight;
  const top = clamp(
    openBelow ? absTop + itemH + 4 : absTop - popHeight - 4,
    minVisibleTop,
    maxVisibleTop,
  );

  return (
    <div
      id={`cluster-popover-${cluster.id}`}
      role="dialog"
      data-timeline-popover="true"
      aria-labelledby={`cluster-popover-title-${cluster.id}`}
      className="absolute z-40 touch-auto rounded-lg border border-border bg-surface p-2 text-fg shadow-[var(--shadow-popover)]"
      style={{ left, top, width: popWidth }}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
      onWheel={(event) => event.stopPropagation()}
    >
      <div className="mb-2 flex items-center justify-between gap-2 border-b border-border pb-2">
        <h3
          id={`cluster-popover-title-${cluster.id}`}
          className="truncate text-xs font-semibold text-fg"
        >
          {band.label} ({cluster.records.length})
        </h3>
        <div className="flex shrink-0 items-center gap-1">
          {cluster.maxYear > cluster.minYear ? (
            <button
              type="button"
              className="inline-flex min-h-11 items-center rounded border border-border bg-inset px-2 text-xs font-medium text-fg hover:bg-highlight desk:min-h-9"
              onClick={onZoomIn}
            >
              Zoom in
            </button>
          ) : null}
          <button
            type="button"
            className="inline-flex size-11 items-center justify-center rounded text-fg-soft hover:bg-inset hover:text-fg desk:size-9"
            aria-label="Close list"
            onClick={onClose}
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>
      <ul className="max-h-48 touch-pan-y space-y-1 overflow-y-auto">
        {cluster.records.map((record) => (
          <li key={record.id}>
            <button
              type="button"
              className="flex min-h-11 w-full items-center justify-between gap-2 rounded px-2 py-1 text-left text-xs hover:bg-highlight desk:min-h-9"
              onClick={() => onSelectRecord(record.id)}
            >
              <span className="truncate font-medium text-fg">{record.name}</span>
              <span className="shrink-0 text-xs text-fg-muted tabular-nums">
                {formatYear(record.startYear)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function RulerSliceOverlay({
  width,
  xOf,
  pinnedYear,
  hoverYear,
}: {
  width: number;
  xOf: (year: number) => number;
  pinnedYear: number | null;
  hoverYear: number | null;
}) {
  const year = pinnedYear ?? hoverYear;
  if (year == null) return null;
  const x = xOf(year);
  if (x < -24 || x > width + 24) return null;
  const isPinned = pinnedYear != null && year === pinnedYear;
  const clampedX = clamp(x, 44, Math.max(44, width - 44));
  const label =
    isPinned && width >= 340
      ? `${formatYear(year)} · ${formatAnnoMundi(year)}`
      : formatYear(year);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0"
    >
      <div
        className="absolute top-[36px] bottom-0 w-[1.5px]"
        style={{
          left: x,
          backgroundColor: isPinned ? "var(--accent)" : "var(--slice-line)",
        }}
      />
      <div
        className={`absolute top-1 -translate-x-1/2 rounded-full px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap shadow-sm ${
          isPinned
            ? "bg-accent-solid text-on-accent"
            : "border border-border bg-surface/95 text-fg"
        }`}
        style={{ left: clampedX }}
      >
        {label}
      </div>
    </div>
  );
}

function RelationshipArcsSvg({
  arcs,
  width,
  height,
}: {
  arcs: TimelineArc[];
  width: number;
  height: number;
}) {
  return (
    <svg
      aria-hidden="true"
      data-relationship-arcs="true"
      className="pointer-events-none absolute inset-0 z-[15]"
      width={width}
      height={height}
    >
      {arcs.map((arc) => {
        const stroke = arc.kind === "kin" ? "var(--accent)" : "var(--compare-accent)";
        const targetX =
          arc.offscreen === "left"
            ? 6
            : arc.offscreen === "right"
              ? Math.max(6, width - 6)
              : arc.x2;
        const targetY = arc.offscreen ? arc.edgeY : arc.y2;
        return (
          <g key={arc.id} opacity={arc.offscreen ? 0.58 : 0.85}>
            <path
              d={arc.path}
              fill="none"
              stroke={stroke}
              strokeWidth={arc.kind === "kin" ? 1.6 : 1.25}
              strokeDasharray={arc.kind === "related" ? "4 3" : undefined}
              strokeLinecap="round"
            />
            <circle cx={targetX} cy={targetY} r={2.5} fill={stroke} />
          </g>
        );
      })}
    </svg>
  );
}

function OffscreenArcIndicators({
  arcs,
  totalHeight,
  onSelect,
}: {
  arcs: TimelineArc[];
  totalHeight: number;
  onSelect: (id: string) => void;
}) {
  const offscreen = arcs.filter((arc) => arc.offscreen != null).slice(0, 4);
  if (offscreen.length === 0) return null;

  const placeSide = (side: "left" | "right") => {
    const group = offscreen
      .filter((arc) => arc.offscreen === side)
      .sort((a, b) => a.edgeY - b.edgeY);
    let prevY = -Infinity;
    return group.map((arc) => {
      const y = clamp(Math.max(arc.edgeY - 18, prevY + 40), 8, Math.max(8, totalHeight - 44));
      prevY = y;
      return { arc, y };
    });
  };

  const placed = [...placeSide("left"), ...placeSide("right")];

  return (
    <>
      {placed.map(({ arc, y }) => {
        const isLeft = arc.offscreen === "left";
        return (
          <button
            key={`edge-${arc.id}`}
            type="button"
            data-timeline-popover="true"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              onSelect(arc.targetId);
            }}
            style={{ top: y }}
            className={`absolute z-[25] inline-flex min-h-9 max-w-36 items-center truncate rounded-full border border-border bg-surface/95 px-2 text-xs font-medium text-fg shadow-sm hover:border-accent hover:bg-highlight active:bg-highlight ${
              isLeft ? "left-2" : "right-2"
            }`}
            title={`${arc.relation}: ${arc.targetName}`}
          >
            {isLeft ? `← ${arc.targetName}` : `${arc.targetName} →`}
          </button>
        );
      })}
    </>
  );
}

function RulerCompareOverlay({
  comparison,
  width,
  xOf,
}: {
  comparison: RecordComparison;
  width: number;
  xOf: (year: number) => number;
}) {
  const isOverlap =
    comparison.overlaps && comparison.overlapStart != null && comparison.overlapEnd != null;
  const startYear = isOverlap
    ? comparison.overlapStart!
    : (comparison.first.endYear ?? comparison.first.startYear);
  const endYear = isOverlap ? comparison.overlapEnd! : comparison.second.startYear;
  const x1 = xOf(startYear);
  const x2 = xOf(endYear);
  if (x2 < -20 || x1 > width + 20) return null;
  const left = clamp(x1, -4, width + 4);
  const right = clamp(x2, left, width + 4);
  const pillX = clamp((left + right) / 2, 68, Math.max(68, width - 68));
  const pillText = isOverlap
    ? comparison.overlapYears > 0
      ? `${comparison.overlapYears} yrs overlap`
      : "Same year"
    : `${comparison.gapYears} ${comparison.gapYears === 1 ? "yr" : "yrs"} apart`;

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <div
        className="absolute bottom-1 h-1 rounded-full"
        style={{
          left,
          width: Math.max(2, right - left),
          backgroundColor: "var(--compare-accent)",
        }}
      />
      <div
        className="absolute bottom-[3px] -translate-x-1/2 rounded-full border border-compare bg-surface/95 px-2 py-[1px] text-[10px] font-semibold whitespace-nowrap text-fg shadow-sm"
        style={{ left: pillX }}
      >
        {pillText}
      </div>
    </div>
  );
}

function CompareBridgeOverlay({
  comparison,
  xOf,
  width,
  height,
}: {
  comparison: RecordComparison;
  xOf: (year: number) => number;
  width: number;
  height: number;
}) {
  if (comparison.overlaps && comparison.overlapStart != null && comparison.overlapEnd != null) {
    const x1 = xOf(comparison.overlapStart);
    const x2 = xOf(comparison.overlapEnd);
    if (x2 < -20 || x1 > width + 20) return null;
    const left = clamp(x1, -2, width + 2);
    const right = clamp(x2, left, width + 2);

    return (
      <div
        aria-hidden="true"
        data-compare-bridge="true"
        className="pointer-events-none absolute top-0 z-[14] border-x border-compare/70"
        style={{
          left,
          width: Math.max(1.5, right - left),
          height,
          backgroundColor: "var(--compare-highlight)",
        }}
      />
    );
  }

  const gapStart = comparison.first.endYear ?? comparison.first.startYear;
  const gapEnd = comparison.second.startYear;
  const x1 = xOf(gapStart);
  const x2 = xOf(gapEnd);
  if (x2 < -20 || x1 > width + 20) return null;
  const left = clamp(x1, -4, width + 4);
  const right = clamp(x2, left, width + 4);

  return (
    <svg
      aria-hidden="true"
      data-compare-bridge="true"
      className="pointer-events-none absolute inset-0 z-[14]"
      width={width}
      height={height}
    >
      {x1 >= -10 && x1 <= width + 10 ? (
        <line
          x1={x1}
          y1={0}
          x2={x1}
          y2={height}
          stroke="var(--compare-accent)"
          strokeWidth={1.25}
          strokeDasharray="4 3"
          opacity={0.75}
        />
      ) : null}
      {x2 >= -10 && x2 <= width + 10 ? (
        <line
          x1={x2}
          y1={0}
          x2={x2}
          y2={height}
          stroke="var(--compare-accent)"
          strokeWidth={1.25}
          strokeDasharray="4 3"
          opacity={0.75}
        />
      ) : null}
      <line
        x1={left}
        y1={2}
        x2={right}
        y2={2}
        stroke="var(--compare-accent)"
        strokeWidth={2}
        opacity={0.85}
      />
    </svg>
  );
}

function MiniSvg({
  origin,
  px,
  viewWidth,
  hiddenBands,
  pinnedYear,
}: {
  origin: number;
  px: number;
  viewWidth: number;
  hiddenBands: BandId[];
  pinnedYear: number | null;
}) {
  const vb = 1000;
  const left = clamp((origin / SPAN) * vb, 0, vb - 2);
  const shown = clamp((viewWidth / px / SPAN) * vb, 8, vb - left);
  const hiddenSet = new Set(hiddenBands);
  const pinnedX = pinnedYear != null ? clamp((toIndex(pinnedYear) / SPAN) * vb, 0, vb) : null;
  return (
    <svg
      className="pointer-events-none absolute inset-0 h-full w-full"
      viewBox={`0 0 ${vb} 28`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <rect width={vb} height={28} fill="var(--bg-chrome)" />
      {RECORDS.map((record) => {
        if (record.type !== "nation" || record.endYear == null) return null;
        const x1 = (toIndex(record.startYear) / SPAN) * vb;
        const x2 = (toIndex(record.endYear) / SPAN) * vb;
        const row = BANDS.findIndex((band) => band.id === record.band);
        return (
          <rect
            key={record.id}
            x={x1}
            y={2 + row * 2.2}
            width={Math.max(1, x2 - x1)}
            height={2}
            fill={`var(--band-${record.band}-bar)`}
            opacity={hiddenSet.has(record.band) ? 0.2 : 1}
          />
        );
      })}
      {pinnedX != null ? (
        <line
          x1={pinnedX}
          y1={1}
          x2={pinnedX}
          y2={27}
          stroke="var(--accent)"
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
        />
      ) : null}
      <rect
        x={left}
        y={1}
        width={shown}
        height={26}
        fill="none"
        stroke="var(--accent)"
        strokeWidth={1.5}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
