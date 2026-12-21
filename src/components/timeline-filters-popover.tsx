import { RotateCcw, X } from "lucide-react";
import { BANDS } from "@/data/bands";
import { RECORDS } from "@/data/timeline";
import { useStream } from "@/lib/store";
import {
  ALL_CATEGORIES,
  hasActiveFilters,
  isFolkloreRecord,
  isQuranParallelRecord,
  isWorldHistoryRecord,
  type RecordCategory,
} from "@/lib/timeline-filters";

const CATEGORY_LABELS: Record<RecordCategory, string> = {
  people: "People",
  reigns: "Reigns",
  events: "Events",
  books: "Books",
};

const QURAN_PARALLEL_COUNT = RECORDS.filter(isQuranParallelRecord).length;
const WORLD_HISTORY_COUNT = RECORDS.filter(isWorldHistoryRecord).length;
const FOLKLORE_COUNT = RECORDS.filter(isFolkloreRecord).length;

export function TimelineFiltersPopover({ onClose }: { onClose: () => void }) {
  const filters = useStream((state) => state.filters);
  const toggleCategory = useStream((state) => state.toggleCategory);
  const toggleBand = useStream((state) => state.toggleBand);
  const soloBand = useStream((state) => state.soloBand);
  const setMapLens = useStream((state) => state.setMapLens);
  const setShowWorldHistory = useStream((state) => state.setShowWorldHistory);
  const setShowFolklore = useStream((state) => state.setShowFolklore);
  const resetFilters = useStream((state) => state.resetFilters);

  const visibleBandsCount = BANDS.length - filters.hiddenBands.length;
  const active = hasActiveFilters(filters);

  return (
    <div
      role="dialog"
      aria-label="Map filters and lenses"
      data-timeline-popover="true"
      data-filters-popover="true"
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
      onWheel={(event) => event.stopPropagation()}
      className="absolute right-2 bottom-full left-2 z-40 mb-2 flex max-h-[min(26rem,62dvh)] flex-col overflow-hidden rounded-xl border border-border bg-surface text-fg shadow-[var(--shadow-popover)] desk:right-3 desk:left-auto desk:w-80"
    >
      <div className="flex items-center justify-between gap-2 border-b border-border bg-chrome/60 px-3 py-2">
        <h3 className="font-serif text-base font-semibold leading-tight">Filters &amp; Lenses</h3>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={!active}
            onClick={resetFilters}
            className="inline-flex min-h-8 items-center gap-1 rounded-md border border-border bg-surface px-2 text-xs font-medium text-fg hover:bg-inset disabled:opacity-40"
          >
            <RotateCcw className="size-3" aria-hidden="true" />
            Reset
          </button>
          <button
            type="button"
            aria-label="Close filters"
            onClick={onClose}
            className="inline-flex size-8 items-center justify-center rounded-md text-fg-soft hover:bg-inset hover:text-fg"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 touch-pan-y space-y-3.5 overflow-y-auto overscroll-contain p-3">
        <section>
          <p className="text-[11px] font-semibold tracking-wide text-fg-muted uppercase">Lens</p>
          <div
            role="radiogroup"
            aria-label="Map lens"
            className="mt-1.5 grid grid-cols-2 gap-1 rounded-lg border border-border bg-inset p-1"
          >
            <button
              type="button"
              role="radio"
              aria-checked={filters.lens === "all"}
              onClick={() => setMapLens("all")}
              className={`min-h-9 rounded-md px-2 text-xs font-medium transition-colors ${
                filters.lens === "all"
                  ? "bg-fg text-fg-inverse"
                  : "text-fg-soft hover:bg-surface/60 hover:text-fg"
              }`}
            >
              All entries
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={filters.lens === "quran"}
              onClick={() => setMapLens("quran")}
              className={`min-h-9 rounded-md px-2 text-xs font-medium transition-colors ${
                filters.lens === "quran"
                  ? "bg-accent-solid text-on-accent"
                  : "text-fg-soft hover:bg-surface/60 hover:text-fg"
              }`}
            >
              Quran parallels ({QURAN_PARALLEL_COUNT})
            </button>
          </div>
          {filters.lens === "quran" ? (
            <p className="mt-1.5 text-[11px] leading-snug text-fg-muted">
              Highlights shared Biblical &amp; Quranic figures and promotes them out of clusters.
            </p>
          ) : null}
        </section>

        <section>
          <p className="text-[11px] font-semibold tracking-wide text-fg-muted uppercase">
            History Scope
          </p>
          <div
            role="radiogroup"
            aria-label="History scope"
            data-history-scope-group="true"
            className="mt-1.5 grid grid-cols-2 gap-1 rounded-lg border border-border bg-inset p-1"
          >
            <button
              type="button"
              role="radio"
              aria-checked={filters.showWorldHistory}
              onClick={() => setShowWorldHistory(true)}
              className={`min-h-9 rounded-md px-2 text-xs font-medium transition-colors ${
                filters.showWorldHistory
                  ? "bg-fg text-fg-inverse"
                  : "text-fg-soft hover:bg-surface/60 hover:text-fg"
              }`}
            >
              Biblical + World ({WORLD_HISTORY_COUNT})
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={!filters.showWorldHistory}
              onClick={() => setShowWorldHistory(false)}
              className={`min-h-9 rounded-md px-2 text-xs font-medium transition-colors ${
                !filters.showWorldHistory
                  ? "bg-accent-solid text-on-accent"
                  : "text-fg-soft hover:bg-surface/60 hover:text-fg"
              }`}
            >
              Biblical only
            </button>
          </div>
          <button
            type="button"
            data-folklore-toggle="true"
            disabled={!filters.showWorldHistory}
            aria-pressed={filters.showWorldHistory && filters.showFolklore}
            onClick={() => setShowFolklore(!filters.showFolklore)}
            className={`mt-2 flex min-h-9 w-full items-center justify-between rounded-md border border-dashed px-2.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
              filters.showWorldHistory && filters.showFolklore
                ? "border-accent/60 bg-highlight text-fg"
                : "border-border bg-inset/60 text-fg-muted hover:bg-inset hover:text-fg"
            }`}
          >
            <span>Myths, Epics &amp; Folklore ({FOLKLORE_COUNT})</span>
            <span
              className={`size-2 rounded-full ${
                filters.showWorldHistory && filters.showFolklore ? "bg-accent" : "bg-border-strong"
              }`}
              aria-hidden="true"
            />
          </button>
          {!filters.showWorldHistory ? (
            <p className="mt-1.5 text-[11px] leading-snug text-fg-muted">
              Hides broader non-biblical world history and folklore to keep focus on the biblical spine.
            </p>
          ) : !filters.showFolklore ? (
            <p className="mt-1.5 text-[11px] leading-snug text-fg-muted">
              Hides ancient epics, myths, and folk stories while keeping dated world history visible.
            </p>
          ) : (
            <p className="mt-1.5 text-[11px] leading-snug text-fg-muted">
              Dashed italic entries mark literary epics and folklore separately from dated history.
            </p>
          )}
        </section>

        <section>
          <p className="text-[11px] font-semibold tracking-wide text-fg-muted uppercase">
            Show types
          </p>
          <div className="mt-1.5 grid grid-cols-2 gap-1.5">
            {ALL_CATEGORIES.map((category) => {
              const checked = filters.categories[category];
              return (
                <button
                  key={category}
                  type="button"
                  aria-pressed={checked}
                  onClick={() => toggleCategory(category)}
                  className={`flex min-h-9 items-center justify-between rounded-md border px-2.5 text-xs font-medium transition-colors ${
                    checked
                      ? "border-accent/60 bg-highlight text-fg"
                      : "border-border bg-inset/60 text-fg-muted hover:bg-inset hover:text-fg"
                  }`}
                >
                  <span>{CATEGORY_LABELS[category]}</span>
                  <span
                    className={`size-2 rounded-full ${checked ? "bg-accent" : "bg-border-strong"}`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>
        </section>

        <section>
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold tracking-wide text-fg-muted uppercase">
              Swimlanes ({visibleBandsCount}/{BANDS.length})
            </p>
            {filters.hiddenBands.length > 0 ? (
              <button
                type="button"
                className="text-[11px] font-medium text-accent underline"
                onClick={() => {
                  const visible = BANDS.find((b) => !filters.hiddenBands.includes(b.id));
                  if (visible && visibleBandsCount === 1) {
                    soloBand(visible.id);
                  } else {
                    for (const bandId of filters.hiddenBands) {
                      toggleBand(bandId);
                    }
                  }
                }}
              >
                Show all bands
              </button>
            ) : null}
          </div>
          <div className="mt-1.5 grid grid-cols-2 gap-1.5">
            {BANDS.map((band) => {
              const visible = !filters.hiddenBands.includes(band.id);
              const isSoloed = visible && visibleBandsCount === 1;
              return (
                <div
                  key={band.id}
                  className={`flex min-h-9 items-center rounded-md border transition-colors ${
                    visible
                      ? "border-border bg-inset/60 text-fg"
                      : "border-border/60 bg-surface text-fg-muted opacity-65"
                  }`}
                >
                  <button
                    type="button"
                    aria-pressed={visible}
                    disabled={visible && visibleBandsCount <= 1}
                    onClick={() => toggleBand(band.id)}
                    className="flex min-w-0 flex-1 items-center gap-1.5 px-2 py-1 text-left text-xs disabled:cursor-not-allowed"
                    title={visible ? `Hide ${band.label}` : `Show ${band.label}`}
                  >
                    <span
                      className="size-2 shrink-0 rounded-full"
                      style={{ backgroundColor: `var(--band-${band.id}-accent)` }}
                      aria-hidden="true"
                    />
                    <span className={`truncate ${visible ? "font-medium" : "line-through"}`}>
                      {band.label}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => soloBand(band.id)}
                    className={`mr-1 shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold transition-colors ${
                      isSoloed
                        ? "bg-fg text-fg-inverse"
                        : "text-fg-muted hover:bg-surface hover:text-fg"
                    }`}
                    aria-label={isSoloed ? `Show all bands` : `Solo ${band.label}`}
                  >
                    {isSoloed ? "All" : "Solo"}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
