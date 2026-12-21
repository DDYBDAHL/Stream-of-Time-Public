import { useState } from "react";
import { Check, ChevronLeft, ChevronRight, Compass, Link2, X } from "lucide-react";
import { journeyById } from "@/data/journeys";
import { buildJourneyShareUrl, copyShareUrl, getCurrentBaseUrl } from "@/lib/deep-link";
import { useStream } from "@/lib/store";

export function JourneyBar() {
  const activeJourneyId = useStream((state) => state.activeJourneyId);
  const activeJourneyStep = useStream((state) => state.activeJourneyStep);
  const stepJourney = useStream((state) => state.stepJourney);
  const exitJourney = useStream((state) => state.exitJourney);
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

  return (
    <aside
      aria-label={`Guided journey: ${journey.title}`}
      data-timeline-popover="true"
      data-journey-bar="true"
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
      onWheel={(event) => event.stopPropagation()}
      className="absolute top-[60px] left-1/2 z-40 w-[min(28rem,calc(100%-1rem))] -translate-x-1/2 overflow-hidden rounded-xl border border-accent/60 bg-surface text-fg shadow-[var(--shadow-popover)]"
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
        <div className="mt-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1" aria-hidden="true">
            {journey.steps.map((s, idx) => (
              <span
                key={`${journey.id}-${s.recordId}-${idx}`}
                className={`h-1.5 rounded-full transition-all ${
                  idx === stepIndex ? "w-4 bg-accent" : idx < stepIndex ? "w-1.5 bg-accent/55" : "w-1.5 bg-border-strong"
                }`}
              />
            ))}
          </div>
          <div className="flex items-center gap-1">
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
