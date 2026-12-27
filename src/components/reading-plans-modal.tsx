import { useMemo, useState } from "react";
import { BookOpen, Check, ChevronDown, ChevronUp, Link2 } from "lucide-react";
import { ModalShell } from "@/components/ui/modal-shell";
import {
  BIBLE_READING_PLANS,
  READING_PLAN_CATEGORIES,
  readingPlansByCategory,
  type ReadingPlanCategory,
} from "@/data/reading-plans";
import { buildReadingPlanShareUrl, copyShareUrl, getCurrentBaseUrl } from "@/lib/deep-link";
import {
  isDayCompleted,
  nextUnreadDay,
  planCompletionCount,
} from "@/lib/reading-plan-progress";
import { formatRefLabel } from "@/lib/refs";
import { useStream } from "@/lib/store";
import { useRovingGroup } from "@/lib/use-roving-group";
import { formatYear } from "@/lib/years";

export interface ReadingPlansModalProps {
  onClose: () => void;
  onPlanStarted?: () => void;
}

export function ReadingPlansModal({ onClose, onPlanStarted }: ReadingPlansModalProps) {
  const activeReadingPlanId = useStream((state) => state.activeReadingPlanId);
  const readingPlanCompleted = useStream((state) => state.readingPlanCompleted);
  const startReadingPlan = useStream((state) => state.startReadingPlan);

  const [category, setCategory] = useState<ReadingPlanCategory | "all">("all");
  const [expandedPlanId, setExpandedPlanId] = useState<string | null>(activeReadingPlanId);
  const [copiedPlanId, setCopiedPlanId] = useState<string | null>(null);

  const categoryIds = useMemo<readonly (ReadingPlanCategory | "all")[]>(
    () => ["all", ...READING_PLAN_CATEGORIES.map((c) => c.id)],
    [],
  );
  const { getItemProps } = useRovingGroup(categoryIds, category, setCategory);

  const plans = readingPlansByCategory(category);

  const handleStart = (planId: string, day?: number) => {
    startReadingPlan(planId, day);
    onPlanStarted?.();
    onClose();
  };

  const handleCopy = async (planId: string, day?: number) => {
    const url = buildReadingPlanShareUrl(getCurrentBaseUrl(), planId, day);
    const ok = await copyShareUrl(url);
    if (ok) {
      setCopiedPlanId(planId);
      window.setTimeout(() => {
        setCopiedPlanId((cur) => (cur === planId ? null : cur));
      }, 1800);
    }
  };

  return (
    <ModalShell
      size="lg"
      title={
        <span className="inline-flex items-center gap-2">
          <BookOpen className="size-5 shrink-0 text-accent" aria-hidden="true" />
          <span>Thematic Study Plans</span>
        </span>
      }
      subtitle="Guided multi-chapter tracks with timeline links, reflection prompts, and saved progress."
      titleId="reading-plans-modal-title"
      subtitleId="reading-plans-modal-subtitle"
      closeLabel="Close study plans dialog"
      dataAttributes={{ "data-reading-plans-modal": "true" }}
      headerActions={
        <div
          className="flex flex-wrap gap-2"
          role="tablist"
          aria-label="Reading plan categories"
        >
          <button
            type="button"
            role="tab"
            {...getItemProps("all", 0)}
            aria-selected={category === "all"}
            onClick={() => setCategory("all")}
            className={`min-h-11 rounded-full px-3 text-xs font-medium transition-colors desk:min-h-9 ${
              category === "all"
                ? "bg-fg text-fg-inverse"
                : "bg-inset text-fg-soft hover:text-fg"
            }`}
          >
            All ({BIBLE_READING_PLANS.length})
          </button>
          {READING_PLAN_CATEGORIES.map((cat, idx) => {
            const active = category === cat.id;
            const count = readingPlansByCategory(cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                {...getItemProps(cat.id, idx + 1)}
                aria-selected={active}
                onClick={() => setCategory(cat.id)}
                className={`min-h-11 rounded-full px-3 text-xs font-medium transition-colors desk:min-h-9 ${
                  active ? "bg-fg text-fg-inverse" : "bg-inset text-fg-soft hover:text-fg"
                }`}
              >
                {cat.shortLabel} ({count})
              </button>
            );
          })}
        </div>
      }
      onClose={onClose}
    >
      <div className="space-y-3">
        {plans.map((plan) => {
          const doneCount = planCompletionCount(readingPlanCompleted, plan.id);
          const total = plan.entries.length;
          const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;
          const nextDay = nextUnreadDay(readingPlanCompleted, plan.id);
          const isActive = activeReadingPlanId === plan.id;
          const isExpanded = expandedPlanId === plan.id;
          const allDone = doneCount >= total && total > 0;
          const copied = copiedPlanId === plan.id;
          const readingsListId = `plan-readings-${plan.id}`;

          return (
            <article
              key={plan.id}
              data-reading-plan-card={plan.id}
              className={`overflow-hidden rounded-xl border transition-colors ${
                isActive ? "border-accent/60 bg-highlight/25" : "border-border bg-inset/40"
              }`}
            >
              <div className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-serif text-base leading-snug font-semibold text-fg">
                        {plan.title}
                      </h3>
                      {isActive ? (
                        <span className="rounded-full bg-accent-solid px-2 py-1 text-xs leading-none font-semibold tracking-wide text-on-accent uppercase">
                          Active
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-xs leading-5 text-fg-soft">{plan.subtitle}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-surface px-3 py-1 text-xs leading-none font-medium text-fg-soft ring-1 ring-border tabular-nums">
                    {doneCount > 0 ? `${doneCount} / ${total} done` : plan.durationLabel}
                  </span>
                </div>

                {doneCount > 0 ? (
                  <div
                    role="progressbar"
                    aria-label={`${plan.title} progress`}
                    aria-valuenow={doneCount}
                    aria-valuemin={0}
                    aria-valuemax={total}
                    className="mt-3 h-2 w-full overflow-hidden rounded-full bg-border/60"
                  >
                    <div
                      className="h-full rounded-full bg-accent transition-[width] duration-200"
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                ) : null}

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-start-reading-plan={plan.id}
                    onClick={() => handleStart(plan.id, nextDay)}
                    className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-accent-solid px-4 text-xs font-semibold text-on-accent hover:opacity-95 desk:min-h-9"
                  >
                    <BookOpen className="size-4" aria-hidden="true" />
                    <span>
                      {allDone
                        ? "Review Day 1"
                        : doneCount > 0
                          ? `Continue Day ${nextDay}`
                          : "Start Plan"}
                    </span>
                  </button>

                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    aria-controls={isExpanded ? readingsListId : undefined}
                    onClick={() => setExpandedPlanId(isExpanded ? null : plan.id)}
                    className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-fg hover:bg-inset desk:min-h-9"
                  >
                    <span>{isExpanded ? "Hide readings" : `Preview ${total} readings`}</span>
                    {isExpanded ? (
                      <ChevronUp className="size-4" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="size-4" aria-hidden="true" />
                    )}
                  </button>

                  <button
                    type="button"
                    aria-label={
                      copied
                        ? `Link copied for ${plan.title}`
                        : `Copy shareable link to ${plan.title}`
                    }
                    title="Copy shareable link to this plan"
                    onClick={() => void handleCopy(plan.id, nextDay)}
                    className="ml-auto inline-flex min-h-11 items-center gap-1 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-fg-soft hover:bg-inset hover:text-fg desk:min-h-9"
                  >
                    {copied ? (
                      <Check className="size-4 text-accent" aria-hidden="true" />
                    ) : (
                      <Link2 className="size-4" aria-hidden="true" />
                    )}
                    <span aria-live="polite">{copied ? "Copied" : "Share"}</span>
                  </button>
                </div>
              </div>

              {isExpanded ? (
                <ol
                  id={readingsListId}
                  className="divide-y divide-border/70 border-t border-border bg-surface/80"
                >
                  {plan.entries.map((entry) => {
                    const completed = isDayCompleted(readingPlanCompleted, plan.id, entry.day);
                    return (
                      <li key={`${plan.id}-day-${entry.day}`}>
                        <button
                          type="button"
                          onClick={() => handleStart(plan.id, entry.day)}
                          className="flex min-h-12 w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-inset/80"
                        >
                          <span
                            className={`mt-1 inline-flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold tabular-nums ${
                              completed
                                ? "border-accent bg-accent-solid text-on-accent"
                                : "border-border-strong bg-inset text-fg-soft"
                            }`}
                          >
                            {completed ? (
                              <Check className="size-3" aria-hidden="true" />
                            ) : (
                              entry.day
                            )}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-baseline justify-between gap-x-2">
                              <span className="font-serif text-sm leading-snug font-semibold text-fg">
                                {entry.title}
                              </span>
                              <span className="text-xs leading-4 font-medium text-accent tabular-nums">
                                {formatRefLabel(entry.ref)} · {formatYear(entry.year)}
                              </span>
                            </span>
                            <span className="mt-1 block text-xs leading-4 text-fg-muted">
                              {entry.focus}
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              ) : null}
            </article>
          );
        })}
      </div>
    </ModalShell>
  );
}
