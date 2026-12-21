export type DetailSheetSnap = "tall" | "expanded";
export type DetailSheetGestureResult = DetailSheetSnap | "dismiss";

export const SHEET_TAP_SLOP = 10;
export const SHEET_EXPAND_THRESHOLD = 44;
export const SHEET_COLLAPSE_THRESHOLD = 44;
export const SHEET_DISMISS_THRESHOLD = 92;
export const SHEET_EXPANDED_DISMISS_THRESHOLD = 180;

export function resolveDetailSheetDrag(
  current: DetailSheetSnap,
  deltaY: number,
): DetailSheetGestureResult {
  if (Math.abs(deltaY) <= SHEET_TAP_SLOP) {
    return current === "tall" ? "expanded" : "tall";
  }

  if (current === "tall") {
    if (deltaY <= -SHEET_EXPAND_THRESHOLD) return "expanded";
    if (deltaY >= SHEET_DISMISS_THRESHOLD) return "dismiss";
    return "tall";
  }

  if (deltaY >= SHEET_EXPANDED_DISMISS_THRESHOLD) return "dismiss";
  if (deltaY >= SHEET_COLLAPSE_THRESHOLD) return "tall";
  return "expanded";
}

export function computeSheetDragVisuals(
  snap: DetailSheetSnap,
  deltaY: number,
): { translateY: number; extraHeightPx: number } {
  if (deltaY > 0) {
    return { translateY: Math.min(deltaY, 320), extraHeightPx: 0 };
  }
  if (deltaY < 0 && snap === "tall") {
    return { translateY: 0, extraHeightPx: Math.min(Math.abs(deltaY), 96) };
  }
  return { translateY: 0, extraHeightPx: 0 };
}
