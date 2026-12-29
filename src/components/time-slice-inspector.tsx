import { useEffect, useMemo, useState } from "react";
import { Check, ChevronDown, ChevronUp, Crosshair, Link2, Sparkles, X } from "lucide-react";
import { RECORDS, type TimelineRecord } from "@/data/timeline";
import { buildAskYearPrompt } from "@/lib/ask-prompts";
import { useAskWindow } from "@/lib/ask-window";
import { useAuthStore } from "@/lib/auth-store";
import { buildYearShareUrl, copyShareUrl, getCurrentBaseUrl } from "@/lib/deep-link";
import { useStream } from "@/lib/store";
import { recordsAtYear, stepSliceYear } from "@/lib/time-slice";
import { formatAnnoMundi, formatSpan, formatYear } from "@/lib/years";

export function TimeSliceInspector() {
  const pinnedYear = useStream((state) => state.pinnedYear);
  const filters = useStream((state) => state.filters);
  const selectedId = useStream((state) => state.selectedId);
  const activeJourneyId = useStream((state) => state.activeJourneyId);
  const narrow = useStream((state) => state.narrow);
  const setPinnedYear = useStream((state) => state.setPinnedYear);
  const selectRecord = useStream((state) => state.selectRecord);
  const aiEnabled = useAuthStore((state) =>
    Boolean(state.config.ai?.enabled && state.config.ai.endpoints.length > 0),
  );
  const [collapsed, setCollapsed] = useState(() => Boolean(activeJourneyId && narrow));
  const [copied, setCopied] = useState(false);

  // Auto-collapse during guided journeys on narrow viewports so JourneyBar & TimeSliceInspector never collide.
  useEffect(() => {
    if (narrow && activeJourneyId) {
      setCollapsed(true);
    }
  }, [narrow, activeJourneyId, pinnedYear]);

  const snapshot = useMemo(
    () => (pinnedYear != null ? recordsAtYear(pinnedYear, RECORDS, filters) : null),
    [pinnedYear, filters],
  );

  if (pinnedYear == null || !snapshot) return null;

  const handleShare = async () => {
    const ok = await copyShareUrl(buildYearShareUrl(getCurrentBaseUrl(), pinnedYear));
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const totalCount =
    snapshot.reigns.length +
    snapshot.people.length +
    snapshot.events.length +
    snapshot.books.length +
    snapshot.nations.length;

  const groups: { label: string; items: TimelineRecord[] }[] = [
    { label: "Rulers & judges", items: snapshot.reigns },
    { label: "People alive", items: snapshot.people },
    { label: "Events", items: snapshot.events },
    ...(snapshot.events.length === 0 && snapshot.nearbyEvents.length > 0
      ? [{ label: "Nearby events (±3 yrs)", items: snapshot.nearbyEvents }]
      : []),
    { label: "Books", items: snapshot.books },
    { label: "Empires", items: snapshot.nations },
  ].filter((group) => group.items.length > 0);

  return (
    <section
      aria-labelledby="time-slice-title"
      data-timeline-popover="true"
      data-time-slice-inspector="true"
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
      onWheel={(event) => event.stopPropagation()}
      className="absolute right-2 bottom-2 left-2 z-30 flex max-h-[calc(100%-64px)] flex-col overflow-hidden rounded-xl border border-border bg-surface text-fg shadow-[var(--shadow-popover)] medium:right-3 medium:bottom-3 medium:left-auto medium:w-88"
    >
      <div className={`bg-chrome/70 px-3 py-2 ${collapsed ? "" : "space-y-2 border-b border-border"}`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Crosshair className="size-4 shrink-0 text-accent" aria-hidden="true" />
            <div className="min-w-0">
              <h3
                id="time-slice-title"
                className="truncate font-serif text-sm font-semibold leading-tight text-fg"
              >
                {formatYear(pinnedYear)}
              </h3>
              <p className="truncate text-xs text-fg-muted tabular-nums">
                {formatAnnoMundi(pinnedYear)}
                {collapsed ? ` · ${totalCount} ${totalCount === 1 ? "entry" : "entries"}` : ""}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {!collapsed ? (
              <button
                type="button"
                data-slice-share="true"
                onClick={handleShare}
                className="inline-flex size-11 items-center justify-center rounded text-fg-soft hover:bg-inset active:bg-subtle/80 hover:text-fg desk:size-9"
                aria-label={copied ? "Link copied" : `Copy link to ${formatYear(pinnedYear)}`}
                title={copied ? "Link copied!" : `Copy link to ${formatYear(pinnedYear)}`}
              >
                {copied ? (
                  <Check className="size-4 text-accent" aria-hidden="true" />
                ) : (
                  <Link2 className="size-4" aria-hidden="true" />
                )}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setCollapsed((prev) => !prev)}
              className="inline-flex size-11 items-center justify-center rounded text-fg-soft hover:bg-inset active:bg-subtle/80 hover:text-fg desk:size-9"
              aria-label={collapsed ? "Expand time slice" : "Collapse time slice"}
              aria-expanded={!collapsed}
            >
              {collapsed ? (
                <ChevronUp className="size-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="size-4" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setPinnedYear(null)}
              className="inline-flex size-11 items-center justify-center rounded text-fg-soft hover:bg-inset active:bg-subtle/80 hover:text-fg desk:size-9"
              aria-label="Unpin time slice"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>
        {!collapsed ? (
          <div className="grid grid-cols-4 gap-2">
            {([-10, -1, 1, 10] as const).map((delta) => (
              <button
                key={delta}
                type="button"
                onClick={() => setPinnedYear(stepSliceYear(pinnedYear, delta))}
                className="min-h-11 rounded border border-border bg-surface px-2 text-xs font-medium text-fg hover:bg-inset active:scale-[0.97] desk:min-h-9"
                aria-label={`Step ${delta > 0 ? `+${delta}` : delta} years`}
              >
                {delta > 0 ? `+${delta}` : delta}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <span className="sr-only" aria-live="polite">
        {copied
          ? "Time slice link copied."
          : `${formatYear(pinnedYear)}, ${totalCount} charted ${totalCount === 1 ? "entry" : "entries"}`}
      </span>

      {!collapsed ? (
        <div className="max-h-[34dvh] touch-pan-y space-y-3 overflow-y-auto overscroll-contain p-3 desk:max-h-56">
          {totalCount === 0 && snapshot.nearbyEvents.length === 0 ? (
            <p className="text-xs text-fg-muted">No charted entries at this exact year.</p>
          ) : (
            groups.map((group) => (
              <div key={group.label}>
                <h4 className="text-xs font-semibold tracking-wide text-fg-muted uppercase">
                  {group.label}
                </h4>
                <ul className="mt-1 flex flex-wrap gap-2">
                  {group.items.map((item) => {
                    const isSelected = item.id === selectedId;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => selectRecord(item.id, { keepPassage: true, pan: false })}
                          className={`inline-flex min-h-11 items-center gap-2 rounded-md border px-3 py-1 text-left text-xs transition-colors active:scale-[0.98] desk:min-h-9 desk:px-2 ${
                            isSelected
                              ? "border-accent bg-highlight font-semibold text-fg"
                              : "border-border bg-inset/60 text-fg hover:bg-inset"
                          }`}
                          title={`${item.name} (${formatSpan(item.startYear, item.endYear)})`}
                        >
                          <span
                            className="size-2 shrink-0 rounded-full"
                            style={{ backgroundColor: `var(--band-${item.band}-accent)` }}
                            aria-hidden="true"
                          />
                          <span>{item.name}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))
          )}
        </div>
      ) : null}
      {!collapsed ? (
        <div className="shrink-0 border-t border-border/70 bg-chrome/45 p-2">
          <button
            type="button"
            data-slice-ask="true"
            onClick={() => {
              const topNames = groups.flatMap((group) => group.items.map((item) => item.name)).slice(0, 3);
              useAskWindow.getState().requestAskPrompt(buildAskYearPrompt(pinnedYear, topNames));
            }}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-accent/35 bg-accent/10 px-3 text-xs font-semibold text-accent transition-colors hover:bg-accent/15 active:bg-accent/20 desk:min-h-9"
          >
            <Sparkles className="size-4 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {aiEnabled ? "Ask AI" : "Ask"} about {formatYear(pinnedYear)}
            </span>
          </button>
        </div>
      ) : null}
    </section>
  );
}
