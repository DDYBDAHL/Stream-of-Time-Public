export const READER_HEADER_TOP_REVEAL_PX = 60;
export const READER_HEADER_HIDE_DELTA_PX = 36;
export const READER_HEADER_SHOW_DELTA_PX = 24;
export const READER_HEADER_JITTER_PX = 2;
export const READER_HEADER_TOGGLE_COOLDOWN_MS = 260;

export interface ReaderHeaderState {
  visible: boolean;
  lastScrollTop: number;
  accumulatedDelta: number;
  lastToggleAt: number;
}

export interface ReaderHeaderScrollSample {
  scrollTop: number;
  maxScrollTop?: number;
  forceVisible?: boolean;
  nowMs?: number;
}

export function createReaderHeaderState(scrollTop = 0): ReaderHeaderState {
  return {
    visible: true,
    lastScrollTop: Math.max(0, Number.isFinite(scrollTop) ? scrollTop : 0),
    accumulatedDelta: 0,
    lastToggleAt: -Infinity,
  };
}

export function clampScrollTop(scrollTop: number, maxScrollTop?: number): number {
  const safeTop = Number.isFinite(scrollTop) ? Math.max(0, scrollTop) : 0;
  if (typeof maxScrollTop === "number" && Number.isFinite(maxScrollTop)) {
    return Math.min(safeTop, Math.max(0, maxScrollTop));
  }
  return safeTop;
}

export function nextReaderHeaderState(
  state: ReaderHeaderState,
  sample: ReaderHeaderScrollSample,
): ReaderHeaderState {
  const effectiveTop = clampScrollTop(sample.scrollTop, sample.maxScrollTop);
  const nowMs = sample.nowMs;

  if (
    sample.forceVisible ||
    effectiveTop <= READER_HEADER_TOP_REVEAL_PX ||
    (typeof sample.maxScrollTop === "number" &&
      Number.isFinite(sample.maxScrollTop) &&
      sample.maxScrollTop <= READER_HEADER_TOP_REVEAL_PX)
  ) {
    return {
      visible: true,
      lastScrollTop: effectiveTop,
      accumulatedDelta: 0,
      lastToggleAt: state.visible ? state.lastToggleAt : (nowMs ?? state.lastToggleAt),
    };
  }

  const delta = effectiveTop - state.lastScrollTop;
  if (Math.abs(delta) < READER_HEADER_JITTER_PX) {
    return state;
  }

  if (
    typeof nowMs === "number" &&
    Number.isFinite(nowMs) &&
    nowMs - state.lastToggleAt < READER_HEADER_TOGGLE_COOLDOWN_MS
  ) {
    return {
      ...state,
      lastScrollTop: effectiveTop,
      accumulatedDelta: 0,
    };
  }

  const sameDirection =
    (delta > 0 && state.accumulatedDelta > 0) || (delta < 0 && state.accumulatedDelta < 0);
  const accumulated = sameDirection ? state.accumulatedDelta + delta : delta;

  if (accumulated > READER_HEADER_HIDE_DELTA_PX) {
    return {
      visible: false,
      lastScrollTop: effectiveTop,
      accumulatedDelta: 0,
      lastToggleAt: state.visible ? (nowMs ?? state.lastToggleAt) : state.lastToggleAt,
    };
  }

  if (accumulated < -READER_HEADER_SHOW_DELTA_PX) {
    return {
      visible: true,
      lastScrollTop: effectiveTop,
      accumulatedDelta: 0,
      lastToggleAt: !state.visible ? (nowMs ?? state.lastToggleAt) : state.lastToggleAt,
    };
  }

  return {
    ...state,
    lastScrollTop: effectiveTop,
    accumulatedDelta: accumulated,
  };
}
