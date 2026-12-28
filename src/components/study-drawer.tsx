import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
} from "react";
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
import { ReadingPlanCards, ReadingPlanCategoryTabs } from "@/components/reading-plans-modal";
import {
  GUIDED_JOURNEYS,
  JOURNEY_CATEGORIES,
  journeysByCategory,
  type JourneyCategory,
} from "@/data/journeys";
import {
  BIBLE_READING_PLANS,
  READING_PLAN_CATEGORIES,
  type ReadingPlanCategory,
} from "@/data/reading-plans";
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
import { useFocusTrap } from "@/lib/use-focus-trap";
import { useRovingGroup } from "@/lib/use-roving-group";

type StudySection = "notes" | "plans" | "lessons";
type StudyTab = "all" | "bookmarks" | "highlights" | "notes";

const STUDY_SECTIONS: readonly StudySection[] = ["notes", "plans", "lessons"];
const STUDY_TABS: readonly StudyTab[] = ["all", "bookmarks", "highlights", "notes"];
const PLAN_CATEGORY_IDS: readonly (ReadingPlanCategory | "all")[] = [
  "all",
  ...READING_PLAN_CATEGORIES.map((category) => category.id),
];
const JOURNEY_CATEGORY_IDS: readonly (JourneyCategory | "all")[] = [
  "all",
  ...JOURNEY_CATEGORIES.map((category) => category.id),
];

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
  if (kind === "bible") return <BookOpen className="size-4 shrink-0 text-accent" aria-hidden="true" />;
  if (kind === "quran") return <BookMarked className="size-4 shrink-0 text-accent" aria-hidden="true" />;
  if (kind === "record") return <MapPin className="size-4 shrink-0 text-accent" aria-hidden="true" />;
  return <Compass className="size-4 shrink-0 text-accent" aria-hidden="true" />;
}

export interface StudyPanelContentProps {
  onNavigateTarget: (target: StudyTarget) => void;
  onNavigateReference?: (ref: StudyNoteReference) => void;
  onViewOnTimeline?: (ref: StudyNoteReference) => void;
  onPlanStarted?: () => void;
  onJourneyStarted?: () => void;
  editorPresentation?: "inline" | "fullscreen" | "external";
  escapeHandlerRef?: MutableRefObject<(() => boolean) | null>;
  inMobileTab?: boolean;
}

export function StudyPanelContent({
  onNavigateTarget,
  onNavigateReference,
  onViewOnTimeline,
  onPlanStarted,
  onJourneyStarted,
  editorPresentation = "inline",
  escapeHandlerRef,
  inMobileTab = false,
}: StudyPanelContentProps) {
  const data = useStudyStore((state) => state.data);
  const activeDraft = useStudyStore((state) => state.activeDraft);
  const toggleBookmark = useStudyStore((state) => state.toggleBookmark);
  const setHighlight = useStudyStore((state) => state.setHighlight);
  const deleteNote = useStudyStore((state) => state.deleteNote);
  const importData = useStudyStore((state) => state.importData);
  const openNewNoteEditor = useStudyStore((state) => state.openNewNoteEditor);
  const openEditNoteEditor = useStudyStore((state) => state.openEditNoteEditor);
  const activeJourneyId = useStream((state) => state.activeJourneyId);
  const startJourney = useStream((state) => state.startJourney);

  const [section, setSection] = useState<StudySection>("notes");
  const [planCategory, setPlanCategory] = useState<ReadingPlanCategory | "all">("all");
  const [journeyCategory, setJourneyCategory] = useState<JourneyCategory | "all">("all");
  const [tab, setTab] = useState<StudyTab>("all");
  const [query, setQuery] = useState("");
  const [importMode, setImportMode] = useState<"merge" | "replace">("merge");
  const [statusMessage, setStatusMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [confirmRemoveKey, setConfirmRemoveKey] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const templatesMenuRef = useRef<HTMLDivElement>(null);

  const { getItemProps: getSectionProps } = useRovingGroup(STUDY_SECTIONS, section, setSection);
  const { getItemProps: getPlanCatProps } = useRovingGroup(
    PLAN_CATEGORY_IDS,
    planCategory,
    setPlanCategory,
  );
  const { getItemProps: getJourneyCatProps } = useRovingGroup(
    JOURNEY_CATEGORY_IDS,
    journeyCategory,
    setJourneyCategory,
  );
  const { getItemProps } = useRovingGroup(STUDY_TABS, tab, setTab);

  useEffect(() => {
    setConfirmRemoveKey(null);
  }, [tab]);

  useEffect(() => {
    if (section !== "notes") {
      setExportOpen(false);
      setTemplatesOpen(false);
      setConfirmRemoveKey(null);
    }
  }, [section]);

  useEffect(() => {
    if (!inMobileTab) return;
    const onScrollTop = () => {
      scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    };
    window.addEventListener("stream-scroll-top", onScrollTop);
    return () => window.removeEventListener("stream-scroll-top", onScrollTop);
  }, [inMobileTab]);

  useEffect(() => {
    if (!escapeHandlerRef) return;
    escapeHandlerRef.current = () => {
      if (exportOpen) {
        setExportOpen(false);
        return true;
      }
      if (templatesOpen) {
        setTemplatesOpen(false);
        return true;
      }
      if (confirmRemoveKey) {
        setConfirmRemoveKey(null);
        return true;
      }
      return false;
    };
    return () => {
      escapeHandlerRef.current = null;
    };
  }, [escapeHandlerRef, exportOpen, templatesOpen, confirmRemoveKey]);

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
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        setExportOpen(false);
        setTemplatesOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    if (!escapeHandlerRef) {
      window.addEventListener("keydown", onKeyDown, true);
    }
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      if (!escapeHandlerRef) {
        window.removeEventListener("keydown", onKeyDown, true);
      }
    };
  }, [exportOpen, templatesOpen, escapeHandlerRef]);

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
    setConfirmRemoveKey(null);
    setStatusMessage({ ok: true, text: `Removed ${item.title}.` });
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
      <div
        role="tablist"
        aria-label="Study sections"
        className="grid shrink-0 grid-cols-3 border-b border-border bg-chrome/40"
      >
        {(
          [
            { id: "notes", label: "My Study" },
            { id: "plans", label: `Plans (${BIBLE_READING_PLANS.length})` },
            { id: "lessons", label: `Lessons (${GUIDED_JOURNEYS.length})` },
          ] as const
        ).map((entry, index) => {
          const active = section === entry.id;
          return (
            <button
              key={entry.id}
              type="button"
              role="tab"
              data-study-section={entry.id}
              aria-selected={active}
              onClick={() => setSection(entry.id)}
              {...getSectionProps(entry.id, index)}
              className={`min-h-11 border-b-2 px-2 text-xs font-semibold whitespace-nowrap tabular-nums transition-colors active:opacity-80 desk:min-h-10 ${
                active
                  ? "border-accent text-fg"
                  : "border-transparent text-fg-soft hover:text-fg"
              }`}
            >
              {entry.label}
            </button>
          );
        })}
      </div>

      {section === "notes" ? (
        <>
      <div className="border-b border-border px-4 py-3">
        <div
          role="tablist"
          aria-label="Study categories"
          className="flex flex-nowrap gap-1 overflow-x-auto rounded-lg bg-inset p-1 [scrollbar-width:none] medium:grid medium:grid-cols-4 medium:overflow-visible"
        >
          {(
            [
              { id: "all", label: `All (${counts.all})` },
              { id: "bookmarks", label: `Saved (${counts.bookmarks})` },
              { id: "highlights", label: `Colors (${counts.highlights})` },
              { id: "notes", label: `Notes (${counts.notes})` },
            ] as const
          ).map((entry, index) => {
            const active = tab === entry.id;
            return (
              <button
                key={entry.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(entry.id)}
                {...getItemProps(entry.id, index)}
                className={`min-h-11 shrink-0 rounded-md px-3 text-xs font-semibold whitespace-nowrap tabular-nums transition-colors active:opacity-80 medium:px-2 desk:min-h-9 ${
                  active
                    ? "bg-fg text-fg-inverse"
                    : "text-fg-soft hover:bg-subtle/70 hover:text-fg"
                }`}
              >
                {entry.label}
              </button>
            );
          })}
        </div>

        <div className="relative mt-3 flex flex-wrap items-center gap-2 medium:flex-nowrap" ref={templatesMenuRef}>
          {items.length > 0 ? (
            <div className="relative min-w-0 basis-full medium:flex-1 medium:basis-auto">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-muted"
                aria-hidden="true"
              />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Filter notes, verses, or names…"
                aria-label="Filter study items"
                className="min-h-11 w-full rounded-lg border border-border bg-inset py-2 pr-11 pl-10 text-base text-fg placeholder:text-fg-muted desk:min-h-9 desk:py-1 desk:pr-9 desk:text-sm"
              />
              {query ? (
                <button
                  type="button"
                  aria-label="Clear filter"
                  onClick={() => setQuery("")}
                  className="absolute top-1/2 right-0 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-lg text-fg-muted hover:text-fg active:bg-surface/60 desk:size-9"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          ) : null}

          <div className={`flex items-center gap-2 ${items.length > 0 ? "flex-1 justify-end medium:flex-none" : "w-full justify-between"}`}>
            <button
              type="button"
              data-study-templates-toggle="true"
              aria-label="Study templates"
              aria-haspopup="menu"
              aria-expanded={templatesOpen}
              onClick={() => setTemplatesOpen((prev) => !prev)}
              className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg border border-border bg-inset px-3 text-xs font-semibold text-fg hover:bg-subtle/70 active:bg-subtle desk:min-h-9"
            >
              <Sparkles className="size-4 shrink-0 text-accent" aria-hidden="true" />
              <span>Templates</span>
            </button>

            <button
              type="button"
              data-new-note="true"
              onClick={() => openNewNoteEditor()}
              className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg bg-accent-solid px-3 text-xs font-semibold text-on-accent hover:opacity-90 active:opacity-80 desk:min-h-9"
            >
              <Plus className="size-4 shrink-0" aria-hidden="true" />
              <span>New Note</span>
            </button>
          </div>

          {templatesOpen ? (
            <div
              role="menu"
              aria-label="Bible study note templates"
              data-study-templates-menu="true"
              className="absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-xl border border-border bg-surface p-2 text-fg shadow-[var(--shadow-popover)] medium:right-0 medium:left-auto medium:w-72"
            >
              <p className="px-2 py-1 text-xs font-semibold tracking-wider text-fg-muted uppercase">
                Start from a Study Template
              </p>
              <div className="mt-1 max-h-72 space-y-1 overflow-y-auto overscroll-contain">
                {STUDY_NOTE_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    role="menuitem"
                    data-study-template-option={tpl.id}
                    onClick={() => startFromTemplate(tpl.id)}
                    className="block min-h-11 w-full rounded-lg px-3 py-2 text-left hover:bg-inset active:bg-inset desk:min-h-9"
                  >
                    <span className="block font-serif text-sm font-semibold text-fg">
                      {tpl.name}
                    </span>
                    <span className="mt-1 block text-xs text-fg-muted">
                      {tpl.description}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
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
              <div className="mt-4 space-y-4">
                {items.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => openNewNoteEditor()}
                    className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-accent-solid px-4 text-xs font-semibold text-on-accent hover:opacity-90 active:opacity-80 desk:min-h-9"
                  >
                    <Plus className="size-4" aria-hidden="true" />
                    <span>Write a new note</span>
                  </button>
                ) : null}
                <div className="pt-1">
                  <p className="text-xs font-medium text-fg-muted">Or start from a study template:</p>
                  <div className="mt-2 flex flex-wrap justify-center gap-2">
                    {STUDY_NOTE_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        data-empty-template={tpl.id}
                        onClick={() => startFromTemplate(tpl.id)}
                        title={tpl.description}
                        className="inline-flex min-h-11 items-center gap-1 rounded-full border border-border bg-inset px-3 py-1 text-xs font-medium text-fg hover:border-accent hover:bg-highlight/60 active:bg-highlight desk:min-h-9"
                      >
                        <Sparkles className="size-4 text-accent" aria-hidden="true" />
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
            {filtered.map((item) => {
              const confirmingRemove = confirmRemoveKey === item.key;
              return (
                <li
                  key={item.key}
                  data-study-item={item.key}
                  className="rounded-lg border border-border bg-inset/50 p-3"
                >
                  <div className="flex items-start gap-2">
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
                        className="block min-h-11 w-full rounded-md text-left transition-colors active:bg-inset"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-serif text-sm font-semibold text-fg hover:text-accent hover:underline">
                            {item.title}
                          </span>
                          <span className="rounded bg-surface px-2 py-1 text-xs leading-none font-semibold tracking-wide text-fg-muted uppercase ring-1 ring-border">
                            {item.target.kind === "note" ? "Note" : item.target.kind}
                          </span>
                          {item.highlightColor ? (
                            <span
                              className="inline-flex items-center gap-1 rounded-full border px-2 py-1 text-xs leading-none font-medium text-fg"
                              style={{
                                backgroundColor: `var(--hl-${item.highlightColor}-bg)`,
                                borderColor: `var(--hl-${item.highlightColor}-border)`,
                              }}
                            >
                              {colorLabels.get(item.highlightColor)}
                            </span>
                          ) : null}
                          {item.bookmarked ? (
                            <span className="text-xs font-semibold text-accent">Saved</span>
                          ) : null}
                        </div>
                        {item.notePreview ? (
                          <p className="mt-2 line-clamp-3 text-xs leading-relaxed whitespace-pre-wrap text-fg-soft">
                            {item.notePreview}
                          </p>
                        ) : null}
                      </button>

                      {item.target.kind === "note" && item.noteRef && item.noteRefLabel ? (
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            data-note-ref-link={item.key}
                            onClick={() => onNavigateReference?.(item.noteRef!)}
                            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-surface px-3 py-1 text-xs font-medium text-fg hover:bg-inset active:bg-inset desk:min-h-9"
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
                              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-accent/35 bg-accent/10 px-3 py-1 text-xs font-medium text-accent hover:bg-accent/15 active:bg-accent/20 desk:min-h-9"
                            >
                              <Compass className="size-4" aria-hidden="true" />
                              <span>View on Timeline</span>
                            </button>
                          ) : null}
                        </div>
                      ) : null}
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      {item.hasNote ? (
                        <button
                          type="button"
                          data-study-edit={item.key}
                          aria-label={`Edit ${item.title}`}
                          title="Edit note"
                          onClick={() => openEditNoteEditor(item.key)}
                          className="inline-flex size-11 items-center justify-center rounded-lg text-fg-muted hover:bg-surface hover:text-fg active:bg-surface desk:size-9"
                        >
                          <Pencil className="size-4" aria-hidden="true" />
                        </button>
                      ) : null}
                      <button
                        type="button"
                        data-study-remove={item.key}
                        aria-label={`Remove ${item.title}`}
                        aria-expanded={confirmingRemove}
                        title="Remove"
                        onClick={() =>
                          setConfirmRemoveKey((cur) => (cur === item.key ? null : item.key))
                        }
                        className="inline-flex size-11 items-center justify-center rounded-lg text-fg-muted hover:bg-surface hover:text-fg active:bg-surface desk:size-9"
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {confirmingRemove ? (
                    <div
                      role="alert"
                      aria-label={`Confirm removal of ${item.title}`}
                      className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3"
                    >
                      <span className="text-xs font-medium text-fg">
                        {tab === "bookmarks"
                          ? "Remove bookmark?"
                          : tab === "highlights"
                            ? "Remove highlight?"
                            : tab === "notes"
                              ? "Delete this note?"
                              : "Remove this study item?"}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveKey(null)}
                          className="min-h-11 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-fg hover:bg-inset active:bg-inset desk:min-h-9"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          data-study-remove-confirm={item.key}
                          onClick={() => removeItem(item)}
                          className="min-h-11 rounded-lg bg-accent-solid px-3 text-xs font-semibold text-on-accent hover:opacity-90 active:opacity-80 desk:min-h-9"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <footer
        className={`border-t border-border bg-chrome/70 px-4 py-2.5 ${
          inMobileTab
            ? "pb-3 medium:pb-[max(0.75rem,env(safe-area-inset-bottom))]"
            : "pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        }`}
      >
        <div className="flex flex-nowrap items-center justify-between gap-2">
          <div className="relative flex shrink-0 items-center" ref={exportMenuRef}>
            <button
              type="button"
              data-export-notes-toggle="true"
              aria-haspopup="menu"
              aria-expanded={exportOpen}
              onClick={() => setExportOpen((open) => !open)}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-fg hover:bg-inset active:bg-inset desk:min-h-9"
            >
              <Download className="size-4" aria-hidden="true" />
              <span className="medium:hidden">Export</span>
              <span className="hidden medium:inline">Export Notes</span>
              <ChevronDown className="size-4 opacity-75" aria-hidden="true" />
            </button>
            {exportOpen ? (
              <div
                data-export-notes-menu="true"
                role="menu"
                aria-label="Export notes format"
                className="absolute bottom-full left-0 z-30 mb-2 w-60 max-w-[calc(100vw-2rem)] rounded-lg border border-border bg-surface p-1 text-fg shadow-[var(--shadow-popover)]"
              >
                <button
                  type="button"
                  role="menuitem"
                  data-export-format="json"
                  onClick={() => void handleExport("json")}
                  className="flex min-h-11 w-full items-start gap-2 rounded-lg px-3 py-2 text-left hover:bg-inset active:bg-inset desk:min-h-9"
                >
                  <FileJson className="mt-1 size-4 shrink-0 text-accent" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold text-fg">JSON (Full Backup)</span>
                    <span className="block text-xs text-fg-muted">Bookmarks, highlights &amp; notes</span>
                  </span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  data-export-format="markdown"
                  onClick={() => void handleExport("markdown")}
                  className="flex min-h-11 w-full items-start gap-2 rounded-lg px-3 py-2 text-left hover:bg-inset active:bg-inset desk:min-h-9"
                >
                  <FileText className="mt-1 size-4 shrink-0 text-accent" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold text-fg">Markdown (.md)</span>
                    <span className="block text-xs text-fg-muted">Clean readable study document</span>
                  </span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  data-export-format="copy-markdown"
                  onClick={() => void handleExport("copy-markdown")}
                  className="flex min-h-11 w-full items-start gap-2 rounded-lg px-3 py-2 text-left hover:bg-inset active:bg-inset desk:min-h-9"
                >
                  <Copy className="mt-1 size-4 shrink-0 text-accent" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold text-fg">Copy Markdown</span>
                    <span className="block text-xs text-fg-muted">Copy formatted notes</span>
                  </span>
                </button>
              </div>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <select
              aria-label="Import mode"
              value={importMode}
              onChange={(event) => setImportMode(event.target.value as "merge" | "replace")}
              className="min-h-11 rounded-lg border border-border bg-surface px-2 text-base text-fg desk:min-h-9 desk:text-sm"
            >
              <option value="merge">Merge</option>
              <option value="replace">Replace</option>
            </select>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              aria-label="Import study backup JSON file"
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
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-accent hover:bg-inset active:bg-inset desk:min-h-9"
            >
              <Upload className="size-4" aria-hidden="true" />
              <span className="medium:hidden">Import</span>
              <span className="hidden medium:inline">Import JSON</span>
            </button>
          </div>
        </div>
        {statusMessage ? (
          <p
            role="status"
            aria-live="polite"
            className={`mt-2 text-xs ${statusMessage.ok ? "text-fg-soft" : "text-accent"}`}
          >
            {statusMessage.text}
          </p>
        ) : null}
      </footer>
        </>
      ) : section === "plans" ? (
        <>
          <div className="shrink-0 border-b border-border px-4 py-3">
            <ReadingPlanCategoryTabs
              category={planCategory}
              onSelect={setPlanCategory}
              getItemProps={getPlanCatProps}
            />
          </div>
          <div
            ref={scrollRef}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 pb-6 medium:pb-[max(1.5rem,env(safe-area-inset-bottom))]"
          >
            <div className="mx-auto w-full max-w-2xl">
              <ReadingPlanCards category={planCategory} onPlanStarted={onPlanStarted} />
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="shrink-0 border-b border-border px-4 py-3">
            <div
              role="tablist"
              aria-label="Guided lesson categories"
              className="flex w-full flex-nowrap gap-2 overflow-x-auto pb-1 [scrollbar-width:none] medium:flex-wrap medium:overflow-visible medium:pb-0"
            >
              <button
                type="button"
                role="tab"
                {...getJourneyCatProps("all", 0)}
                aria-selected={journeyCategory === "all"}
                onClick={() => setJourneyCategory("all")}
                className={`min-h-11 shrink-0 rounded-full px-3 text-xs font-medium whitespace-nowrap transition-colors active:opacity-90 desk:min-h-9 ${
                  journeyCategory === "all"
                    ? "bg-fg text-fg-inverse"
                    : "bg-inset text-fg-soft hover:text-fg active:bg-surface"
                }`}
              >
                All ({GUIDED_JOURNEYS.length})
              </button>
              {JOURNEY_CATEGORIES.map((cat, idx) => {
                const active = journeyCategory === cat.id;
                const count = journeysByCategory(cat.id).length;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    {...getJourneyCatProps(cat.id, idx + 1)}
                    aria-selected={active}
                    onClick={() => setJourneyCategory(cat.id)}
                    className={`min-h-11 shrink-0 rounded-full px-3 text-xs font-medium whitespace-nowrap transition-colors active:opacity-90 desk:min-h-9 ${
                      active
                        ? "bg-fg text-fg-inverse"
                        : "bg-inset text-fg-soft hover:text-fg active:bg-surface"
                    }`}
                  >
                    {cat.shortLabel} ({count})
                  </button>
                );
              })}
            </div>
          </div>
          <div
            ref={scrollRef}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 pb-6 medium:pb-[max(1.5rem,env(safe-area-inset-bottom))]"
          >
            <div className="mx-auto w-full max-w-2xl space-y-3">
              {journeysByCategory(journeyCategory).map((journey) => {
                const isActive = activeJourneyId === journey.id;
                return (
                  <button
                    key={journey.id}
                    type="button"
                    data-study-journey={journey.id}
                    onClick={() => {
                      startJourney(journey.id);
                      onJourneyStarted?.();
                    }}
                    className={`flex min-h-14 w-full items-center justify-between gap-3 rounded-xl border p-4 text-left transition-colors ${
                      isActive
                        ? "border-accent/60 bg-highlight/25 active:bg-highlight/40"
                        : "border-border bg-inset/40 hover:border-accent/50 hover:bg-inset active:bg-inset"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-serif text-base leading-snug font-semibold text-fg">
                          {journey.title}
                        </span>
                        {isActive ? (
                          <span className="rounded-full bg-accent-solid px-2 py-1 text-xs leading-none font-semibold text-on-accent">
                            Active
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 text-xs leading-5 text-fg-soft">{journey.subtitle}</p>
                      <p className="mt-2 text-xs leading-4 font-medium text-fg-muted tabular-nums">
                        {journey.steps.length} steps · {journey.duration}
                      </p>
                    </div>
                    <Compass className="size-5 shrink-0 text-accent" aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}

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

  const drawerRef = useRef<HTMLDivElement>(null);
  const escapeHandlerRef = useRef<(() => boolean) | null>(null);

  const handleClose = useCallback(() => {
    if (useStudyStore.getState().activeDraft) {
      useStudyStore.getState().closeActiveDraft();
    }
    onClose();
  }, [onClose]);

  const handleEscape = useCallback(() => {
    if (escapeHandlerRef.current?.()) return;
    if (
      drawerRef.current?.querySelector(
        "[data-note-ref-picker], [data-note-template-picker], [data-note-delete-confirm]",
      )
    ) {
      return;
    }
    if (useStudyStore.getState().activeDraft) {
      useStudyStore.getState().closeActiveDraft();
      return;
    }
    handleClose();
  }, [handleClose]);

  useFocusTrap(drawerRef, true, { onEscape: handleEscape });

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
      if (state.mode === "map") setMode("split");
      if (state.narrow) setMobilePane("bible");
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
      if (state.mode === "map") setMode("split");
      if (state.narrow) setMobilePane("bible");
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
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="study-drawer-title"
        data-study-drawer="true"
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
        className="flex h-[85dvh] w-full flex-col overflow-hidden rounded-t-2xl border-t border-border bg-surface text-fg shadow-[var(--shadow-popover)] desk:h-full desk:max-w-md desk:rounded-none desk:border-t-0 desk:border-l"
      >
        <header className="flex items-center justify-between gap-2 border-b border-border bg-chrome/70 px-4 py-3">
          <div>
            <h2
              id="study-drawer-title"
              className="font-serif text-xl leading-tight font-semibold"
            >
              Study
            </h2>
            <p className="text-xs text-fg-muted">Notes, Bible study plans &amp; guided lessons</p>
          </div>
          <button
            type="button"
            aria-label="Close study drawer"
            onClick={handleClose}
            className="inline-flex size-11 items-center justify-center rounded-full text-fg-soft hover:bg-inset hover:text-fg desk:size-9"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </header>
        <StudyPanelContent
          onNavigateTarget={handleNavigate}
          onNavigateReference={handleNavigateReference}
          onViewOnTimeline={handleViewOnTimeline}
          onPlanStarted={() => {
            const state = useStream.getState();
            if (state.mode === "map") setMode("split");
            if (state.narrow) setMobilePane("bible");
            onClose();
          }}
          onJourneyStarted={() => {
            const state = useStream.getState();
            if (state.mode === "bible") setMode("split");
            if (state.narrow) setMobilePane("map");
            onClose();
          }}
          editorPresentation="inline"
          escapeHandlerRef={escapeHandlerRef}
        />
      </div>
    </div>
  );
}
