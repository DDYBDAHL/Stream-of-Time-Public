export type AtlasBasemapStyle = "classic" | "topography" | "satellite";

export interface AtlasLayerSettings {
  basemap: AtlasBasemapStyle;
  showEmpires: boolean;
  showRoads: boolean;
  showTerrain: boolean;
  showModernBorders: boolean;
}

export interface AtlasBasemapOption {
  id: AtlasBasemapStyle;
  label: string;
  shortLabel: string;
  description: string;
  requiresNetwork: boolean;
  attribution: string | null;
}

export const ATLAS_LAYERS_STORAGE_KEY = "stream-of-time-atlas-layers-v1";

export const DEFAULT_ATLAS_LAYERS: AtlasLayerSettings = {
  basemap: "classic",
  showEmpires: true,
  showRoads: true,
  showTerrain: true,
  showModernBorders: false,
};

export const ATLAS_BASEMAP_OPTIONS: readonly AtlasBasemapOption[] = [
  {
    id: "classic",
    label: "Classic",
    shortLabel: "Classic",
    description: "Offline parchment & dark cartography with bundled Natural Earth coastlines.",
    requiresNetwork: false,
    attribution: null,
  },
  {
    id: "topography",
    label: "Topography",
    shortLabel: "Topo",
    description: "Online relief shading, elevation contours, and river basins (falls back offline).",
    requiresNetwork: true,
    attribution: "Tiles © Esri",
  },
  {
    id: "satellite",
    label: "Satellite",
    shortLabel: "Sat",
    description: "Online satellite imagery beneath historical overlays (falls back offline).",
    requiresNetwork: true,
    attribution: "Tiles © Esri",
  },
];

export function isAtlasBasemapStyle(value: unknown): value is AtlasBasemapStyle {
  return value === "classic" || value === "topography" || value === "satellite";
}

export function sanitizeAtlasLayers(raw: unknown): AtlasLayerSettings {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ...DEFAULT_ATLAS_LAYERS };
  }
  const obj = raw as Record<string, unknown>;
  return {
    basemap: isAtlasBasemapStyle(obj.basemap) ? obj.basemap : DEFAULT_ATLAS_LAYERS.basemap,
    showEmpires:
      typeof obj.showEmpires === "boolean" ? obj.showEmpires : DEFAULT_ATLAS_LAYERS.showEmpires,
    showRoads: typeof obj.showRoads === "boolean" ? obj.showRoads : DEFAULT_ATLAS_LAYERS.showRoads,
    showTerrain:
      typeof obj.showTerrain === "boolean" ? obj.showTerrain : DEFAULT_ATLAS_LAYERS.showTerrain,
    showModernBorders:
      typeof obj.showModernBorders === "boolean"
        ? obj.showModernBorders
        : DEFAULT_ATLAS_LAYERS.showModernBorders,
  };
}

export function hasCustomAtlasLayers(layers: AtlasLayerSettings): boolean {
  return (
    layers.basemap !== DEFAULT_ATLAS_LAYERS.basemap ||
    layers.showEmpires !== DEFAULT_ATLAS_LAYERS.showEmpires ||
    layers.showRoads !== DEFAULT_ATLAS_LAYERS.showRoads ||
    layers.showTerrain !== DEFAULT_ATLAS_LAYERS.showTerrain ||
    layers.showModernBorders !== DEFAULT_ATLAS_LAYERS.showModernBorders
  );
}

export function readAtlasLayers(): AtlasLayerSettings {
  if (typeof window === "undefined") return { ...DEFAULT_ATLAS_LAYERS };
  try {
    const raw = window.localStorage.getItem(ATLAS_LAYERS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_ATLAS_LAYERS };
    return sanitizeAtlasLayers(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_ATLAS_LAYERS };
  }
}

export function writeAtlasLayers(layers: AtlasLayerSettings): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ATLAS_LAYERS_STORAGE_KEY, JSON.stringify(layers));
  } catch {
    // Ignore storage errors (private mode, quota, disabled storage).
  }
}
