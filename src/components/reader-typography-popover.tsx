import { useEffect, useRef, useState } from "react";
import { RotateCcw, X } from "lucide-react";
import {
  isDefaultReaderPrefs,
  type ReaderFontFamily,
  type ReaderFontSize,
  type ReaderLayout,
  type ReaderLineHeight,
} from "@/lib/reader-prefs";
import { useStream } from "@/lib/store";

const SIZE_OPTIONS: { id: ReaderFontSize; label: string }[] = [
  { id: "sm", label: "Sm" },
  { id: "md", label: "Md" },
  { id: "lg", label: "Lg" },
  { id: "xl", label: "XL" },
];

const LEADING_OPTIONS: { id: ReaderLineHeight; label: string }[] = [
  { id: "compact", label: "Compact" },
  { id: "comfortable", label: "Standard" },
  { id: "relaxed", label: "Relaxed" },
];

const FONT_OPTIONS: { id: ReaderFontFamily; label: string }[] = [
  { id: "serif", label: "Serif" },
  { id: "sans", label: "Sans" },
];

const LAYOUT_OPTIONS: { id: ReaderLayout; label: string }[] = [
  { id: "verses", label: "Verses" },
  { id: "paragraph", label: "Paragraph" },
];

export function ReaderTypographyControls() {
  const readerPrefs = useStream((state) => state.readerPrefs);
  const setReaderPrefs = useStream((state) => state.setReaderPrefs);
  const resetReaderPrefs = useStream((state) => state.resetReaderPrefs);
  const isDefault = isDefaultReaderPrefs(readerPrefs);

  return (
    <div className="space-y-3 text-fg">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold tracking-wide text-fg-muted uppercase">
          Text size
        </span>
        {!isDefault ? (
          <button
            type="button"
            onClick={resetReaderPrefs}
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-accent hover:bg-inset"
          >
            <RotateCcw className="size-3" aria-hidden="true" />
            Reset
          </button>
        ) : null}
      </div>
      <div role="radiogroup" aria-label="Text size" className="grid grid-cols-4 gap-1">
        {SIZE_OPTIONS.map((opt) => {
          const active = readerPrefs.fontSize === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={active}
              data-typography-size={opt.id}
              onClick={() => setReaderPrefs({ fontSize: opt.id })}
              className={`min-h-9 rounded-md border px-2 text-xs font-medium transition-colors ${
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

      <div>
        <p className="mb-1.5 text-[11px] font-semibold tracking-wide text-fg-muted uppercase">
          Line spacing
        </p>
        <div role="radiogroup" aria-label="Line spacing" className="grid grid-cols-3 gap-1">
          {LEADING_OPTIONS.map((opt) => {
            const active = readerPrefs.lineHeight === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                data-typography-leading={opt.id}
                onClick={() => setReaderPrefs({ lineHeight: opt.id })}
                className={`min-h-9 rounded-md border px-2 text-xs font-medium transition-colors ${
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

      <div className="grid grid-cols-2 gap-2">
        <div>
          <p className="mb-1.5 text-[11px] font-semibold tracking-wide text-fg-muted uppercase">
            Typeface
          </p>
          <div role="radiogroup" aria-label="Typeface" className="grid grid-cols-2 gap-1">
            {FONT_OPTIONS.map((opt) => {
              const active = readerPrefs.fontFamily === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  data-typography-font={opt.id}
                  onClick={() => setReaderPrefs({ fontFamily: opt.id })}
                  className={`min-h-9 rounded-md border px-1.5 text-xs font-medium transition-colors ${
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
          <p className="mb-1.5 text-[11px] font-semibold tracking-wide text-fg-muted uppercase">
            Layout
          </p>
          <div role="radiogroup" aria-label="Reading layout" className="grid grid-cols-2 gap-1">
            {LAYOUT_OPTIONS.map((opt) => {
              const active = readerPrefs.layout === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  data-typography-layout={opt.id}
                  onClick={() => setReaderPrefs({ layout: opt.id })}
                  className={`min-h-9 rounded-md border px-1.5 text-xs font-medium transition-colors ${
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
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const onOpenChangeRef = useRef(onOpenChange);
  onOpenChangeRef.current = onOpenChange;

  const updateOpen = (next: boolean) => {
    setOpen(next);
    onOpenChangeRef.current?.(next);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        onOpenChangeRef.current?.(false);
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
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        data-typography-toggle="true"
        aria-expanded={open}
        aria-label="Reader typography settings"
        title="Text & layout settings"
        onClick={() => updateOpen(!open)}
        className={`inline-flex h-10 items-center justify-center rounded-md border px-2.5 font-serif text-sm font-semibold transition-colors ${
          open
            ? "border-accent bg-fg text-fg-inverse"
            : "border-border bg-inset text-fg hover:bg-subtle/70"
        }`}
      >
        Aa
      </button>
      {open ? (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label="Reading comfort"
          data-typography-popover="true"
          className="absolute inset-x-3 top-full z-40 mt-1 rounded-xl border border-border bg-surface p-3 text-fg shadow-[var(--shadow-popover)] @[26rem]:right-4 @[26rem]:left-auto @[26rem]:w-80"
        >
          <div className="mb-2 flex items-center justify-between border-b border-border pb-1.5">
            <h3 className="font-serif text-base font-semibold">Reading comfort</h3>
            <button
              type="button"
              aria-label="Close typography settings"
              onClick={() => updateOpen(false)}
              className="inline-flex size-7 items-center justify-center rounded-md text-fg-soft hover:bg-inset hover:text-fg"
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
