import { useCallback, useEffect, useRef, type MouseEvent, type PointerEvent } from "react";

const LONG_PRESS_MS = 450;
const LONG_PRESS_MOVE_PX = 10;
const CLICK_SUPPRESS_MS = 700;

export interface UseVerseLongPressOptions {
  onLongPress: (verseNumber: number) => void;
  onCancelSwipe?: () => void;
}

export interface VersePressHandlers {
  onPointerDown: (event: PointerEvent<HTMLElement>) => void;
  onPointerMove: (event: PointerEvent<HTMLElement>) => void;
  onPointerUp: (event: PointerEvent<HTMLElement>) => void;
  onPointerCancel: (event: PointerEvent<HTMLElement>) => void;
  onContextMenu: (event: MouseEvent<HTMLElement>) => void;
}

export function useVerseLongPress({
  onLongPress,
  onCancelSwipe,
}: UseVerseLongPressOptions) {
  const onLongPressRef = useRef(onLongPress);
  onLongPressRef.current = onLongPress;
  const onCancelSwipeRef = useRef(onCancelSwipe);
  onCancelSwipeRef.current = onCancelSwipe;

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeRef = useRef<{
    verseNumber: number;
    pointerId: number;
    startX: number;
    startY: number;
  } | null>(null);
  const lastLongPressAtRef = useRef(0);

  const cancelLongPress = useCallback(() => {
    if (timerRef.current != null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    activeRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current != null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      activeRef.current = null;
    };
  }, []);

  const consumeSuppressedClick = useCallback((): boolean => {
    if (lastLongPressAtRef.current > 0 && Date.now() - lastLongPressAtRef.current < CLICK_SUPPRESS_MS) {
      lastLongPressAtRef.current = 0;
      return true;
    }
    return false;
  }, []);

  const getPressHandlers = useCallback(
    (verseNumber: number): VersePressHandlers => ({
      onPointerDown: (event) => {
        if (event.pointerType !== "touch" && event.pointerType !== "pen") return;
        cancelLongPress();
        const pointerId = event.pointerId;
        activeRef.current = {
          verseNumber,
          pointerId,
          startX: event.clientX,
          startY: event.clientY,
        };
        timerRef.current = setTimeout(() => {
          timerRef.current = null;
          if (!activeRef.current || activeRef.current.pointerId !== pointerId) return;
          const targetVerse = activeRef.current.verseNumber;
          activeRef.current = null;
          lastLongPressAtRef.current = Date.now();
          onCancelSwipeRef.current?.();
          try {
            if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
              navigator.vibrate(12);
            }
          } catch {
            // Ignore haptic failures on restricted devices
          }
          onLongPressRef.current(targetVerse);
        }, LONG_PRESS_MS);
      },
      onPointerMove: (event) => {
        const active = activeRef.current;
        if (!active || active.pointerId !== event.pointerId) return;
        const dx = event.clientX - active.startX;
        const dy = event.clientY - active.startY;
        if (Math.hypot(dx, dy) > LONG_PRESS_MOVE_PX) {
          cancelLongPress();
        }
      },
      onPointerUp: (event) => {
        if (activeRef.current?.pointerId === event.pointerId) {
          cancelLongPress();
        }
      },
      onPointerCancel: (event) => {
        if (activeRef.current?.pointerId === event.pointerId) {
          cancelLongPress();
        }
      },
      onContextMenu: (event) => {
        if (activeRef.current !== null || Date.now() - lastLongPressAtRef.current < 900) {
          event.preventDefault();
        }
      },
    }),
    [cancelLongPress],
  );

  return {
    getPressHandlers,
    consumeSuppressedClick,
    cancelLongPress,
  };
}
