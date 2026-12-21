export type AskScrollMode = "anchor-start" | "follow-bottom" | "manual";

export function computeAnchorStartScrollTop(params: {
  scrollHeight: number;
  clientHeight: number;
  anchorOffsetTop: number;
  topPadding?: number;
}): number {
  const maxScrollTop = Math.max(0, params.scrollHeight - params.clientHeight);
  const desired = Math.max(0, params.anchorOffsetTop - (params.topPadding ?? 12));
  return Math.min(maxScrollTop, desired);
}

export function computeTargetScrollTop(params: {
  mode: AskScrollMode;
  scrollHeight: number;
  clientHeight: number;
  anchorOffsetTop: number | null;
  topPadding?: number;
}): number | null {
  if (params.mode === "manual") {
    return null;
  }
  if (params.mode === "follow-bottom") {
    return Math.max(0, params.scrollHeight - params.clientHeight);
  }
  if (params.anchorOffsetTop == null) {
    return null;
  }
  return computeAnchorStartScrollTop({
    scrollHeight: params.scrollHeight,
    clientHeight: params.clientHeight,
    anchorOffsetTop: params.anchorOffsetTop,
    topPadding: params.topPadding,
  });
}

export function distanceFromBottom(
  scrollHeight: number,
  scrollTop: number,
  clientHeight: number,
): number {
  return Math.max(0, scrollHeight - scrollTop - clientHeight);
}

export function isUserScrollDeviation(
  actualScrollTop: number,
  lastProgrammaticScrollTop: number | null,
  threshold = 4,
): boolean {
  if (lastProgrammaticScrollTop === null) {
    return true;
  }
  return Math.abs(actualScrollTop - lastProgrammaticScrollTop) > threshold;
}
