import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bookmark,
  Check,
  Columns2,
  Compass,
  Copy,
  Highlighter,
  StickyNote,
  TextSelect,
  Trash2,
  X,
} from "lucide-react";
import { formatRangeNoteText } from "@/lib/reader-selection";
import { HIGHLIGHT_COLORS, type HighlightColor } from "@/lib/study-data";
import { useStudyStore } from "@/lib/study-store";

export interface PassageStudyDockProps {
  studyKey: string;
  studyKeys?: string[];
  label: string;
  anchorLabel?: string;
  unitLabel?: "verse" | "ayah";
  rangeMode?: boolean;
  onToggleRangeMode?: () => void;
  getCopyText?: () => string;
  onViewOnTimeline?: () => void;
  timelineLabel?: string;
  timelineTitle?: string;
  onCompare?: () => void;
  compareLabel?: string;
  compareTitle?: string;
  onClose: () => void;
  onClear?: () => void;
}

async function copyToClipboard(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below for Android WebView or restricted clipboard permissions
  }
  if (typeof document === "undefined") return false;
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "true");
    area.style.position = "fixed";
    area.style.left = "-9999px";
    area.style.top = "0";
    document.body.appendChild(area);
    area.focus();
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

export function PassageStudyDock({
  studyKey,
  studyKeys,
  label,
  anchorLabel,
  unitLabel = "verse",
  rangeMode = false,
  onToggleRangeMode,
  getCopyText,
  onViewOnTimeline,
  timelineLabel = "View on Timeline",
  timelineTitle,
  onCompare,
  compareLabel = "Compare 3",
  compareTitle = "Compare Bible translations",
  onClose,
  onClear,
}: PassageStudyDockProps) {
  const highlights = useStudyStore((state) => state.data.highlights);
  const bookmark = useStudyStore((state) => state.data.bookmarks[studyKey]);
  const note = useStudyStore((state) => state.data.notes[studyKey]);
  const setHighlight = useStudyStore((state) => state.setHighlight);
  const setHighlights = useStudyStore((state) => state.setHighlights);
  const toggleBookmark = useStudyStore((state) => state.toggleBookmark);
  const setNote = useStudyStore((state) => state.setNote);
  const deleteNote = useStudyStore((state) => state.deleteNote);

  const keys = useMemo(
    () => (studyKeys && studyKeys.length > 0 ? studyKeys : [studyKey]),
    [studyKeys, studyKey],
  );
  const isMulti = keys.length >= 2;
  const highlight = highlights[studyKey];

  const { sharedColor, anyHighlighted } = useMemo(() => {
    let common: HighlightColor | null | undefined = undefined;
    let hasAny = false;
    for (const k of keys) {
      const color = highlights[k]?.color ?? null;
      if (color) hasAny = true;
      if (common === undefined) common = color;
      else if (common !== color) common = null;
    }
    return { sharedColor: common ?? null, anyHighlighted: hasAny };
  }, [keys, highlights]);

  const [noteOpen, setNoteOpen] = useState(false);
  const [highlightPickerOpen, setHighlightPickerOpen] = useState(false);
  const [draft, setDraft] = useState(note?.text ?? "");
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const noteInputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setDraft(note?.text ?? "");
    setNoteOpen(false);
    setHighlightPickerOpen(false);
  }, [studyKey, note?.text]);

  useEffect(() => {
    setCopied(false);
  }, [label]);

  useEffect(() => {
    if (noteOpen) {
      window.requestAnimationFrame(() => noteInputRef.current?.focus());
    }
  }, [noteOpen]);

  useEffect(() => {
    if (!noteOpen && !highlightPickerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setNoteOpen(false);
        setHighlightPickerOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [noteOpen, highlightPickerOpen]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current != null) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  async function handleCopy() {
    if (!getCopyText) return;
    const text = getCopyText();
    const ok = await copyToClipboard(text);
    if (!ok) return;
    setCopied(true);
    if (copyTimerRef.current != null) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => {
      setCopied(false);
      copyTimerRef.current = null;
    }, 1800);
  }

  return (
    <div
      role="region"
      aria-label="Passage study actions"
      data-study-dock="true"
      data-study-dock-mode={isMulti ? "range" : "single"}
      className="@container z-20 shrink-0 border-t border-border bg-chrome px-3 py-2 text-fg shadow-[var(--shadow-dock)]"
    >
      <span className="sr-only" aria-live="polite">
        {copied ? "Copied passage to clipboard." : ""}
      </span>

      {isMulti ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span
                data-dock-range-label="true"
                className="truncate rounded-md bg-surface px-2 py-1 font-serif text-xs font-semibold text-fg ring-1 ring-border"
              >
                {label}
              </span>
              <span className="shrink-0 rounded-full bg-inset px-2 py-1 text-xs leading-none font-medium text-fg-soft ring-1 ring-border tabular-nums">
                {keys.length} {unitLabel}s
              </span>
              <span className="hidden truncate text-xs text-fg-muted @[30rem]:inline">
                Tap {unitLabel}s to refine
              </span>
            </div>

            <button
              type="button"
              data-dock-clear="true"
              onClick={onClear ?? onClose}
              className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-md border border-border bg-surface px-3 text-xs font-medium text-fg-soft hover:bg-inset hover:text-fg desk:min-h-9"
            >
              <X className="size-4" aria-hidden="true" />
              <span>Clear</span>
            </button>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            {getCopyText ? (
              <button
                type="button"
                data-dock-copy-range="true"
                onClick={() => void handleCopy()}
                className={`inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-md border px-3 text-xs font-medium transition-colors desk:min-h-9 ${
                  copied
                    ? "border-accent bg-highlight text-accent"
                    : "border-border bg-surface text-fg hover:bg-inset"
                }`}
              >
                {copied ? (
                  <Check className="size-4" aria-hidden="true" />
                ) : (
                  <Copy className="size-4" aria-hidden="true" />
                )}
                <span>{copied ? "Copied" : "Copy Passage"}</span>
              </button>
            ) : null}

            <button
              type="button"
              data-dock-highlight-range="true"
              aria-expanded={highlightPickerOpen}
              onClick={() => {
                setNoteOpen(false);
                setHighlightPickerOpen((prev) => !prev);
              }}
              className={`inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-md border px-3 text-xs font-medium transition-colors desk:min-h-9 ${
                highlightPickerOpen || anyHighlighted
                  ? "border-accent bg-highlight text-fg"
                  : "border-border bg-surface text-fg hover:bg-inset"
              }`}
            >
              <Highlighter className="size-4" aria-hidden="true" />
              <span>Highlight Range</span>
              {sharedColor ? (
                <span
                  aria-hidden="true"
                  className="size-3 rounded-full border"
                  style={{
                    backgroundColor: `var(--hl-${sharedColor}-bg)`,
                    borderColor: `var(--hl-${sharedColor}-border)`,
                  }}
                />
              ) : null}
            </button>

            <button
              type="button"
              data-dock-note-toggle="true"
              aria-expanded={noteOpen}
              onClick={() => {
                setHighlightPickerOpen(false);
                setDraft(note?.text ?? "");
                setNoteOpen((prev) => !prev);
              }}
              className={`inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-md border px-3 text-xs font-medium transition-colors desk:min-h-9 ${
                noteOpen || note
                  ? "border-accent bg-highlight text-fg"
                  : "border-border bg-surface text-fg hover:bg-inset"
              }`}
            >
              <StickyNote className="size-4" aria-hidden="true" />
              <span>{note ? "Edit Note" : "Add Note"}</span>
              {note ? <span className="size-2 rounded-full bg-accent" aria-hidden="true" /> : null}
            </button>

            {onViewOnTimeline ? (
              <button
                type="button"
                data-dock-view-timeline-range="true"
                aria-label={timelineTitle ?? timelineLabel}
                onClick={onViewOnTimeline}
                title={timelineTitle ?? timelineLabel}
                className="inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-md border border-accent/40 bg-highlight/40 px-3 text-xs font-medium text-accent hover:bg-highlight/70 desk:min-h-9"
              >
                <Compass className="size-4" aria-hidden="true" />
                <span>{timelineLabel}</span>
              </button>
            ) : null}

            {onCompare ? (
              <button
                type="button"
                data-dock-compare-range="true"
                onClick={onCompare}
                className="inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-md border border-border bg-surface px-3 text-xs font-medium text-accent hover:bg-inset desk:min-h-9"
              >
                <Columns2 className="size-4" aria-hidden="true" />
                <span>Compare Range</span>
              </button>
            ) : null}
          </div>

          {highlightPickerOpen ? (
            <div
              data-dock-highlight-picker="true"
              className="mt-2 flex flex-wrap items-center gap-2 border-t border-border pt-2"
              role="group"
              aria-label="Highlight passage color"
            >
              {HIGHLIGHT_COLORS.map((swatch) => {
                const active = sharedColor === swatch.id;
                return (
                  <button
                    key={swatch.id}
                    type="button"
                    data-range-highlight-swatch={swatch.id}
                    aria-pressed={active}
                    onClick={() => setHighlights(keys, active ? null : swatch.id)}
                    className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-3 text-xs font-medium transition-colors desk:min-h-9 ${
                      active
                        ? "border-accent bg-surface text-fg ring-1 ring-accent"
                        : "border-border bg-surface text-fg-soft hover:bg-inset hover:text-fg"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="size-3 rounded-full border"
                      style={{
                        backgroundColor: `var(--hl-${swatch.id}-bg)`,
                        borderColor: `var(--hl-${swatch.id}-border)`,
                      }}
                    />
                    <span>{swatch.label}</span>
                  </button>
                );
              })}
              {anyHighlighted ? (
                <button
                  type="button"
                  onClick={() => setHighlights(keys, null)}
                  className="ml-auto min-h-11 rounded-md border border-border bg-surface px-3 text-xs font-medium text-fg-soft hover:bg-inset hover:text-fg desk:min-h-9"
                >
                  Clear highlights
                </button>
              ) : null}
            </div>
          ) : null}
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="truncate rounded-md bg-surface px-2 py-1 font-serif text-xs font-semibold text-fg ring-1 ring-border">
                {label}
              </span>
              <div className="flex items-center" role="group" aria-label="Highlight color">
                {HIGHLIGHT_COLORS.map((swatch) => {
                  const active = highlight?.color === swatch.id;
                  return (
                    <button
                      key={swatch.id}
                      type="button"
                      data-highlight-swatch={swatch.id}
                      aria-pressed={active}
                      aria-label={`${active ? "Clear" : "Apply"} ${swatch.label} highlight`}
                      title={`${swatch.label} highlight`}
                      onClick={() => setHighlight(studyKey, active ? null : swatch.id)}
                      className="inline-flex size-11 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-inset desk:size-9"
                    >
                      <span
                        aria-hidden="true"
                        style={{
                          backgroundColor: `var(--hl-${swatch.id}-bg)`,
                          borderColor: `var(--hl-${swatch.id}-border)`,
                        }}
                        className={`size-6 rounded-full border-2 transition-transform ${
                          active
                            ? "scale-110 ring-2 ring-fg ring-offset-1 ring-offset-chrome"
                            : ""
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-dock-bookmark="true"
                aria-pressed={Boolean(bookmark)}
                aria-label={bookmark ? "Remove bookmark" : "Bookmark passage"}
                title={bookmark ? "Remove bookmark" : "Bookmark passage"}
                onClick={() => toggleBookmark(studyKey)}
                className={`inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-md border px-2 text-xs font-medium transition-colors desk:min-h-9 desk:min-w-9 ${
                  bookmark
                    ? "border-accent bg-highlight text-accent"
                    : "border-border bg-surface text-fg hover:bg-inset"
                }`}
              >
                <Bookmark
                  className={`size-4 ${bookmark ? "fill-current" : ""}`}
                  aria-hidden="true"
                />
                <span className="hidden @[26rem]:inline">{bookmark ? "Saved" : "Save"}</span>
              </button>

              <button
                type="button"
                data-dock-note-toggle="true"
                aria-expanded={noteOpen}
                aria-label="Edit margin note"
                title="Add or edit margin note"
                onClick={() => {
                  setDraft(note?.text ?? "");
                  setNoteOpen((prev) => !prev);
                }}
                className={`relative inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-md border px-2 text-xs font-medium transition-colors desk:min-h-9 desk:min-w-9 ${
                  noteOpen || note
                    ? "border-accent bg-highlight text-fg"
                    : "border-border bg-surface text-fg hover:bg-inset"
                }`}
              >
                <StickyNote className="size-4" aria-hidden="true" />
                <span className="hidden @[26rem]:inline">{note ? "Note" : "Add note"}</span>
                {note ? (
                  <span className="size-2 rounded-full bg-accent" aria-hidden="true" />
                ) : null}
              </button>

              {getCopyText ? (
                <button
                  type="button"
                  data-dock-copy="true"
                  aria-label={copied ? "Copied verse" : "Copy verse"}
                  title="Copy verse with citation"
                  onClick={() => void handleCopy()}
                  className={`inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-md border px-2 text-xs font-medium transition-colors desk:min-h-9 desk:min-w-9 ${
                    copied
                      ? "border-accent bg-highlight text-accent"
                      : "border-border bg-surface text-fg hover:bg-inset"
                  }`}
                >
                  {copied ? (
                    <Check className="size-4" aria-hidden="true" />
                  ) : (
                    <Copy className="size-4" aria-hidden="true" />
                  )}
                  <span className="hidden @[28rem]:inline">{copied ? "Copied" : "Copy"}</span>
                </button>
              ) : null}

              {onToggleRangeMode ? (
                <button
                  type="button"
                  data-dock-range-toggle="true"
                  aria-pressed={rangeMode}
                  title={
                    rangeMode
                      ? "Cancel range selection"
                      : `Select a multi-${unitLabel} range`
                  }
                  onClick={onToggleRangeMode}
                  className={`inline-flex min-h-11 shrink-0 items-center gap-1 whitespace-nowrap rounded-md border px-3 text-xs font-medium transition-colors desk:min-h-9 ${
                    rangeMode
                      ? "border-accent bg-fg text-fg-inverse"
                      : "border-border bg-surface text-fg hover:bg-inset"
                  }`}
                >
                  <TextSelect className="size-4" aria-hidden="true" />
                  <span>Select Range</span>
                </button>
              ) : null}

              {onViewOnTimeline ? (
                <button
                  type="button"
                  data-dock-view-timeline="true"
                  aria-label={timelineTitle ?? timelineLabel}
                  onClick={onViewOnTimeline}
                  title={timelineTitle ?? timelineLabel}
                  className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-md border border-accent/40 bg-highlight/40 px-2 text-xs font-medium text-accent hover:bg-highlight/70 desk:min-h-9 desk:min-w-9"
                >
                  <Compass className="size-4" aria-hidden="true" />
                  <span className="hidden @[28rem]:inline">{timelineLabel}</span>
                </button>
              ) : null}

              {onCompare ? (
                <button
                  type="button"
                  data-dock-compare="true"
                  onClick={onCompare}
                  title={compareTitle}
                  className="inline-flex min-h-11 shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-border bg-surface px-3 text-xs font-medium text-accent hover:bg-inset desk:min-h-9"
                >
                  <Columns2 className="size-4" aria-hidden="true" />
                  <span>{compareLabel}</span>
                </button>
              ) : null}

              <button
                type="button"
                aria-label="Close verse actions"
                onClick={onClose}
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-fg-soft hover:bg-inset hover:text-fg desk:size-9"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {rangeMode && onToggleRangeMode ? (
            <div
              data-dock-range-hint="true"
              className="mt-2 flex items-center justify-between gap-2 rounded-md border border-accent/40 bg-highlight/60 px-3 py-2 text-xs text-fg"
            >
              <span>Range mode: tap another {unitLabel} to select a passage</span>
              <button
                type="button"
                onClick={onToggleRangeMode}
                className="inline-flex min-h-11 shrink-0 items-center rounded-md px-3 font-semibold text-accent hover:bg-surface/60 desk:min-h-8"
              >
                Cancel
              </button>
            </div>
          ) : null}
        </>
      )}

      {noteOpen ? (
        <form
          className="mt-2 space-y-2 border-t border-border pt-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (isMulti) {
              const formatted = formatRangeNoteText(label, draft);
              if (formatted) setNote(studyKey, formatted);
              else deleteNote(studyKey);
            } else {
              setNote(studyKey, draft);
            }
            setNoteOpen(false);
          }}
        >
          <label className="sr-only" htmlFor={`note-${studyKey}`}>
            Margin note for {label}
          </label>
          {isMulti ? (
            <p className="text-xs leading-4 text-fg-muted">
              Attached to {anchorLabel ?? label} · tagged [{label}]
            </p>
          ) : null}
          <textarea
            ref={noteInputRef}
            id={`note-${studyKey}`}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            rows={2}
            placeholder={`Write a study note for ${label}…`}
            className="w-full resize-y rounded-md border border-border bg-surface px-3 py-2 text-base text-fg placeholder:text-fg-muted desk:text-sm"
          />
          <div className="flex items-center justify-between gap-2">
            {note ? (
              <button
                type="button"
                onClick={() => {
                  deleteNote(studyKey);
                  setDraft("");
                  setNoteOpen(false);
                }}
                className="inline-flex min-h-11 items-center gap-1 rounded-md border border-border bg-surface px-3 text-xs font-medium text-fg-soft hover:bg-inset hover:text-fg desk:min-h-9"
              >
                <Trash2 className="size-4" aria-hidden="true" />
                <span>Delete</span>
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setNoteOpen(false)}
                className="min-h-11 rounded-md border border-border bg-surface px-3 text-xs font-medium text-fg hover:bg-inset desk:min-h-9"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-11 rounded-md bg-accent-solid px-4 text-xs font-semibold text-on-accent desk:min-h-9"
              >
                Save note
              </button>
            </div>
          </div>
        </form>
      ) : null}
    </div>
  );
}
