import { useMemo, useState } from "react";
import { Check, ChevronDown, ChevronUp, Crosshair, Link2, X } from "lucide-react";
import { RECORDS, type TimelineRecord } from "@/data/timeline";
import { buildYearShareUrl, copyShareUrl, getCurrentBaseUrl } from "@/lib/deep-link";
import { useStream } from "@/lib/store";
import { recordsAtYear, stepSliceYear } from "@/lib/time-slice";
import { formatAnnoMundi, formatSpan, formatYear } from "@/lib/years";

export function TimeSliceInspector() {
  const pinnedYear = useStream((state) => state.pinnedYear);
  const filters = useStream((state) => state.filters);
  const selectedId = useStream((state) => state.selectedId);
  const setPinnedYear = useStream((state) => state.setPinnedYear);
  const selectRecord = useStream((state) => state.selectRecord);
  const [collapsed, setCollapsed] = useState(false);
  const [copied, setCopied] = useState(false);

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
      aria-label="Pinned time slice"
      data-timeline-popover="true"
      data-time-slice-inspector="true"
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
      onWheel={(event) => event.stopPropagation()}
      className="absolute right-2 bottom-2 left-2 z-30 flex flex-col overflow-hidden rounded-xl border border-border bg-surface text-fg shadow-[var(--shadow-popover)] desk:right-3 desk:bottom-3 desk:left-auto desk:w-[22rem]"
    >
      <div className="flex items-center justify-between gap-1.5 border-b border-border bg-chrome/70 px-2.5 py-1.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <Crosshair className="size-3.5 shrink-0 text-accent" aria-hidden="true" />
          <div className="min-w-0">
            <p className="truncate font-serif text-sm font-semibold leading-tight text-fg">
              {formatYear(pinnedYear)}{" "}
              <span className="font-sans text-[11px] font-normal text-fg-muted">
                · {formatAnnoMundi(pinnedYear)}
              </span>
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          {([-10, -1, 1, 10] as const).map((delta) => (
            <button
              key={delta}
              type="button"
              onClick={() => setPinnedYear(stepSliceYear(pinnedYear, delta))}
              className="min-h-7 rounded border border-border bg-surface px-1.5 text-[11px] font-medium text-fg hover:bg-inset"
              aria-label={`Step ${delta > 0 ? `+${delta}` : delta} years`}
            >
              {delta > 0 ? `+${delta}` : delta}
            </button>
          ))}
          <button
            type="button"
            data-slice-share="true"
            onClick={handleShare}
            className="inline-flex size-7 items-center justify-center rounded text-fg-soft hover:bg-inset hover:text-fg"
            aria-label={copied ? "Link copied" : `Copy link to ${formatYear(pinnedYear)}`}
            title={copied ? "Link copied!" : `Copy link to ${formatYear(pinnedYear)}`}
          >
            {copied ? (
              <Check className="size-3.5 text-accent" aria-hidden="true" />
            ) : (
              <Link2 className="size-3.5" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            className="inline-flex size-7 items-center justify-center rounded text-fg-soft hover:bg-inset hover:text-fg"
            aria-label={collapsed ? "Expand time slice" : "Collapse time slice"}
            aria-expanded={!collapsed}
          >
            {collapsed ? (
              <ChevronUp className="size-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="size-3.5" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setPinnedYear(null)}
            className="inline-flex size-7 items-center justify-center rounded text-fg-soft hover:bg-inset hover:text-fg"
            aria-label="Unpin time slice"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {!collapsed ? (
        <div className="max-h-44 touch-pan-y space-y-2.5 overflow-y-auto overscroll-contain p-2.5 desk:max-h-56">
          {totalCount === 0 && snapshot.nearbyEvents.length === 0 ? (
            <p className="text-xs text-fg-muted">No charted entries at this exact year.</p>
          ) : (
            groups.map((group) => (
              <div key={group.label}>
                <p className="text-[10px] font-semibold tracking-wide text-fg-muted uppercase">
                  {group.label}
                </p>
                <ul className="mt-1 flex flex-wrap gap-1.5">
                  {group.items.map((item) => {
                    const isSelected = item.id === selectedId;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => selectRecord(item.id, { keepPassage: true, pan: false })}
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-left text-xs transition-colors ${
                            isSelected
                              ? "border-accent bg-highlight font-semibold text-fg"
                              : "border-border bg-inset/60 text-fg hover:bg-inset"
                          }`}
                          title={`${item.name} (${formatSpan(item.startYear, item.endYear)})`}
                        >
                          <span
                            className="size-1.5 shrink-0 rounded-full"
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
    </section>
  );
}
