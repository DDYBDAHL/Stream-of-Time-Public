import { ArrowLeftRight, Maximize2, X } from "lucide-react";
import { RECORDS, recordById, type TimelineRecord } from "@/data/timeline";
import { compareRecords } from "@/lib/compare-records";
import { useStream } from "@/lib/store";
import { formatSpan, formatYear } from "@/lib/years";

export function CompareCard({
  primary,
  secondary,
}: {
  primary: TimelineRecord;
  secondary: TimelineRecord;
}) {
  const swapCompare = useStream((state) => state.swapCompare);
  const fitComparison = useStream((state) => state.fitComparison);
  const clearCompare = useStream((state) => state.clearCompare);
  const selectRecord = useStream((state) => state.selectRecord);
  const selectKin = useStream((state) => state.selectKin);

  const comparison = compareRecords(primary, secondary, RECORDS);

  return (
    <section
      aria-label="Comparison"
      data-compare-card="true"
      className="mb-4 rounded-lg border border-border bg-inset/70 p-3 text-fg"
    >
      <div className="flex items-center justify-between gap-2 border-b border-border/80 pb-2">
        <span className="text-[11px] font-semibold tracking-wide text-[var(--compare-accent)] uppercase">
          Compare &amp; Gap
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={swapCompare}
            className="inline-flex min-h-7 items-center gap-1 rounded border border-border bg-surface px-2 text-[11px] font-medium text-fg hover:bg-inset"
            title="Swap primary and compared entries"
          >
            <ArrowLeftRight className="size-3" aria-hidden="true" />
            Swap
          </button>
          <button
            type="button"
            onClick={fitComparison}
            className="inline-flex min-h-7 items-center gap-1 rounded border border-border bg-surface px-2 text-[11px] font-medium text-fg hover:bg-inset"
            title="Zoom map to fit both entries"
          >
            <Maximize2 className="size-3" aria-hidden="true" />
            Fit
          </button>
          <button
            type="button"
            onClick={clearCompare}
            aria-label="Clear comparison"
            className="inline-flex size-7 items-center justify-center rounded text-fg-soft hover:bg-surface hover:text-fg"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="mt-2.5 grid grid-cols-2 gap-2">
        <div className="min-w-0 rounded-md border border-accent/60 bg-surface px-2 py-1.5">
          <p className="truncate text-xs font-semibold text-fg">{primary.name}</p>
          <p className="truncate text-[11px] text-fg-muted">
            {formatSpan(primary.startYear, primary.endYear)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => selectRecord(secondary.id, { keepPassage: true })}
          className="min-w-0 rounded-md border border-[var(--compare-accent)]/70 bg-surface px-2 py-1.5 text-left hover:bg-highlight/50"
        >
          <p className="truncate text-xs font-semibold text-fg">{secondary.name}</p>
          <p className="truncate text-[11px] text-fg-muted">
            {formatSpan(secondary.startYear, secondary.endYear)}
          </p>
        </button>
      </div>

      <div className="mt-2.5">
        <p className="font-serif text-base font-semibold leading-snug text-fg">
          {comparison.headline}
        </p>
        {comparison.overlaps && comparison.overlapStart != null && comparison.overlapEnd != null ? (
          <p className="mt-0.5 text-xs text-fg-soft">
            Overlap window: {formatSpan(comparison.overlapStart, comparison.overlapEnd)}
          </p>
        ) : (
          <p className="mt-0.5 text-xs text-fg-soft">
            From {formatYear(comparison.first.endYear ?? comparison.first.startYear)} to{" "}
            {formatYear(comparison.second.startYear)}
          </p>
        )}
        {comparison.outlivedNote ? (
          <p className="mt-0.5 text-xs text-fg-muted">{comparison.outlivedNote}</p>
        ) : null}
        {comparison.startToStartYears > 0 &&
        comparison.startToStartYears !== comparison.overlapYears &&
        comparison.startToStartYears !== comparison.gapYears ? (
          <p className="mt-0.5 text-[11px] text-fg-muted">
            Start-to-start: {comparison.startToStartYears} years
          </p>
        ) : null}
      </div>

      {comparison.kinship ? (
        <div className="mt-3 border-t border-border/70 pt-2">
          <p className="text-[11px] font-semibold tracking-wide text-fg-muted uppercase">
            Family link · {comparison.kinship.degrees}{" "}
            {comparison.kinship.degrees === 1 ? "step" : "steps"}
          </p>
          <p className="mt-0.5 text-xs text-fg-soft">{comparison.kinship.summary}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-1">
            {comparison.kinship.steps.map((step, index) => {
              const isCharted = Boolean(recordById(step.member.id));
              return (
                <span key={step.member.id} className="inline-flex items-center gap-1">
                  {index > 0 ? <span className="text-[10px] text-fg-muted">→</span> : null}
                  <button
                    type="button"
                    onClick={() => selectKin(step.member.id)}
                    className={`rounded px-1.5 py-0.5 text-[11px] ${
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
        <div className="mt-3 border-t border-border/70 pt-2">
          <p className="text-[11px] font-semibold tracking-wide text-fg-muted uppercase">
            Empires in this span
          </p>
          <ul className="mt-1.5 flex flex-wrap gap-1.5">
            {comparison.empires.map((empire) => (
              <li key={empire.id}>
                <button
                  type="button"
                  onClick={() => selectRecord(empire.id, { keepPassage: true })}
                  className="inline-flex items-center gap-1 rounded border border-border bg-surface px-2 py-0.5 text-[11px] text-fg hover:bg-inset"
                >
                  <span
                    className="size-1.5 shrink-0 rounded-full"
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
        <div className="mt-3 border-t border-border/70 pt-2">
          <p className="text-[11px] font-semibold tracking-wide text-fg-muted uppercase">
            {comparison.overlaps ? "Milestones during overlap" : "Milestones in between"}
          </p>
          <ul className="mt-1 space-y-1">
            {comparison.milestones.map((event) => (
              <li key={event.id}>
                <button
                  type="button"
                  onClick={() => selectRecord(event.id, { keepPassage: true })}
                  className="text-left text-xs text-fg hover:text-accent hover:underline"
                >
                  <span className="text-fg-muted">{formatYear(event.startYear)} · </span>
                  {event.name}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
