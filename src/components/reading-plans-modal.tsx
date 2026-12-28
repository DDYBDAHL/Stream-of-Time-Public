import { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, Check, ChevronDown, ChevronRight, ChevronUp, Link2, X } from "lucide-react";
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

export interface ReadingPlanCategoryTabsProps {
  category: ReadingPlanCategory | "all";
  onSelect: (category: ReadingPlanCategory | "all") => void;
  getItemProps: ReturnType<typeof useRovingGroup<ReadingPlanCategory | "all">>["getItemProps"];
}

export function ReadingPlanCategoryTabs({
  category,
  onSelect,
  getItemProps,
}: ReadingPlanCategoryTabsProps) {
  return (
    <div
      className="flex w-full flex-nowrap gap-2 overflow-x-auto pb-1 [scrollbar-width:none] medium:flex-wrap medium:overflow-visible medium:pb-0"
      role="tablist"
      aria-label="Reading plan categories"
    >
      <button
        type="button"
        role="tab"
        {...getItemProps("all", 0)}
        aria-selected={category === "all"}
        onClick={() => onSelect("all")}
        className={`min-h-11 shrink-0 whitespace-nowrap rounded-full px-3 text-xs font-medium transition-colors active:opacity-90 desk:min-h-9 ${
          category === "all"
            ? "bg-fg text-fg-inverse"
            : "bg-inset text-fg-soft hover:text-fg active:bg-surface"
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
            onClick={() => onSelect(cat.id)}
            className={`min-h-11 shrink-0 whitespace-nowrap rounded-full px-3 text-xs font-medium transition-colors active:opacity-90 desk:min-h-9 ${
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
  );
}

export interface ReadingPlanCardsProps {
  category: ReadingPlanCategory | "all";
  onPlanStarted?: () => void;
}

export function ReadingPlanCards({ category, onPlanStarted }: ReadingPlanCardsProps) {
  const activeReadingPlanId = useStream((state) => state.activeReadingPlanId);
  const readingPlanCompleted = useStream((state) => state.readingPlanCompleted);
  const startReadingPlan = useStream((state) => state.startReadingPlan);
  const exitReadingPlan = useStream((state) => state.exitReadingPlan);

  const [expandedPlanId, setExpandedPlanId] = useState<string | null>(activeReadingPlanId);
  const [copiedPlanId, setCopiedPlanId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current != null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const plans = readingPlansByCategory(category);

  const handleStart = (planId: string, day?: number) => {
    startReadingPlan(planId, day);
    onPlanStarted?.();
  };

  const handleCopy = async (planId: string, planTitle: string, day?: number) => {
    if (copyTimerRef.current != null) window.clearTimeout(copyTimerRef.current);
    const url = buildReadingPlanShareUrl(getCurrentBaseUrl(), planId, day);
    const ok = await copyShareUrl(url);
    if (ok) {
      setCopiedPlanId(planId);
      setAnnouncement(`Link copied for ${planTitle}`);
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedPlanId((cur) => (cur === planId ? null : cur));
        copyTimerRef.current = null;
      }, 1800);
    } else {
      setAnnouncement(`Could not copy link for ${planTitle}`);
    }
  };

  return (
    <div className="space-y-3">
      <span className="sr-only" aria-live="polite">
        {announcement}
      </span>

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
              <div className="flex items-start justify-between gap-2">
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
                    <span className="shrink-0 rounded-full bg-surface px-2 py-1 text-xs leading-none font-medium text-fg-soft ring-1 ring-border tabular-nums">
                      {doneCount > 0 ? `${doneCount} / ${total} done` : plan.durationLabel}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-5 text-fg-soft">{plan.subtitle}</p>
                </div>

                <button
                  type="button"
                  aria-label={
                    copied
                      ? `Link copied for ${plan.title}`
                      : `Copy shareable link to ${plan.title}`
                  }
                  title={copied ? "Link copied" : "Copy shareable link to this plan"}
                  onClick={() => void handleCopy(plan.id, plan.title, nextDay)}
                  className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-fg-soft hover:bg-inset hover:text-fg active:bg-inset desk:size-9"
                >
                  {copied ? (
                    <Check className="size-4 text-accent" aria-hidden="true" />
                  ) : (
                    <Link2 className="size-4" aria-hidden="true" />
                  )}
                </button>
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

              <div className="mt-3 grid grid-cols-2 gap-2 medium:flex medium:flex-wrap medium:items-center">
                <button
                  type="button"
                  data-start-reading-plan={plan.id}
                  onClick={() => handleStart(plan.id, nextDay)}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-accent-solid px-3 text-xs font-semibold text-on-accent hover:opacity-95 active:opacity-90 medium:px-4 desk:min-h-9"
                >
                  <BookOpen className="size-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">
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
                  className="inline-flex min-h-11 items-center justify-center gap-1 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-fg hover:bg-inset active:bg-inset desk:min-h-9"
                >
                  <span className="truncate">
                    {isExpanded ? "Hide readings" : `Preview ${total}`}
                  </span>
                  {isExpanded ? (
                    <ChevronUp className="size-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="size-4 shrink-0" aria-hidden="true" />
                  )}
                </button>

                {isActive ? (
                  <button
                    type="button"
                    onClick={() => {
                      exitReadingPlan();
                      setAnnouncement(`Exited ${plan.title}`);
                    }}
                    className="col-span-2 inline-flex min-h-11 items-center justify-center gap-1 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-fg-soft hover:bg-inset hover:text-fg active:bg-inset medium:col-span-1 medium:ml-auto desk:min-h-9"
                  >
                    <X className="size-4 shrink-0" aria-hidden="true" />
                    <span>Exit plan</span>
                  </button>
                ) : null}
              </div>
            </div>

            {isExpanded ? (
              <ol
                id={readingsListId}
                className="divide-y divide-border/70 border-t border-border bg-surface/80"
              >
                {plan.entries.map((entry) => {
                  const completed = isDayCompleted(readingPlanCompleted, plan.id, entry.day);
                  const isNext = !allDone && !completed && entry.day === nextDay;
                  return (
                    <li key={`${plan.id}-day-${entry.day}`}>
                      <button
                        type="button"
                        onClick={() => handleStart(plan.id, entry.day)}
                        className={`flex min-h-12 w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-inset/80 active:bg-inset ${
                          isNext ? "bg-highlight/30" : ""
                        }`}
                      >
                        <span
                          className={`mt-1 inline-flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold tabular-nums ${
                            completed
                              ? "border-accent bg-accent-solid text-on-accent"
                              : isNext
                                ? "border-accent bg-accent/15 text-accent"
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
                        <ChevronRight
                          className={`size-4 shrink-0 self-center ${
                            isNext ? "text-accent" : "text-fg-muted"
                          }`}
                          aria-hidden="true"
                        />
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
  );
}

export interface ReadingPlansModalProps {
  onClose: () => void;
  onPlanStarted?: () => void;
}

export function ReadingPlansModal({ onClose, onPlanStarted }: ReadingPlansModalProps) {
  const [category, setCategory] = useState<ReadingPlanCategory | "all">("all");

  const categoryIds = useMemo<readonly (ReadingPlanCategory | "all")[]>(
    () => ["all", ...READING_PLAN_CATEGORIES.map((c) => c.id)],
    [],
  );
  const { getItemProps } = useRovingGroup(categoryIds, category, setCategory);

  return (
    <ModalShell
      size="lg"
      title={
        <span className="inline-flex items-center gap-2">
          <BookOpen className="size-5 shrink-0 text-accent" aria-hidden="true" />
          <span>Thematic Study Plans</span>
        </span>
      }
      subtitle="Guided tracks with timeline links and saved progress."
      titleId="reading-plans-modal-title"
      subtitleId="reading-plans-modal-subtitle"
      closeLabel="Close study plans dialog"
      dataAttributes={{ "data-reading-plans-modal": "true" }}
      headerActions={
        <ReadingPlanCategoryTabs
          category={category}
          onSelect={setCategory}
          getItemProps={getItemProps}
        />
      }
      onClose={onClose}
    >
      <ReadingPlanCards
        category={category}
        onPlanStarted={() => {
          onPlanStarted?.();
          onClose();
        }}
      />
    </ModalShell>
  );
}
