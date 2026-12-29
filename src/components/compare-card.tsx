import { ArrowLeftRight, Maximize2, Sparkles, X } from "lucide-react";
import { RECORDS, recordById, type TimelineRecord } from "@/data/timeline";
import { buildAskComparePrompt } from "@/lib/ask-prompts";
import { useAskWindow } from "@/lib/ask-window";
import { useAuthStore } from "@/lib/auth-store";
import { compareRecords } from "@/lib/compare-records";
import { useStream } from "@/lib/store";
import { formatSpan, formatYear } from "@/lib/years";

export function CompareCard({
  primary,
  secondary,
  onFitFocus,
}: {
  primary: TimelineRecord;
  secondary: TimelineRecord;
  onFitFocus?: () => void;
}) {
  const swapCompare = useStream((state) => state.swapCompare);
  const fitComparison = useStream((state) => state.fitComparison);
  const clearCompare = useStream((state) => state.clearCompare);
  const selectRecord = useStream((state) => state.selectRecord);
  const selectKin = useStream((state) => state.selectKin);
  const aiEnabled = useAuthStore((state) =>
    Boolean(state.config.ai?.enabled && state.config.ai.endpoints.length > 0),
  );
  const askLabel = aiEnabled ? "Ask AI" : "Ask";

  const comparison = compareRecords(primary, secondary, RECORDS);

  return (
    <section
      aria-labelledby="compare-card-heading"
      data-compare-card="true"
      className="mb-4 rounded-lg border border-border bg-inset/70 p-3 text-fg"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/80 pb-2">
        <h3
          id="compare-card-heading"
          className="text-xs font-semibold tracking-wide text-compare uppercase"
        >
          Compare &amp; Gap
        </h3>
        <div className="flex items-center gap-1">
          <button
            type="button"
            data-compare-ask="true"
            onClick={() =>
              useAskWindow.getState().requestAskPrompt(buildAskComparePrompt(primary, secondary))
            }
            className="inline-flex min-h-11 items-center gap-1 rounded border border-accent/35 bg-accent/10 px-3 text-xs font-medium text-accent hover:bg-accent/15 active:bg-accent/20 desk:min-h-9 desk:px-2"
            title={`${askLabel} about ${primary.name} and ${secondary.name}`}
          >
            <Sparkles className="size-4 shrink-0" aria-hidden="true" />
            <span>{askLabel}</span>
          </button>
          <button
            type="button"
            onClick={swapCompare}
            className="inline-flex min-h-11 items-center gap-1 rounded border border-border bg-surface px-3 text-xs font-medium text-fg hover:bg-inset active:bg-inset desk:min-h-9 desk:px-2"
            title="Swap primary and compared entries"
          >
            <ArrowLeftRight className="size-4" aria-hidden="true" />
            Swap
          </button>
          <button
            type="button"
            onClick={() => {
              fitComparison();
              onFitFocus?.();
            }}
            className="inline-flex min-h-11 items-center gap-1 rounded border border-border bg-surface px-3 text-xs font-medium text-fg hover:bg-inset active:bg-inset desk:min-h-9 desk:px-2"
            title="Zoom map to fit both entries"
          >
            <Maximize2 className="size-4" aria-hidden="true" />
            Fit
          </button>
          <button
            type="button"
            onClick={clearCompare}
            aria-label="Clear comparison"
            className="inline-flex size-11 items-center justify-center rounded text-fg-soft hover:bg-surface hover:text-fg active:bg-surface desk:size-9"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2 medium:grid-cols-2">
        <div className="min-w-0 rounded-md border border-accent/60 bg-surface px-3 py-2">
          <p className="text-xs font-semibold tracking-wide text-accent uppercase">Primary</p>
          <p className="mt-0.5 truncate text-xs font-semibold text-fg">{primary.name}</p>
          <p className="truncate text-xs text-fg-muted">
            {formatSpan(primary.startYear, primary.endYear)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => selectRecord(secondary.id, { keepPassage: true })}
          aria-label={`Select compared entry ${secondary.name}, ${formatSpan(secondary.startYear, secondary.endYear)}`}
          className="min-h-11 min-w-0 rounded-md border border-compare/70 bg-surface px-3 py-2 text-left hover:bg-highlight/50 active:bg-highlight/70 desk:min-h-9"
        >
          <p className="text-xs font-semibold tracking-wide text-compare uppercase">Compared</p>
          <p className="mt-0.5 truncate text-xs font-semibold text-fg">{secondary.name}</p>
          <p className="truncate text-xs text-fg-muted">
            {formatSpan(secondary.startYear, secondary.endYear)}
          </p>
        </button>
      </div>

      <div className="mt-3">
        <p className="font-serif text-base font-semibold leading-snug text-fg">
          {comparison.headline}
        </p>
        {comparison.overlaps && comparison.overlapStart != null && comparison.overlapEnd != null ? (
          <p className="mt-1 text-xs text-fg-soft">
            Overlap window: {formatSpan(comparison.overlapStart, comparison.overlapEnd)}
          </p>
        ) : (
          <p className="mt-1 text-xs text-fg-soft">
            From {formatYear(comparison.first.endYear ?? comparison.first.startYear)} to{" "}
            {formatYear(comparison.second.startYear)}
          </p>
        )}
        {comparison.outlivedNote ? (
          <p className="mt-1 text-xs text-fg-muted">{comparison.outlivedNote}</p>
        ) : null}
        {comparison.startToStartYears > 0 &&
        comparison.startToStartYears !== comparison.overlapYears &&
        comparison.startToStartYears !== comparison.gapYears ? (
          <p className="mt-1 text-xs text-fg-muted">
            Start-to-start: {comparison.startToStartYears} years
          </p>
        ) : null}
      </div>

      {comparison.kinship ? (
        <div className="mt-3 border-t border-border/70 pt-3">
          <h4 className="text-xs font-semibold tracking-wide text-fg-muted uppercase">
            Family link · {comparison.kinship.degrees}{" "}
            {comparison.kinship.degrees === 1 ? "step" : "steps"}
          </h4>
          <p className="mt-1 text-xs text-fg-soft">{comparison.kinship.summary}</p>
          <div className="mt-2 flex flex-wrap items-center gap-1">
            {comparison.kinship.steps.map((step, index) => {
              const isCharted = Boolean(recordById(step.member.id));
              return (
                <span key={step.member.id} className="inline-flex items-center gap-1">
                  {index > 0 ? (
                    <span className="text-xs text-fg-muted" aria-hidden="true">
                      →
                    </span>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => selectKin(step.member.id)}
                    className={`min-h-11 rounded px-3 py-1 text-xs active:bg-inset desk:min-h-9 desk:px-2 ${
                      isCharted
                        ? "border border-border bg-surface text-accent hover:bg-highlight/60"
                        : "border border-dashed border-border text-fg-soft hover:bg-surface"
                    }`}
                  >
                    {step.member.name}
                  </button>
                </span>
              );
            })}
          </div>
        </div>
      ) : null}

      {comparison.empires.length > 0 ? (
        <div className="mt-3 border-t border-border/70 pt-3">
          <h4 className="text-xs font-semibold tracking-wide text-fg-muted uppercase">
            Empires in this span
          </h4>
          <ul className="mt-2 grid grid-cols-1 gap-2 medium:flex medium:flex-wrap">
            {comparison.empires.map((empire) => (
              <li key={empire.id}>
                <button
                  type="button"
                  onClick={() => selectRecord(empire.id, { keepPassage: true })}
                  className="inline-flex min-h-11 w-full items-center gap-2 rounded border border-border bg-surface px-3 py-1 text-left text-xs text-fg hover:bg-inset active:bg-inset medium:w-auto desk:min-h-9 desk:px-2"
                >
                  <span
                    className="size-2 shrink-0 rounded-full"
                    style={{ backgroundColor: `var(--band-${empire.band}-accent)` }}
                    aria-hidden="true"
                  />
                  {empire.name}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {comparison.milestones.length > 0 ? (
        <div className="mt-3 border-t border-border/70 pt-3">
          <h4 className="text-xs font-semibold tracking-wide text-fg-muted uppercase">
            {comparison.overlaps ? "Milestones during overlap" : "Milestones in between"}
          </h4>
          <ul className="mt-1 space-y-1">
            {comparison.milestones.map((event) => (
              <li key={event.id}>
                <button
                  type="button"
                  onClick={() => selectRecord(event.id, { keepPassage: true })}
                  className="inline-flex min-h-11 w-full items-center rounded px-2 text-left text-xs text-fg hover:bg-inset hover:text-accent hover:underline active:bg-inset desk:min-h-9 desk:w-auto desk:px-0 desk:hover:bg-transparent"
                >
                  <span>
                    <span className="text-fg-muted">{formatYear(event.startYear)} · </span>
                    {event.name}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
