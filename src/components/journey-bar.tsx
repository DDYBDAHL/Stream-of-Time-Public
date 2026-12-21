import { useState } from "react";
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Link2,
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
}

export function JourneyBar({ onOpenBible }: JourneyBarProps = {}) {
  const activeJourneyId = useStream((state) => state.activeJourneyId);
  const activeJourneyStep = useStream((state) => state.activeJourneyStep);
  const stepJourney = useStream((state) => state.stepJourney);
  const goToJourneyStep = useStream((state) => state.goToJourneyStep);
  const exitJourney = useStream((state) => state.exitJourney);
  const openPassage = useStream((state) => state.openPassage);
  const mode = useStream((state) => state.mode);
  const setMode = useStream((state) => state.setMode);
  const narrow = useStream((state) => state.narrow);
  const setMobilePane = useStream((state) => state.setMobilePane);
  const [copied, setCopied] = useState(false);

  const journey = activeJourneyId ? journeyById(activeJourneyId) : undefined;
  if (!journey) return null;

  const stepIndex = Math.min(Math.max(activeJourneyStep, 0), journey.steps.length - 1);
  const step = journey.steps[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === journey.steps.length - 1;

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
      className="absolute top-[60px] left-1/2 z-40 w-[min(30rem,calc(100%-1rem))] -translate-x-1/2 overflow-hidden rounded-xl border border-accent/60 bg-surface text-fg shadow-[var(--shadow-popover)]"
    >
      <div className="flex items-center justify-between gap-2 border-b border-border bg-chrome/80 px-3 py-1.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <Compass className="size-3.5 shrink-0 text-accent" aria-hidden="true" />
          <p className="truncate text-[11px] font-semibold tracking-wide text-accent uppercase">
            {journey.title}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <span className="rounded-full bg-inset px-2 py-0.5 text-[10px] font-semibold text-fg-soft tabular-nums">
            {stepIndex + 1} / {journey.steps.length}
          </span>
          <button
            type="button"
            onClick={handleShare}
            aria-label="Copy link to this journey"
            title="Copy link to this journey"
            className="inline-flex size-7 items-center justify-center rounded text-fg-soft hover:bg-inset hover:text-fg"
          >
            {copied ? (
              <Check className="size-3.5 text-accent" aria-hidden="true" />
            ) : (
              <Link2 className="size-3.5" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={exitJourney}
            aria-label="Exit guided journey"
            title="Exit guided journey"
            className="inline-flex size-7 items-center justify-center rounded text-fg-soft hover:bg-inset hover:text-fg"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="px-3 py-2">
        <h3 className="font-serif text-sm font-semibold leading-snug text-fg">{step.title}</h3>
        <p className="mt-0.5 text-xs leading-relaxed text-fg-soft">{step.caption}</p>

        {step.studyPrompt ? (
          <div
            data-journey-prompt="true"
            className="mt-2 rounded-lg border border-accent/25 bg-inset/70 px-2.5 py-1.5 text-xs leading-relaxed text-fg"
          >
            <span className="font-semibold text-accent">Reflect: </span>
            <span>{step.studyPrompt}</span>
          </div>
        ) : null}

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1" role="group" aria-label="Journey steps">
            {journey.steps.map((s, idx) => (
              <button
                key={`${journey.id}-${s.recordId}-${idx}`}
                type="button"
                aria-label={`Go to step ${idx + 1}: ${s.title}`}
                aria-current={idx === stepIndex ? "step" : undefined}
                title={`${idx + 1}. ${s.title}`}
                onClick={() => goToJourneyStep(idx)}
                className="inline-flex h-5 items-center px-0.5"
              >
                <span
                  className={`block h-1.5 rounded-full transition-all ${
                    idx === stepIndex
                      ? "w-4 bg-accent"
                      : idx < stepIndex
                        ? "w-1.5 bg-accent/55 hover:bg-accent"
                        : "w-1.5 bg-border-strong hover:bg-accent/60"
                  }`}
                />
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {step.passageRef ? (
              <button
                type="button"
                data-journey-read="true"
                onClick={handleReadPassage}
                title="Open passage in Bible reader"
                className="inline-flex min-h-7 items-center gap-1 rounded-md border border-border bg-inset px-2 text-xs font-medium text-fg hover:bg-subtle/70"
              >
                <BookOpen className="size-3 text-accent" aria-hidden="true" />
                <span>Read</span>
              </button>
            ) : null}
            <button
              type="button"
              data-journey-note="true"
              onClick={handleNoteStep}
              title="Start a study note from this step"
              className="inline-flex min-h-7 items-center gap-1 rounded-md border border-accent/35 bg-accent/10 px-2 text-xs font-medium text-accent hover:bg-accent/15"
            >
              <StickyNote className="size-3" aria-hidden="true" />
              <span>Note</span>
            </button>
            <button
              type="button"
              disabled={isFirst}
              onClick={() => stepJourney(-1)}
              className="inline-flex min-h-7 items-center gap-0.5 rounded-md border border-border bg-inset px-2 text-xs font-medium text-fg hover:bg-subtle/70 disabled:opacity-40"
            >
              <ChevronLeft className="size-3.5" aria-hidden="true" />
              Prev
            </button>
            {isLast ? (
              <button
                type="button"
                onClick={exitJourney}
                className="inline-flex min-h-7 items-center rounded-md bg-accent-solid px-2.5 text-xs font-semibold text-on-accent hover:opacity-95"
              >
                Finish
              </button>
            ) : (
              <button
                type="button"
                onClick={() => stepJourney(1)}
                className="inline-flex min-h-7 items-center gap-0.5 rounded-md bg-accent-solid px-2.5 text-xs font-semibold text-on-accent hover:opacity-95"
              >
                Next
                <ChevronRight className="size-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
}
