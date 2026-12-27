import { useRef, type ReactNode, type RefObject } from "react";
import { X } from "lucide-react";
import { useFocusTrap } from "@/lib/use-focus-trap";

export type ModalSize = "sm" | "md" | "lg" | "xl";

const SIZE_CLASSES: Record<ModalSize, string> = {
  sm: "medium:max-w-md",
  md: "medium:max-w-xl",
  lg: "medium:max-w-2xl",
  xl: "medium:max-w-3xl",
};

export interface ModalShellProps {
  open?: boolean;
  onClose: () => void;
  title: ReactNode;
  titleId: string;
  eyebrow?: ReactNode;
  subtitle?: ReactNode;
  subtitleId?: string;
  headerActions?: ReactNode;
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
 * bottom-sheet (or top sheet for search) on Compact (< 600px), centered dialog
 * at Medium (600px+), pinned 44x44 close control, safe-area bottom inset,
 * capture-phase Escape, focus trap, scroll lock, and focus restoration.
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

  useFocusTrap(dialogRef, open, {
    onEscape: onClose,
    initialFocusRef,
  });

  if (!open) return null;

  const isTop = position === "top";
  const backdropAlign = isTop
    ? "items-start pt-[calc(0.75rem+env(safe-area-inset-top))] px-3 medium:items-center medium:p-4"
    : "items-end p-0 medium:items-center medium:p-4";
  const shapeClass = isTop ? "rounded-2xl" : "rounded-t-2xl medium:rounded-2xl";
  const heightClass =
    height === "tall"
      ? "h-[88dvh] medium:h-auto medium:max-h-[88dvh]"
      : "max-h-[88dvh]";
  const bodyBottomPad = footer ? "pb-4" : "pb-[calc(1rem+env(safe-area-inset-bottom))]";

  return (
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
        onClick={(event) => event.stopPropagation()}
        className={`flex w-full flex-col overflow-hidden border border-border bg-surface text-fg shadow-[var(--shadow-popover)] ${SIZE_CLASSES[size]} ${heightClass} ${shapeClass}`}
        {...dataAttributes}
      >
        {!isTop ? (
          <div
            className="flex shrink-0 justify-center bg-chrome/70 pt-3 medium:hidden"
            aria-hidden="true"
          >
            <span className="h-1 w-10 rounded-full bg-border-strong" />
          </div>
        ) : null}

        <header className="shrink-0 border-b border-border bg-chrome/70 px-4 py-4 medium:px-6">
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
            <button
              type="button"
              aria-label={closeLabel}
              onClick={onClose}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-fg-soft transition-colors hover:bg-inset hover:text-fg"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>
          {headerActions ? (
            <div className="mt-3 flex flex-wrap items-center gap-2">{headerActions}</div>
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
          <footer className="shrink-0 border-t border-border bg-chrome/70 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] medium:px-6 medium:py-4">
            {footer}
          </footer>
        ) : null}
      </div>
    </div>
  );
}
