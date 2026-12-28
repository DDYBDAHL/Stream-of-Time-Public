import { useEffect, useState } from "react";
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Info,
  Link2,
  Route,
  StickyNote,
  X,
} from "lucide-react";
import { journeyById } from "@/data/journeys";
import { buildJourneyStepNote } from "@/data/study-templates";
import { buildJourneyShareUrl, copyShareUrl, getCurrentBaseUrl } from "@/lib/deep-link";
import { parseRef } from "@/lib/refs";
import { useStream } from "@/lib/store";
import { useStudyStore } from "@/lib/study-store";

export interface JourneyBarProps {
  onOpenBible?: () => void;
  onInspectRecord?: () => void;
  onFrameTour?: () => void;
}

export function JourneyBar({ onOpenBible, onInspectRecord, onFrameTour }: JourneyBarProps = {}) {
  const activeJourneyId = useStream((state) => state.activeJourneyId);
  const activeJourneyStep = useStream((state) => state.activeJourneyStep);
  const stepJourney = useStream((state) => state.stepJourney);
  const exitJourney = useStream((state) => state.exitJourney);
  const openPassage = useStream((state) => state.openPassage);
  const mode = useStream((state) => state.mode);
  const setMode = useStream((state) => state.setMode);
  const narrow = useStream((state) => state.narrow);
  const setMobilePane = useStream((state) => state.setMobilePane);
  const [copied, setCopied] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const journey = activeJourneyId ? journeyById(activeJourneyId) : undefined;

  useEffect(() => {
    if (!journey) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      event.stopPropagation();
      exitJourney();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [journey, exitJourney]);

  if (!journey) return null;

  const stepIndex = Math.min(Math.max(activeJourneyStep, 0), journey.steps.length - 1);
  const step = journey.steps[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === journey.steps.length - 1;
  const progressPct = Math.round(((stepIndex + 1) / journey.steps.length) * 100);

  const handleShare = async () => {
    const url = buildJourneyShareUrl(getCurrentBaseUrl(), journey.id);
    const ok = await copyShareUrl(url);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleReadPassage = () => {
    if (!step.passageRef) return;
    const parsed = parseRef(step.passageRef);
    if (!parsed) return;
    openPassage(parsed.bookIndex, parsed.chapter, parsed.verseStart, {
      pan: false,
      keepSelection: true,
    });
    if (mode === "map") setMode("split");
    if (narrow) setMobilePane("bible");
    onOpenBible?.();
  };

  const handleNoteStep = () => {
    const study = useStudyStore.getState();
    study.openNewNoteEditor(buildJourneyStepNote(journey, step));
    if (!narrow) study.openStudyDrawer();
  };

  return (
    <aside
      aria-label={`Guided journey: ${journey.title}`}
      data-timeline-popover="true"
      data-journey-bar="true"
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
      onWheel={(event) => event.stopPropagation()}
      className="absolute top-[60px] left-1/2 z-40 flex max-h-[calc(100%-68px)] w-[min(30rem,calc(100%-1rem))] -translate-x-1/2 flex-col overflow-hidden rounded-xl border border-accent/60 bg-surface text-fg shadow-[var(--shadow-popover)]"
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border bg-chrome/80 px-3 py-1">
        <div className="flex min-w-0 items-center gap-2">
          <Compass className="size-4 shrink-0 text-accent" aria-hidden="true" />
          <p className="truncate text-xs font-semibold tracking-wide text-accent uppercase">
            {journey.title}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <span className="rounded-full bg-inset px-2 py-1 text-xs font-semibold text-fg-soft tabular-nums">
            {stepIndex + 1} / {journey.steps.length}
          </span>
          <button
            type="button"
            onClick={handleShare}
            aria-label={copied ? "Journey link copied" : "Copy link to this journey"}
            title={copied ? "Link copied" : "Copy link to this journey"}
            className="inline-flex size-11 items-center justify-center rounded text-fg-soft hover:bg-inset active:bg-subtle/80 hover:text-fg desk:size-9"
          >
            {copied ? (
              <Check className="size-4 text-accent" aria-hidden="true" />
            ) : (
              <Link2 className="size-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? "Expand guided journey" : "Collapse guided journey"}
            aria-expanded={!collapsed}
            className="inline-flex size-11 items-center justify-center rounded text-fg-soft hover:bg-inset active:bg-subtle/80 hover:text-fg desk:size-9"
          >
            {collapsed ? (
              <ChevronDown className="size-4" aria-hidden="true" />
            ) : (
              <ChevronUp className="size-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={exitJourney}
            aria-label="Exit guided journey"
            title="Exit guided journey"
            className="inline-flex size-11 items-center justify-center rounded text-fg-soft hover:bg-inset active:bg-subtle/80 hover:text-fg desk:size-9"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <span className="sr-only" aria-live="polite">
        {copied
          ? "Journey link copied."
          : `Step ${stepIndex + 1} of ${journey.steps.length}: ${step.title}`}
      </span>

      {collapsed ? (
        <div className="flex shrink-0 items-center justify-between gap-2 bg-surface px-3 py-1">
          <p className="min-w-0 flex-1 truncate font-serif text-xs font-semibold text-fg">
            {step.title}
          </p>
          <div className="flex shrink-0 items-center gap-1">
            {narrow && onInspectRecord ? (
              <button
                type="button"
                onClick={onInspectRecord}
                aria-label="Inspect timeline entry details"
                className="inline-flex min-h-11 items-center gap-1 rounded-md border border-border bg-inset px-2 text-xs font-medium text-fg active:bg-subtle/80"
              >
                <Info className="size-4 text-accent" aria-hidden="true" />
                <span>Details</span>
              </button>
            ) : null}
            <button
              type="button"
              disabled={isFirst}
              aria-label="Previous journey step"
              onClick={() => stepJourney(-1)}
              className="inline-flex size-11 items-center justify-center rounded-md border border-border bg-inset text-fg active:bg-subtle/80 disabled:opacity-40 desk:size-9"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={isLast ? "Finish guided journey" : "Next journey step"}
              onClick={() => (isLast ? exitJourney() : stepJourney(1))}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md bg-accent-solid px-2 text-xs font-semibold text-on-accent active:opacity-85 desk:min-h-9 desk:min-w-9"
            >
              {isLast ? "Done" : <ChevronRight className="size-4" aria-hidden="true" />}
            </button>
          </div>
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-2">
          <h3 className="font-serif text-sm font-semibold leading-snug text-fg">{step.title}</h3>
          <p className="mt-1 text-xs leading-relaxed text-fg-soft">{step.caption}</p>

          {step.studyPrompt ? (
            <div
              data-journey-prompt="true"
              className="mt-2 rounded-lg border border-accent/25 bg-inset/70 px-3 py-2 text-xs leading-relaxed text-fg"
            >
              <span className="font-semibold text-accent">Reflect: </span>
              <span>{step.studyPrompt}</span>
            </div>
          ) : null}

          <div className="mt-2 space-y-2">
            <div
              role="progressbar"
              aria-label="Journey progress"
              aria-valuemin={1}
              aria-valuemax={journey.steps.length}
              aria-valuenow={stepIndex + 1}
              aria-valuetext={`Step ${stepIndex + 1} of ${journey.steps.length}`}
              className="h-2 w-full overflow-hidden rounded-full bg-inset"
            >
              <div
                className="h-full rounded-full bg-accent-solid transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                {narrow && onInspectRecord ? (
                  <button
                    type="button"
                    data-journey-inspect="true"
                    onClick={onInspectRecord}
                    className="inline-flex min-h-11 items-center gap-1 rounded-md border border-border bg-inset px-3 text-xs font-medium text-fg hover:bg-subtle/70 active:scale-[0.98]"
                  >
                    <Info className="size-4 text-accent" aria-hidden="true" />
                    <span>Details</span>
                  </button>
                ) : null}
                {step.passageRef ? (
                  <button
                    type="button"
                    data-journey-read="true"
                    onClick={handleReadPassage}
                    title="Open passage in Bible reader"
                    className="inline-flex min-h-11 items-center gap-1 rounded-md border border-border bg-inset px-3 text-xs font-medium text-fg hover:bg-subtle/70 active:scale-[0.98] desk:min-h-9 desk:px-2"
                  >
                    <BookOpen className="size-4 text-accent" aria-hidden="true" />
                    <span>Read</span>
                  </button>
                ) : null}
                <button
                  type="button"
                  data-journey-note="true"
                  onClick={handleNoteStep}
                  title="Start a study note from this step"
                  className="inline-flex min-h-11 items-center gap-1 rounded-md border border-accent/35 bg-accent/10 px-3 text-xs font-medium text-accent hover:bg-accent/15 active:scale-[0.98] desk:min-h-9 desk:px-2"
                >
                  <StickyNote className="size-4" aria-hidden="true" />
                  <span>Note</span>
                </button>
                {onFrameTour ? (
                  <button
                    type="button"
                    data-journey-frame-tour="true"
                    onClick={onFrameTour}
                    title="Frame all tour stops on the map"
                    className="inline-flex min-h-11 items-center gap-1 rounded-md border border-border bg-inset px-3 text-xs font-medium text-fg hover:bg-subtle/70 active:scale-[0.98] desk:min-h-9 desk:px-2"
                  >
                    <Route className="size-4 text-accent" aria-hidden="true" />
                    <span>Frame tour</span>
                  </button>
                ) : null}
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={isFirst}
                  onClick={() => stepJourney(-1)}
                  className="inline-flex min-h-11 items-center gap-1 rounded-md border border-border bg-inset px-3 text-xs font-medium text-fg hover:bg-subtle/70 active:scale-[0.98] disabled:opacity-40 desk:min-h-9 desk:px-2"
                >
                  <ChevronLeft className="size-4" aria-hidden="true" />
                  Prev
                </button>
                {isLast ? (
                  <button
                    type="button"
                    onClick={exitJourney}
                    className="inline-flex min-h-11 items-center rounded-md bg-accent-solid px-3 text-xs font-semibold text-on-accent hover:opacity-95 active:scale-[0.98] desk:min-h-9"
                  >
                    Finish
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => stepJourney(1)}
                    className="inline-flex min-h-11 items-center gap-1 rounded-md bg-accent-solid px-3 text-xs font-semibold text-on-accent hover:opacity-95 active:scale-[0.98] desk:min-h-9"
                  >
                    Next
                    <ChevronRight className="size-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
