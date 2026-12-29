import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Bookmark,
  Check,
  Compass,
  GitFork,
  Link2,
  Map as MapIcon,
  MapPin,
  Scale,
  Sparkles,
  StickyNote,
  Trash2,
  X,
} from "lucide-react";
import { CompareCard } from "@/components/compare-card";
import { FamilyTree } from "@/components/family-tree";
import { DetailParallelBeats } from "@/components/parallel-beats-bar";
import { hasKin, kinMember } from "@/data/kinship";
import { placeForRecord, recordLocation } from "@/data/places";
import type { ParallelBeat, QuranParallel } from "@/data/quran";
import { RECORDS, atThisTime, recordById, type TimelineRecord } from "@/data/timeline";
import { buildAskKinPrompt, buildAskRecordPrompt } from "@/lib/ask-prompts";
import { useAskWindow } from "@/lib/ask-window";
import { useAuthStore } from "@/lib/auth-store";
import { buildRecordShareUrl, copyShareUrl, getCurrentBaseUrl } from "@/lib/deep-link";
import { formatQuranBadge, parseQuranRef } from "@/lib/quran/refs";
import { parseRef, formatRefLabel } from "@/lib/refs";
import { useStream } from "@/lib/store";
import { recordKey } from "@/lib/study-data";
import { useStudyStore } from "@/lib/study-store";
import { useRovingGroup } from "@/lib/use-roving-group";
import { formatAnnoMundi, formatSpan, formatYear, yearsBetween } from "@/lib/years";

type DetailTab = "biblical" | "quran";
const DETAIL_TABS: readonly DetailTab[] = ["biblical", "quran"];

export interface DetailPanelProps {
  onOpenBible?: () => void;
  onOpenQuran?: () => void;
  onFocusTimeline?: () => void;
  onFocusAtlas?: () => void;
}

function RecordNoteEditor({
  savedText,
  focusSignal,
  onSave,
  onDelete,
  onClose,
}: {
  savedText: string;
  focusSignal: number;
  onSave: (text: string) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(savedText);
  const sectionRef = useRef<HTMLElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setDraft(savedText);
  }, [savedText]);

  useEffect(() => {
    if (focusSignal <= 0) return;
    sectionRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    textareaRef.current?.focus({ preventScroll: true });
  }, [focusSignal]);

  const trimmed = draft.trim();
  const isDirty = trimmed !== savedText.trim();

  return (
    <section
      ref={sectionRef}
      data-record-note="true"
      className="order-0 mb-3 rounded-lg border border-border bg-inset/70 p-3 text-fg"
      aria-label="Personal note"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-xs font-semibold tracking-wide text-accent uppercase">
          <StickyNote className="size-4" aria-hidden="true" />
          <span>My Note</span>
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex min-h-11 items-center rounded px-2 text-xs text-fg-muted hover:text-fg active:bg-surface desk:min-h-9"
        >
          Hide
        </button>
      </div>
      <textarea
        ref={textareaRef}
        rows={3}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        placeholder="Write a personal note for this timeline entry…"
        aria-label="Personal note for this timeline entry"
        className="w-full resize-none rounded-md border border-border bg-surface px-3 py-2 text-base text-fg placeholder:text-fg-muted focus:border-accent desk:resize-y desk:text-sm"
      />
      <div className="mt-2 flex items-center justify-between gap-2">
        <div>
          {savedText ? (
            <button
              type="button"
              onClick={onDelete}
              className="inline-flex min-h-11 items-center gap-1 rounded-md border border-border bg-surface px-3 py-1 text-xs text-fg-soft hover:text-fg active:bg-inset desk:min-h-9 desk:px-2"
            >
              <Trash2 className="size-4" aria-hidden="true" />
              <span>Delete</span>
            </button>
          ) : null}
        </div>
        <button
          type="button"
          disabled={!trimmed || !isDirty}
          onClick={() => onSave(trimmed)}
          className="inline-flex min-h-11 items-center rounded-md bg-fg px-3 py-1 text-xs font-medium text-fg-inverse hover:opacity-90 active:opacity-80 disabled:opacity-40 desk:min-h-9"
        >
          {savedText ? (isDirty ? "Update note" : "Saved") : "Save note"}
        </button>
      </div>
    </section>
  );
}

export function DetailPanel({
  onOpenBible,
  onOpenQuran,
  onFocusTimeline,
  onFocusAtlas,
}: DetailPanelProps = {}) {
  const selectedId = useStream((state) => state.selectedId);
  const kinFocusId = useStream((state) => state.kinFocusId);
  const compareId = useStream((state) => state.compareId);
  const pickingCompare = useStream((state) => state.pickingCompare);
  const showArcs = useStream((state) => state.showArcs);
  const mode = useStream((state) => state.mode);
  const setMode = useStream((state) => state.setMode);
  const setChartSurface = useStream((state) => state.setChartSurface);
  const viewRecordOnAtlas = useStream((state) => state.viewRecordOnAtlas);
  const closeDetail = useStream((state) => state.closeDetail);
  const clearKinFocus = useStream((state) => state.clearKinFocus);
  const selectRecord = useStream((state) => state.selectRecord);
  const openPassage = useStream((state) => state.openPassage);
  const openQuranPassage = useStream((state) => state.openQuranPassage);
  const openParallelBeat = useStream((state) => state.openParallelBeat);
  const setMobilePane = useStream((state) => state.setMobilePane);
  const startPickingCompare = useStream((state) => state.startPickingCompare);
  const cancelPickingCompare = useStream((state) => state.cancelPickingCompare);
  const clearCompare = useStream((state) => state.clearCompare);
  const toggleShowArcs = useStream((state) => state.toggleShowArcs);

  const recKey = selectedId ? recordKey(selectedId) : "";
  const studyBookmarked = useStudyStore((state) =>
    recKey ? Boolean(state.data.bookmarks[recKey]) : false,
  );
  const studyNoteText = useStudyStore((state) =>
    recKey ? (state.data.notes[recKey]?.text ?? "") : "",
  );
  const toggleBookmark = useStudyStore((state) => state.toggleBookmark);
  const setNote = useStudyStore((state) => state.setNote);
  const deleteNote = useStudyStore((state) => state.deleteNote);
  const aiEnabled = useAuthStore((state) =>
    Boolean(state.config.ai?.enabled && state.config.ai.endpoints.length > 0),
  );
  const askLabel = aiEnabled ? "Ask AI" : "Ask";

  const [tabState, setTabState] = useState<{ forId: string; tab: DetailTab }>({
    forId: "",
    tab: "biblical",
  });
  const [noteOpenForId, setNoteOpenForId] = useState<string>("");
  const [collapsedSavedNoteId, setCollapsedSavedNoteId] = useState<string>("");
  const [noteFocusSignal, setNoteFocusSignal] = useState<number>(0);
  const [linkCopied, setLinkCopied] = useState(false);

  const record = selectedId ? recordById(selectedId) : undefined;
  if (!record) return null;
  const recordRecKey = recordKey(record.id);
  const hasSavedNote = Boolean(studyNoteText);
  const noteOpen =
    noteOpenForId === record.id || (hasSavedNote && collapsedSavedNoteId !== record.id);
  const compareRecord =
    compareId && compareId !== record.id ? recordById(compareId) : undefined;

  const kin = kinFocusId ? kinMember(kinFocusId) : undefined;
  const kinOnly = kin != null && recordById(kin.id) == null;

  const activeSubjectId = kinOnly && kin ? kin.id : record.id;
  const activeQuran =
    activeSubjectId !== "quran"
      ? kinOnly && kin
        ? kin.quran
        : record.quran
      : undefined;

  const activeTab: DetailTab =
    activeQuran && tabState.forId === activeSubjectId ? tabState.tab : "biblical";

  const setTab = (tab: DetailTab) => {
    setTabState({ forId: activeSubjectId, tab });
  };

  const goToBible = () => {
    if (onOpenBible) onOpenBible();
    else setMobilePane("bible");
  };

  const openRef = (ref: string, keepSelection = false) => {
    const parsed = parseRef(ref);
    if (!parsed) return;
    openPassage(parsed.bookIndex, parsed.chapter, parsed.verseStart, { pan: false, keepSelection });
    goToBible();
  };

  const openQuranRef = (ref: string) => {
    const parsed = parseQuranRef(ref);
    if (!parsed) return;
    openQuranPassage(parsed.surah, parsed.ayahStart, parsed.ayahEnd, {
      openReader: true,
      keepSelection: true,
    });
    if (onOpenQuran) onOpenQuran();
    else setMobilePane("bible");
  };

  const isDualSinglePaneShell = Boolean(onOpenBible && onOpenQuran);

  const openBeat = (beat: ParallelBeat, preferredPane?: "bible" | "quran") => {
    openParallelBeat(beat, {
      openSplit: !isDualSinglePaneShell,
      recordId: record.id,
    });
    if (preferredPane === "quran" && onOpenQuran) onOpenQuran();
    else if (preferredPane === "bible" && onOpenBible) onOpenBible();
    else if (onOpenBible) onOpenBible();
    else setMobilePane("bible");
  };

  const handleViewOnTimeline = () => {
    setChartSurface("timeline");
    if (mode === "bible") setMode("split");
    selectRecord(record.id, { pan: true, keepPassage: true });
    onFocusTimeline?.();
  };

  const recordPlace = placeForRecord(record.id);
  const recordLoc = recordLocation(record.id);
  const handleViewOnAtlas = () => {
    if (!recordPlace) return;
    viewRecordOnAtlas(record.id);
    onFocusAtlas?.();
  };

  if (kinOnly && kin) {
    return (
      <article
        className="flex h-full max-h-[92dvh] flex-col border-t border-border bg-surface text-fg shadow-[var(--shadow-popover)] desk:max-h-none desk:border-t-0 desk:border-l desk:shadow-none"
        aria-labelledby="detail-title"
      >
        <header className="flex items-start gap-3 border-b border-border px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold tracking-wide text-accent uppercase">Named only</p>
            <h2 id="detail-title" className="font-serif text-xl leading-tight text-balance desk:text-2xl">
              {kin.name}
            </h2>
            <p className="mt-1 text-sm text-fg-soft">No lifespan is given, so this name is not a line on the chart.</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-detail-view-timeline="true"
                onClick={handleViewOnTimeline}
                className="inline-flex min-h-11 items-center gap-1 rounded-md border border-accent/35 bg-accent/10 px-3 py-1 text-xs font-medium text-accent hover:bg-accent/15 active:bg-accent/20 desk:min-h-9"
              >
                <Compass className="size-4 shrink-0" aria-hidden="true" />
                <span>View on Timeline</span>
              </button>
              <button
                type="button"
                data-detail-ask="true"
                onClick={() =>
                  useAskWindow
                    .getState()
                    .requestAskPrompt(buildAskKinPrompt(kin.name, record.name))
                }
                className="inline-flex min-h-11 items-center gap-1 rounded-md border border-accent/35 bg-accent/10 px-3 py-1 text-xs font-medium text-accent hover:bg-accent/15 active:bg-accent/20 desk:min-h-9"
              >
                <Sparkles className="size-4 shrink-0" aria-hidden="true" />
                <span>{askLabel}</span>
              </button>
              <button
                type="button"
                className="min-h-11 px-2 text-sm text-accent underline active:opacity-75 desk:min-h-9"
                onClick={clearKinFocus}
              >
                Back to {record.name}
              </button>
            </div>
          </div>
          <button
            type="button"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-md border border-border text-fg hover:bg-inset active:bg-inset"
            onClick={closeDetail}
            aria-label="Close detail"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </header>
        {activeQuran ? <PerspectiveTabs activeTab={activeTab} onSelect={setTab} /> : null}
        <div
          role={activeQuran ? "tabpanel" : undefined}
          id={activeQuran ? `detail-tabpanel-${activeTab}` : undefined}
          aria-labelledby={activeQuran ? `detail-tab-${activeTab}` : undefined}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3 pb-4 medium:pb-[max(1rem,env(safe-area-inset-bottom))]"
        >
          {activeTab === "quran" && activeQuran ? (
            <QuranParallelView
              quran={activeQuran}
              onOpenQuranRef={openQuranRef}
              onOpenBeat={openBeat}
              dualButtons={isDualSinglePaneShell}
              onOpenQuranRecord={() => selectRecord("quran", { keepPassage: true })}
            />
          ) : (
            <>
              {kin.uncharted ? <p className="text-sm leading-relaxed text-pretty text-fg-soft">{kin.uncharted}</p> : null}
              {kin.refs && kin.refs.length > 0 ? (
                <ul className="mt-3 flex flex-wrap gap-2">
                  {kin.refs.map((ref) => (
                    <li key={ref}>
                      <button
                        type="button"
                        className="inline-flex min-h-11 items-center rounded-md border border-border bg-inset px-3 py-2 text-sm text-accent underline hover:bg-subtle/70 active:bg-subtle desk:min-h-9"
                        onClick={() => openRef(ref, true)}
                      >
                        {formatRefLabel(ref)}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
              <FamilyTree focusId={kin.id} />
            </>
          )}
        </div>
      </article>
    );
  }

  const alive = othersAlive(record);
  const spanLabel = record.id.startsWith("judge-")
    ? "Rule"
    : record.spanKind === "life"
      ? "Life"
      : record.spanKind === "reign"
        ? "Reign"
        : record.spanKind === "ministry"
          ? "Ministry"
          : record.spanKind === "era"
            ? "Span"
            : "Date";

  return (
    <article
      className="flex h-full max-h-[92dvh] flex-col border-t border-border bg-surface text-fg shadow-[var(--shadow-popover)] desk:max-h-none desk:border-t-0 desk:border-l desk:shadow-none"
      aria-labelledby="detail-title"
    >
      <header className="flex flex-col border-b border-border">
        <div className="flex items-start gap-3 px-4 pt-3 pb-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-semibold tracking-wide text-accent uppercase">{typeLabel(record)}</p>
              {record.scope === "world" ? (
                <span className="rounded-full border border-border bg-inset px-2 py-1 text-xs font-semibold tracking-wide text-fg-soft uppercase">
                  World history
                </span>
              ) : record.scope === "folklore" ? (
                <span className="rounded-full border border-dashed border-accent/60 bg-highlight/60 px-2 py-1 text-xs font-semibold tracking-wide text-accent uppercase">
                  Myth &amp; folklore
                </span>
              ) : null}
            </div>
            <h2 id="detail-title" className="font-serif text-xl leading-tight text-balance desk:text-2xl">
              {record.name}
            </h2>
            <p className="mt-1 text-sm text-fg-soft">
              {spanLabel}: {formatSpan(record.startYear, record.endYear)}
              {record.endYear != null && (record.spanKind === "life" || record.spanKind === "reign")
                ? ` · ${yearsBetween(record.startYear, record.endYear)} years`
                : ""}
            </p>
            {record.aka && record.aka.length > 0 ? (
              <p className="mt-1 text-xs text-fg-muted">Also called {record.aka.join(" · ")}</p>
            ) : null}
            <p className="text-xs text-fg-muted">
              {formatAnnoMundi(record.startYear)}
              {record.endYear != null && record.endYear !== record.startYear
                ? ` – ${formatAnnoMundi(record.endYear)}`
                : ""}
              {" · "}
              {record.band}
            </p>
            {recordPlace ? (
              <p
                data-detail-place="true"
                className="mt-1 flex flex-wrap items-center gap-1 text-xs text-fg-soft"
                title={recordPlace.certaintyNote ?? recordLoc?.note}
              >
                <MapPin className="size-3 shrink-0 text-accent" aria-hidden="true" />
                <span className="font-medium text-fg">{recordPlace.name}</span>
                <span className="text-fg-muted">· {recordPlace.region}</span>
                {recordPlace.certainty !== "known" ? (
                  <span className="rounded-full border border-dashed border-accent/60 bg-highlight/60 px-2 py-0 text-xs text-accent">
                    {recordPlace.certainty === "traditional" ? "Traditional" : "Approx."}
                  </span>
                ) : null}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-md border border-border text-fg hover:bg-inset active:bg-inset"
            onClick={closeDetail}
            aria-label="Close detail"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
        <div className="relative pb-3">
          <div className="flex flex-nowrap gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] desk:flex-wrap desk:overflow-visible desk:pb-0">
            <button
              type="button"
              data-detail-view-timeline="true"
              onClick={handleViewOnTimeline}
              className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-md border border-accent/35 bg-accent/10 px-3 py-1 text-xs font-medium whitespace-nowrap text-accent hover:bg-accent/15 active:bg-accent/20 desk:min-h-9"
            >
              <Compass className="size-4 shrink-0" aria-hidden="true" />
              <span>View on Timeline</span>
            </button>
            {recordPlace ? (
              <button
                type="button"
                data-detail-view-atlas="true"
                onClick={handleViewOnAtlas}
                className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-md border border-accent/35 bg-accent/10 px-3 py-1 text-xs font-medium whitespace-nowrap text-accent hover:bg-accent/15 active:bg-accent/20 desk:min-h-9"
              >
                <MapIcon className="size-4 shrink-0" aria-hidden="true" />
                <span>View on Map</span>
              </button>
            ) : null}
            <button
              type="button"
              data-detail-ask="true"
              onClick={() =>
                useAskWindow
                  .getState()
                  .requestAskPrompt(buildAskRecordPrompt(record, recordPlace))
              }
              className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-md border border-accent/35 bg-accent/10 px-3 py-1 text-xs font-medium whitespace-nowrap text-accent hover:bg-accent/15 active:bg-accent/20 desk:min-h-9"
            >
              <Sparkles className="size-4 shrink-0" aria-hidden="true" />
              <span>{askLabel}</span>
            </button>
            <button
              type="button"
              data-compare-trigger="true"
              aria-pressed={pickingCompare || Boolean(compareRecord)}
              onClick={() => {
                if (pickingCompare) cancelPickingCompare();
                else if (compareRecord) clearCompare();
                else startPickingCompare();
              }}
              className={`inline-flex min-h-11 shrink-0 items-center gap-1 rounded-md border px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors active:bg-inset desk:min-h-9 ${
                pickingCompare || compareRecord
                  ? "border-compare bg-inset text-compare"
                  : "border-border bg-inset/60 text-fg hover:bg-inset"
              }`}
            >
              <Scale className="size-4 shrink-0" aria-hidden="true" />
              <span>
                {pickingCompare
                  ? "Picking…"
                  : compareRecord
                    ? "Clear compare"
                    : "Compare with…"}
              </span>
            </button>
            <button
              type="button"
              data-detail-arcs-toggle="true"
              aria-pressed={showArcs}
              onClick={() => {
                const turningOn = !showArcs;
                toggleShowArcs();
                if (turningOn && onFocusTimeline) onFocusTimeline();
              }}
              className={`inline-flex min-h-11 shrink-0 items-center gap-1 rounded-md border px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors active:bg-inset desk:min-h-9 ${
                showArcs
                  ? "border-accent bg-highlight text-accent"
                  : "border-border bg-inset/60 text-fg hover:bg-inset"
              }`}
            >
              <GitFork className="size-4 shrink-0" aria-hidden="true" />
              <span>{showArcs ? "Hide links" : "Show links"}</span>
            </button>
            <button
              type="button"
              data-detail-bookmark="true"
              aria-pressed={studyBookmarked}
              onClick={() => toggleBookmark(recordRecKey)}
              className={`inline-flex min-h-11 shrink-0 items-center gap-1 rounded-md border px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors active:bg-inset desk:min-h-9 ${
                studyBookmarked
                  ? "border-accent bg-highlight text-accent"
                  : "border-border bg-inset/60 text-fg hover:bg-inset"
              }`}
            >
              <Bookmark
                className={`size-4 shrink-0 ${studyBookmarked ? "fill-current" : ""}`}
                aria-hidden="true"
              />
              <span>{studyBookmarked ? "Saved" : "Save"}</span>
            </button>
            <button
              type="button"
              data-detail-note-toggle="true"
              aria-expanded={noteOpen}
              onClick={() => {
                if (activeTab !== "biblical") setTab("biblical");
                if (noteOpen) {
                  if (hasSavedNote) setCollapsedSavedNoteId(record.id);
                  setNoteOpenForId("");
                } else {
                  setCollapsedSavedNoteId("");
                  setNoteOpenForId(record.id);
                  setNoteFocusSignal((n) => n + 1);
                }
              }}
              className={`inline-flex min-h-11 shrink-0 items-center gap-1 rounded-md border px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors active:bg-inset desk:min-h-9 ${
                noteOpen
                  ? "border-accent bg-highlight text-accent"
                  : "border-border bg-inset/60 text-fg hover:bg-inset"
              }`}
            >
              <StickyNote className="size-4 shrink-0" aria-hidden="true" />
              <span>{hasSavedNote ? "Note" : "Add note"}</span>
            </button>
            <button
              type="button"
              data-detail-share="true"
              onClick={async () => {
                const url = buildRecordShareUrl(
                  getCurrentBaseUrl(),
                  record.id,
                  compareRecord?.id ?? null,
                );
                const ok = await copyShareUrl(url);
                if (ok) {
                  setLinkCopied(true);
                  window.setTimeout(() => setLinkCopied(false), 1800);
                }
              }}
              aria-label={linkCopied ? "Link copied" : `Copy link to ${record.name}`}
              title={
                compareRecord
                  ? `Copy link comparing ${record.name} & ${compareRecord.name}`
                  : `Copy link to ${record.name}`
              }
              className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-md border border-border bg-inset/60 px-3 py-1 text-xs font-medium whitespace-nowrap text-fg transition-colors hover:bg-inset active:bg-inset desk:min-h-9"
            >
              {linkCopied ? (
                <Check className="size-4 shrink-0 text-accent" aria-hidden="true" />
              ) : (
                <Link2 className="size-4 shrink-0" aria-hidden="true" />
              )}
              <span>{linkCopied ? "Copied" : "Share"}</span>
            </button>
            <span className="sr-only" aria-live="polite">
              {linkCopied ? `Link to ${record.name} copied.` : ""}
            </span>
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 right-0 bottom-3 w-8 bg-gradient-to-l from-surface to-transparent desk:hidden"
          />
        </div>
      </header>
      {activeQuran ? <PerspectiveTabs activeTab={activeTab} onSelect={setTab} /> : null}
      <div
        role={activeQuran ? "tabpanel" : undefined}
        id={activeQuran ? `detail-tabpanel-${activeTab}` : undefined}
        aria-labelledby={activeQuran ? `detail-tab-${activeTab}` : undefined}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3 pb-4 medium:pb-[max(1rem,env(safe-area-inset-bottom))]"
      >
        {activeTab === "quran" && activeQuran ? (
          <QuranParallelView
            quran={activeQuran}
            onOpenQuranRef={openQuranRef}
            onOpenBeat={openBeat}
            dualButtons={isDualSinglePaneShell}
            onOpenQuranRecord={() => selectRecord("quran", { keepPassage: true })}
          />
        ) : (
          <div className="flex flex-col">
            {compareRecord ? (
              <div className="order-0">
                <CompareCard
                  primary={record}
                  secondary={compareRecord}
                  onFitFocus={() => onFocusTimeline?.()}
                />
              </div>
            ) : null}
            {noteOpen ? (
              <RecordNoteEditor
                key={recordRecKey}
                savedText={studyNoteText}
                focusSignal={noteFocusSignal}
                onSave={(text) => setNote(recordRecKey, text)}
                onDelete={() => {
                  deleteNote(recordRecKey);
                  setNoteOpenForId("");
                  setCollapsedSavedNoteId("");
                }}
                onClose={() => {
                  if (hasSavedNote) setCollapsedSavedNoteId(record.id);
                  setNoteOpenForId("");
                }}
              />
            ) : null}
            {hasKin(record.id) ? (
              <div className="order-2 desk:order-1">
                <FamilyTree focusId={record.id} />
              </div>
            ) : null}
            <div className="order-3 desk:order-2">
              <AtThisTime record={record} onOpen={(id) => selectRecord(id, { keepPassage: true })} />
            </div>
            <div className="order-1 mt-4 space-y-3 desk:order-3">
              {record.summary.split(/\n\n+/).map((paragraph, index) => (
                <p key={index} className="text-sm leading-relaxed text-pretty text-fg-soft">
                  {paragraph}
                </p>
              ))}
            </div>
            <div className="order-4">
            {record.markers && record.markers.length > 0 ? (
              <section className="mt-4">
                <h3 className="font-serif text-lg">Markers</h3>
                <ul className="mt-1 space-y-1">
                  {record.markers.map((marker) => (
                    <li key={`${marker.label}-${marker.year}`} className="text-sm text-fg">
                      <span className="text-fg-muted">{formatYear(marker.year)} · </span>
                      {marker.label}
                      {marker.ref ? (
                        <>
                          {" "}
                          <button
                            type="button"
                            className="inline-flex min-h-11 items-center text-accent underline desk:min-h-9"
                            onClick={() => openRef(marker.ref!)}
                          >
                            {formatRefLabel(marker.ref)}
                          </button>
                        </>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            <section className="mt-4">
              <h3 className="font-serif text-lg">Passages</h3>
              {record.id === "quran" ? (
                <>
                  <p className="mt-1 text-sm text-fg-muted">
                    The Quran sits outside the 66-book Bible canon. Open a Surah in the parallel reader below, or choose any shared figure under Related to view Biblical and Quranic parallels side-by-side.
                  </p>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {["1:1–7", "2:124–129", "12:4–20", "19:16–36", "28:3–43", "71:1–28"].map((ref) => {
                      const badge = formatQuranBadge(ref);
                      return (
                        <li key={ref}>
                          <button
                            type="button"
                            className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border bg-inset px-3 py-2 text-sm hover:bg-subtle/70 desk:min-h-9"
                            onClick={() => openQuranRef(ref)}
                            title={badge ? `Open Surah ${badge.surahName} ${badge.citation}` : `Open ${ref}`}
                          >
                            <BookOpen className="size-4 shrink-0 text-accent" aria-hidden="true" />
                            <span className="font-semibold text-accent underline">
                              {badge ? badge.citation : ref}
                            </span>
                            {badge ? <span className="text-xs text-fg-muted">{badge.surahName}</span> : null}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </>
              ) : record.refs.length === 0 ? (
                <p className="mt-1 text-sm text-fg-muted">
                  No Bible passage is attached. This marker is history outside the 66 books.
                </p>
              ) : (
                <ul className="mt-2 flex flex-wrap gap-2">
                  {record.refs.map((ref) => (
                    <li key={ref}>
                      <button
                        type="button"
                        className="inline-flex min-h-11 items-center rounded-md border border-border bg-inset px-3 py-2 text-sm text-accent underline hover:bg-subtle/70 desk:min-h-9"
                        onClick={() => openRef(ref)}
                      >
                        {formatRefLabel(ref)}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {record.refs.length > 0 ? (
                <button
                  type="button"
                  className="mt-3 min-h-11 rounded-md bg-accent-solid px-4 py-2 text-sm font-semibold text-on-accent desk:hidden"
                  onClick={goToBible}
                >
                  Read this passage
                </button>
              ) : null}
            </section>
            {record.relatedIds.length > 0 ? (
              <section className="mt-4">
                <h3 className="font-serif text-lg">Related</h3>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {record.relatedIds.map((id) => {
                    const related = recordById(id);
                    if (!related) return null;
                    return (
                      <li key={id}>
                        <button
                          type="button"
                          className="inline-flex min-h-11 items-center rounded-md border border-border bg-inset/50 px-3 py-2 text-sm text-fg hover:bg-inset desk:min-h-9"
                          onClick={() => selectRecord(id)}
                        >
                          {related.name}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ) : null}
            <section className="mt-4 pb-6">
              <h3 className="font-serif text-lg">Who else was alive</h3>
              {alive.length === 0 ? (
                <p className="mt-1 text-sm text-fg-muted">No other lifespan on this chart overlaps that year.</p>
              ) : (
                <ul className="mt-2 space-y-1">
                  {alive.map((person) => (
                    <li key={person.id}>
                      <button
                        type="button"
                        className="inline-flex min-h-11 items-center text-left text-sm text-fg underline desk:min-h-9"
                        onClick={() => selectRecord(person.id, { keepPassage: true })}
                      >
                        <span>
                          {person.name}
                          <span className="text-fg-muted"> · {formatSpan(person.startYear, person.endYear)}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {record.endYear != null && Math.abs(record.endYear - record.startYear) > 250 ? (
                <p className="mt-2 text-xs text-fg-muted">Showing lives nearest the middle of this long span.</p>
              ) : null}
            </section>
            </div>
          </div>
        )}
      </div>
    </article>
  );
}

function PerspectiveTabs({
  activeTab,
  onSelect,
}: {
  activeTab: DetailTab;
  onSelect: (tab: DetailTab) => void;
}) {
  const tabs = useRovingGroup(DETAIL_TABS, activeTab, onSelect);
  return (
    <div
      role="tablist"
      aria-label="Perspective"
      className="flex shrink-0 border-b border-border bg-surface px-2"
    >
      <button
        type="button"
        role="tab"
        id="detail-tab-biblical"
        aria-selected={activeTab === "biblical"}
        aria-controls="detail-tabpanel-biblical"
        {...tabs.getItemProps("biblical", 0)}
        className={`min-h-11 flex-1 border-b-2 px-2 text-sm whitespace-nowrap transition-colors desk:min-h-10 ${
          activeTab === "biblical"
            ? "border-accent font-semibold text-fg"
            : "border-transparent text-fg-muted hover:text-fg"
        }`}
        onClick={() => onSelect("biblical")}
      >
        Biblical
      </button>
      <button
        type="button"
        role="tab"
        id="detail-tab-quran"
        aria-selected={activeTab === "quran"}
        aria-controls="detail-tabpanel-quran"
        {...tabs.getItemProps("quran", 1)}
        className={`min-h-11 flex-1 border-b-2 px-2 text-sm whitespace-nowrap transition-colors desk:min-h-10 ${
          activeTab === "quran"
            ? "border-accent font-semibold text-fg"
            : "border-transparent text-fg-muted hover:text-fg"
        }`}
        onClick={() => onSelect("quran")}
      >
        Quranic Parallels
      </button>
    </div>
  );
}

function QuranParallelView({
  quran,
  onOpenQuranRef,
  onOpenBeat,
  dualButtons = false,
  onOpenQuranRecord,
}: {
  quran: QuranParallel;
  onOpenQuranRef: (ref: string) => void;
  onOpenBeat: (beat: ParallelBeat, preferredPane?: "bible" | "quran") => void;
  dualButtons?: boolean;
  onOpenQuranRecord: () => void;
}) {
  return (
    <div className="space-y-4 pb-6">
      <section className="rounded-md border border-border bg-inset/60 px-3 py-3">
        <p className="text-xs font-semibold tracking-wide text-accent uppercase">Quranic Name</p>
        <div className="mt-1 flex items-baseline justify-between gap-3">
          <h3 className="font-serif text-xl leading-tight text-fg">{quran.quranicName}</h3>
          {quran.arabicName ? (
            <span dir="rtl" lang="ar" className="font-arabic text-xl text-accent">
              {quran.arabicName}
            </span>
          ) : null}
        </div>
      </section>

      <section>
        <h3 className="font-serif text-lg">Surah &amp; Ayah References</h3>
        <ul className="mt-2 flex flex-wrap gap-2">
          {quran.surahRefs.map((ref) => {
            const badge = formatQuranBadge(ref);
            return (
              <li key={ref}>
                <button
                  type="button"
                  className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border bg-inset px-3 py-2 text-sm hover:bg-subtle/70 desk:min-h-9"
                  onClick={() => onOpenQuranRef(ref)}
                  title={badge ? `Open Surah ${badge.surahName} ${badge.citation}` : `Open ${ref}`}
                >
                  <BookOpen className="size-4 shrink-0 text-accent" aria-hidden="true" />
                  <span className="font-semibold text-accent underline">
                    {badge ? badge.citation : ref}
                  </span>
                  {badge ? <span className="text-xs text-fg-muted">{badge.surahName}</span> : null}
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {quran.beats && quran.beats.length > 0 ? (
        <DetailParallelBeats
          beats={quran.beats}
          onOpenBeat={onOpenBeat}
          dualButtons={dualButtons}
        />
      ) : null}

      <section>
        <h3 className="font-serif text-lg">Shared Teachings</h3>
        <ul className="mt-2 list-disc space-y-2 pl-4 text-sm leading-relaxed text-pretty text-fg-soft marker:text-accent">
          {quran.sharedTeachings.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      </section>

      <section className="rounded-md border border-border bg-inset/50 p-3">
        <h3 className="font-serif text-lg">Key Distinctions</h3>
        <ul className="mt-2 list-disc space-y-2 pl-4 text-sm leading-relaxed text-pretty text-fg-soft marker:text-accent">
          {quran.distinctions.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      </section>

      <div className="border-t border-border pt-3">
        <button
          type="button"
          className="inline-flex min-h-11 items-center text-sm text-accent underline desk:min-h-9"
          onClick={onOpenQuranRecord}
        >
          Quran, AD 610–632
        </button>
      </div>
    </div>
  );
}

function AtThisTime({ record, onOpen }: { record: TimelineRecord; onOpen: (id: string) => void }) {
  const company = atThisTime(record);
  const groups = [
    ["Rulers", company.reigns],
    ["In the story", company.people],
    ["Happening", company.events],
    ["Books placed here", company.books],
  ] as const;
  const filled = groups.filter(([, items]) => items.length > 0);
  if (filled.length === 0) return null;
  return (
    <section className="mt-4">
      <h3 className="font-serif text-lg">At this time</h3>
      <p className="mt-1 text-sm leading-relaxed text-pretty text-fg">{storyLead(company)}</p>
      {company.narrowed ? (
        <p className="mt-1 text-xs text-fg-muted">This span is long, so the names are the ones near the middle, not everyone it touches.</p>
      ) : null}
      {filled.map(([label, items]) => (
        <div key={label} className="mt-3">
          <h4 className="text-xs font-semibold tracking-wide text-fg-muted uppercase">{label}</h4>
          <ul className="mt-1 flex flex-wrap gap-2">
            {items.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className="inline-flex min-h-11 items-center rounded-md border border-border bg-inset/50 px-3 py-2 text-left text-sm text-fg hover:bg-inset desk:min-h-9"
                  onClick={() => onOpen(item.id)}
                >
                  {item.name}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

function storyLead(company: ReturnType<typeof atThisTime>): string {
  const throne = company.reigns.slice(0, 3).map((item) => item.name);
  const voices = company.people.slice(0, 2).map((item) => item.name);
  const parts: string[] = [];
  if (throne.length === 1) parts.push(`${throne[0]} is ruling`);
  else if (throne.length > 1) parts.push(`${throne.slice(0, -1).join(", ")} and ${throne.at(-1)} are ruling`);
  if (voices.length === 1) parts.push(`${voices[0]} is in these same years`);
  else if (voices.length > 1) parts.push(`${voices.join(" and ")} share these years`);
  if (company.events[0]) parts.push(company.events[0].name);
  if (company.books[0]) parts.push(`${company.books[0].name} is the reading placed here`);
  return `${parts.join(". ")}.`;
}

function typeLabel(record: TimelineRecord) {
  if (record.type === "person") return "Person";
  if (record.type === "nation") return "Nation";
  if (record.type === "book") return "Book";
  return "Event";
}

function othersAlive(record: TimelineRecord) {
  const start = record.startYear;
  const end = record.endYear ?? record.startYear;
  const lo = Math.min(start, end);
  const hi = Math.max(start, end);
  const people = RECORDS.filter((other) => {
    if (other.type !== "person" || other.id === record.id || other.endYear == null) return false;
    return other.startYear <= hi && other.endYear >= lo;
  });
  if (hi - lo > 250) {
    const mid = (lo + hi) / 2;
    people.sort(
      (a, b) =>
        Math.abs((a.startYear + (a.endYear ?? a.startYear)) / 2 - mid) -
        Math.abs((b.startYear + (b.endYear ?? b.startYear)) / 2 - mid),
    );
    return people.slice(0, 16);
  }
  people.sort((a, b) => a.startYear - b.startYear);
  return people;
}