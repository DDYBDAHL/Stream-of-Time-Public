import { useCallback, useEffect, useId, useRef, useState } from "react";
import { RotateCcw, X } from "lucide-react";
import {
  isDefaultReaderPrefs,
  type ReaderFontFamily,
  type ReaderFontSize,
  type ReaderLayout,
  type ReaderLineHeight,
} from "@/lib/reader-prefs";
import { useStream } from "@/lib/store";
import { useRovingGroup } from "@/lib/use-roving-group";

const SIZE_OPTIONS: { id: ReaderFontSize; label: string }[] = [
  { id: "sm", label: "Sm" },
  { id: "md", label: "Md" },
  { id: "lg", label: "Lg" },
  { id: "xl", label: "XL" },
];
const SIZE_IDS = SIZE_OPTIONS.map((o) => o.id);

const LEADING_OPTIONS: { id: ReaderLineHeight; label: string }[] = [
  { id: "compact", label: "Compact" },
  { id: "comfortable", label: "Standard" },
  { id: "relaxed", label: "Relaxed" },
];
const LEADING_IDS = LEADING_OPTIONS.map((o) => o.id);

const FONT_OPTIONS: { id: ReaderFontFamily; label: string }[] = [
  { id: "serif", label: "Serif" },
  { id: "sans", label: "Sans" },
];
const FONT_IDS = FONT_OPTIONS.map((o) => o.id);

const LAYOUT_OPTIONS: { id: ReaderLayout; label: string }[] = [
  { id: "verses", label: "Verses" },
  { id: "paragraph", label: "Paragraph" },
];
const LAYOUT_IDS = LAYOUT_OPTIONS.map((o) => o.id);

export interface ReaderTypographyControlsProps {
  showPreview?: boolean;
  paragraphDisabledHint?: string;
}

export function ReaderTypographyControls({
  showPreview = false,
  paragraphDisabledHint,
}: ReaderTypographyControlsProps = {}) {
  const readerPrefs = useStream((state) => state.readerPrefs);
  const setReaderPrefs = useStream((state) => state.setReaderPrefs);
  const resetReaderPrefs = useStream((state) => state.resetReaderPrefs);
  const isDefault = isDefaultReaderPrefs(readerPrefs);

  const onSize = useCallback((fontSize: ReaderFontSize) => setReaderPrefs({ fontSize }), [setReaderPrefs]);
  const onLeading = useCallback(
    (lineHeight: ReaderLineHeight) => setReaderPrefs({ lineHeight }),
    [setReaderPrefs],
  );
  const onFont = useCallback(
    (fontFamily: ReaderFontFamily) => setReaderPrefs({ fontFamily }),
    [setReaderPrefs],
  );
  const onLayout = useCallback((layout: ReaderLayout) => setReaderPrefs({ layout }), [setReaderPrefs]);

  const { getItemProps: sizeProps } = useRovingGroup(SIZE_IDS, readerPrefs.fontSize, onSize);
  const { getItemProps: leadingProps } = useRovingGroup(
    LEADING_IDS,
    readerPrefs.lineHeight,
    onLeading,
  );
  const { getItemProps: fontProps } = useRovingGroup(FONT_IDS, readerPrefs.fontFamily, onFont);
  const { getItemProps: layoutProps } = useRovingGroup(LAYOUT_IDS, readerPrefs.layout, onLayout);

  const previewSizeClass =
    readerPrefs.fontSize === "sm"
      ? "text-sm"
      : readerPrefs.fontSize === "lg"
        ? "text-lg"
        : readerPrefs.fontSize === "xl"
          ? "text-xl"
          : "text-base";
  const previewLeadingClass =
    readerPrefs.lineHeight === "compact"
      ? "leading-snug"
      : readerPrefs.lineHeight === "relaxed"
        ? "leading-loose"
        : "leading-relaxed";

  return (
    <div className="@container space-y-4 text-fg">
      {showPreview ? (
        <div
          aria-hidden="true"
          className="rounded-lg border border-border bg-surface px-3 py-2 text-fg"
        >
          <p
            className={`${readerPrefs.fontFamily === "serif" ? "font-serif" : "font-sans"} ${previewSizeClass} ${previewLeadingClass}`}
          >
            <sup className="mr-1 font-sans text-xs text-accent tabular-nums">1</sup>
            In the beginning God created the heaven and the earth.
          </p>
        </div>
      ) : null}

      <div>
        <div className="mb-2 flex min-h-11 items-center justify-between gap-2 desk:min-h-9">
          <p className="text-xs leading-4 font-semibold tracking-wider text-fg-muted uppercase">
            Text size
          </p>
          <button
            type="button"
            disabled={isDefault}
            tabIndex={isDefault ? -1 : 0}
            aria-hidden={isDefault || undefined}
            onClick={resetReaderPrefs}
            className={`inline-flex min-h-11 items-center gap-1 rounded-md px-3 text-xs font-medium text-accent transition-colors hover:bg-inset active:bg-inset desk:min-h-9 ${
              isDefault ? "invisible pointer-events-none" : ""
            }`}
          >
            <RotateCcw className="size-3" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
        <div role="radiogroup" aria-label="Text size" className="grid grid-cols-4 gap-2">
          {SIZE_OPTIONS.map((opt, idx) => {
            const active = readerPrefs.fontSize === opt.id;
            const chipTextClass =
              opt.id === "sm"
                ? "text-xs"
                : opt.id === "lg"
                  ? "text-base"
                  : opt.id === "xl"
                    ? "text-lg"
                    : "text-sm";
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                {...sizeProps(opt.id, idx)}
                aria-checked={active}
                data-typography-size={opt.id}
                onClick={() => onSize(opt.id)}
                className={`min-h-11 rounded-md border px-2 font-medium transition-colors active:opacity-80 desk:min-h-10 ${chipTextClass} ${
                  active
                    ? "border-accent bg-fg text-fg-inverse"
                    : "border-border bg-inset text-fg hover:bg-subtle/70"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <p className="mb-2 text-xs leading-4 font-semibold tracking-wider text-fg-muted uppercase">
          Line spacing
        </p>
        <div role="radiogroup" aria-label="Line spacing" className="grid grid-cols-3 gap-2">
          {LEADING_OPTIONS.map((opt, idx) => {
            const active = readerPrefs.lineHeight === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                {...leadingProps(opt.id, idx)}
                aria-checked={active}
                data-typography-leading={opt.id}
                onClick={() => onLeading(opt.id)}
                className={`min-h-11 rounded-md border px-2 text-xs font-medium transition-colors active:opacity-80 desk:min-h-10 ${
                  active
                    ? "border-accent bg-fg text-fg-inverse"
                    : "border-border bg-inset text-fg hover:bg-subtle/70"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 @[24rem]:grid-cols-2">
        <div>
          <p className="mb-2 text-xs leading-4 font-semibold tracking-wider text-fg-muted uppercase">
            Typeface
          </p>
          <div role="radiogroup" aria-label="Typeface" className="grid grid-cols-2 gap-2">
            {FONT_OPTIONS.map((opt, idx) => {
              const active = readerPrefs.fontFamily === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  {...fontProps(opt.id, idx)}
                  aria-checked={active}
                  data-typography-font={opt.id}
                  onClick={() => onFont(opt.id)}
                  className={`min-h-11 rounded-md border px-3 text-xs font-medium transition-colors active:opacity-80 desk:min-h-10 ${
                    opt.id === "serif" ? "font-serif" : "font-sans"
                  } ${
                    active
                      ? "border-accent bg-fg text-fg-inverse"
                      : "border-border bg-inset text-fg hover:bg-subtle/70"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
        <div>
          <p className="mb-2 text-xs leading-4 font-semibold tracking-wider text-fg-muted uppercase">
            Layout
          </p>
          <div role="radiogroup" aria-label="Reading layout" className="grid grid-cols-2 gap-2">
            {LAYOUT_OPTIONS.map((opt, idx) => {
              const active = readerPrefs.layout === opt.id;
              const disabled = Boolean(paragraphDisabledHint && opt.id === "paragraph");
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  disabled={disabled}
                  {...layoutProps(opt.id, idx)}
                  aria-checked={active}
                  data-typography-layout={opt.id}
                  onClick={() => onLayout(opt.id)}
                  className={`min-h-11 rounded-md border px-3 text-xs font-medium transition-colors active:opacity-80 disabled:opacity-45 desk:min-h-10 ${
                    active
                      ? "border-accent bg-fg text-fg-inverse"
                      : "border-border bg-inset text-fg hover:bg-subtle/70"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          {paragraphDisabledHint ? (
            <p className="mt-1 text-xs leading-4 text-fg-muted">{paragraphDisabledHint}</p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function ReaderTypographyPopover({
  onOpenChange,
}: {
  onOpenChange?: (open: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const popoverId = useId();
  const titleId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const onOpenChangeRef = useRef(onOpenChange);
  onOpenChangeRef.current = onOpenChange;

  const updateOpen = useCallback((next: boolean) => {
    setOpen(next);
    onOpenChangeRef.current?.(next);
    if (!next) {
      triggerRef.current?.focus();
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const raf = window.requestAnimationFrame(() => closeBtnRef.current?.focus());
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        updateOpen(false);
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (
        target &&
        !popoverRef.current?.contains(target) &&
        !triggerRef.current?.contains(target)
      ) {
        setOpen(false);
        onOpenChangeRef.current?.(false);
      }
    };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open, updateOpen]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        data-typography-toggle="true"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls={open ? popoverId : undefined}
        aria-label="Reader typography settings"
        title="Text & layout settings"
        onClick={() => updateOpen(!open)}
        className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border px-3 font-serif text-sm font-semibold transition-colors active:opacity-80 desk:min-h-10 ${
          open
            ? "border-accent bg-fg text-fg-inverse"
            : "border-border bg-inset text-fg hover:bg-subtle/70"
        }`}
      >
        Aa
      </button>
      {open ? (
        <div
          id={popoverId}
          ref={popoverRef}
          role="dialog"
          aria-labelledby={titleId}
          data-typography-popover="true"
          className="absolute inset-x-3 top-full z-40 mt-2 max-h-[calc(100dvh-6rem)] overflow-y-auto overscroll-contain rounded-xl border border-border bg-surface p-4 text-fg shadow-[var(--shadow-popover)] @[26rem]:right-4 @[26rem]:left-auto @[26rem]:w-80"
        >
          <div className="mb-3 flex items-center justify-between border-b border-border pb-2">
            <h3 id={titleId} className="font-serif text-base leading-snug font-semibold">
              Reading comfort
            </h3>
            <button
              ref={closeBtnRef}
              type="button"
              aria-label="Close typography settings"
              onClick={() => updateOpen(false)}
              className="inline-flex size-11 items-center justify-center rounded-full text-fg-soft hover:bg-inset hover:text-fg active:bg-inset desk:size-10"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
          <ReaderTypographyControls />
        </div>
      ) : null}
    </>
  );
}
