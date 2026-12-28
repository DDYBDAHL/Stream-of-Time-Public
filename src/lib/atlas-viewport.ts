import type { TimelineRecord } from "../data/timeline.ts";

export const MIN_ATLAS_ZOOM = 1.6;
export const MAX_ATLAS_ZOOM = 10.5;
export const TILE_SIZE = 256;
export const MIN_ATLAS_LAT = -62;
export const MAX_ATLAS_LAT = 72;

export interface AtlasView {
  lon: number;
  lat: number;
  zoom: number;
}

export type AtlasPresetId = "biblical-world" | "israel-judah" | "mediterranean" | "world";

export interface AtlasPreset {
  id: AtlasPresetId;
  label: string;
  shortLabel: string;
  view: AtlasView;
}

export const ATLAS_PRESETS: readonly AtlasPreset[] = [
  {
    id: "biblical-world",
    label: "Biblical World",
    shortLabel: "Near East",
    view: { lon: 37.0, lat: 32.2, zoom: 4.35 },
  },
  {
    id: "israel-judah",
    label: "Israel & Judah",
    shortLabel: "Levant",
    view: { lon: 35.25, lat: 31.85, zoom: 7.45 },
  },
  {
    id: "mediterranean",
    label: "Paul & Rome",
    shortLabel: "Med.",
    view: { lon: 23.5, lat: 37.2, zoom: 4.25 },
  },
  {
    id: "world",
    label: "Whole World",
    shortLabel: "World",
    view: { lon: 22.0, lat: 26.0, zoom: 1.95 },
  },
];

export const DEFAULT_ATLAS_VIEW: AtlasView = ATLAS_PRESETS[0].view;

export type AtlasEraId =
  | "all"
  | "patriarchs"
  | "exodus-judges"
  | "kingdoms"
  | "exile-persia"
  | "gospels-acts"
  | "later";

export interface AtlasEraOption {
  id: AtlasEraId;
  label: string;
  shortLabel: string;
  minYear: number | null;
  maxYear: number | null;
}

export const ATLAS_ERAS: readonly AtlasEraOption[] = [
  { id: "all", label: "All eras", shortLabel: "All eras", minYear: null, maxYear: null },
  { id: "patriarchs", label: "Patriarchs", shortLabel: "Patriarchs", minYear: -4004, maxYear: -1600 },
  {
    id: "exodus-judges",
    label: "Exodus & Judges",
    shortLabel: "Exodus",
    minYear: -1600,
    maxYear: -1095,
  },
  { id: "kingdoms", label: "Kingdoms", shortLabel: "Kingdoms", minYear: -1095, maxYear: -586 },
  {
    id: "exile-persia",
    label: "Exile & Persia",
    shortLabel: "Exile",
    minYear: -605,
    maxYear: -330,
  },
  {
    id: "gospels-acts",
    label: "Gospels & Acts",
    shortLabel: "Gospels",
    minYear: -63,
    maxYear: 100,
  },
  { id: "later", label: "Later History", shortLabel: "Later", minYear: 100, maxYear: 1900 },
];

export function recordMatchesAtlasEra(record: TimelineRecord, eraId: AtlasEraId): boolean {
  if (eraId === "all") return true;
  const era = ATLAS_ERAS.find((item) => item.id === eraId);
  if (!era || era.minYear == null || era.maxYear == null) return true;
  const start = Math.min(record.startYear, record.endYear ?? record.startYear);
  const end = Math.max(record.startYear, record.endYear ?? record.startYear);
  return start <= era.maxYear && end >= era.minYear;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** Normalized Spherical Web Mercator coordinates in [0, 1] × [0, 1]. */
export function lonLatToWorld(lon: number, lat: number): { wx: number; wy: number } {
  const safeLat = clamp(lat, -85.05112878, 85.05112878);
  const wx = (lon + 180) / 360;
  const rad = (safeLat * Math.PI) / 180;
  const wy = (1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2;
  return { wx, wy };
}

export function worldToLonLat(wx: number, wy: number): { lon: number; lat: number } {
  const lon = wx * 360 - 180;
  const n = Math.PI - 2 * Math.PI * clamp(wy, 0, 1);
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lon, lat };
}

export function worldSizeAtZoom(zoom: number): number {
  return TILE_SIZE * Math.pow(2, zoom);
}

export function clampAtlasView(view: AtlasView): AtlasView {
  let lon = view.lon;
  while (lon > 180) lon -= 360;
  while (lon < -180) lon += 360;
  return {
    lon,
    lat: clamp(view.lat, MIN_ATLAS_LAT, MAX_ATLAS_LAT),
    zoom: clamp(view.zoom, MIN_ATLAS_ZOOM, MAX_ATLAS_ZOOM),
  };
}

export function projectPoint(
  lon: number,
  lat: number,
  view: AtlasView,
  width: number,
  height: number,
): { x: number; y: number } {
  const scale = worldSizeAtZoom(view.zoom);
  const center = lonLatToWorld(view.lon, view.lat);
  const target = lonLatToWorld(lon, lat);
  let dx = target.wx - center.wx;
  if (dx > 0.5) dx -= 1;
  else if (dx < -0.5) dx += 1;
  return {
    x: width / 2 + dx * scale,
    y: height / 2 + (target.wy - center.wy) * scale,
  };
}

export function unprojectPoint(
  x: number,
  y: number,
  view: AtlasView,
  width: number,
  height: number,
): { lon: number; lat: number } {
  const scale = worldSizeAtZoom(view.zoom);
  const center = lonLatToWorld(view.lon, view.lat);
  const wx = center.wx + (x - width / 2) / scale;
  const wy = center.wy + (y - height / 2) / scale;
  const raw = worldToLonLat(wx, wy);
  return {
    lon: ((raw.lon + 540) % 360) - 180,
    lat: clamp(raw.lat, MIN_ATLAS_LAT, MAX_ATLAS_LAT),
  };
}

/** Zooms by `factor` while keeping the geographic coordinate under `(cursorX, cursorY)` fixed. */
export function zoomAtlasAt(
  view: AtlasView,
  cursorX: number,
  cursorY: number,
  factor: number,
  width: number,
  height: number,
): AtlasView {
  const nextZoom = clamp(view.zoom + Math.log2(Math.max(factor, 0.05)), MIN_ATLAS_ZOOM, MAX_ATLAS_ZOOM);
  const anchor = unprojectPoint(cursorX, cursorY, view, width, height);
  const nextScale = worldSizeAtZoom(nextZoom);
  const anchorWorld = lonLatToWorld(anchor.lon, anchor.lat);
  const nextCenterWx = anchorWorld.wx - (cursorX - width / 2) / nextScale;
  const nextCenterWy = anchorWorld.wy - (cursorY - height / 2) / nextScale;
  const nextCenter = worldToLonLat(nextCenterWx, nextCenterWy);
  return clampAtlasView({ lon: nextCenter.lon, lat: nextCenter.lat, zoom: nextZoom });
}

export function panAtlasByPixels(
  view: AtlasView,
  deltaX: number,
  deltaY: number,
): AtlasView {
  const scale = worldSizeAtZoom(view.zoom);
  const center = lonLatToWorld(view.lon, view.lat);
  const next = worldToLonLat(center.wx - deltaX / scale, center.wy - deltaY / scale);
  return clampAtlasView({ lon: next.lon, lat: next.lat, zoom: view.zoom });
}

export function fitBoundsView(
  points: readonly { lon: number; lat: number }[],
  width: number,
  height: number,
  paddingPx = 64,
  maxZoom = 8.2,
): AtlasView {
  if (points.length === 0) return DEFAULT_ATLAS_VIEW;
  if (points.length === 1) {
    return clampAtlasView({
      lon: points[0].lon,
      lat: points[0].lat,
      zoom: Math.min(maxZoom, 6.8),
    });
  }
  const worldPts = points.map((pt) => lonLatToWorld(pt.lon, pt.lat));
  // Handle possible antimeridian wrapping by picking the narrower span.
  let minWx = Infinity;
  let maxWx = -Infinity;
  let minWy = Infinity;
  let maxWy = -Infinity;
  for (const pt of worldPts) {
    if (pt.wx < minWx) minWx = pt.wx;
    if (pt.wx > maxWx) maxWx = pt.wx;
    if (pt.wy < minWy) minWy = pt.wy;
    if (pt.wy > maxWy) maxWy = pt.wy;
  }
  let centerWx = (minWx + maxWx) / 2;
  let spanWx = maxWx - minWx;
  if (spanWx > 0.5) {
    const shifted = worldPts.map((pt) => (pt.wx < 0.5 ? pt.wx + 1 : pt.wx));
    const sMin = Math.min(...shifted);
    const sMax = Math.max(...shifted);
    if (sMax - sMin < spanWx) {
      spanWx = sMax - sMin;
      centerWx = (sMin + sMax) / 2;
      if (centerWx > 1) centerWx -= 1;
    }
  }
  const spanWy = maxWy - minWy;
  const centerWy = (minWy + maxWy) / 2;

  const availW = Math.max(80, width - paddingPx * 2);
  const availH = Math.max(80, height - paddingPx * 2);
  const zoomX = spanWx > 1e-6 ? Math.log2(availW / (TILE_SIZE * spanWx)) : maxZoom;
  const zoomY = spanWy > 1e-6 ? Math.log2(availH / (TILE_SIZE * spanWy)) : maxZoom;
  const zoom = clamp(Math.min(zoomX, zoomY), MIN_ATLAS_ZOOM, maxZoom);
  const center = worldToLonLat(centerWx, centerWy);
  return clampAtlasView({ lon: center.lon, lat: center.lat, zoom });
}

export function haversineKm(
  a: { lat: number; lon: number },
  b: { lat: number; lon: number },
): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const sinDLat = Math.sin(dLat / 2);
  const sinDLon = Math.sin(dLon / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLon * sinDLon;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function formatDistance(km: number): string {
  const miles = km * 0.621371;
  if (km < 1) return "< 1 mi · < 1 km";
  const round = (val: number) => {
    if (val >= 1000) return Math.round(val / 50) * 50;
    if (val >= 100) return Math.round(val / 10) * 10;
    return Math.round(val);
  };
  return `${round(miles).toLocaleString("en-US")} mi · ${round(km).toLocaleString("en-US")} km`;
}

const NICE_SCALE_KM = [10, 20, 25, 50, 100, 150, 200, 300, 500, 750, 1000, 1500, 2000, 3000, 5000];

export function computeScaleBar(
  centerLat: number,
  zoom: number,
  maxWidthPx = 110,
): { widthPx: number; imperialLabel: string; metricLabel: string } {
  const earthCircumferenceKm = 40075.016686;
  const latRad = (clamp(centerLat, -75, 75) * Math.PI) / 180;
  const kmPerPx = (earthCircumferenceKm * Math.cos(latRad)) / worldSizeAtZoom(zoom);
  const maxKm = Math.max(10, kmPerPx * maxWidthPx);

  let chosenKm = NICE_SCALE_KM[0];
  for (const step of NICE_SCALE_KM) {
    if (step <= maxKm) chosenKm = step;
  }
  const widthPx = clamp(chosenKm / kmPerPx, 36, maxWidthPx);
  const miles = Math.round(chosenKm * 0.621371);
  return {
    widthPx: Math.round(widthPx),
    imperialLabel: `${miles.toLocaleString("en-US")} mi`,
    metricLabel: `${chosenKm.toLocaleString("en-US")} km`,
  };
}
