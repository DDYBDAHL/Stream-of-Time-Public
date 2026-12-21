export const MOUSE_DRAG_THRESHOLD_PX = 5;
export const TOUCH_DRAG_THRESHOLD_PX = 8;
export const CLICK_SUPPRESS_MS = 400;

export interface ClickSuppressState {
  active: boolean;
  expiresAt: number;
}

export function dragThresholdForPointer(pointerType: string): number {
  return pointerType === "touch" ? TOUCH_DRAG_THRESHOLD_PX : MOUSE_DRAG_THRESHOLD_PX;
}

export function hasExceededDragThreshold(dx: number, dy: number, pointerType: string): boolean {
  return Math.hypot(dx, dy) >= dragThresholdForPointer(pointerType);
}

export function shouldIgnorePanStart(target: EventTarget | null): boolean {
  if (!target || typeof target !== "object") return false;
  if (typeof Element !== "undefined" && target instanceof Element) {
    return target.closest("[data-timeline-popover]") != null;
  }
  const maybeElement = target as { closest?: (selector: string) => unknown };
  return (
    typeof maybeElement.closest === "function" &&
    maybeElement.closest("[data-timeline-popover]") != null
  );
}

export function shouldSuppressClick(state: ClickSuppressState, nowMs: number): boolean {
  return state.active && nowMs <= state.expiresAt;
}
