import { useEffect, useRef, type ReactNode } from "react";
import { Globe, Layers, Mountain, RotateCcw, Route, X } from "lucide-react";
import {
  ATLAS_BASEMAP_OPTIONS,
  hasCustomAtlasLayers,
  type AtlasBasemapStyle,
  type AtlasLayerSettings,
} from "@/lib/atlas-layers";
import { useRovingGroup } from "@/lib/use-roving-group";

export type AtlasTileStatus = "idle" | "loading" | "ready" | "offline";

const BASEMAP_IDS = ATLAS_BASEMAP_OPTIONS.map((option) => option.id);

export interface AtlasLayersBodyProps {
  layers: AtlasLayerSettings;
  tileStatus: AtlasTileStatus;
  activeEmpireCount: number;
  eraLabel: string;
  onChangeBasemap: (basemap: AtlasBasemapStyle) => void;
  onToggleEmpires: () => void;
  onToggleRoads: () => void;
  onToggleTerrain: () => void;
  onToggleModernBorders: () => void;
}

export function AtlasLayersResetButton({
  layers,
  onReset,
}: {
  layers: AtlasLayerSettings;
  onReset: () => void;
}) {
  const custom = hasCustomAtlasLayers(layers);

  return (
    <button
      type="button"
      disabled={!custom}
      onClick={onReset}
      className="inline-flex min-h-11 items-center gap-1 rounded-md border border-border bg-surface px-3 text-xs font-medium text-fg hover:bg-inset active:scale-[0.98] disabled:opacity-40 desk:min-h-9 desk:px-2"
    >
      <RotateCcw className="size-4" aria-hidden="true" />
      Reset
    </button>
  );
}

function LayerToggleRow({
  icon,
  label,
  description,
  checked,
  dataAttr,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  description: string;
  checked: boolean;
  dataAttr: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      {...{ [dataAttr]: "true" }}
      onClick={onClick}
      className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition-colors active:scale-[0.99] desk:min-h-9 ${
        checked
          ? "border-accent bg-highlight/80 text-fg"
          : "border-border bg-surface text-fg-soft hover:bg-inset/70 hover:text-fg"
      }`}
    >
      <span className="flex min-w-0 items-center gap-2">
        <span
          className={`inline-flex size-7 shrink-0 items-center justify-center rounded-md border ${
            checked
              ? "border-accent/40 bg-accent/15 text-accent"
              : "border-border bg-inset text-fg-muted"
          }`}
        >
          {icon}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-xs font-semibold text-fg">{label}</span>
          <span className="block truncate text-[11px] leading-tight text-fg-muted">
            {description}
          </span>
        </span>
      </span>
      <span
        aria-hidden="true"
        className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] leading-4 font-semibold ${
          checked ? "bg-accent-solid text-on-accent" : "bg-inset text-fg-muted"
        }`}
      >
        {checked ? "ON" : "OFF"}
      </span>
    </button>
  );
}

export function AtlasLayersBody({
  layers,
  tileStatus,
  activeEmpireCount,
  eraLabel,
  onChangeBasemap,
  onToggleEmpires,
  onToggleRoads,
  onToggleTerrain,
  onToggleModernBorders,
}: AtlasLayersBodyProps) {
  const basemapGroup = useRovingGroup(BASEMAP_IDS, layers.basemap, onChangeBasemap);
  const activeOption =
    ATLAS_BASEMAP_OPTIONS.find((item) => item.id === layers.basemap) ?? ATLAS_BASEMAP_OPTIONS[0];

  return (
    <div className="space-y-4">
      <section>
        <h4 className="text-xs font-semibold tracking-wide text-fg-muted uppercase">Map Style</h4>
        <div
          role="radiogroup"
          aria-label="Atlas basemap style"
          className="mt-2 grid grid-cols-3 gap-1 rounded-lg border border-border bg-inset p-1"
        >
          {ATLAS_BASEMAP_OPTIONS.map((option, index) => {
            const active = layers.basemap === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={active}
                data-atlas-basemap={option.id}
                {...basemapGroup.getItemProps(option.id, index)}
                onClick={() => onChangeBasemap(option.id)}
                className={`min-h-11 rounded-md px-2 py-2 text-xs leading-tight font-medium transition-colors active:scale-[0.98] desk:min-h-9 ${
                  active
                    ? "bg-fg text-fg-inverse"
                    : "text-fg-soft hover:bg-surface/60 hover:text-fg"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-xs leading-snug text-fg-muted">{activeOption.description}</p>
        {layers.basemap !== "classic" && tileStatus === "offline" ? (
          <p
            role="status"
            data-atlas-tile-status="offline"
            className="mt-2 rounded-md border border-dashed border-accent/60 bg-highlight/60 px-2.5 py-1.5 text-xs leading-snug text-fg"
          >
            Offline or blocked — showing Classic Atlas fallback.
          </p>
        ) : layers.basemap !== "classic" && tileStatus === "loading" ? (
          <p
            role="status"
            data-atlas-tile-status="loading"
            className="mt-2 text-xs leading-snug text-fg-soft"
          >
            Loading map tiles…
          </p>
        ) : null}
      </section>

      <section>
        <h4 className="text-xs font-semibold tracking-wide text-fg-muted uppercase">
          Map Details
        </h4>
        <div className="mt-2 space-y-2">
          <LayerToggleRow
            icon={<Layers className="size-4" aria-hidden="true" />}
            label="Historical Empires"
            description={
              activeEmpireCount > 0
                ? `${activeEmpireCount} shown for ${eraLabel}`
                : "Select an era or pin a year to shade territories"
            }
            checked={layers.showEmpires}
            dataAttr="data-atlas-empires-toggle"
            onClick={onToggleEmpires}
          />
          <LayerToggleRow
            icon={<Route className="size-4" aria-hidden="true" />}
            label="Ancient Trade Roads"
            description="Via Maris, King's Highway, Royal Road & more"
            checked={layers.showRoads}
            dataAttr="data-atlas-roads-toggle"
            onClick={onToggleRoads}
          />
          <LayerToggleRow
            icon={<Mountain className="size-4" aria-hidden="true" />}
            label="Mountains & Deserts"
            description="Peaks, elevation labels, ranges & wilderness"
            checked={layers.showTerrain}
            dataAttr="data-atlas-terrain-toggle"
            onClick={onToggleTerrain}
          />
          <LayerToggleRow
            icon={<Globe className="size-4" aria-hidden="true" />}
            label="Modern Country Borders"
            description="Offline dashed contemporary borders"
            checked={layers.showModernBorders}
            dataAttr="data-atlas-borders-toggle"
            onClick={onToggleModernBorders}
          />
        </div>
      </section>
    </div>
  );
}

export interface AtlasLayersPopoverProps extends AtlasLayersBodyProps {
  onReset: () => void;
  onClose: () => void;
}

export function AtlasLayersPopover({
  onReset,
  onClose,
  ...bodyProps
}: AtlasLayersPopoverProps) {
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
      if (target.closest("[data-atlas-layers-toggle]")) return;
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
      id="atlas-layers-popover"
      role="dialog"
      aria-labelledby="atlas-layers-popover-title"
      tabIndex={-1}
      data-timeline-popover="true"
      data-atlas-layers-popover="true"
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
      onWheel={(event) => event.stopPropagation()}
      className="absolute right-2 bottom-full left-2 z-40 mb-2 flex max-h-[min(30rem,68dvh)] flex-col overflow-hidden rounded-xl border border-border bg-surface text-fg shadow-[var(--shadow-popover)] desk:right-3 desk:left-auto desk:w-88"
    >
      <div className="flex items-center justify-between gap-2 border-b border-border bg-chrome/60 px-3 py-2">
        <h3
          id="atlas-layers-popover-title"
          className="font-serif text-base font-semibold leading-tight"
        >
          Map Style &amp; Layers
        </h3>
        <div className="flex items-center gap-1">
          <AtlasLayersResetButton layers={bodyProps.layers} onReset={onReset} />
          <button
            type="button"
            aria-label="Close map layers"
            onClick={onClose}
            className="inline-flex size-11 items-center justify-center rounded-md text-fg-soft hover:bg-inset active:bg-subtle/80 hover:text-fg desk:size-9"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain p-3">
        <AtlasLayersBody {...bodyProps} />
      </div>
    </div>
  );
}
