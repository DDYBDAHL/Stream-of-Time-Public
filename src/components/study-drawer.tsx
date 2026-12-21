import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import {
  BookMarked,
  BookOpen,
  ChevronDown,
  Compass,
  Copy,
  Download,
  FileJson,
  FileText,
  MapPin,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { NoteEditor } from "@/components/note-editor";
import { STUDY_NOTE_TEMPLATES, buildNoteFromTemplate } from "@/data/study-templates";
import { exportStudyNotes, type StudyExportFormat } from "@/lib/chart-notes";
import { useStream } from "@/lib/store";
import {
  HIGHLIGHT_COLORS,
  formatStudyNoteReference,
  formatStudyTargetTitle,
  getStudyNotePreview,
  getStudyNoteTitle,
  parseStudyData,
  parseStudyKey,
  type HighlightColor,
  type StudyNoteReference,
  type StudyTarget,
} from "@/lib/study-data";
import { useStudyStore } from "@/lib/study-store";

type StudyTab = "all" | "bookmarks" | "highlights" | "notes";

interface CombinedStudyItem {
  key: string;
  target: StudyTarget;
  title: string;
  bookmarked: boolean;
  highlightColor?: HighlightColor;
  hasNote: boolean;
  noteText?: string;
  notePreview?: string;
  noteRef?: StudyNoteReference;
  noteRefLabel?: string;
  updatedAt: number;
}

function downloadTextFile(filename: string, content: string, mime: string) {
  if (typeof document === "undefined") return;
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

async function deliverExportFile(
  filename: string,
  content: string,
  mime: string,
): Promise<"shared" | "downloaded" | "cancelled"> {
  if (typeof window === "undefined") return "downloaded";
  let isNative = false;
  try {
    isNative = Capacitor.isNativePlatform();
  } catch {
    isNative = false;
  }
  if (
    isNative &&
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    typeof File !== "undefined"
  ) {
    try {
      const file = new File([content], filename, { type: mime });
      const canShareFiles =
        typeof navigator.canShare !== "function" || navigator.canShare({ files: [file] });
      if (canShareFiles) {
        await navigator.share({ title: filename, files: [file] });
        return "shared";
      }
      await navigator.share({ title: filename, text: content });
      return "shared";
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        return "cancelled";
      }
    }
  }
  downloadTextFile(filename, content, mime);
  return "downloaded";
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy textarea copy
    }
  }
  if (typeof document === "undefined") return false;
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "true");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    textarea.remove();
    return ok;
  } catch {
    return false;
  }
}

function StudyNoteRefIcon({ kind }: { kind: StudyNoteReference["kind"] }) {
  if (kind === "bible") return <BookOpen className="size-3 shrink-0 text-accent" aria-hidden="true" />;
  if (kind === "quran") return <BookMarked className="size-3 shrink-0 text-accent" aria-hidden="true" />;
  if (kind === "record") return <MapPin className="size-3 shrink-0 text-accent" aria-hidden="true" />;
  return <Compass className="size-3 shrink-0 text-accent" aria-hidden="true" />;
}

export interface StudyPanelContentProps {
  onNavigateTarget: (target: StudyTarget) => void;
  onNavigateReference?: (ref: StudyNoteReference) => void;
  onViewOnTimeline?: (ref: StudyNoteReference) => void;
  editorPresentation?: "inline" | "fullscreen" | "external";
}

export function StudyPanelContent({
  onNavigateTarget,
  onNavigateReference,
  onViewOnTimeline,
  editorPresentation = "inline",
}: StudyPanelContentProps) {
  const data = useStudyStore((state) => state.data);
  const activeDraft = useStudyStore((state) => state.activeDraft);
  const toggleBookmark = useStudyStore((state) => state.toggleBookmark);
  const setHighlight = useStudyStore((state) => state.setHighlight);
  const deleteNote = useStudyStore((state) => state.deleteNote);
  const importData = useStudyStore((state) => state.importData);
  const openNewNoteEditor = useStudyStore((state) => state.openNewNoteEditor);
  const openEditNoteEditor = useStudyStore((state) => state.openEditNoteEditor);

  const [tab, setTab] = useState<StudyTab>("all");
  const [query, setQuery] = useState("");
  const [importMode, setImportMode] = useState<"merge" | "replace">("merge");
  const [statusMessage, setStatusMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const templatesMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!exportOpen && !templatesOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (exportOpen && !exportMenuRef.current?.contains(target)) {
        setExportOpen(false);
      }
      if (templatesOpen && !templatesMenuRef.current?.contains(target)) {
        setTemplatesOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setExportOpen(false);
        setTemplatesOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [exportOpen, templatesOpen]);

  function startFromTemplate(templateId: string) {
    const template = STUDY_NOTE_TEMPLATES.find((item) => item.id === templateId);
    if (!template) return;
    setTemplatesOpen(false);
    const stream = useStream.getState();
    const ref: StudyNoteReference = {
      kind: "bible",
      bookIndex: stream.bookIndex,
      chapter: stream.chapter,
      ...(stream.verse != null ? { verse: stream.verse } : {}),
    };
    openNewNoteEditor(buildNoteFromTemplate(template, { ref }));
  }

  async function handleExport(action: StudyExportFormat | "copy-markdown") {
    setExportOpen(false);
    if (action === "copy-markdown") {
      const payload = exportStudyNotes(data, "markdown");
      const copied = await copyTextToClipboard(payload.content);
      setStatusMessage(
        copied
          ? { ok: true, text: "Copied Markdown notes to clipboard." }
          : { ok: false, text: "Could not copy Markdown to clipboard." },
      );
      return;
    }
    const payload = exportStudyNotes(data, action);
    const outcome = await deliverExportFile(payload.filename, payload.content, payload.mime);
    if (outcome === "cancelled") return;
    setStatusMessage({
      ok: true,
      text: `Exported ${payload.filename}.`,
    });
  }

  const items = useMemo<CombinedStudyItem[]>(() => {
    const keys = new Set<string>([
      ...Object.keys(data.highlights),
      ...Object.keys(data.bookmarks),
      ...Object.keys(data.notes),
    ]);
    const list: CombinedStudyItem[] = [];
    for (const key of keys) {
      const target = parseStudyKey(key);
      if (!target) continue;
      const hl = data.highlights[key];
      const bm = data.bookmarks[key];
      const note = data.notes[key];
      const title = note ? getStudyNoteTitle(note, target) : formatStudyTargetTitle(target);
      const noteRef = target.kind === "note" ? note?.ref : undefined;
      list.push({
        key,
        target,
        title,
        bookmarked: Boolean(bm),
        highlightColor: hl?.color,
        hasNote: Boolean(note),
        noteText: note?.text,
        notePreview: note ? getStudyNotePreview(note) : undefined,
        noteRef,
        noteRefLabel: noteRef ? formatStudyNoteReference(noteRef) : undefined,
        updatedAt: Math.max(hl?.updatedAt ?? 0, bm?.createdAt ?? 0, note?.updatedAt ?? 0),
      });
    }
    list.sort((a, b) => b.updatedAt - a.updatedAt || a.title.localeCompare(b.title));
    return list;
  }, [data]);

  const counts = useMemo(
    () => ({
      all: items.length,
      bookmarks: items.filter((item) => item.bookmarked).length,
      highlights: items.filter((item) => item.highlightColor != null).length,
      notes: items.filter((item) => item.hasNote).length,
    }),
    [items],
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return items.filter((item) => {
      if (tab === "bookmarks" && !item.bookmarked) return false;
      if (tab === "highlights" && !item.highlightColor) return false;
      if (tab === "notes" && !item.hasNote) return false;
      if (!needle) return true;
      return (
        item.title.toLowerCase().includes(needle) ||
        (item.noteText?.toLowerCase().includes(needle) ?? false) ||
        (item.noteRefLabel?.toLowerCase().includes(needle) ?? false)
      );
    });
  }, [items, tab, query]);

  const colorLabels = useMemo(
    () => new Map(HIGHLIGHT_COLORS.map((c) => [c.id, c.label])),
    [],
  );

  function removeItem(item: CombinedStudyItem) {
    if (tab === "bookmarks") {
      toggleBookmark(item.key);
    } else if (tab === "highlights") {
      setHighlight(item.key, null);
    } else if (tab === "notes") {
      deleteNote(item.key);
    } else {
      if (item.bookmarked) toggleBookmark(item.key);
      if (item.highlightColor) setHighlight(item.key, null);
      if (item.hasNote) deleteNote(item.key);
    }
  }

  if (activeDraft && editorPresentation === "inline") {
    return (
      <NoteEditor
        presentation="inline"
        onNavigateReference={onNavigateReference}
        onViewOnTimeline={onViewOnTimeline}
        onStatusMessage={setStatusMessage}
      />
    );
  }

  const showNewNoteCta =
    filtered.length === 0 &&
    query.trim().length === 0 &&
    (items.length === 0 || (tab === "notes" && counts.notes === 0));

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-b border-border px-4 py-2.5">
        <div role="tablist" aria-label="Study categories" className="grid grid-cols-4 gap-1">
          {(
            [
              { id: "all", label: `All (${counts.all})` },
              { id: "bookmarks", label: `Saved (${counts.bookmarks})` },
              { id: "highlights", label: `Colors (${counts.highlights})` },
              { id: "notes", label: `Notes (${counts.notes})` },
            ] as const
          ).map((entry) => {
            const active = tab === entry.id;
            return (
              <button
                key={entry.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(entry.id)}
                className={`min-h-8 rounded-md px-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "bg-fg text-fg-inverse"
                    : "bg-inset text-fg-soft hover:bg-subtle/70 hover:text-fg"
                }`}
              >
                {entry.label}
              </button>
            );
          })}
        </div>
        <div className="mt-2 flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute top-2.5 left-3 size-4 text-fg-muted"
              aria-hidden="true"
            />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Filter notes, verses, or names…"
              aria-label="Filter study items"
              className="w-full rounded-md border border-border bg-inset py-1.5 pr-8 pl-9 text-sm text-fg placeholder:text-fg-muted"
            />
            {query ? (
              <button
                type="button"
                aria-label="Clear filter"
                onClick={() => setQuery("")}
                className="absolute top-1 right-1 inline-flex size-7 items-center justify-center text-fg-muted hover:text-fg"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>
          <div className="relative shrink-0" ref={templatesMenuRef}>
            <button
              type="button"
              data-study-templates-toggle="true"
              aria-haspopup="menu"
              aria-expanded={templatesOpen}
              onClick={() => setTemplatesOpen((prev) => !prev)}
              className="inline-flex min-h-9 items-center gap-1 rounded-md border border-border bg-inset px-2.5 text-xs font-semibold text-fg hover:bg-subtle/70"
            >
              <Sparkles className="size-3.5 text-accent" aria-hidden="true" />
              <span className="hidden sm:inline">Templates</span>
            </button>
            {templatesOpen ? (
              <div
                role="menu"
                aria-label="Bible study note templates"
                data-study-templates-menu="true"
                className="absolute right-0 z-30 mt-1.5 w-72 overflow-hidden rounded-xl border border-border bg-surface p-1.5 text-fg shadow-[var(--shadow-popover)]"
              >
                <p className="px-2 py-1 text-[10px] font-semibold tracking-wider text-fg-muted uppercase">
                  Start from a Study Template
                </p>
                <div className="mt-0.5 max-h-72 space-y-0.5 overflow-y-auto overscroll-contain">
                  {STUDY_NOTE_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      role="menuitem"
                      data-study-template-option={tpl.id}
                      onClick={() => startFromTemplate(tpl.id)}
                      className="block w-full rounded-lg px-2.5 py-2 text-left hover:bg-inset"
                    >
                      <span className="block font-serif text-xs font-semibold text-fg">
                        {tpl.name}
                      </span>
                      <span className="mt-0.5 block text-[11px] text-fg-muted">
                        {tpl.description}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
          <button
            type="button"
            data-new-note="true"
            onClick={() => openNewNoteEditor()}
            className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-md bg-accent-solid px-3 text-xs font-semibold text-on-accent hover:opacity-90"
          >
            <Plus className="size-3.5" aria-hidden="true" />
            <span>New Note</span>
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
        {filtered.length === 0 ? (
          <div className="py-6 text-center">
            <p className="text-sm text-fg-muted">
              {items.length === 0
                ? "Write a freeform note anytime, or tap any Bible verse, Quran ayah, or timeline entry to highlight, save, or write a note."
                : tab === "notes" && counts.notes === 0 && !query.trim()
                  ? "No notes saved yet."
                  : "No study items match that filter."}
            </p>
            {showNewNoteCta ? (
              <div className="mt-3 space-y-3">
                <button
                  type="button"
                  onClick={() => openNewNoteEditor()}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-accent-solid px-3.5 text-xs font-semibold text-on-accent hover:opacity-90"
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                  <span>Write a new note</span>
                </button>
                <div className="pt-1">
                  <p className="text-[11px] font-medium text-fg-muted">Or start from a study template:</p>
                  <div className="mt-2 flex flex-wrap justify-center gap-1.5">
                    {STUDY_NOTE_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        data-empty-template={tpl.id}
                        onClick={() => startFromTemplate(tpl.id)}
                        title={tpl.description}
                        className="inline-flex min-h-8 items-center gap-1 rounded-full border border-border bg-inset px-2.5 py-1 text-xs font-medium text-fg hover:border-accent hover:bg-highlight/60"
                      >
                        <Sparkles className="size-3 text-accent" aria-hidden="true" />
                        <span>{tpl.shortLabel}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        ) : (
          <ul className="space-y-2">
            {filtered.map((item) => (
              <li
                key={item.key}
                data-study-item={item.key}
                className="flex items-start gap-2 rounded-lg border border-border bg-inset/50 p-2.5"
              >
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (item.target.kind === "note") {
                        openEditNoteEditor(item.key);
                      } else {
                        onNavigateTarget(item.target);
                      }
                    }}
                    className="block w-full text-left"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-serif text-sm font-semibold text-fg hover:text-accent hover:underline">
                        {item.title}
                      </span>
                      <span className="rounded bg-surface px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-fg-muted uppercase ring-1 ring-border">
                        {item.target.kind === "note" ? "Note" : item.target.kind}
                      </span>
                      {item.highlightColor ? (
                        <span
                          className="inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-medium text-fg"
                          style={{
                            backgroundColor: `var(--hl-${item.highlightColor}-bg)`,
                            borderColor: `var(--hl-${item.highlightColor}-border)`,
                          }}
                        >
                          {colorLabels.get(item.highlightColor)}
                        </span>
                      ) : null}
                      {item.bookmarked ? (
                        <span className="text-[10px] font-semibold text-accent">Saved</span>
                      ) : null}
                    </div>
                    {item.notePreview ? (
                      <p className="mt-1 line-clamp-3 text-xs leading-relaxed whitespace-pre-wrap text-fg-soft">
                        {item.notePreview}
                      </p>
                    ) : null}
                  </button>

                  {item.target.kind === "note" && item.noteRef && item.noteRefLabel ? (
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        data-note-ref-link={item.key}
                        onClick={() => onNavigateReference?.(item.noteRef!)}
                        className="inline-flex min-h-7 items-center gap-1 rounded-md border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-fg hover:bg-inset"
                      >
                        <StudyNoteRefIcon kind={item.noteRef.kind} />
                        <span>{item.noteRefLabel}</span>
                      </button>
                      {onViewOnTimeline &&
                      (item.noteRef.kind === "bible" || item.noteRef.kind === "quran") ? (
                        <button
                          type="button"
                          data-note-timeline-link={item.key}
                          onClick={() => onViewOnTimeline(item.noteRef!)}
                          className="inline-flex min-h-7 items-center gap-1 rounded-md border border-accent/35 bg-accent/10 px-2 py-0.5 text-[11px] font-medium text-accent hover:bg-accent/15"
                        >
                          <Compass className="size-3" aria-hidden="true" />
                          <span>View on Timeline</span>
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>

                <div className="flex shrink-0 items-center gap-0.5">
                  {item.hasNote ? (
                    <button
                      type="button"
                      data-study-edit={item.key}
                      aria-label={`Edit ${item.title}`}
                      title="Edit note"
                      onClick={() => openEditNoteEditor(item.key)}
                      className="inline-flex size-8 items-center justify-center rounded-md text-fg-muted hover:bg-surface hover:text-fg"
                    >
                      <Pencil className="size-3.5" aria-hidden="true" />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    data-study-remove={item.key}
                    aria-label={`Remove ${item.title}`}
                    title="Remove"
                    onClick={() => removeItem(item)}
                    className="inline-flex size-8 items-center justify-center rounded-md text-fg-muted hover:bg-surface hover:text-fg"
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <footer className="border-t border-border bg-chrome/70 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative flex flex-wrap items-center gap-1.5" ref={exportMenuRef}>
            <button
              type="button"
              data-export-notes-toggle="true"
              aria-haspopup="menu"
              aria-expanded={exportOpen}
              onClick={() => setExportOpen((open) => !open)}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-fg hover:bg-inset"
            >
              <Download className="size-3.5" aria-hidden="true" />
              <span>Export Notes</span>
              <ChevronDown className="size-3.5 opacity-75" aria-hidden="true" />
            </button>
            {exportOpen ? (
              <div
                data-export-notes-menu="true"
                role="menu"
                aria-label="Export notes format"
                className="absolute bottom-full left-0 z-30 mb-1.5 w-56 rounded-lg border border-border bg-surface p-1 text-fg shadow-[var(--shadow-popover)]"
              >
                <button
                  type="button"
                  role="menuitem"
                  data-export-format="json"
                  onClick={() => void handleExport("json")}
                  className="flex w-full items-start gap-2 rounded-md px-2.5 py-2 text-left hover:bg-inset"
                >
                  <FileJson className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold text-fg">JSON (Full Backup)</span>
                    <span className="block text-[11px] text-fg-muted">Bookmarks, highlights & notes</span>
                  </span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  data-export-format="markdown"
                  onClick={() => void handleExport("markdown")}
                  className="flex w-full items-start gap-2 rounded-md px-2.5 py-2 text-left hover:bg-inset"
                >
                  <FileText className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold text-fg">Markdown (.md)</span>
                    <span className="block text-[11px] text-fg-muted">Clean readable study document</span>
                  </span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  data-export-format="copy-markdown"
                  onClick={() => void handleExport("copy-markdown")}
                  className="flex w-full items-start gap-2 rounded-md px-2.5 py-2 text-left hover:bg-inset"
                >
                  <Copy className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold text-fg">Copy Markdown</span>
                    <span className="block text-[11px] text-fg-muted">Copy formatted notes</span>
                  </span>
                </button>
              </div>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5">
            <select
              aria-label="Import mode"
              value={importMode}
              onChange={(event) => setImportMode(event.target.value as "merge" | "replace")}
              className="min-h-8 rounded-md border border-border bg-surface px-1.5 text-xs text-fg"
            >
              <option value="merge">Merge</option>
              <option value="replace">Replace</option>
            </select>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              className="sr-only"
              onChange={async (event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (!file) return;
                try {
                  const text = await file.text();
                  const parsed = parseStudyData(text);
                  if (!parsed) {
                    setStatusMessage({
                      ok: false,
                      text: "That file is not a valid Stream of Time study backup.",
                    });
                    return;
                  }
                  importData(parsed, importMode);
                  setStatusMessage({
                    ok: true,
                    text: `Imported backup (${importMode}).`,
                  });
                } catch {
                  setStatusMessage({ ok: false, text: "Could not read that backup file." });
                }
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex min-h-8 items-center gap-1 rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-accent hover:bg-inset"
            >
              <Upload className="size-3.5" aria-hidden="true" />
              Import JSON
            </button>
          </div>
        </div>
        {statusMessage ? (
          <p
            role="status"
            className={`mt-2 text-xs ${statusMessage.ok ? "text-fg-soft" : "text-accent"}`}
          >
            {statusMessage.text}
          </p>
        ) : null}
      </footer>

      {activeDraft && editorPresentation === "fullscreen" ? (
        <NoteEditor
          presentation="fullscreen"
          onNavigateReference={onNavigateReference}
          onViewOnTimeline={onViewOnTimeline}
          onStatusMessage={setStatusMessage}
        />
      ) : null}
    </div>
  );
}

export function StudyDrawer({ onClose }: { onClose: () => void }) {
  const openPassage = useStream((state) => state.openPassage);
  const openQuranPassage = useStream((state) => state.openQuranPassage);
  const selectRecord = useStream((state) => state.selectRecord);
  const jumpToYear = useStream((state) => state.jumpToYear);
  const viewBibleOnTimeline = useStream((state) => state.viewBibleOnTimeline);
  const viewQuranOnTimeline = useStream((state) => state.viewQuranOnTimeline);
  const setMode = useStream((state) => state.setMode);
  const setMobilePane = useStream((state) => state.setMobilePane);

  const handleClose = useCallback(() => {
    if (useStudyStore.getState().activeDraft) {
      useStudyStore.getState().closeActiveDraft();
    }
    onClose();
  }, [onClose]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (useStudyStore.getState().activeDraft) {
        useStudyStore.getState().closeActiveDraft();
        return;
      }
      handleClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleClose]);

  function handleNavigate(target: StudyTarget) {
    if (target.kind === "note") return;
    const state = useStream.getState();
    if (target.kind === "bible" && target.bookIndex != null && target.chapter != null) {
      openPassage(target.bookIndex, target.chapter, target.verse ?? null, { pan: true });
      if (state.mode === "map") setMode("split");
      if (state.narrow) setMobilePane("bible");
    } else if (target.kind === "quran" && target.surah != null) {
      openQuranPassage(target.surah, target.ayah ?? null, target.ayah ?? null, {
        openReader: true,
        keepSelection: true,
      });
    } else if (target.kind === "record" && target.recordId) {
      selectRecord(target.recordId);
      if (state.mode === "bible") setMode("split");
      if (state.narrow) setMobilePane("map");
    }
    onClose();
  }

  function handleNavigateReference(ref: StudyNoteReference) {
    const state = useStream.getState();
    if (ref.kind === "bible") {
      openPassage(ref.bookIndex, ref.chapter, ref.verse ?? null, { pan: true });
      if (state.mode === "map") setMode("split");
      if (state.narrow) setMobilePane("bible");
    } else if (ref.kind === "quran") {
      openQuranPassage(ref.surah, ref.ayah ?? null, ref.ayahEnd ?? ref.ayah ?? null, {
        openReader: true,
        keepSelection: true,
      });
    } else if (ref.kind === "record") {
      selectRecord(ref.recordId);
      if (state.mode === "bible") setMode("split");
      if (state.narrow) setMobilePane("map");
    } else {
      jumpToYear(ref.year, undefined, ref.label);
      if (state.mode === "bible") setMode("split");
      if (state.narrow) setMobilePane("map");
    }
    onClose();
  }

  function handleViewOnTimeline(ref: StudyNoteReference) {
    const state = useStream.getState();
    if (ref.kind === "bible") {
      viewBibleOnTimeline({
        bookIndex: ref.bookIndex,
        chapter: ref.chapter,
        verse: ref.verse ?? null,
      });
    } else if (ref.kind === "quran") {
      viewQuranOnTimeline({ surah: ref.surah, ayah: ref.ayah ?? null });
    } else if (ref.kind === "record") {
      selectRecord(ref.recordId, { pan: true, keepPassage: true });
    } else {
      jumpToYear(ref.year, undefined, ref.label);
    }
    if (state.mode === "bible") setMode("split");
    if (state.narrow) setMobilePane("map");
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-end bg-scrim desk:items-stretch"
      role="presentation"
      onClick={handleClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Study bookmarks, highlights, and notes"
        data-study-drawer="true"
        onClick={(event) => event.stopPropagation()}
        className="flex h-[85dvh] w-full flex-col overflow-hidden rounded-t-2xl border-t border-border bg-surface text-fg shadow-[var(--shadow-popover)] desk:h-full desk:max-w-md desk:rounded-none desk:border-t-0 desk:border-l"
      >
        <header className="flex items-center justify-between gap-2 border-b border-border bg-chrome/70 px-4 py-3">
          <div>
            <h2 className="font-serif text-xl leading-tight">Study Notes</h2>
            <p className="text-xs text-fg-muted">Saved locally on this device</p>
          </div>
          <button
            type="button"
            aria-label="Close study drawer"
            onClick={handleClose}
            className="inline-flex size-10 items-center justify-center rounded-md text-fg-soft hover:bg-inset hover:text-fg"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </header>
        <StudyPanelContent
          onNavigateTarget={handleNavigate}
          onNavigateReference={handleNavigateReference}
          onViewOnTimeline={handleViewOnTimeline}
          editorPresentation="inline"
        />
      </div>
    </div>
  );
}
