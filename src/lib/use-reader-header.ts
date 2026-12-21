import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import {
  clampScrollTop,
  createReaderHeaderState,
  nextReaderHeaderState,
} from "@/lib/reader-header";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export interface UseReaderHeaderOptions {
  scrollerRef: RefObject<HTMLDivElement | null>;
  headerRef: RefObject<HTMLElement | null>;
  fallbackHeaderHeight: number;
  forceVisible: boolean;
  onVisibilityChange?: (visible: boolean) => void;
  onHeaderHeightChange?: (height: number) => void;
}

export interface UseReaderHeaderResult {
  headerVisible: boolean;
  headerHeight: number;
  scrolled: boolean;
  revealHeader: () => void;
  toggleHeader: () => void;
  syncProgrammaticScroll: (options?: { reveal?: boolean; durationMs?: number }) => void;
}

export function useReaderHeader({
  scrollerRef,
  headerRef,
  fallbackHeaderHeight,
  forceVisible,
  onVisibilityChange,
  onHeaderHeightChange,
}: UseReaderHeaderOptions): UseReaderHeaderResult {
  const [headerVisible, setHeaderVisible] = useState(true);
  const [headerHeight, setHeaderHeight] = useState(fallbackHeaderHeight);
  const [scrolled, setScrolled] = useState(false);

  const stateRef = useRef(createReaderHeaderState(0));
  const forceVisibleRef = useRef(forceVisible);
  forceVisibleRef.current = forceVisible;
  const suppressUntilRef = useRef(0);
  const onVisibilityChangeRef = useRef(onVisibilityChange);
  onVisibilityChangeRef.current = onVisibilityChange;
  const onHeaderHeightChangeRef = useRef(onHeaderHeightChange);
  onHeaderHeightChangeRef.current = onHeaderHeightChange;

  const applyVisibility = useCallback((nextVisible: boolean) => {
    setHeaderVisible((prev) => (prev !== nextVisible ? nextVisible : prev));
    onVisibilityChangeRef.current?.(nextVisible);
  }, []);

  useIsomorphicLayoutEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    let active = true;
    const measure = () => {
      if (!active) return;
      const rectHeight = header.getBoundingClientRect().height;
      const next = Math.max(header.offsetHeight, rectHeight > 0 ? Math.ceil(rectHeight) : 0);
      if (next > 0) {
        setHeaderHeight((prev) => (prev !== next ? next : prev));
        onHeaderHeightChangeRef.current?.(next);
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
    if (typeof document !== "undefined" && document.fonts?.ready) {
      void document.fonts.ready.then(measure);
    }
    return () => {
      active = false;
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [headerRef, fallbackHeaderHeight]);

  useEffect(() => {
    if (!forceVisible) return;
    const scroller = scrollerRef.current;
    const maxScrollTop = scroller ? Math.max(0, scroller.scrollHeight - scroller.clientHeight) : undefined;
    const effectiveTop = scroller ? clampScrollTop(scroller.scrollTop, maxScrollTop) : 0;
    const now = typeof performance !== "undefined" ? performance.now() : 0;
    stateRef.current = {
      visible: true,
      lastScrollTop: effectiveTop,
      accumulatedDelta: 0,
      lastToggleAt: stateRef.current.visible ? stateRef.current.lastToggleAt : now,
    };
    applyVisibility(true);
  }, [forceVisible, scrollerRef, applyVisibility]);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;

    const initialMax = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
    const initialTop = clampScrollTop(scroller.scrollTop, initialMax);
    stateRef.current = createReaderHeaderState(initialTop);
    setScrolled(initialTop > 4);

    const onScroll = () => {
      const now = performance.now();
      const maxScrollTop = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
      const effectiveTop = clampScrollTop(scroller.scrollTop, maxScrollTop);
      setScrolled(effectiveTop > 4);

      if (now < suppressUntilRef.current) {
        stateRef.current = {
          ...stateRef.current,
          lastScrollTop: effectiveTop,
          accumulatedDelta: 0,
        };
        return;
      }

      const next = nextReaderHeaderState(stateRef.current, {
        scrollTop: scroller.scrollTop,
        maxScrollTop,
        forceVisible: forceVisibleRef.current,
        nowMs: now,
      });
      stateRef.current = next;
      applyVisibility(next.visible);
    };

    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => scroller.removeEventListener("scroll", onScroll);
  }, [scrollerRef, applyVisibility]);

  useEffect(() => {
    return () => {
      onVisibilityChangeRef.current?.(true);
    };
  }, []);

  const revealHeader = useCallback(() => {
    const scroller = scrollerRef.current;
    const maxScrollTop = scroller ? Math.max(0, scroller.scrollHeight - scroller.clientHeight) : undefined;
    const effectiveTop = scroller ? clampScrollTop(scroller.scrollTop, maxScrollTop) : 0;
    const now = typeof performance !== "undefined" ? performance.now() : 0;
    stateRef.current = {
      visible: true,
      lastScrollTop: effectiveTop,
      accumulatedDelta: 0,
      lastToggleAt: stateRef.current.visible ? stateRef.current.lastToggleAt : now,
    };
    applyVisibility(true);
  }, [scrollerRef, applyVisibility]);

  const toggleHeader = useCallback(() => {
    const nextVisible = forceVisibleRef.current ? true : !stateRef.current.visible;
    const scroller = scrollerRef.current;
    const maxScrollTop = scroller ? Math.max(0, scroller.scrollHeight - scroller.clientHeight) : undefined;
    const effectiveTop = scroller ? clampScrollTop(scroller.scrollTop, maxScrollTop) : 0;
    const now = typeof performance !== "undefined" ? performance.now() : 0;
    stateRef.current = {
      visible: nextVisible,
      lastScrollTop: effectiveTop,
      accumulatedDelta: 0,
      lastToggleAt: now,
    };
    applyVisibility(nextVisible);
  }, [scrollerRef, applyVisibility]);

  const syncProgrammaticScroll = useCallback(
    (options?: { reveal?: boolean; durationMs?: number }) => {
      const now = typeof performance !== "undefined" ? performance.now() : 0;
      suppressUntilRef.current = now + (options?.durationMs ?? 240);
      const scroller = scrollerRef.current;
      const maxScrollTop = scroller
        ? Math.max(0, scroller.scrollHeight - scroller.clientHeight)
        : undefined;
      const effectiveTop = scroller ? clampScrollTop(scroller.scrollTop, maxScrollTop) : 0;
      if (options?.reveal) {
        stateRef.current = {
          visible: true,
          lastScrollTop: effectiveTop,
          accumulatedDelta: 0,
          lastToggleAt: stateRef.current.visible ? stateRef.current.lastToggleAt : now,
        };
        applyVisibility(true);
      } else {
        stateRef.current = {
          ...stateRef.current,
          lastScrollTop: effectiveTop,
          accumulatedDelta: 0,
        };
      }
    },
    [scrollerRef, applyVisibility],
  );

  return {
    headerVisible,
    headerHeight,
    scrolled,
    revealHeader,
    toggleHeader,
    syncProgrammaticScroll,
  };
}
