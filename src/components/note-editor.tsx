import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  BookMarked,
  BookOpen,
  Check,
  Compass,
  Link2,
  MapPin,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  STUDY_NOTE_TEMPLATES,
  buildNoteFromTemplate,
  type StudyNoteTemplate,
} from "@/data/study-templates";
import { recordById } from "@/data/timeline";
import { parseRef } from "@/lib/refs";
import { searchChart } from "@/lib/search";
import { useStream } from "@/lib/store";
import {
  deriveNoteTitle,
  formatStudyNoteReference,
  formatStudyTargetTitle,
  parseStudyKey,
  sanitizeNoteTitle,
  sanitizeStudyNoteReference,
  type StudyNoteReference,
  type StudyTarget,
} from "@/lib/study-data";
import { useStudyStore } from "@/lib/study-store";
import { useFocusTrap } from "@/lib/use-focus-trap";

export interface NoteEditorProps {
  presentation: "inline" | "fullscreen";
  onNavigateReference?: (ref: StudyNoteReference) => void;
  onViewOnTimeline?: (ref: StudyNoteReference) => void;
  onStatusMessage?: (msg: { ok: boolean; text: string }) => void;
}

interface ReferenceMatch {
  id: string;
  label: string;
  detail: string;
  ref: StudyNoteReference;
}

function refIdentityKey(ref: StudyNoteReference): string {
  if (ref.kind === "bible") {
    return `bible:${ref.bookIndex}:${ref.chapter}:${ref.verse ?? ""}:${ref.verseEnd ?? ""}`;
  }
  if (ref.kind === "quran") {
    return `quran:${ref.surah}:${ref.ayah ?? ""}:${ref.ayahEnd ?? ""}`;
  }
  if (ref.kind === "record") {
    return `record:${ref.recordId}`;
  }
  return `year:${ref.year}:${ref.label ?? ""}`;
}

function targetToReference(target: StudyTarget | null): StudyNoteReference | null {
  if (!target) return null;
  if (target.kind === "bible" && target.bookIndex != null && target.chapter != null) {
    return {
      kind: "bible",
      bookIndex: target.bookIndex,
      chapter: target.chapter,
      ...(target.verse != null ? { verse: target.verse } : {}),
    };
  }
  if (target.kind === "quran" && target.surah != null) {
    return {
      kind: "quran",
      surah: target.surah,
      ...(target.ayah != null ? { ayah: target.ayah } : {}),
    };
  }
  if (target.kind === "record" && target.recordId) {
    return {
      kind: "record",
      recordId: target.recordId,
    };
  }
  return null;
}

function buildReferenceMatches(query: string): ReferenceMatch[] {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const matches: ReferenceMatch[] = [];
  const seen = new Set<string>();

  const pushMatch = (id: string, detail: string, rawRef: StudyNoteReference) => {
    const valid = sanitizeStudyNoteReference(rawRef);
    if (!valid) return;
    const identity = refIdentityKey(valid);
    if (seen.has(identity)) return;
    seen.add(identity);
    matches.push({
      id,
      label: formatStudyNoteReference(valid),
      detail,
      ref: valid,
    });
  };

  const directBible = parseRef(trimmed);
  if (directBible) {
    pushMatch("direct-bible", "Bible passage", {
      kind: "bible",
      bookIndex: directBible.bookIndex,
      chapter: directBible.chapter,
      ...(directBible.verseStart != null ? { verse: directBible.verseStart } : {}),
      ...(directBible.verseEnd != null ? { verseEnd: directBible.verseEnd } : {}),
    });
  }

  for (const hit of searchChart(trimmed)) {
    if (hit.kind === "passage" && hit.bookIndex != null && hit.chapter != null) {
      pushMatch(hit.id, hit.detail, {
        kind: "bible",
        bookIndex: hit.bookIndex,
        chapter: hit.chapter,
        ...(hit.verse != null ? { verse: hit.verse } : {}),
      });
    } else if (hit.kind === "quran-passage" && hit.surah != null) {
      pushMatch(hit.id, hit.detail, {
        kind: "quran",
        surah: hit.surah,
        ...(hit.ayahStart != null ? { ayah: hit.ayahStart } : {}),
        ...(hit.ayahEnd != null ? { ayahEnd: hit.ayahEnd } : {}),
      });
    } else if (hit.kind === "record" && hit.recordId) {
      pushMatch(hit.id, hit.detail, {
        kind: "record",
        recordId: hit.recordId,
      });
    } else if (hit.kind === "year" && hit.year != null) {
      pushMatch(hit.id, hit.detail, {
        kind: "year",
        year: hit.year,
      });
    }
    if (matches.length >= 10) break;
  }

  return matches.slice(0, 10);
}

function ReferenceIcon({ kind }: { kind: StudyNoteReference["kind"] }) {
  if (kind === "bible") return <BookOpen className="size-4 shrink-0 text-accent" aria-hidden="true" />;
  if (kind === "quran") return <BookMarked className="size-4 shrink-0 text-accent" aria-hidden="true" />;
  if (kind === "record") return <MapPin className="size-4 shrink-0 text-accent" aria-hidden="true" />;
  return <Compass className="size-4 shrink-0 text-accent" aria-hidden="true" />;
}

export function NoteEditor({
  presentation,
  onNavigateReference,
  onViewOnTimeline,
  onStatusMessage,
}: NoteEditorProps) {
  const activeDraft = useStudyStore((state) => state.activeDraft);
  const savedNotes = useStudyStore((state) => state.data.notes);
  const updateActiveDraft = useStudyStore((state) => state.updateActiveDraft);
  const commitActiveDraft = useStudyStore((state) => state.commitActiveDraft);
  const closeActiveDraft = useStudyStore((state) => state.closeActiveDraft);
  const discardActiveDraft = useStudyStore((state) => state.discardActiveDraft);
  const deleteActiveDraftNote = useStudyStore((state) => state.deleteActiveDraftNote);

  const bookIndex = useStream((state) => state.bookIndex);
  const chapter = useStream((state) => state.chapter);
  const verse = useStream((state) => state.verse);
  const selectedId = useStream((state) => state.selectedId);
  const quranOpen = useStream((state) => state.quranOpen);
  const surah = useStream((state) => state.surah);
  const ayah = useStream((state) => state.ayah);

  const [refPickerOpen, setRefPickerOpen] = useState(false);
  const [refQuery, setRefQuery] = useState("");
  const [templatePickerOpen, setTemplatePickerOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [saveIndicator, setSaveIndicator] = useState<"idle" | "saving" | "saved">("idle");

  const containerRef = useRef<HTMLElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const refInputRef = useRef<HTMLInputElement>(null);
  const activeKey = activeDraft?.key ?? "";
  const activeKeyRef = useRef(activeKey);
  activeKeyRef.current = activeKey;

  const savedNote = activeDraft ? savedNotes[activeDraft.key] : undefined;
  const target = useMemo(() => (activeDraft ? parseStudyKey(activeDraft.key) : null), [activeDraft]);
  const isFreeform = target?.kind === "note";
  const anchorRef = useMemo(() => (!isFreeform ? targetToReference(target) : null), [isFreeform, target]);

  const sanitizedDraftTitle = activeDraft ? sanitizeNoteTitle(activeDraft.title) : undefined;
  const hasContent = Boolean(
    activeDraft && (activeDraft.text.trim().length > 0 || Boolean(sanitizedDraftTitle)),
  );
  const sanitizedDraftRef =
    activeDraft && isFreeform ? sanitizeStudyNoteReference(activeDraft.ref) : undefined;

  const isDirtyVsSaved = Boolean(
    activeDraft &&
      hasContent &&
      (!savedNote ||
        savedNote.text !== activeDraft.text ||
        (savedNote.title ?? undefined) !== sanitizedDraftTitle ||
        JSON.stringify(savedNote.ref ?? null) !== JSON.stringify(sanitizedDraftRef ?? null)),
  );

  useEffect(() => {
    setRefPickerOpen(false);
    setRefQuery("");
    setTemplatePickerOpen(false);
    setConfirmDelete(false);
    setConfirmDiscard(false);
    setSaveIndicator("idle");
  }, [activeKey]);

  useEffect(() => {
    if (!activeKey) return;
    const current = useStudyStore.getState().activeDraft;
    if (
      current &&
      current.key === activeKey &&
      current.mode === "new" &&
      !current.title &&
      !current.text
    ) {
      const frame = requestAnimationFrame(() => {
        bodyRef.current?.focus();
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [activeKey]);

  useEffect(() => {
    if (!refPickerOpen) return;
    const timer = setTimeout(() => refInputRef.current?.focus(), 40);
    return () => clearTimeout(timer);
  }, [refPickerOpen]);

  useEffect(() => {
    if (!activeDraft) return;
    if (!hasContent) {
      setSaveIndicator("idle");
      return;
    }
    if (!isDirtyVsSaved) return;

    setSaveIndicator("saving");
    const timer = setTimeout(() => {
      commitActiveDraft({ close: false });
      setSaveIndicator("saved");
    }, 450);

    return () => clearTimeout(timer);
  }, [
    activeDraft,
    hasContent,
    isDirtyVsSaved,
    commitActiveDraft,
  ]);

  useEffect(() => {
    const flushDraft = () => {
      const current = useStudyStore.getState().activeDraft;
      if (current) {
        useStudyStore.getState().commitActiveDraft({ close: false });
      }
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        flushDraft();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", flushDraft);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", flushDraft);
      const currentKey = activeKeyRef.current;
      if (currentKey && useStudyStore.getState().activeDraft?.key === currentKey) {
        useStudyStore.getState().commitActiveDraft({ close: false });
      }
    };
  }, []);

  const isEditorOpen = Boolean(activeDraft);

  const handleFullscreenEscape = useCallback(() => {
    if (confirmDelete) {
      setConfirmDelete(false);
      return;
    }
    if (confirmDiscard) {
      setConfirmDiscard(false);
      return;
    }
    if (refPickerOpen) {
      setRefPickerOpen(false);
      return;
    }
    if (templatePickerOpen) {
      setTemplatePickerOpen(false);
      return;
    }
    useStudyStore.getState().closeActiveDraft();
  }, [confirmDelete, confirmDiscard, refPickerOpen, templatePickerOpen]);

  useFocusTrap(containerRef, presentation === "fullscreen" && isEditorOpen, {
    onEscape: handleFullscreenEscape,
  });

  useEffect(() => {
    if (!isEditorOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        const current = useStudyStore.getState().activeDraft;
        if (!current) return;
        const canSave =
          current.text.trim().length > 0 || Boolean(sanitizeNoteTitle(current.title));
        if (!canSave) return;
        useStudyStore.getState().commitActiveDraft({ close: true });
        onStatusMessage?.({ ok: true, text: "Note saved." });
        return;
      }
      if (presentation !== "fullscreen" && event.key === "Escape") {
        if (confirmDelete) {
          event.stopPropagation();
          event.stopImmediatePropagation();
          setConfirmDelete(false);
          return;
        }
        if (confirmDiscard) {
          event.stopPropagation();
          event.stopImmediatePropagation();
          setConfirmDiscard(false);
          return;
        }
        if (refPickerOpen) {
          event.stopPropagation();
          event.stopImmediatePropagation();
          setRefPickerOpen(false);
          return;
        }
        if (templatePickerOpen) {
          event.stopPropagation();
          event.stopImmediatePropagation();
          setTemplatePickerOpen(false);
          return;
        }
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [
    isEditorOpen,
    confirmDelete,
    confirmDiscard,
    refPickerOpen,
    templatePickerOpen,
    presentation,
    onStatusMessage,
  ]);

  const quickRefs = useMemo(() => {
    const list: { label: string; ref: StudyNoteReference }[] = [];
    const bibleRef: StudyNoteReference = {
      kind: "bible",
      bookIndex,
      chapter,
      ...(verse != null ? { verse } : {}),
    };
    list.push({ label: formatStudyNoteReference(bibleRef), ref: bibleRef });

    if (selectedId && recordById(selectedId)) {
      const recRef: StudyNoteReference = { kind: "record", recordId: selectedId };
      list.push({ label: formatStudyNoteReference(recRef), ref: recRef });
    }

    if (quranOpen || surah > 1 || ayah != null) {
      const qRef: StudyNoteReference = {
        kind: "quran",
        surah,
        ...(ayah != null ? { ayah } : {}),
      };
      list.push({ label: formatStudyNoteReference(qRef), ref: qRef });
    }
    return list;
  }, [bookIndex, chapter, verse, selectedId, quranOpen, surah, ayah]);

  const refMatches = useMemo(() => buildReferenceMatches(refQuery), [refQuery]);

  if (!activeDraft) return null;

  const canDelete = Boolean(savedNote) || activeDraft.mode === "edit";
  const hasUnsavedDiscardableChanges =
    activeDraft.initialSnapshot === null
      ? hasContent || Boolean(activeDraft.ref)
      : activeDraft.text !== activeDraft.initialSnapshot.text ||
        (sanitizedDraftTitle ?? undefined) !== (activeDraft.initialSnapshot.title ?? undefined) ||
        JSON.stringify(sanitizedDraftRef ?? null) !==
          JSON.stringify(activeDraft.initialSnapshot.ref ?? null);

  const titlePlaceholder = isFreeform
    ? activeDraft.text.trim().length > 0
      ? `Title (optional — "${deriveNoteTitle(activeDraft.text)}")`
      : "Title (optional — uses first line if blank)"
    : `Title (optional — "${target ? formatStudyTargetTitle(target) : "Note"}")`;

  let statusText = "Draft";
  let showSavedCheck = false;
  if (!hasContent && activeDraft.mode === "edit") {
    statusText = "Empty";
  } else if (saveIndicator === "saving" || isDirtyVsSaved) {
    statusText = "Saving…";
  } else if (saveIndicator === "saved" || Boolean(savedNote)) {
    statusText = "Auto-saved";
    showSavedCheck = true;
  }

  function handleSaveAndClose() {
    if (!hasContent) return;
    commitActiveDraft({ close: true });
    onStatusMessage?.({ ok: true, text: "Note saved." });
  }

  function handleDiscardRequest() {
    if (hasUnsavedDiscardableChanges) {
      setConfirmDelete(false);
      setConfirmDiscard(true);
      return;
    }
    discardActiveDraft();
  }

  function handleConfirmDiscard() {
    setConfirmDiscard(false);
    discardActiveDraft();
    onStatusMessage?.({ ok: true, text: "Changes discarded." });
  }

  function handleConfirmDelete() {
    deleteActiveDraftNote();
    onStatusMessage?.({ ok: true, text: "Note deleted." });
  }

  function handleOpenRef(ref: StudyNoteReference) {
    closeActiveDraft();
    onNavigateReference?.(ref);
  }

  function handleOpenTimeline(ref: StudyNoteReference) {
    closeActiveDraft();
    onViewOnTimeline?.(ref);
  }

  function applyTemplate(template: StudyNoteTemplate) {
    if (!activeDraft || !isFreeform) return;
    if (activeDraft.text.trim().length === 0) {
      const contextRef: StudyNoteReference = activeDraft.ref ?? {
        kind: "bible",
        bookIndex,
        chapter,
        ...(verse != null ? { verse } : {}),
      };
      const built = buildNoteFromTemplate(template, { ref: contextRef });
      updateActiveDraft({
        text: built.text,
        ...(activeDraft.title.trim().length === 0 ? { title: built.title } : {}),
        ...(activeDraft.ref == null && built.ref ? { ref: built.ref } : {}),
      });
    } else {
      const sep = activeDraft.text.endsWith("\n\n")
        ? ""
        : activeDraft.text.endsWith("\n")
          ? "\n"
          : "\n\n";
      updateActiveDraft({ text: `${activeDraft.text}${sep}${template.body}` });
      setTemplatePickerOpen(false);
    }
    requestAnimationFrame(() => bodyRef.current?.focus());
  }

  const containerClass =
    presentation === "fullscreen"
      ? "fixed inset-0 z-50 flex h-dvh flex-col overflow-hidden bg-surface text-fg"
      : "flex min-h-0 flex-1 flex-col overflow-hidden bg-surface text-fg";

  return (
    <section
      ref={containerRef}
      data-note-editor="true"
      role={presentation === "fullscreen" ? "dialog" : undefined}
      aria-modal={presentation === "fullscreen" ? "true" : undefined}
      aria-labelledby="note-editor-title"
      tabIndex={presentation === "fullscreen" ? -1 : undefined}
      className={containerClass}
    >
      {presentation === "fullscreen" ? (
        <div aria-hidden="true" className="shrink-0 bg-chrome pt-[env(safe-area-inset-top)]" />
      ) : null}

      <header className="shrink-0 border-b border-border bg-chrome/70 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] py-2">
        <div className={`flex items-center justify-between gap-2 ${presentation === "fullscreen" ? "mx-auto w-full max-w-2xl" : ""}`}>
          <button
            type="button"
            data-note-back="true"
            aria-label="Back to notes"
            onClick={() => closeActiveDraft()}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-xs font-semibold text-fg hover:bg-inset active:bg-inset desk:min-h-9"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span>Back</span>
          </button>

          <div className="flex min-w-0 items-center gap-2">
            <h2 id="note-editor-title" className="truncate font-serif text-base font-semibold text-fg">
              {activeDraft.mode === "new" ? "New Note" : "Edit Note"}
            </h2>
            <span
              role="status"
              aria-live="polite"
              data-note-save-status="true"
              className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-1 text-xs leading-none font-medium ${
                showSavedCheck
                  ? "border-accent/35 bg-highlight/60 text-accent"
                  : "border-border bg-surface text-fg-muted"
              }`}
            >
              {showSavedCheck ? <Check className="size-4" aria-hidden="true" /> : null}
              <span>{statusText}</span>
            </span>
          </div>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] py-3">
        <div className={`flex flex-1 flex-col gap-3 ${presentation === "fullscreen" ? "mx-auto w-full max-w-2xl" : ""}`}>
        <div>
          <label className="sr-only" htmlFor="study-note-title">
            Note title
          </label>
          <input
            id="study-note-title"
            data-note-title="true"
            type="text"
            maxLength={160}
            value={activeDraft.title}
            onChange={(event) => updateActiveDraft({ title: event.target.value })}
            placeholder={titlePlaceholder}
            className="min-h-11 w-full rounded-lg border border-border bg-inset px-3 py-2 font-serif text-base font-semibold text-fg placeholder:text-fg-muted focus:border-accent desk:min-h-10"
          />
        </div>

        {isFreeform ? (
          <div className="space-y-2">
            {activeDraft.ref ? (
              <div
                data-note-ref-chip="true"
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-inset/70 px-3 py-2 text-xs"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <ReferenceIcon kind={activeDraft.ref.kind} />
                  <span className="truncate font-medium text-fg">
                    {formatStudyNoteReference(activeDraft.ref)}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {onNavigateReference ? (
                    <button
                      type="button"
                      data-note-ref-open="true"
                      onClick={() => handleOpenRef(activeDraft.ref!)}
                      className="min-h-11 rounded-lg border border-border bg-surface px-3 py-1 text-xs font-medium text-accent hover:bg-inset active:bg-inset desk:min-h-9"
                    >
                      Open
                    </button>
                  ) : null}
                  {onViewOnTimeline &&
                  (activeDraft.ref.kind === "bible" || activeDraft.ref.kind === "quran") ? (
                    <button
                      type="button"
                      data-note-ref-timeline="true"
                      onClick={() => handleOpenTimeline(activeDraft.ref!)}
                      className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-accent/35 bg-accent/10 px-3 py-1 text-xs font-medium text-accent hover:bg-accent/15 active:bg-accent/20 desk:min-h-9"
                    >
                      <Compass className="size-4" aria-hidden="true" />
                      <span>Timeline</span>
                    </button>
                  ) : null}
                  <button
                    type="button"
                    data-note-ref-clear="true"
                    aria-label="Remove linked reference"
                    onClick={() => updateActiveDraft({ ref: null })}
                    className="inline-flex size-11 items-center justify-center rounded-lg text-fg-muted hover:bg-surface hover:text-fg active:bg-surface desk:size-9"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <button
                  type="button"
                  data-note-ref-toggle="true"
                  aria-expanded={refPickerOpen}
                  onClick={() => setRefPickerOpen((prev) => !prev)}
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-inset/60 px-3 py-2 text-xs font-medium text-fg-soft hover:bg-inset hover:text-fg active:bg-inset desk:min-h-9"
                >
                  <Link2 className="size-4 text-accent" aria-hidden="true" />
                  <span>Link verse, chapter, or timeline spot (optional)</span>
                </button>
              </div>
            )}

            {refPickerOpen ? (
              <div
                data-note-ref-picker="true"
                className="space-y-3 rounded-lg border border-border bg-inset/70 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold tracking-wide text-fg-muted uppercase">
                    Optional context reference
                  </span>
                  <button
                    type="button"
                    aria-label="Close reference picker"
                    onClick={() => setRefPickerOpen(false)}
                    className="inline-flex size-11 items-center justify-center rounded-lg text-fg-muted hover:bg-surface hover:text-fg active:bg-surface desk:size-9"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="relative">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-muted"
                    aria-hidden="true"
                  />
                  <input
                    ref={refInputRef}
                    data-note-ref-search="true"
                    value={refQuery}
                    onChange={(event) => setRefQuery(event.target.value)}
                    placeholder="e.g. Genesis 1:1, John 3:16-18, Abraham, Surah 12…"
                    aria-label="Search verse, surah, timeline entry, or year"
                    className="min-h-11 w-full rounded-lg border border-border bg-surface py-2 pr-11 pl-10 text-base text-fg placeholder:text-fg-muted focus:border-accent desk:min-h-10 desk:pr-9 desk:text-sm"
                  />
                  {refQuery ? (
                    <button
                      type="button"
                      aria-label="Clear reference search"
                      onClick={() => setRefQuery("")}
                      className="absolute top-1/2 right-0 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-lg text-fg-muted hover:text-fg active:bg-inset desk:size-9"
                    >
                      <X className="size-4" aria-hidden="true" />
                    </button>
                  ) : null}
                </div>

                {refQuery.trim().length >= 2 ? (
                  refMatches.length === 0 ? (
                    <p className="py-1 text-xs text-fg-muted">
                      No passage, timeline spot, or year matches that.
                    </p>
                  ) : (
                    <ul className="max-h-44 divide-y divide-border overflow-y-auto rounded-lg border border-border bg-surface">
                      {refMatches.map((match) => (
                        <li key={match.id}>
                          <button
                            type="button"
                            onClick={() => {
                              updateActiveDraft({ ref: match.ref });
                              setRefPickerOpen(false);
                              setRefQuery("");
                            }}
                            className="flex min-h-11 w-full items-center gap-2 px-3 py-2 text-left hover:bg-inset active:bg-inset desk:min-h-9"
                          >
                            <ReferenceIcon kind={match.ref.kind} />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-xs font-semibold text-fg">
                                {match.label}
                              </span>
                              <span className="block truncate text-xs text-fg-muted">
                                {match.detail}
                              </span>
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )
                ) : quickRefs.length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-xs text-fg-muted">Current study context:</p>
                    <div className="flex flex-wrap gap-2">
                      {quickRefs.map((item) => (
                        <button
                          key={refIdentityKey(item.ref)}
                          type="button"
                          onClick={() => {
                            updateActiveDraft({ ref: item.ref });
                            setRefPickerOpen(false);
                          }}
                          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-xs text-fg hover:bg-subtle/70 active:bg-subtle desk:min-h-9"
                        >
                          <ReferenceIcon kind={item.ref.kind} />
                          <span>{item.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : anchorRef ? (
          <div
            data-note-anchor-chip="true"
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-inset/70 px-3 py-2 text-xs"
          >
            <div className="flex min-w-0 items-center gap-2">
              <ReferenceIcon kind={anchorRef.kind} />
              <span className="truncate font-medium text-fg">
                {target ? formatStudyTargetTitle(target) : formatStudyNoteReference(anchorRef)}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {onNavigateReference ? (
                <button
                  type="button"
                  onClick={() => handleOpenRef(anchorRef)}
                  className="min-h-11 rounded-lg border border-border bg-surface px-3 py-1 text-xs font-medium text-accent hover:bg-inset active:bg-inset desk:min-h-9"
                >
                  Open
                </button>
              ) : null}
              {onViewOnTimeline && (anchorRef.kind === "bible" || anchorRef.kind === "quran") ? (
                <button
                  type="button"
                  onClick={() => handleOpenTimeline(anchorRef)}
                  className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-accent/35 bg-accent/10 px-3 py-1 text-xs font-medium text-accent hover:bg-accent/15 active:bg-accent/20 desk:min-h-9"
                >
                  <Compass className="size-4" aria-hidden="true" />
                  <span>Timeline</span>
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        {isFreeform ? (
          activeDraft.text.trim().length === 0 ? (
            <div
              data-note-templates="true"
              className="rounded-lg border border-border bg-inset/60 p-3"
            >
              <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-fg-muted uppercase">
                <Sparkles className="size-4 text-accent" aria-hidden="true" />
                <span>Study templates (optional)</span>
              </p>
              <div className="mt-2 flex flex-nowrap gap-2 overflow-x-auto pb-1 [scrollbar-width:none] medium:flex-wrap medium:overflow-visible medium:pb-0">
                {STUDY_NOTE_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    data-note-template={tpl.id}
                    title={tpl.description}
                    onClick={() => applyTemplate(tpl)}
                    className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium whitespace-nowrap text-fg transition-colors hover:border-accent hover:bg-highlight/60 active:bg-highlight desk:min-h-9"
                  >
                    {tpl.shortLabel}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <button
                type="button"
                data-note-template-toggle="true"
                aria-expanded={templatePickerOpen}
                onClick={() => setTemplatePickerOpen((prev) => !prev)}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-inset/60 px-3 py-2 text-xs font-medium text-fg-soft hover:bg-inset hover:text-fg active:bg-inset desk:min-h-9"
              >
                <Sparkles className="size-4 text-accent" aria-hidden="true" />
                <span>Insert template</span>
              </button>
              {templatePickerOpen ? (
                <div
                  data-note-template-picker="true"
                  className="rounded-lg border border-border bg-inset/70 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold tracking-wide text-fg-muted uppercase">
                      Append outline to note
                    </span>
                    <button
                      type="button"
                      aria-label="Close template picker"
                      onClick={() => setTemplatePickerOpen(false)}
                      className="inline-flex size-11 items-center justify-center rounded-lg text-fg-muted hover:bg-surface hover:text-fg active:bg-surface desk:size-9"
                    >
                      <X className="size-4" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {STUDY_NOTE_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        data-note-template-append={tpl.id}
                        title={tpl.description}
                        onClick={() => applyTemplate(tpl)}
                        className="inline-flex min-h-11 items-center rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-fg transition-colors hover:border-accent hover:bg-highlight/60 active:bg-highlight desk:min-h-9"
                      >
                        {tpl.shortLabel}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          )
        ) : null}

        <div className="flex flex-1 flex-col">
          <label className="sr-only" htmlFor="study-note-body">
            Note body
          </label>
          <textarea
            ref={bodyRef}
            id="study-note-body"
            data-note-body="true"
            value={activeDraft.text}
            onChange={(event) => updateActiveDraft({ text: event.target.value })}
            rows={presentation === "fullscreen" ? 8 : 7}
            placeholder="Write your study note…"
            className="min-h-36 w-full flex-1 resize-none scroll-mb-24 rounded-lg border border-border bg-inset p-3 text-base leading-relaxed text-fg placeholder:text-fg-muted focus:border-accent desk:min-h-48 desk:resize-y"
          />
        </div>
        </div>
      </div>

      <footer className="shrink-0 border-t border-border bg-chrome/80 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className={presentation === "fullscreen" ? "mx-auto w-full max-w-2xl" : ""}>
        {confirmDelete ? (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-fg">Delete this note?</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="min-h-11 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-fg hover:bg-inset active:bg-inset desk:min-h-9"
              >
                Cancel
              </button>
              <button
                type="button"
                data-note-delete-confirm="true"
                onClick={handleConfirmDelete}
                className="min-h-11 rounded-lg bg-accent-solid px-3 text-xs font-semibold text-on-accent hover:opacity-90 active:opacity-80 desk:min-h-9"
              >
                Confirm delete
              </button>
            </div>
          </div>
        ) : confirmDiscard ? (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-fg">Discard unsaved changes?</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmDiscard(false)}
                className="min-h-11 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-fg hover:bg-inset active:bg-inset desk:min-h-9"
              >
                Keep editing
              </button>
              <button
                type="button"
                data-note-discard-confirm="true"
                onClick={handleConfirmDiscard}
                className="min-h-11 rounded-lg bg-accent-solid px-3 text-xs font-semibold text-on-accent hover:opacity-90 active:opacity-80 desk:min-h-9"
              >
                Discard
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <div>
              {canDelete ? (
                <button
                  type="button"
                  data-note-delete="true"
                  onClick={() => {
                    setConfirmDiscard(false);
                    setConfirmDelete(true);
                  }}
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-fg-soft hover:bg-inset hover:text-fg active:bg-inset desk:min-h-9"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                  <span>Delete</span>
                </button>
              ) : null}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-note-discard="true"
                onClick={handleDiscardRequest}
                className="min-h-11 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-fg-soft hover:bg-inset hover:text-fg active:bg-inset desk:min-h-9"
              >
                Discard
              </button>
              <button
                type="button"
                data-note-save="true"
                disabled={!hasContent}
                onClick={handleSaveAndClose}
                className="min-h-11 rounded-lg bg-accent-solid px-4 text-xs font-semibold text-on-accent hover:opacity-90 active:opacity-80 disabled:opacity-40 desk:min-h-9"
              >
                Save
              </button>
            </div>
          </div>
        )}
        </div>
      </footer>
    </section>
  );
}
