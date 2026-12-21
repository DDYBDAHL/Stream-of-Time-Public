import { useEffect, useState } from "react";
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Link2,
  X,
} from "lucide-react";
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

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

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
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-scrim p-0 sm:items-center sm:p-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="reading-plans-modal-title"
        data-reading-plans-modal="true"
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-border bg-surface text-fg shadow-[var(--shadow-popover)] sm:max-w-2xl sm:rounded-2xl"
      >
        <div className="flex shrink-0 justify-center bg-chrome/70 pt-2.5 sm:hidden" aria-hidden="true">
          <span className="h-1 w-10 rounded-full bg-border-strong" />
        </div>

        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-border bg-chrome/70 px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="min-w-0">
            <h2
              id="reading-plans-modal-title"
              className="flex items-center gap-2 font-serif text-xl leading-tight text-fg sm:text-2xl"
            >
              <BookOpen className="size-5 shrink-0 text-accent" aria-hidden="true" />
              <span>Thematic Study Plans</span>
            </h2>
            <p className="mt-0.5 text-xs text-fg-soft sm:text-sm">
              Guided multi-chapter tracks with timeline links, reflection prompts, and saved progress.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close study plans dialog"
            onClick={onClose}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-md text-fg-soft transition-colors hover:bg-inset hover:text-fg"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </header>

        <div className="shrink-0 border-b border-border bg-surface px-4 py-2.5 sm:px-5">
          <div
            className="flex flex-wrap gap-1.5"
            role="tablist"
            aria-label="Reading plan categories"
          >
            <button
              type="button"
              role="tab"
              aria-selected={category === "all"}
              onClick={() => setCategory("all")}
              className={`min-h-8 rounded-full px-3 text-xs font-medium transition-colors ${
                category === "all"
                  ? "bg-fg text-fg-inverse"
                  : "bg-inset text-fg-soft hover:text-fg"
              }`}
            >
              All ({BIBLE_READING_PLANS.length})
            </button>
            {READING_PLAN_CATEGORIES.map((cat) => {
              const active = category === cat.id;
              const count = readingPlansByCategory(cat.id).length;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCategory(cat.id)}
                  className={`min-h-8 rounded-full px-3 text-xs font-medium transition-colors ${
                    active ? "bg-fg text-fg-inverse" : "bg-inset text-fg-soft hover:text-fg"
                  }`}
                >
                  {cat.shortLabel} ({count})
                </button>
              );
            })}
          </div>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:px-5">
          {plans.map((plan) => {
            const doneCount = planCompletionCount(readingPlanCompleted, plan.id);
            const total = plan.entries.length;
            const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;
            const nextDay = nextUnreadDay(readingPlanCompleted, plan.id);
            const isActive = activeReadingPlanId === plan.id;
            const isExpanded = expandedPlanId === plan.id;
            const allDone = doneCount >= total && total > 0;
            const copied = copiedPlanId === plan.id;

            return (
              <article
                key={plan.id}
                data-reading-plan-card={plan.id}
                className={`overflow-hidden rounded-xl border transition-colors ${
                  isActive ? "border-accent/60 bg-highlight/25" : "border-border bg-inset/40"
                }`}
              >
                <div className="p-3.5 sm:p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-serif text-base font-semibold text-fg">
                          {plan.title}
                        </h3>
                        {isActive ? (
                          <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-accent uppercase">
                            Active
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-0.5 text-xs leading-relaxed text-fg-soft">
                        {plan.subtitle}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-medium text-fg-soft ring-1 ring-border tabular-nums">
                      {doneCount > 0 ? `${doneCount} / ${total} done` : plan.durationLabel}
                    </span>
                  </div>

                  {doneCount > 0 ? (
                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-border/60">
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
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-accent-solid px-3.5 text-xs font-semibold text-on-accent hover:opacity-95"
                    >
                      <BookOpen className="size-3.5" aria-hidden="true" />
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
                      onClick={() => setExpandedPlanId(isExpanded ? null : plan.id)}
                      aria-expanded={isExpanded}
                      className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-fg hover:bg-inset"
                    >
                      <span>{isExpanded ? "Hide readings" : `Preview ${total} readings`}</span>
                      {isExpanded ? (
                        <ChevronUp className="size-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="size-3.5" aria-hidden="true" />
                      )}
                    </button>

                    <button
                      type="button"
                      aria-label={`Copy shareable link to ${plan.title}`}
                      title="Copy shareable link to this plan"
                      onClick={() => void handleCopy(plan.id, nextDay)}
                      className="ml-auto inline-flex min-h-9 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-fg-soft hover:bg-inset hover:text-fg"
                    >
                      {copied ? (
                        <Check className="size-3.5 text-accent" aria-hidden="true" />
                      ) : (
                        <Link2 className="size-3.5" aria-hidden="true" />
                      )}
                      <span className="hidden sm:inline">{copied ? "Copied" : "Share"}</span>
                    </button>
                  </div>
                </div>

                {isExpanded ? (
                  <ol className="divide-y divide-border/70 border-t border-border bg-surface/80">
                    {plan.entries.map((entry) => {
                      const completed = isDayCompleted(readingPlanCompleted, plan.id, entry.day);
                      return (
                        <li key={`${plan.id}-day-${entry.day}`}>
                          <button
                            type="button"
                            onClick={() => handleStart(plan.id, entry.day)}
                            className="flex w-full items-start gap-2.5 px-3.5 py-2.5 text-left transition-colors hover:bg-inset/80 sm:px-4"
                          >
                            <span
                              className={`mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-semibold tabular-nums ${
                                completed
                                  ? "border-accent bg-accent text-fg-inverse"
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
                                <span className="font-serif text-sm font-semibold text-fg">
                                  {entry.title}
                                </span>
                                <span className="text-[11px] font-medium text-accent tabular-nums">
                                  {formatRefLabel(entry.ref)} · {formatYear(entry.year)}
                                </span>
                              </span>
                              <span className="mt-0.5 block text-xs text-fg-muted">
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
      </div>
    </div>
  );
}
