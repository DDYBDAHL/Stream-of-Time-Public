import { useEffect, useRef } from "react";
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
import { useRovingGroup } from "@/lib/use-roving-group";

const CATEGORY_LABELS: Record<RecordCategory, string> = {
  people: "People",
  reigns: "Reigns",
  events: "Events",
  books: "Books",
};

const LENS_OPTIONS = ["all", "quran"] as const;
const SCOPE_OPTIONS = ["world", "biblical"] as const;

const QURAN_PARALLEL_COUNT = RECORDS.filter(isQuranParallelRecord).length;
const WORLD_HISTORY_COUNT = RECORDS.filter(isWorldHistoryRecord).length;
const FOLKLORE_COUNT = RECORDS.filter(isFolkloreRecord).length;

export function TimelineFiltersResetButton() {
  const filters = useStream((state) => state.filters);
  const resetFilters = useStream((state) => state.resetFilters);
  const active = hasActiveFilters(filters);

  return (
    <button
      type="button"
      disabled={!active}
      onClick={resetFilters}
      className="inline-flex min-h-11 items-center gap-1 rounded-md border border-border bg-surface px-3 text-xs font-medium text-fg hover:bg-inset active:scale-[0.98] disabled:opacity-40 desk:min-h-9 desk:px-2"
    >
      <RotateCcw className="size-4" aria-hidden="true" />
      Reset
    </button>
  );
}

export function TimelineFiltersBody() {
  const filters = useStream((state) => state.filters);
  const toggleCategory = useStream((state) => state.toggleCategory);
  const toggleBand = useStream((state) => state.toggleBand);
  const soloBand = useStream((state) => state.soloBand);
  const setMapLens = useStream((state) => state.setMapLens);
  const setShowWorldHistory = useStream((state) => state.setShowWorldHistory);
  const setShowFolklore = useStream((state) => state.setShowFolklore);

  const lensGroup = useRovingGroup(LENS_OPTIONS, filters.lens, (next) => setMapLens(next));
  const scopeValue = filters.showWorldHistory ? "world" : "biblical";
  const scopeGroup = useRovingGroup(SCOPE_OPTIONS, scopeValue, (next) =>
    setShowWorldHistory(next === "world"),
  );

  const visibleBandsCount = BANDS.length - filters.hiddenBands.length;

  return (
    <div className="space-y-4">
      <section>
        <h4 className="text-xs font-semibold tracking-wide text-fg-muted uppercase">Lens</h4>
        <div
          role="radiogroup"
          aria-label="Map lens"
          className="mt-2 grid grid-cols-2 gap-1 rounded-lg border border-border bg-inset p-1"
        >
          <button
            type="button"
            role="radio"
            aria-checked={filters.lens === "all"}
            onClick={() => setMapLens("all")}
            {...lensGroup.getItemProps("all", 0)}
            className={`min-h-11 rounded-md px-2 py-2 text-xs leading-tight font-medium transition-colors active:scale-[0.98] desk:min-h-9 ${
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
            {...lensGroup.getItemProps("quran", 1)}
            className={`min-h-11 rounded-md px-2 py-2 text-xs leading-tight font-medium transition-colors active:scale-[0.98] desk:min-h-9 ${
              filters.lens === "quran"
                ? "bg-accent-solid text-on-accent"
                : "text-fg-soft hover:bg-surface/60 hover:text-fg"
            }`}
          >
            Quran parallels ({QURAN_PARALLEL_COUNT})
          </button>
        </div>
        {filters.lens === "quran" ? (
          <p className="mt-2 text-xs leading-snug text-fg-muted">
            Highlights shared Biblical &amp; Quranic figures and promotes them out of clusters.
          </p>
        ) : null}
      </section>

      <section>
        <h4 className="text-xs font-semibold tracking-wide text-fg-muted uppercase">
          History Scope
        </h4>
        <div
          role="radiogroup"
          aria-label="History scope"
          data-history-scope-group="true"
          className="mt-2 grid grid-cols-2 gap-1 rounded-lg border border-border bg-inset p-1"
        >
          <button
            type="button"
            role="radio"
            aria-checked={filters.showWorldHistory}
            onClick={() => setShowWorldHistory(true)}
            {...scopeGroup.getItemProps("world", 0)}
            className={`min-h-11 rounded-md px-2 py-2 text-xs leading-tight font-medium transition-colors active:scale-[0.98] desk:min-h-9 ${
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
            {...scopeGroup.getItemProps("biblical", 1)}
            className={`min-h-11 rounded-md px-2 py-2 text-xs leading-tight font-medium transition-colors active:scale-[0.98] desk:min-h-9 ${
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
          className={`mt-2 flex min-h-11 w-full items-center justify-between rounded-md border border-dashed px-3 text-xs font-medium transition-colors active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 desk:min-h-9 ${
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
          <p className="mt-2 text-xs leading-snug text-fg-muted">
            Hides broader non-biblical world history and folklore to keep focus on the biblical spine.
          </p>
        ) : !filters.showFolklore ? (
          <p className="mt-2 text-xs leading-snug text-fg-muted">
            Hides ancient epics, myths, and folk stories while keeping dated world history visible.
          </p>
        ) : (
          <p className="mt-2 text-xs leading-snug text-fg-muted">
            Dashed italic entries mark literary epics and folklore separately from dated history.
          </p>
        )}
      </section>

      <section>
        <h4 className="text-xs font-semibold tracking-wide text-fg-muted uppercase">
          Show types
        </h4>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {ALL_CATEGORIES.map((category) => {
            const checked = filters.categories[category];
            return (
              <button
                key={category}
                type="button"
                aria-pressed={checked}
                onClick={() => toggleCategory(category)}
                className={`flex min-h-11 items-center justify-between rounded-md border px-3 text-xs font-medium transition-colors active:scale-[0.98] desk:min-h-9 ${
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
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-xs font-semibold tracking-wide text-fg-muted uppercase">
            Swimlanes ({visibleBandsCount}/{BANDS.length})
          </h4>
          {filters.hiddenBands.length > 0 ? (
            <button
              type="button"
              className="min-h-11 px-2 text-xs font-medium text-accent underline active:opacity-75 desk:min-h-9"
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
        <div className="mt-2 grid grid-cols-1 gap-2 medium:grid-cols-2">
          {BANDS.map((band) => {
            const visible = !filters.hiddenBands.includes(band.id);
            const isSoloed = visible && visibleBandsCount === 1;
            return (
              <div
                key={band.id}
                className={`flex min-h-11 items-center rounded-md border transition-colors desk:min-h-9 ${
                  visible
                    ? "border-border bg-inset/60 text-fg"
                    : "border-border bg-surface text-fg-soft"
                }`}
              >
                <button
                  type="button"
                  aria-pressed={visible}
                  disabled={visible && visibleBandsCount <= 1}
                  onClick={() => toggleBand(band.id)}
                  className="flex min-h-11 min-w-0 flex-1 items-center gap-2 px-2 py-1 text-left text-xs active:bg-inset disabled:cursor-not-allowed desk:min-h-9"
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
                  className={`mr-1 min-h-11 shrink-0 rounded px-3 text-xs font-semibold transition-colors active:scale-[0.97] desk:min-h-8 desk:px-2 ${
                    isSoloed
                      ? "bg-fg text-fg-inverse"
                      : "text-fg-soft hover:bg-surface hover:text-fg"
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
  );
}

export function TimelineFiltersPopover({ onClose }: { onClose: () => void }) {
  const popoverRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    popoverRef.current?.focus({ preventScroll: true });

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (popoverRef.current?.contains(target)) return;
      if (target.closest("[data-filters-toggle]")) return;
      onCloseRef.current();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      onCloseRef.current();
    };

    document.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown, true);
      if (previouslyFocused && previouslyFocused.isConnected) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, []);

  return (
    <div
      ref={popoverRef}
      id="timeline-filters-popover"
      role="dialog"
      aria-labelledby="filters-popover-title"
      tabIndex={-1}
      data-timeline-popover="true"
      data-filters-popover="true"
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
      onWheel={(event) => event.stopPropagation()}
      className="absolute right-2 bottom-full left-2 z-40 mb-2 flex max-h-[min(28rem,64dvh)] flex-col overflow-hidden rounded-xl border border-border bg-surface text-fg shadow-[var(--shadow-popover)] desk:right-3 desk:left-auto desk:w-88"
    >
      <div className="flex items-center justify-between gap-2 border-b border-border bg-chrome/60 px-3 py-2">
        <h3 id="filters-popover-title" className="font-serif text-base font-semibold leading-tight">
          Filters &amp; Lenses
        </h3>
        <div className="flex items-center gap-1">
          <TimelineFiltersResetButton />
          <button
            type="button"
            aria-label="Close filters"
            onClick={onClose}
            className="inline-flex size-11 items-center justify-center rounded-md text-fg-soft hover:bg-inset active:bg-subtle/80 hover:text-fg desk:size-9"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain p-3">
        <TimelineFiltersBody />
      </div>
    </div>
  );
}
