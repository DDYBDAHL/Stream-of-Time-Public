import {
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useFocusTrap } from "@/lib/use-focus-trap";

export type ModalSize = "sm" | "md" | "lg" | "xl";

const SIZE_CLASSES: Record<ModalSize, string> = {
  sm: "medium:max-w-md",
  md: "medium:max-w-xl",
  lg: "medium:max-w-2xl",
  xl: "medium:max-w-3xl",
};

const SHEET_DISMISS_PX = 72;

export interface ModalShellProps {
  open?: boolean;
  onClose: () => void;
  title: ReactNode;
  titleId: string;
  eyebrow?: ReactNode;
  subtitle?: ReactNode;
  subtitleId?: string;
  headerActions?: ReactNode;
  headerTrailing?: ReactNode;
  footer?: ReactNode;
  size?: ModalSize;
  height?: "auto" | "tall";
  position?: "sheet" | "top";
  closeLabel?: string;
  dataAttributes?: Record<string, string>;
  bodyClassName?: string;
  scrollableBody?: boolean;
  initialFocusRef?: RefObject<HTMLElement | null>;
  children: ReactNode;
}

/**
 * Unified accessible dialog/sheet primitive following Apple HIG + Material 3:
 * portaled to document.body so @container ancestors never trap z-index below
 * mobile/tablet chrome, bottom-sheet with swipe-to-dismiss on Compact (< 600px),
 * centered dialog at Medium (600px+), safe-area insets on all edges, capture-phase
 * Escape, focus trap, scroll lock, and focus restoration.
 */
export function ModalShell({
  open = true,
  onClose,
  title,
  titleId,
  eyebrow,
  subtitle,
  subtitleId,
  headerActions,
  headerTrailing,
  footer,
  size = "md",
  height = "auto",
  position = "sheet",
  closeLabel = "Close dialog",
  dataAttributes,
  bodyClassName = "",
  scrollableBody = true,
  initialFocusRef,
  children,
}: ModalShellProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ pointerId: number; startY: number } | null>(null);
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);

  useFocusTrap(dialogRef, open, {
    onEscape: onClose,
    initialFocusRef,
  });

  if (!open) return null;

  const isTop = position === "top";
  const backdropAlign = isTop
    ? "items-start pt-[calc(0.5rem+env(safe-area-inset-top))] px-3 medium:items-center medium:p-4 medium:pl-[max(1rem,env(safe-area-inset-left))] medium:pr-[max(1rem,env(safe-area-inset-right))]"
    : "items-end p-0 medium:items-center medium:p-4 medium:pl-[max(1rem,env(safe-area-inset-left))] medium:pr-[max(1rem,env(safe-area-inset-right))]";
  const shapeClass = isTop
    ? "rounded-2xl border"
    : "rounded-t-2xl border-t border-x-0 border-b-0 medium:rounded-2xl medium:border";
  const heightClass =
    height === "tall"
      ? "h-[88dvh] medium:h-auto medium:max-h-[88dvh]"
      : "max-h-[88dvh]";
  const bodyBottomPad = footer ? "pb-4" : "pb-[calc(1rem+env(safe-area-inset-bottom))]";

  const handleGrabDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (isTop) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    dragRef.current = { pointerId: event.pointerId, startY: event.clientY };
    setDragging(true);
    setDragY(0);
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic pointer events may not support capture.
    }
  };

  const handleGrabMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const active = dragRef.current;
    if (!active || active.pointerId !== event.pointerId) return;
    const dy = Math.max(0, event.clientY - active.startY);
    setDragY(Math.min(dy, 360));
  };

  const finishGrab = (event: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const active = dragRef.current;
    if (!active || active.pointerId !== event.pointerId) return;
    dragRef.current = null;
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore release failures.
    }
    const dy = Math.max(0, event.clientY - active.startY);
    setDragging(false);
    setDragY(0);
    if (!cancelled && dy >= SHEET_DISMISS_PX) {
      onClose();
    }
  };

  const content = (
    <div
      className={`fixed inset-0 z-50 flex justify-center bg-scrim ${backdropAlign}`}
      role="presentation"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={subtitle && subtitleId ? subtitleId : undefined}
        tabIndex={-1}
        style={
          dragY > 0
            ? { transform: `translate3d(0, ${dragY}px, 0)` }
            : undefined
        }
        onClick={(event) => event.stopPropagation()}
        className={`flex w-full flex-col overflow-hidden border-border bg-surface text-fg shadow-[var(--shadow-popover)] ${
          dragging ? "transition-none" : "transition-transform duration-200 ease-out"
        } ${SIZE_CLASSES[size]} ${heightClass} ${shapeClass}`}
        {...dataAttributes}
      >
        {!isTop ? (
          <div
            data-modal-grabber="true"
            onPointerDown={handleGrabDown}
            onPointerMove={handleGrabMove}
            onPointerUp={(event) => finishGrab(event, false)}
            onPointerCancel={(event) => finishGrab(event, true)}
            className="flex shrink-0 touch-none select-none justify-center bg-chrome/70 pt-3 pb-1 medium:hidden"
            aria-hidden="true"
          >
            <span className="h-1 w-10 rounded-full bg-border-strong" />
          </div>
        ) : null}

        <header className="shrink-0 border-b border-border bg-chrome/70 px-4 py-3 medium:px-6 medium:py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              {eyebrow ? (
                <p className="mb-1 text-xs leading-4 font-semibold tracking-wider text-accent uppercase">
                  {eyebrow}
                </p>
              ) : null}
              <h2
                id={titleId}
                className="font-serif text-xl leading-tight font-semibold text-fg medium:text-2xl"
              >
                {title}
              </h2>
              {subtitle ? (
                <p
                  id={subtitleId}
                  className="mt-1 text-sm leading-5 text-fg-soft"
                >
                  {subtitle}
                </p>
              ) : null}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {headerTrailing}
              <button
                type="button"
                aria-label={closeLabel}
                onClick={onClose}
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-fg-soft transition-colors hover:bg-inset active:scale-95 active:bg-subtle/80 hover:text-fg"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
          </div>
          {headerActions ? (
            <div className="mt-2 flex flex-wrap items-center gap-2">{headerActions}</div>
          ) : null}
        </header>

        <div
          className={`min-h-0 flex-1 ${
            scrollableBody
              ? `overflow-y-auto overscroll-contain px-4 py-4 medium:px-6 ${bodyBottomPad}`
              : "flex flex-col overflow-hidden"
          } ${bodyClassName}`}
        >
          {children}
        </div>

        {footer ? (
          <footer className="shrink-0 border-t border-border bg-chrome/70 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] medium:px-6 medium:pt-4 medium:pb-[calc(1rem+env(safe-area-inset-bottom))]">
            {footer}
          </footer>
        ) : null}
      </div>
    </div>
  );

  if (typeof document !== "undefined") {
    return createPortal(content, document.body);
  }
  return content;
}
