import { useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import {
  computeSheetDragVisuals,
  resolveDetailSheetDrag,
  type DetailSheetSnap,
} from "@/lib/detail-sheet";
import { useFocusTrap } from "@/lib/use-focus-trap";

interface MobileDetailSheetProps {
  variant: "android" | "web";
  onClose: () => void;
  children: ReactNode;
}

export function MobileDetailSheet({ variant, onClose, children }: MobileDetailSheetProps) {
  const [snap, setSnap] = useState<DetailSheetSnap>("tall");
  const [isDragging, setIsDragging] = useState(false);
  const [dragDelta, setDragDelta] = useState(0);

  const sheetRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ pointerId: number; startY: number; deltaY: number } | null>(null);
  const suppressClickUntilRef = useRef(0);

  useFocusTrap(sheetRef, true, { onEscape: onClose });

  const { translateY, extraHeightPx } = isDragging
    ? computeSheetDragVisuals(snap, dragDelta)
    : { translateY: 0, extraHeightPx: 0 };

  const heightStyle =
    variant === "android"
      ? extraHeightPx > 0
        ? `min(96%, calc(64% + ${extraHeightPx}px))`
        : snap === "expanded"
          ? "95%"
          : "64%"
      : extraHeightPx > 0
        ? `min(94dvh, calc(64dvh + ${extraHeightPx}px))`
        : snap === "expanded"
          ? "93dvh"
          : "64dvh";

  const handlePointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    dragRef.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      deltaY: 0,
    };
    setIsDragging(true);
    setDragDelta(0);
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic pointer events in headless tests may not have an active capture target.
    }
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const active = dragRef.current;
    if (!active || active.pointerId !== event.pointerId) return;
    const deltaY = event.clientY - active.startY;
    active.deltaY = deltaY;
    setDragDelta(deltaY);
  };

  const finishDrag = (event: ReactPointerEvent<HTMLButtonElement>, cancelled: boolean) => {
    const active = dragRef.current;
    if (!active || active.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setIsDragging(false);
    setDragDelta(0);

    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore release failures when pointer capture was unavailable.
    }

    if (cancelled) return;

    const deltaY = event.clientY - active.startY;
    suppressClickUntilRef.current = Date.now() + 400;
    const outcome = resolveDetailSheetDrag(snap, deltaY);
    if (outcome === "dismiss") {
      onClose();
      return;
    }
    setSnap(outcome);
  };

  const backdropClass =
    variant === "android"
      ? "absolute inset-0 z-[45] flex flex-col justify-end bg-scrim medium:flex-row medium:justify-end medium:bg-scrim/40"
      : "fixed inset-0 z-50 flex flex-col justify-end bg-scrim medium:flex-row medium:justify-end medium:bg-scrim/40";

  return (
    <div className={backdropClass} role="presentation" onClick={onClose}>
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-title"
        tabIndex={-1}
        data-detail-sheet="true"
        data-detail-sheet-snap={snap}
        style={{
          height: heightStyle,
          transform: translateY > 0 ? `translate3d(0, ${translateY}px, 0)` : undefined,
        }}
        className={`pointer-events-auto flex flex-col overflow-hidden rounded-t-2xl border-t border-border bg-surface shadow-[var(--shadow-popover)] medium:!h-full medium:w-[min(26rem,calc(100%-2rem))] medium:rounded-none medium:rounded-l-2xl medium:border-t-0 medium:border-l ${
          isDragging
            ? "transition-none"
            : "transition-[height,transform] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
        }`}
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          data-detail-sheet-handle="true"
          aria-label={snap === "expanded" ? "Collapse detail sheet" : "Expand detail sheet"}
          aria-expanded={snap === "expanded"}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={(event) => finishDrag(event, false)}
          onPointerCancel={(event) => finishDrag(event, true)}
          onClick={() => {
            if (Date.now() < suppressClickUntilRef.current) return;
            setSnap((prev) => (prev === "tall" ? "expanded" : "tall"));
          }}
          className="flex min-h-11 w-full shrink-0 touch-none select-none items-center justify-center gap-2 border-b border-border/50 bg-surface px-4 py-2 text-fg-muted hover:bg-inset/50 active:bg-inset medium:hidden"
        >
          <span className="h-1 w-10 rounded-full bg-border-strong" aria-hidden="true" />
          {snap === "expanded" ? (
            <ChevronDown className="size-4 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronUp className="size-4 shrink-0" aria-hidden="true" />
          )}
        </button>
        <div className="min-h-0 flex-1 overflow-hidden [&>article]:h-full [&>article]:max-h-full [&>article]:border-t-0 [&>article]:shadow-none">
          {children}
        </div>
      </div>
    </div>
  );
}
