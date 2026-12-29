import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  BookMarked,
  BookOpen,
  Check,
  Crosshair,
  GitFork,
  Globe,
  History,
  Layers,
  Link2,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  Route,
  Scale,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import {
  AtlasLayersBody,
  AtlasLayersPopover,
  AtlasLayersResetButton,
  type AtlasTileStatus,
} from "@/components/atlas-layers-popover";
import { DetailPanel } from "@/components/detail-panel";
import { JourneyBar } from "@/components/journey-bar";
import { TimeSliceInspector } from "@/components/time-slice-inspector";
import {
  TimelineFiltersBody,
  TimelineFiltersPopover,
  TimelineFiltersResetButton,
} from "@/components/timeline-filters-popover";
import { ModalShell } from "@/components/ui/modal-shell";
import { atlasEraForYear, empiresForAtlasContext } from "@/data/atlas-empires";
import { ATLAS_LABELS, ATLAS_MOUNTAINS } from "@/data/atlas-geography";
import type { BandId } from "@/data/bands";
import { journeyById } from "@/data/journeys";
import {
  UNLOCATED_RECORD_IDS,
  placeById,
  placeForRecord,
  recordLocation,
  type AtlasPlace,
} from "@/data/places";
import { RECORDS, recordById, type TimelineRecord } from "@/data/timeline";
import { useAskWindow } from "@/lib/ask-window";
import { useAuthStore } from "@/lib/auth-store";
import { loadAtlasBasemap, type AtlasBasemap, type ProjectedRing } from "@/lib/atlas-basemap";
import { buildAtlasMarkers, type AtlasMarker } from "@/lib/atlas-cluster";
import {
  ATLAS_BASEMAP_OPTIONS,
  DEFAULT_ATLAS_LAYERS,
  hasCustomAtlasLayers,
  readAtlasLayers,
  writeAtlasLayers,
  type AtlasBasemapStyle,
  type AtlasLayerSettings,
} from "@/lib/atlas-layers";
import { AtlasTileCache } from "@/lib/atlas-tiles";
import {
  buildGuidedTourData,
  formatTourNodeBadge,
  nextStepIndexForPlaceNode,
} from "@/lib/atlas-journey";
import {
  ATLAS_ERAS,
  ATLAS_PRESETS,
  DEFAULT_ATLAS_VIEW,
  clamp,
  computeScaleBar,
  fitBoundsView,
  formatDistance,
  haversineKm,
  panAtlasByPixels,
  projectPoint,
  recordMatchesAtlasEra,
  unprojectPoint,
  worldSizeAtZoom,
  zoomAtlasAt,
  type AtlasEraId,
  type AtlasPresetId,
  type AtlasView,
} from "@/lib/atlas-viewport";
import { buildPlaceShareUrl, copyShareUrl, getCurrentBaseUrl } from "@/lib/deep-link";
import type { RecentSpot } from "@/lib/recent-spots";
import { useStream } from "@/lib/store";
import { parseStudyKey } from "@/lib/study-data";
import { useStudyStore } from "@/lib/study-store";
import { useTheme } from "@/lib/theme";
import { recordsAtYear } from "@/lib/time-slice";
import { countActiveFilters, isRecordVisible } from "@/lib/timeline-filters";
import {
  CLICK_SUPPRESS_MS,
  hasExceededDragThreshold,
  shouldIgnorePanStart,
  shouldSuppressClick,
  type ClickSuppressState,
} from "@/lib/timeline-gesture";
import { useRovingGroup } from "@/lib/use-roving-group";
import { formatSpan, formatYear, yearsBetween } from "@/lib/years";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
  );
}

const BAND_IDS: readonly BandId[] = [
  "patriarchs",
  "israel",
  "judah",
  "egypt",
  "assyria",
  "babylon",
  "persia",
  "greece",
  "rome",
  "later",
];

interface AtlasPalette {
  isDark: boolean;
  ocean: string;
  oceanDeep: string;
  land: string;
  landStroke: string;
  coastHalo: string;
  river: string;
  graticule: string;
  labelSea: string;
  labelRegion: string;
  route: string;
  arc: string;
  road: string;
  borderModern: string;
  desert: string;
  mountain: string;
  bands: Record<BandId, { tint: string; accent: string }>;
}

const FALLBACK_BANDS: Record<BandId, { tint: string; accent: string }> = {
  patriarchs: { tint: "#1f8a45", accent: "#1f8a45" },
  israel: { tint: "#1a73c7", accent: "#1a73c7" },
  judah: { tint: "#d23b3b", accent: "#d23b3b" },
  egypt: { tint: "#e2a30b", accent: "#e2a30b" },
  assyria: { tint: "#7b45c9", accent: "#7b45c9" },
  babylon: { tint: "#e06a12", accent: "#e06a12" },
  persia: { tint: "#14956a", accent: "#14956a" },
  greece: { tint: "#2f6fe0", accent: "#2f6fe0" },
  rome: { tint: "#c4253c", accent: "#c4253c" },
  later: { tint: "#0e8c8c", accent: "#0e8c8c" },
};

const FALLBACK_PALETTE: AtlasPalette = {
  isDark: false,
  ocean: "#e6dac0",
  oceanDeep: "#d9c9a6",
  land: "#f7f2e4",
  landStroke: "#9c8868",
  coastHalo: "rgba(138, 114, 78, 0.22)",
  river: "rgba(74, 118, 148, 0.62)",
  graticule: "rgba(111, 98, 86, 0.14)",
  labelSea: "rgba(76, 98, 114, 0.72)",
  labelRegion: "rgba(74, 63, 53, 0.42)",
  route: "#7a2e24",
  arc: "rgba(122, 46, 36, 0.55)",
  road: "#8d5a2b",
  borderModern: "rgba(74, 63, 53, 0.42)",
  desert: "rgba(194, 158, 96, 0.22)",
  mountain: "rgba(92, 74, 54, 0.72)",
  bands: FALLBACK_BANDS,
};

function readAtlasPalette(): AtlasPalette {
  if (typeof window === "undefined" || typeof document === "undefined") return FALLBACK_PALETTE;
  const style = window.getComputedStyle(document.documentElement);
  const pick = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
  const dataTheme = document.documentElement.getAttribute("data-theme");
  const isDark = dataTheme === "dark" || dataTheme === "darker";
  const bands = { ...FALLBACK_BANDS };
  for (const band of BAND_IDS) {
    bands[band] = {
      tint: pick(`--band-${band}-tint`, FALLBACK_BANDS[band].tint),
      accent: pick(`--band-${band}-accent`, FALLBACK_BANDS[band].accent),
    };
  }
  return {
    isDark,
    ocean: pick("--atlas-ocean", FALLBACK_PALETTE.ocean),
    oceanDeep: pick("--atlas-ocean-deep", FALLBACK_PALETTE.oceanDeep),
    land: pick("--atlas-land", FALLBACK_PALETTE.land),
    landStroke: pick("--atlas-land-stroke", FALLBACK_PALETTE.landStroke),
    coastHalo: pick("--atlas-coast-halo", FALLBACK_PALETTE.coastHalo),
    river: pick("--atlas-river", FALLBACK_PALETTE.river),
    graticule: pick("--atlas-graticule", FALLBACK_PALETTE.graticule),
    labelSea: pick("--atlas-label-sea", FALLBACK_PALETTE.labelSea),
    labelRegion: pick("--atlas-label-region", FALLBACK_PALETTE.labelRegion),
    route: pick("--atlas-route", FALLBACK_PALETTE.route),
    arc: pick("--atlas-arc", FALLBACK_PALETTE.arc),
    road: pick("--atlas-road", FALLBACK_PALETTE.road),
    borderModern: pick("--atlas-border-modern", FALLBACK_PALETTE.borderModern),
    desert: pick("--atlas-desert", FALLBACK_PALETTE.desert),
    mountain: pick("--atlas-mountain", FALLBACK_PALETTE.mountain),
    bands,
  };
}

function appendRingPath(
  path: CanvasPath,
  ring: ProjectedRing,
  centerWx: number,
  centerWy: number,
  scale: number,
  halfW: number,
  halfH: number,
  shiftX: number,
  closePath: boolean,
) {
  const coords = ring.coords;
  const count = coords.length;
  if (count < 4) return;
  let lastX = NaN;
  let lastY = NaN;
  let started = false;
  for (let i = 0; i < count; i += 2) {
    const sx = halfW + (coords[i] + shiftX - centerWx) * scale;
    const sy = halfH + (coords[i + 1] - centerWy) * scale;
    if (!started) {
      path.moveTo(sx, sy);
      lastX = sx;
      lastY = sy;
      started = true;
    } else if (Math.abs(sx - lastX) > scale * 0.45) {
      path.moveTo(sx, sy);
      lastX = sx;
      lastY = sy;
    } else if (Math.abs(sx - lastX) >= 0.6 || Math.abs(sy - lastY) >= 0.6 || i === count - 2) {
      path.lineTo(sx, sy);
      lastX = sx;
      lastY = sy;
    }
  }
  if (closePath && started) {
    path.closePath();
  }
}

function mercatorY(lat: number): number {
  const safeLat = clamp(lat, -85.05112878, 85.05112878);
  const rad = (safeLat * Math.PI) / 180;
  return (1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2;
}

function labelAlpha(zoom: number, minZoom: number, maxZoom: number): number {
  if (zoom < minZoom || zoom > maxZoom) return 0;
  const fadeIn = clamp((zoom - minZoom) / 0.45, 0, 1);
  const fadeOut = clamp((maxZoom - zoom) / 0.45, 0, 1);
  return Math.min(fadeIn, fadeOut);
}

function drawBasemapCanvas(
  canvas: HTMLCanvasElement,
  basemap: AtlasBasemap | null,
  view: AtlasView,
  width: number,
  height: number,
  palette: AtlasPalette,
  activeEmpireIds: ReadonlySet<string>,
  layers: AtlasLayerSettings,
  tileCache: AtlasTileCache,
  onTileReady: () => void,
): AtlasTileStatus {
  if (width <= 0 || height <= 0) return "idle";
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const targetW = Math.round(width * dpr);
  const targetH = Math.round(height * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return "idle";

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // 1. Ocean fill with subtle cartographic radial vignette (always rendered as base & offline fallback)
  ctx.fillStyle = palette.ocean;
  ctx.fillRect(0, 0, width, height);
  if (palette.ocean !== palette.oceanDeep) {
    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.46,
      Math.min(width, height) * 0.16,
      width * 0.5,
      height * 0.5,
      Math.hypot(width, height) * 0.62,
    );
    grad.addColorStop(0, "rgba(0,0,0,0)");
    grad.addColorStop(1, palette.oceanDeep);
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    ctx.globalAlpha = 1;
  }

  const scale = worldSizeAtZoom(view.zoom);
  const centerWx = (view.lon + 180) / 360;
  const centerWy = mercatorY(view.lat);
  const halfW = width / 2;
  const halfH = height / 2;
  const viewMinWx = centerWx - halfW / scale;
  const viewMaxWx = centerWx + halfW / scale;
  const viewMinWy = centerWy - halfH / scale;
  const viewMaxWy = centerWy + halfH / scale;
  const shifts = [-1, 0, 1];
  const padWx = 8 / scale;

  // Build visible land path once for Classic fill, desert clipping, empire clipping, and crisp shoreline
  let landPath: Path2D | null = null;
  if (basemap) {
    landPath = new Path2D();
    for (const shiftX of shifts) {
      for (const poly of basemap.land) {
        if (poly.maxWy < viewMinWy - padWx || poly.minWy > viewMaxWy + padWx) continue;
        if (poly.maxWx + shiftX < viewMinWx - padWx || poly.minWx + shiftX > viewMaxWx + padWx) {
          continue;
        }
        for (const ring of poly.rings) {
          appendRingPath(landPath, ring, centerWx, centerWy, scale, halfW, halfH, shiftX, true);
        }
      }
    }

    // 1b. Classic vector coast halo + landmass fill (instant base / offline fallback)
    ctx.lineJoin = "round";
    ctx.strokeStyle = palette.coastHalo;
    ctx.lineWidth = clamp(view.zoom * 0.9, 2.5, 6);
    ctx.stroke(landPath);

    ctx.fillStyle = palette.land;
    ctx.fill(landPath, "evenodd");
  }

  // 2. Optional online raster tiles (Topography / Satellite) with seamless offline fallback
  let tileStatus: AtlasTileStatus = "idle";
  let tilesActive = false;
  if (layers.basemap !== "classic") {
    ctx.save();
    if (layers.basemap === "topography" && palette.isDark && "filter" in ctx) {
      ctx.filter = "brightness(0.76) contrast(1.08) saturate(0.84)";
    }
    const tileResult = tileCache.drawTiles(ctx, layers.basemap, view, width, height, onTileReady);
    ctx.restore();

    tilesActive = tileResult.hasAnyLoaded;
    if (tilesActive) {
      if (layers.basemap === "topography" && palette.isDark) {
        ctx.fillStyle = "rgba(10, 14, 20, 0.22)";
        ctx.fillRect(0, 0, width, height);
      } else if (layers.basemap === "satellite") {
        ctx.fillStyle = palette.isDark ? "rgba(8, 12, 18, 0.28)" : "rgba(18, 14, 10, 0.14)";
        ctx.fillRect(0, 0, width, height);
      }
    }

    if (tileResult.hasAllFailed) {
      tileStatus = "offline";
    } else if (tileResult.loadingCount > 0 && !tileResult.hasAnyLoaded) {
      tileStatus = "loading";
    } else if (tileResult.hasAnyLoaded) {
      tileStatus = "ready";
    } else {
      tileStatus = "loading";
    }
  }

  const isSatelliteActive = tilesActive && layers.basemap === "satellite";
  const isTopoActive = tilesActive && layers.basemap === "topography";
  const isTopoLight = isTopoActive && !palette.isDark;
  const labelLightText = isSatelliteActive || (palette.isDark && !isTopoLight);
  const labelHaloColor = isSatelliteActive
    ? "rgba(8, 11, 15, 0.85)"
    : isTopoActive
      ? palette.isDark
        ? "rgba(10, 13, 18, 0.82)"
        : "rgba(250, 246, 236, 0.86)"
      : palette.land;

  // 2b. Soft desert/wilderness washes on Classic Atlas (when Mountains & Deserts layer is enabled)
  if (!tilesActive && basemap && landPath && layers.showTerrain && basemap.terrains.length > 0) {
    ctx.save();
    ctx.clip(landPath, "evenodd");
    ctx.fillStyle = palette.desert;
    for (const item of basemap.terrains) {
      const alpha = labelAlpha(view.zoom, item.terrain.minZoom, item.terrain.maxZoom);
      if (alpha <= 0.02) continue;
      const r = item.ring;
      if (r.maxWy < viewMinWy - padWx || r.minWy > viewMaxWy + padWx) continue;
      const terrainPath = new Path2D();
      let hasPoly = false;
      for (const shiftX of shifts) {
        if (r.maxWx + shiftX < viewMinWx - padWx || r.minWx + shiftX > viewMaxWx + padWx) {
          continue;
        }
        appendRingPath(terrainPath, r, centerWx, centerWy, scale, halfW, halfH, shiftX, true);
        hasPoly = true;
      }
      if (!hasPoly) continue;
      ctx.globalAlpha = alpha;
      ctx.fill(terrainPath);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  // 3. Adaptive lat/lon graticule lines
  const stepDeg = view.zoom >= 7.2 ? 1 : view.zoom >= 5.2 ? 5 : view.zoom >= 3.2 ? 10 : 20;
  const tl = unprojectPoint(0, 0, view, width, height);
  const br = unprojectPoint(width, height, view, width, height);
  const lonStart = Math.floor((tl.lon - 20) / stepDeg) * stepDeg;
  const lonEnd = Math.ceil((tl.lon + (360 * width) / scale + 20) / stepDeg) * stepDeg;
  const latMin = Math.max(-75, Math.floor(br.lat / stepDeg) * stepDeg);
  const latMax = Math.min(78, Math.ceil(tl.lat / stepDeg) * stepDeg);

  ctx.save();
  ctx.strokeStyle = isSatelliteActive ? "rgba(240, 238, 230, 0.22)" : palette.graticule;
  ctx.globalAlpha = tilesActive ? 0.55 : 1;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let lat = latMin; lat <= latMax; lat += stepDeg) {
    const sy = halfH + (mercatorY(lat) - centerWy) * scale;
    if (sy < -1 || sy > height + 1) continue;
    ctx.moveTo(0, Math.round(sy) + 0.5);
    ctx.lineTo(width, Math.round(sy) + 0.5);
  }
  const drawnLons = new Set<number>();
  for (let lonRaw = lonStart; lonRaw <= lonEnd; lonRaw += stepDeg) {
    const lon = ((lonRaw + 540) % 360) - 180;
    if (drawnLons.has(lon)) continue;
    drawnLons.add(lon);
    const { x } = projectPoint(lon, view.lat, view, width, height);
    if (x < -1 || x > width + 1) continue;
    ctx.moveTo(Math.round(x) + 0.5, 0);
    ctx.lineTo(Math.round(x) + 0.5, height);
  }
  ctx.stroke();
  ctx.restore();

  if (basemap && landPath) {
    // 4. Historical empire overlays clipped sharply to Natural Earth coastlines (all styles)
    if (activeEmpireIds.size > 0) {
      ctx.save();
      ctx.clip(landPath, "evenodd");
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      for (const item of basemap.empires) {
        if (!activeEmpireIds.has(item.empire.id)) continue;
        if (item.maxWy < viewMinWy - padWx || item.minWy > viewMaxWy + padWx) continue;
        const empirePath = new Path2D();
        let hasEmpire = false;
        for (const shiftX of shifts) {
          if (item.maxWx + shiftX < viewMinWx - padWx || item.minWx + shiftX > viewMaxWx + padWx) {
            continue;
          }
          for (const ring of item.rings) {
            appendRingPath(empirePath, ring, centerWx, centerWy, scale, halfW, halfH, shiftX, true);
          }
          hasEmpire = true;
        }
        if (!hasEmpire) continue;
        const colors = palette.bands[item.empire.band];
        ctx.globalAlpha = isSatelliteActive ? 0.28 : palette.isDark ? 0.24 : 0.16;
        ctx.fillStyle = colors.tint;
        ctx.fill(empirePath);
        ctx.globalAlpha = isSatelliteActive ? 0.88 : palette.isDark ? 0.72 : 0.58;
        ctx.strokeStyle = colors.accent;
        ctx.lineWidth = clamp(1.2 + view.zoom * 0.1, 1.2, 2.2);
        ctx.setLineDash([6, 4]);
        ctx.stroke(empirePath);
        ctx.setLineDash([]);
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    }

    // 4b. Crisp shoreline ink stroke & inland lakes on Classic Atlas
    if (!tilesActive) {
      ctx.lineJoin = "round";
      ctx.strokeStyle = palette.landStroke;
      ctx.lineWidth = clamp(0.75 + view.zoom * 0.08, 0.85, 1.5);
      ctx.stroke(landPath);

      ctx.beginPath();
      let hasLakes = false;
      for (const lake of basemap.lakes) {
        if (view.zoom < lake.minZoom) continue;
        const r = lake.ring;
        if (r.maxWy < viewMinWy - padWx || r.minWy > viewMaxWy + padWx) continue;
        for (const shiftX of shifts) {
          if (r.maxWx + shiftX < viewMinWx - padWx || r.minWx + shiftX > viewMaxWx + padWx) continue;
          appendRingPath(ctx, r, centerWx, centerWy, scale, halfW, halfH, shiftX, true);
          hasLakes = true;
        }
      }
      if (hasLakes) {
        ctx.fillStyle = palette.ocean;
        ctx.fill();
        ctx.strokeStyle = palette.landStroke;
        ctx.lineWidth = clamp(0.6 + view.zoom * 0.06, 0.7, 1.2);
        ctx.stroke();
      }
    }

    // 5. Historical rivers (softer alpha over raster tiles so natural waterways stay legible)
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = isSatelliteActive ? "rgba(128, 198, 250, 0.85)" : palette.river;
    ctx.globalAlpha = isSatelliteActive ? 0.45 : isTopoActive ? 0.32 : 1;
    for (const tier of ["major", "regional", "levant"] as const) {
      ctx.beginPath();
      let hasRiver = false;
      for (const river of basemap.rivers) {
        if (river.tier !== tier || view.zoom < river.minZoom) continue;
        if (river.maxWy < viewMinWy - padWx || river.minWy > viewMaxWy + padWx) continue;
        for (const shiftX of shifts) {
          if (river.maxWx + shiftX < viewMinWx - padWx || river.minWx + shiftX > viewMaxWx + padWx) {
            continue;
          }
          appendRingPath(
            ctx,
            {
              coords: river.coords,
              minWx: river.minWx,
              maxWx: river.maxWx,
              minWy: river.minWy,
              maxWy: river.maxWy,
            },
            centerWx,
            centerWy,
            scale,
            halfW,
            halfH,
            shiftX,
            false,
          );
          hasRiver = true;
        }
      }
      if (hasRiver) {
        ctx.lineWidth =
          tier === "major"
            ? clamp(0.7 + view.zoom * 0.24, 1.0, 2.5)
            : tier === "regional"
              ? clamp(0.55 + view.zoom * 0.16, 0.8, 1.8)
              : clamp(0.7 + (view.zoom - 5) * 0.15, 0.8, 1.5);
        ctx.stroke();
      }
    }
    ctx.restore();

    // 5b. Optional modern country borders reference overlay (dashed, offline)
    if (layers.showModernBorders && basemap.borders.length > 0) {
      const borderPath = new Path2D();
      let hasBorders = false;
      for (const ring of basemap.borders) {
        if (ring.maxWy < viewMinWy - padWx || ring.minWy > viewMaxWy + padWx) continue;
        for (const shiftX of shifts) {
          if (ring.maxWx + shiftX < viewMinWx - padWx || ring.minWx + shiftX > viewMaxWx + padWx) {
            continue;
          }
          appendRingPath(borderPath, ring, centerWx, centerWy, scale, halfW, halfH, shiftX, false);
          hasBorders = true;
        }
      }
      if (hasBorders) {
        ctx.save();
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        ctx.setLineDash([4, 4]);
        if (isSatelliteActive) {
          ctx.strokeStyle = "rgba(0, 0, 0, 0.55)";
          ctx.lineWidth = 2.6;
          ctx.stroke(borderPath);
          ctx.strokeStyle = "rgba(255, 248, 224, 0.78)";
          ctx.lineWidth = 1.1;
          ctx.stroke(borderPath);
        } else {
          ctx.strokeStyle = isTopoActive && !palette.isDark ? "rgba(62, 54, 46, 0.52)" : palette.borderModern;
          ctx.lineWidth = clamp(0.85 + view.zoom * 0.05, 0.9, 1.35);
          ctx.stroke(borderPath);
        }
        ctx.setLineDash([]);
        ctx.restore();
      }
    }

    // 6. Ancient trade roads with subtle halo + dashed ochre/gold line + italic serif labels
    if (layers.showRoads && basemap.roads.length > 0) {
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      const roadColor = isSatelliteActive
        ? "#f4cf88"
        : isTopoLight
          ? "#7c4b1e"
          : palette.road;
      const roadHalo = isSatelliteActive
        ? "rgba(8, 11, 15, 0.72)"
        : isTopoLight
          ? "rgba(252, 248, 238, 0.8)"
          : palette.land;
      for (const item of basemap.roads) {
        const alpha = labelAlpha(view.zoom, item.road.minZoom, 12);
        if (alpha <= 0.02) continue;
        const r = item.ring;
        if (r.maxWy < viewMinWy - padWx || r.minWy > viewMaxWy + padWx) continue;
        const roadPath = new Path2D();
        let hasRoad = false;
        for (const shiftX of shifts) {
          if (r.maxWx + shiftX < viewMinWx - padWx || r.minWx + shiftX > viewMaxWx + padWx) {
            continue;
          }
          appendRingPath(roadPath, r, centerWx, centerWy, scale, halfW, halfH, shiftX, false);
          hasRoad = true;
        }
        if (!hasRoad) continue;
        const baseWidth = item.road.tier === "major" ? clamp(1.1 + view.zoom * 0.08, 1.15, 1.85) : clamp(0.95 + view.zoom * 0.06, 1.0, 1.5);
        ctx.globalAlpha = alpha * (isSatelliteActive ? 0.65 : 0.72);
        ctx.strokeStyle = roadHalo;
        ctx.lineWidth = baseWidth + 1.8;
        ctx.setLineDash([]);
        ctx.stroke(roadPath);

        ctx.globalAlpha = alpha * (isSatelliteActive ? 0.92 : 0.78);
        ctx.strokeStyle = roadColor;
        ctx.lineWidth = baseWidth;
        ctx.setLineDash(item.road.tier === "major" ? [5, 4] : [3, 3.5]);
        ctx.stroke(roadPath);
      }
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  const fontFamily = '"Source Serif 4", Palatino, "Palatino Linotype", serif';

  // 6b. Ancient trade road labels
  if (layers.showRoads && basemap) {
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    const roadLabelColor = isSatelliteActive
      ? "#f6d796"
      : isTopoLight
        ? "#693e18"
        : palette.road;
    for (const item of basemap.roads) {
      const road = item.road;
      const minLblZoom = road.minZoom + 0.8;
      const alpha = labelAlpha(view.zoom, minLblZoom, 10.6);
      if (alpha <= 0.04) continue;
      const [lon, lat] = road.labelCoord;
      const { x, y } = projectPoint(lon, lat, view, width, height);
      if (x < -80 || x > width + 80 || y < 20 || y > height - 20) continue;
      const size = Math.round(clamp(9.5 + (view.zoom - 4) * 0.4, 9.5, 11.5));
      ctx.save();
      ctx.translate(x, y);
      if (road.labelAngle) ctx.rotate((road.labelAngle * Math.PI) / 180);
      ctx.font = `italic 500 ${size}px ${fontFamily}`;
      ctx.globalAlpha = alpha * 0.88;
      ctx.strokeStyle = labelHaloColor;
      ctx.lineWidth = 3;
      ctx.strokeText(road.name, 0, 0);
      ctx.globalAlpha = alpha * (isSatelliteActive ? 0.96 : 0.86);
      ctx.fillStyle = roadLabelColor;
      ctx.fillText(road.name, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  // 6c. Mountain peak triangles, elevation notes, range ridge motifs & desert labels
  if (layers.showTerrain) {
    const mtnColor = isSatelliteActive
      ? "rgba(242, 236, 224, 0.92)"
      : isTopoLight
        ? "rgba(74, 58, 42, 0.85)"
        : palette.mountain;

    ctx.save();
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    for (const mtn of ATLAS_MOUNTAINS) {
      const alpha = labelAlpha(view.zoom, mtn.minZoom, 11.5);
      if (alpha <= 0.04) continue;
      const { x, y } = projectPoint(mtn.lon, mtn.lat, view, width, height);
      if (x < -80 || x > width + 80 || y < 20 || y > height - 20) continue;

      if (mtn.kind === "peak") {
        // Miniature cartographic peak triangle
        ctx.save();
        ctx.translate(x, y);
        ctx.globalAlpha = alpha * 0.9;
        ctx.beginPath();
        ctx.moveTo(0, -4.5);
        ctx.lineTo(4.2, 2.8);
        ctx.lineTo(-4.2, 2.8);
        ctx.closePath();
        ctx.fillStyle = labelHaloColor;
        ctx.fill();
        ctx.strokeStyle = mtnColor;
        ctx.lineWidth = 1.1;
        ctx.stroke();
        // Shadowed right slope
        ctx.beginPath();
        ctx.moveTo(0, -4.5);
        ctx.lineTo(4.2, 2.8);
        ctx.lineTo(0.2, 2.8);
        ctx.closePath();
        ctx.fillStyle = mtnColor;
        ctx.globalAlpha = alpha * 0.55;
        ctx.fill();

        const showElev = mtn.elevationM != null && view.zoom >= 6.8;
        const labelText = showElev ? `${mtn.name} (${mtn.elevationM!.toLocaleString("en-US")}m)` : mtn.name;
        const size = Math.round(clamp(9.5 + (view.zoom - 5) * 0.35, 9.5, 11.5));
        ctx.font = `italic 500 ${size}px ${fontFamily}`;
        ctx.textAlign = "left";
        ctx.globalAlpha = alpha * 0.88;
        ctx.strokeStyle = labelHaloColor;
        ctx.lineWidth = 3;
        ctx.strokeText(labelText, 7, -0.5);
        ctx.fillStyle = mtnColor;
        ctx.globalAlpha = alpha * 0.95;
        ctx.fillText(labelText, 7, -0.5);
        ctx.restore();
      } else {
        // Three-chevron ridge motif + spaced uppercase range label
        ctx.save();
        ctx.translate(x, y);
        if (mtn.angle) ctx.rotate((mtn.angle * Math.PI) / 180);
        ctx.strokeStyle = mtnColor;
        ctx.lineWidth = 1;
        ctx.globalAlpha = alpha * 0.42;
        ctx.beginPath();
        for (const ox of [-10, 0, 10]) {
          ctx.moveTo(ox - 4.5, -5.5);
          ctx.lineTo(ox, -10.5);
          ctx.lineTo(ox + 4.5, -5.5);
        }
        ctx.stroke();

        const size = Math.round(clamp(9.5 + (view.zoom - 3) * 0.4, 9.5, 12));
        ctx.font = `600 ${size}px ${fontFamily}`;
        ctx.textAlign = "center";
        const spaced = mtn.name.split("").join("\u200A");
        ctx.globalAlpha = alpha * (tilesActive ? 0.78 : 0.62);
        ctx.strokeStyle = labelHaloColor;
        ctx.lineWidth = 3;
        ctx.strokeText(spaced, 0, 2);
        ctx.fillStyle = mtnColor;
        ctx.globalAlpha = alpha * (tilesActive ? 0.86 : 0.65);
        ctx.fillText(spaced, 0, 2);
        ctx.restore();
      }
    }

    // Desert & wilderness labels
    if (basemap) {
      ctx.textAlign = "center";
      for (const item of basemap.terrains) {
        const t = item.terrain;
        const alpha = labelAlpha(view.zoom, t.minZoom, t.maxZoom);
        if (alpha <= 0.04) continue;
        const [lon, lat] = t.labelCoord;
        const { x, y } = projectPoint(lon, lat, view, width, height);
        if (x < -90 || x > width + 90 || y < 20 || y > height - 20) continue;
        const size = Math.round(clamp(10 + (view.zoom - 3) * 0.45, 10, 12.5));
        ctx.save();
        ctx.translate(x, y);
        if (t.labelAngle) ctx.rotate((t.labelAngle * Math.PI) / 180);
        ctx.font = `italic 400 ${size}px ${fontFamily}`;
        ctx.strokeStyle = labelHaloColor;
        ctx.lineWidth = 3;
        ctx.globalAlpha = alpha * (tilesActive ? 0.78 : 0.55);
        ctx.strokeText(t.name, 0, 0);
        ctx.fillStyle = isSatelliteActive
          ? "rgba(246, 224, 178, 0.86)"
          : isTopoLight
            ? "rgba(116, 86, 46, 0.82)"
            : palette.isDark
              ? "rgba(218, 188, 136, 0.58)"
              : "rgba(130, 96, 48, 0.64)";
        ctx.globalAlpha = alpha * (tilesActive ? 0.9 : 0.78);
        ctx.fillText(t.name, 0, 0);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  // 7. Tiered antique serif labels
  const activeEmpireUpperNames =
    basemap && activeEmpireIds.size > 0
      ? basemap.empires
          .filter((item) => activeEmpireIds.has(item.empire.id))
          .map((item) => item.empire.name.toUpperCase())
      : [];
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  const adaptiveSeaLabel = isSatelliteActive
    ? "rgba(214, 232, 250, 0.88)"
    : isTopoLight
      ? "rgba(42, 76, 102, 0.86)"
      : palette.labelSea;
  const adaptiveRegionLabel = isSatelliteActive
    ? "rgba(248, 244, 232, 0.86)"
    : isTopoLight
      ? "rgba(58, 48, 38, 0.78)"
      : palette.labelRegion;
  for (const label of ATLAS_LABELS) {
    if (
      label.kind === "region" &&
      activeEmpireUpperNames.length > 0 &&
      activeEmpireUpperNames.some((empName) => empName.includes(label.text.toUpperCase()))
    ) {
      continue;
    }
    const alpha = labelAlpha(view.zoom, label.minZoom, label.maxZoom);
    if (alpha <= 0.02) continue;
    const { x, y } = projectPoint(label.lon, label.lat, view, width, height);
    if (x < -120 || x > width + 120 || y < -40 || y > height + 40) continue;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    if (label.angle) ctx.rotate((label.angle * Math.PI) / 180);

    if (label.kind === "sea") {
      const size = Math.round(clamp(10 + (view.zoom - 2) * 0.7, 10, 14));
      ctx.font = `italic 400 ${size}px ${fontFamily}`;
      const spaced =
        label.id === "sea-galilee" || label.id === "sea-dead"
          ? label.text
          : label.text.split("").join("\u200A");
      if (tilesActive) {
        ctx.strokeStyle = labelHaloColor;
        ctx.lineWidth = 3;
        ctx.strokeText(spaced, 0, 0);
      }
      ctx.fillStyle = adaptiveSeaLabel;
      ctx.fillText(spaced, 0, 0);
    } else if (label.kind === "region") {
      const size = Math.round(clamp(11 + (view.zoom - 2) * 1.1, 11, 16));
      ctx.font = `600 ${size}px ${fontFamily}`;
      const spaced = label.text.split("").join("\u200A\u200A");
      if (tilesActive) {
        ctx.strokeStyle = labelHaloColor;
        ctx.lineWidth = 3.5;
        ctx.strokeText(spaced, 0, 0);
      }
      ctx.fillStyle = adaptiveRegionLabel;
      ctx.fillText(spaced, 0, 0);
    } else {
      const size = Math.round(clamp(10 + (view.zoom - 4) * 0.55, 10, 13));
      ctx.font = `600 ${size}px ${fontFamily}`;
      const spaced = label.text.split("").join("\u200A");
      if (tilesActive) {
        ctx.strokeStyle = labelHaloColor;
        ctx.lineWidth = 3;
        ctx.strokeText(spaced, 0, 0);
      }
      ctx.fillStyle = adaptiveRegionLabel;
      ctx.fillText(spaced, 0, 0);
    }
    ctx.restore();
  }

  // 7b. Active empire serif territory labels with soft halo
  if (basemap && activeEmpireIds.size > 0) {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    for (const item of basemap.empires) {
      if (!activeEmpireIds.has(item.empire.id)) continue;
      if (view.zoom < (item.empire.minZoom ?? 2.3)) continue;
      const [lon, lat] = item.empire.labelCoord;
      const { x, y } = projectPoint(lon, lat, view, width, height);
      if (x < -80 || x > width + 80 || y < 24 || y > height - 24) continue;
      const isSmallPolity = (item.empire.minZoom ?? 0) >= 4.0;
      const fontSize = Math.round(
        isSmallPolity ? clamp(10 + (view.zoom - 4) * 0.7, 10, 13) : clamp(10 + (view.zoom - 2.5) * 0.9, 10, 14),
      );
      const spaced = item.empire.name.toUpperCase().split("").join("\u200A");
      ctx.save();
      ctx.font = `700 ${fontSize}px ${fontFamily}`;
      ctx.globalAlpha = isSatelliteActive ? 0.85 : palette.isDark ? 0.72 : 0.68;
      ctx.strokeStyle = labelHaloColor;
      ctx.lineWidth = 3.5;
      ctx.strokeText(spaced, x, y);
      ctx.globalAlpha = isSatelliteActive ? 0.98 : palette.isDark ? 0.85 : 0.78;
      ctx.fillStyle = palette.bands[item.empire.band].accent;
      ctx.fillText(spaced, x, y);
      ctx.restore();
    }
  }

  // 8. Subtle edge degree labels for authentic cartographic frame
  ctx.font = `500 10px "Source Sans 3", system-ui, sans-serif`;
  ctx.fillStyle = labelLightText ? "rgba(242, 238, 228, 0.76)" : adaptiveRegionLabel;
  ctx.strokeStyle = labelHaloColor;
  ctx.lineWidth = 2.5;
  ctx.globalAlpha = 0.85;
  ctx.textBaseline = "bottom";
  ctx.textAlign = "center";
  for (const lon of drawnLons) {
    if (stepDeg === 1 && lon % 2 !== 0) continue;
    const { x } = projectPoint(lon, view.lat, view, width, height);
    if (x < 40 || x > width - 40) continue;
    const text = lon === 0 ? "0°" : lon > 0 ? `${Math.round(lon)}°E` : `${Math.round(Math.abs(lon))}°W`;
    if (tilesActive) ctx.strokeText(text, x, height - 4);
    ctx.fillText(text, x, height - 4);
  }
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  for (let lat = latMin; lat <= latMax; lat += stepDeg) {
    if (stepDeg === 1 && lat % 2 !== 0) continue;
    const sy = halfH + (mercatorY(lat) - centerWy) * scale;
    if (sy < 52 || sy > height - 52) continue;
    const text = lat === 0 ? "0°" : lat > 0 ? `${Math.round(lat)}°N` : `${Math.round(Math.abs(lat))}°S`;
    if (tilesActive) ctx.strokeText(text, 6, sy);
    ctx.fillText(text, 6, sy);
  }
  ctx.globalAlpha = 1;

  return tileStatus;
}

function curvedSegmentPath(x1: number, y1: number, x2: number, y2: number, curvature = 0.16): string {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return `M ${x1} ${y1} L ${x2} ${y2}`;
  const nx = -dy / dist;
  const ny = dx / dist;
  const bend = clamp(dist * curvature, -70, 70);
  const cx = (x1 + x2) / 2 + nx * bend;
  const cy = (y1 + y2) / 2 + ny * bend;
  return `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`;
}

function curvedMidpoint(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  curvature = 0.16,
): { x: number; y: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return { x: (x1 + x2) / 2, y: (y1 + y2) / 2 };
  const nx = -dy / dist;
  const ny = dx / dist;
  const bend = clamp(dist * curvature, -70, 70);
  const cx = (x1 + x2) / 2 + nx * bend;
  const cy = (y1 + y2) / 2 + ny * bend;
  return {
    x: 0.25 * x1 + 0.5 * cx + 0.25 * x2,
    y: 0.25 * y1 + 0.5 * cy + 0.25 * y2,
  };
}

function CompassRose() {
  return (
    <svg
      width="42"
      height="42"
      viewBox="0 0 42 42"
      aria-hidden="true"
      className="opacity-75"
    >
      <circle cx="21" cy="21" r="18" fill="none" stroke="currentColor" strokeWidth="0.9" strokeOpacity="0.45" />
      <circle cx="21" cy="21" r="14.5" fill="none" stroke="currentColor" strokeWidth="0.6" strokeOpacity="0.3" />
      <path d="M21 4 L23.8 18.2 L21 21 Z" fill="currentColor" fillOpacity="0.82" />
      <path d="M21 4 L18.2 18.2 L21 21 Z" fill="none" stroke="currentColor" strokeWidth="0.7" strokeOpacity="0.7" />
      <path d="M21 38 L23.8 23.8 L21 21 Z" fill="none" stroke="currentColor" strokeWidth="0.7" strokeOpacity="0.5" />
      <path d="M21 38 L18.2 23.8 L21 21 Z" fill="currentColor" fillOpacity="0.45" />
      <path d="M38 21 L23.8 23.8 L21 21 Z" fill="currentColor" fillOpacity="0.45" />
      <path d="M38 21 L23.8 18.2 L21 21 Z" fill="none" stroke="currentColor" strokeWidth="0.7" strokeOpacity="0.5" />
      <path d="M4 21 L18.2 18.2 L21 21 Z" fill="currentColor" fillOpacity="0.45" />
      <path d="M4 21 L18.2 23.8 L21 21 Z" fill="none" stroke="currentColor" strokeWidth="0.7" strokeOpacity="0.5" />
      <circle cx="21" cy="21" r="2" fill="currentColor" fillOpacity="0.85" />
    </svg>
  );
}

function certaintyBadgeLabel(certainty: AtlasPlace["certainty"]): string | null {
  if (certainty === "traditional") return "Traditional site";
  if (certainty === "approximate") return "Approximate area";
  return null;
}

function AtlasSharePlaceButton({ place }: { place: AtlasPlace }) {
  const [copied, setCopied] = useState(false);

  const handleSharePlace = async () => {
    const ok = await copyShareUrl(buildPlaceShareUrl(getCurrentBaseUrl(), place.id));
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <button
      type="button"
      onClick={handleSharePlace}
      aria-label={copied ? "Map link copied" : `Copy link to ${place.name}`}
      title={copied ? "Link copied" : `Copy link to ${place.name}`}
      className="inline-flex size-11 items-center justify-center rounded-md text-fg-soft hover:bg-inset hover:text-fg desk:size-9"
    >
      {copied ? (
        <Check className="size-4 text-accent" aria-hidden="true" />
      ) : (
        <Link2 className="size-4" aria-hidden="true" />
      )}
    </button>
  );
}

function buildAskPlacePrompt(marker: AtlasMarker): string {
  const place = marker.primaryPlace;
  const isMultiPlace = marker.kind === "region-cluster" && marker.places.length > 1;
  const topNames = [...marker.records]
    .sort((a, b) => a.startYear - b.startYear || a.rank - b.rank)
    .slice(0, 3)
    .map((r) => r.name);
  const topSummary = topNames.length > 0 ? ` Key entries: ${topNames.join(", ")}.` : "";
  if (isMultiPlace) {
    const sites = marker.places.map((p) => p.name).join(", ");
    return `Summarize the biblical and historical significance of ${place.name} and nearby sites (${sites}).${topSummary}`;
  }
  const alias = place.ancientName ? ` (${place.ancientName})` : "";
  return `Summarize the biblical and historical significance of ${place.name}${alias} in ${place.region}.${topSummary}`;
}

function AtlasPopoverContent({
  marker,
  selectedId,
  compareId,
  highlightSet,
  onSelectRecord,
  onAskPlace,
  onClose,
  hideHeader = false,
}: {
  marker: AtlasMarker;
  selectedId: string | null;
  compareId: string | null;
  highlightSet: ReadonlySet<string>;
  onSelectRecord: (recordId: string) => void;
  onAskPlace: (prompt: string) => void;
  onClose: () => void;
  hideHeader?: boolean;
}) {
  const place = marker.primaryPlace;
  const isMultiPlace = marker.kind === "region-cluster" && marker.places.length > 1;
  const certaintyLabel = !isMultiPlace ? certaintyBadgeLabel(place.certainty) : null;
  const aiEnabled = useAuthStore((state) =>
    Boolean(state.config.ai?.enabled && state.config.ai.endpoints.length > 0),
  );

  const sortedRecords = useMemo(() => {
    return [...marker.records].sort((a, b) => {
      const aHi = highlightSet.has(a.id) ? 1 : 0;
      const bHi = highlightSet.has(b.id) ? 1 : 0;
      if (aHi !== bHi) return bHi - aHi;
      const aNation = a.type === "nation" ? 1 : 0;
      const bNation = b.type === "nation" ? 1 : 0;
      if (aNation !== bNation) return aNation - bNation;
      return a.startYear - b.startYear || a.rank - b.rank;
    });
  }, [marker.records, highlightSet]);

  const subtitleText = isMultiPlace
    ? marker.places.map((p) => p.name).join(" · ")
    : [place.ancientName, place.region, place.modernArea].filter(Boolean).join(" · ");

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {hideHeader ? (
        <div className="shrink-0 space-y-1 border-b border-border/70 pb-2">
          <div className="flex flex-wrap items-center gap-2">
            {certaintyLabel ? (
              <span className="rounded-full border border-dashed border-accent/60 bg-highlight/70 px-2 py-1 text-xs leading-none font-medium text-accent">
                {certaintyLabel}
              </span>
            ) : null}
            <p className="text-xs leading-4 text-fg-muted">{subtitleText}</p>
          </div>
          {!isMultiPlace && place.certaintyNote ? (
            <p className="text-xs leading-4 text-fg-soft">{place.certaintyNote}</p>
          ) : null}
        </div>
      ) : (
        <div className="flex items-start justify-between gap-2 border-b border-border bg-chrome/70 px-3 py-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="truncate font-serif text-base leading-tight font-semibold text-fg">
                {isMultiPlace
                  ? `${place.name} + ${marker.places.length - 1} ${marker.places.length === 2 ? "site" : "sites"}`
                  : place.name}
              </h3>
              {certaintyLabel ? (
                <span className="rounded-full border border-dashed border-accent/60 bg-highlight/70 px-2 py-1 text-xs leading-none font-medium text-accent">
                  {certaintyLabel}
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-xs leading-4 text-fg-muted">{subtitleText}</p>
            {!isMultiPlace && place.certaintyNote ? (
              <p className="mt-1 text-xs leading-4 text-fg-soft">{place.certaintyNote}</p>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {!isMultiPlace ? <AtlasSharePlaceButton place={place} /> : null}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close place entries"
              className="inline-flex size-11 items-center justify-center rounded-md text-fg-soft hover:bg-inset hover:text-fg desk:size-9"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <p className="shrink-0 border-b border-border/60 bg-inset/40 px-3 py-1 text-xs font-medium text-fg-muted tabular-nums">
        {sortedRecords.length} {sortedRecords.length === 1 ? "entry" : "entries"} shown
      </p>

      <ul className="min-h-0 flex-1 divide-y divide-border/50 overflow-y-auto overscroll-contain">
        {sortedRecords.map((record) => {
          const isSelected = record.id === selectedId;
          const isCompared = record.id === compareId;
          const isHighlighted = highlightSet.has(record.id);
          const recPlace = placeForRecord(record.id);
          return (
            <li key={record.id}>
              <button
                type="button"
                data-atlas-popover-item={record.id}
                onClick={() => onSelectRecord(record.id)}
                className={`flex min-h-11 w-full items-center gap-2 px-3 py-2 text-left transition-colors ${
                  isSelected
                    ? "bg-highlight text-fg"
                    : isCompared
                      ? "bg-inset text-fg"
                      : "hover:bg-inset/70 active:bg-inset"
                }`}
              >
                <span
                  aria-hidden="true"
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: `var(--band-${record.band}-accent)` }}
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium text-fg">{record.name}</span>
                    {isHighlighted ? (
                      <span className="shrink-0 rounded-full bg-accent/15 px-2 py-0 text-xs font-semibold text-accent">
                        In passage
                      </span>
                    ) : null}
                  </span>
                  <span className="block truncate text-xs text-fg-muted tabular-nums">
                    {formatSpan(record.startYear, record.endYear)}
                    {isMultiPlace && recPlace ? ` · ${recPlace.name}` : ""}
                    {record.scope === "folklore" ? " · Myth & folklore" : ""}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="shrink-0 border-t border-border/70 bg-chrome/45 p-2">
        <button
          type="button"
          data-atlas-ask-place="true"
          onClick={() => onAskPlace(buildAskPlacePrompt(marker))}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-accent/35 bg-accent/10 px-3 text-xs font-semibold text-accent transition-colors hover:bg-accent/15 active:bg-accent/20 desk:min-h-9"
        >
          <Sparkles className="size-4 shrink-0" aria-hidden="true" />
          <span className="truncate">
            {aiEnabled ? "Ask AI" : "Ask"} about {isMultiPlace ? `${place.name} area` : place.name}
          </span>
        </button>
      </div>
    </div>
  );
}

export interface GeoAtlasProps {
  onNavigateSpot?: (spot: RecentSpot) => void;
  onOpenBible?: () => void;
  onAskAboutPlace?: (prompt: string) => void;
  detailSheetOpen?: boolean;
  onOpenDetails?: () => void;
}

export function GeoAtlas({
  onNavigateSpot,
  onOpenBible,
  onAskAboutPlace,
  detailSheetOpen = false,
  onOpenDetails,
}: GeoAtlasProps = {}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ width: 960, height: 600 });
  const [view, setView] = useState<AtlasView>(DEFAULT_ATLAS_VIEW);
  const [basemap, setBasemap] = useState<AtlasBasemap | null>(null);
  const [eraId, setEraId] = useState<AtlasEraId>("all");
  const [layers, setLayers] = useState<AtlasLayerSettings>(DEFAULT_ATLAS_LAYERS);
  const [layersOpen, setLayersOpen] = useState(false);
  const [tileStatus, setTileStatus] = useState<AtlasTileStatus>("idle");
  const [tileVersion, setTileVersion] = useState(0);
  const tileCacheRef = useRef<AtlasTileCache | null>(null);
  if (!tileCacheRef.current) {
    tileCacheRef.current = new AtlasTileCache();
  }
  const tileRedrawRafRef = useRef<number | null>(null);
  const layersHydratedRef = useRef(false);
  const [onlyChapter, setOnlyChapter] = useState(false);
  const [onlySlice, setOnlySlice] = useState(false);
  const [openMarkerId, setOpenMarkerId] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [unlocatedOpen, setUnlocatedOpen] = useState(false);
  const [theme] = useTheme();

  // Hydrate persisted layer settings after mount to avoid SSR hydration mismatch.
  useEffect(() => {
    setLayers(readAtlasLayers());
    layersHydratedRef.current = true;
  }, []);

  useEffect(() => {
    if (!layersHydratedRef.current) return;
    writeAtlasLayers(layers);
  }, [layers]);

  useEffect(() => {
    return () => {
      if (tileRedrawRafRef.current != null) {
        cancelAnimationFrame(tileRedrawRafRef.current);
        tileRedrawRafRef.current = null;
      }
    };
  }, []);

  const scheduleTileRedraw = useCallback(() => {
    if (tileRedrawRafRef.current != null) return;
    tileRedrawRafRef.current = requestAnimationFrame(() => {
      tileRedrawRafRef.current = null;
      setTileVersion((v) => v + 1);
    });
  }, []);

  const handleChangeBasemap = useCallback((basemapStyle: AtlasBasemapStyle) => {
    setLayers((cur) => (cur.basemap === basemapStyle ? cur : { ...cur, basemap: basemapStyle }));
  }, []);

  const handleToggleEmpires = useCallback(() => {
    const turningOn = !layers.showEmpires;
    setLayers((cur) => ({ ...cur, showEmpires: !cur.showEmpires }));
    if (turningOn) {
      const { pinnedYear: activeYear, selectedId: activeSelectedId } = useStream.getState();
      if (eraId === "all" && activeYear == null) {
        const rec = activeSelectedId ? recordById(activeSelectedId) : undefined;
        setEraId(rec ? atlasEraForYear(rec.startYear) : "kingdoms");
      }
    }
  }, [layers.showEmpires, eraId]);

  const handleToggleRoads = useCallback(() => {
    setLayers((cur) => ({ ...cur, showRoads: !cur.showRoads }));
  }, []);

  const handleToggleTerrain = useCallback(() => {
    setLayers((cur) => ({ ...cur, showTerrain: !cur.showTerrain }));
  }, []);

  const handleToggleModernBorders = useCallback(() => {
    setLayers((cur) => ({ ...cur, showModernBorders: !cur.showModernBorders }));
  }, []);

  const handleResetLayers = useCallback(() => {
    setLayers({ ...DEFAULT_ATLAS_LAYERS });
  }, []);

  const selectedId = useStream((state) => state.selectedId);
  const compareId = useStream((state) => state.compareId);
  const pickingCompare = useStream((state) => state.pickingCompare);
  const activeJourneyId = useStream((state) => state.activeJourneyId);
  const activeJourneyStep = useStream((state) => state.activeJourneyStep);
  const goToJourneyStep = useStream((state) => state.goToJourneyStep);
  const highlightedIds = useStream((state) => state.highlightedIds);
  const filters = useStream((state) => state.filters);
  const showArcs = useStream((state) => state.showArcs);
  const pinnedYear = useStream((state) => state.pinnedYear);
  const recentSpots = useStream((state) => state.recentSpots);
  const narrow = useStream((state) => state.narrow);
  const zoomCmd = useStream((state) => state.zoomCmd);
  const zoomFactor = useStream((state) => state.zoomFactor);
  const pendingAtlasPlaceId = useStream((state) => state.pendingAtlasPlaceId);
  const pendingAtlasFitRecordIds = useStream((state) => state.pendingAtlasFitRecordIds);
  const consumeAtlasFocus = useStream((state) => state.consumeAtlasFocus);
  const selectRecord = useStream((state) => state.selectRecord);
  const closeDetail = useStream((state) => state.closeDetail);
  const setCompareId = useStream((state) => state.setCompareId);
  const cancelPickingCompare = useStream((state) => state.cancelPickingCompare);
  const toggleShowArcs = useStream((state) => state.toggleShowArcs);
  const toggleWorldHistory = useStream((state) => state.toggleWorldHistory);
  const jumpToRecentSpot = useStream((state) => state.jumpToRecentSpot);
  const clearRecentSpots = useStream((state) => state.clearRecentSpots);

  const studyBookmarks = useStudyStore((state) => state.data.bookmarks);
  const studyNotes = useStudyStore((state) => state.data.notes);
  const studyMarkedIds = useMemo(() => {
    const ids = new Set<string>();
    for (const key of Object.keys(studyBookmarks)) {
      const target = parseStudyKey(key);
      if (target?.kind === "record" && target.recordId) ids.add(target.recordId);
    }
    for (const key of Object.keys(studyNotes)) {
      const target = parseStudyKey(key);
      if (target?.kind === "record" && target.recordId) ids.add(target.recordId);
    }
    return ids;
  }, [studyBookmarks, studyNotes]);

  const viewRef = useRef(view);
  const sizeRef = useRef(size);
  const lastZoomCmd = useRef(zoomCmd);
  const flyRafRef = useRef<number | null>(null);
  const inertiaRafRef = useRef<number | null>(null);
  const suppressClickRef = useRef<ClickSuppressState>({ active: false, expiresAt: 0 });
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    lastTime: number;
    pointerType: string;
    moved: boolean;
    vx: number;
    vy: number;
  } | null>(null);
  const pinchRef = useRef<{ dist: number; midX: number; midY: number } | null>(null);
  viewRef.current = view;
  sizeRef.current = size;

  const cancelAnimations = useCallback(() => {
    if (flyRafRef.current != null) {
      cancelAnimationFrame(flyRafRef.current);
      flyRafRef.current = null;
    }
    if (inertiaRafRef.current != null) {
      cancelAnimationFrame(inertiaRafRef.current);
      inertiaRafRef.current = null;
    }
  }, []);

  useEffect(() => cancelAnimations, [cancelAnimations]);

  const flyTo = useCallback(
    (target: AtlasView, durationMs = 460) => {
      cancelAnimations();
      const start = viewRef.current;
      if (prefersReducedMotion() || durationMs <= 0) {
        viewRef.current = target;
        setView(target);
        return;
      }
      // Shortest longitude delta across the antimeridian
      let dLon = target.lon - start.lon;
      if (dLon > 180) dLon -= 360;
      else if (dLon < -180) dLon += 360;
      const dLat = target.lat - start.lat;
      const dZoom = target.zoom - start.zoom;
      if (Math.hypot(dLon, dLat) < 0.01 && Math.abs(dZoom) < 0.01) {
        setView(target);
        return;
      }
      const startTime = performance.now();
      const tick = (now: number) => {
        const t = clamp((now - startTime) / durationMs, 0, 1);
        const eased = 1 - Math.pow(1 - t, 3);
        const next: AtlasView = {
          lon: start.lon + dLon * eased,
          lat: start.lat + dLat * eased,
          zoom: start.zoom + dZoom * eased,
        };
        viewRef.current = next;
        setView(next);
        if (t < 1) {
          flyRafRef.current = requestAnimationFrame(tick);
        } else {
          flyRafRef.current = null;
        }
      };
      flyRafRef.current = requestAnimationFrame(tick);
    },
    [cancelAnimations],
  );

  // Lazy-load the offline Natural Earth 1:50m basemap once.
  useEffect(() => {
    let active = true;
    void loadAtlasBasemap().then((data) => {
      if (active) setBasemap(data);
    });
    return () => {
      active = false;
    };
  }, []);

  // Track stage size reliably across Split resizes and mobile orientation changes.
  useIsomorphicLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const measure = () => {
      const nextW = Math.max(240, Math.round(stage.clientWidth));
      const nextH = Math.max(220, Math.round(stage.clientHeight));
      setSize((cur) => (cur.width === nextW && cur.height === nextH ? cur : { width: nextW, height: nextH }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [selectedId, narrow]);

  // Draw Canvas2D cartographic basemap whenever view, size, basemap, or theme changes.
  const palette = useMemo(() => {
    // Re-read computed CSS variables whenever theme switches (Parchment / Dark / OLED).
    void theme;
    return readAtlasPalette();
  }, [theme]);

  const activeEmpires = useMemo(
    () => (layers.showEmpires ? empiresForAtlasContext(eraId, pinnedYear) : []),
    [layers.showEmpires, eraId, pinnedYear],
  );
  const activeEmpireIds = useMemo(
    () => new Set(activeEmpires.map((empire) => empire.id)),
    [activeEmpires],
  );

  const activeBasemapOption = useMemo(
    () => ATLAS_BASEMAP_OPTIONS.find((item) => item.id === layers.basemap) ?? ATLAS_BASEMAP_OPTIONS[0],
    [layers.basemap],
  );
  const activeEraLabel = useMemo(() => {
    if (pinnedYear != null) return formatYear(pinnedYear);
    return ATLAS_ERAS.find((item) => item.id === eraId)?.label ?? "All eras";
  }, [eraId, pinnedYear]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const tileCache = tileCacheRef.current;
    if (!canvas || !tileCache) return;
    const nextStatus = drawBasemapCanvas(
      canvas,
      basemap,
      view,
      size.width,
      size.height,
      palette,
      activeEmpireIds,
      layers,
      tileCache,
      scheduleTileRedraw,
    );
    setTileStatus((prev) => (prev === nextStatus ? prev : nextStatus));
  }, [basemap, view, size, palette, activeEmpireIds, layers, tileVersion, scheduleTileRedraw]);

  // Respond to global keyboard zoom (+/-) requests from StreamApp.
  useEffect(() => {
    if (zoomCmd === lastZoomCmd.current) return;
    lastZoomCmd.current = zoomCmd;
    const { width, height } = sizeRef.current;
    const target = zoomAtlasAt(viewRef.current, width / 2, height / 2, zoomFactor, width, height);
    flyTo(target, 220);
  }, [zoomCmd, zoomFactor, flyTo]);

  // Respond to store requests to fly to a specific place or fit passage records.
  useEffect(() => {
    if (pendingAtlasPlaceId) {
      const place = placeById(pendingAtlasPlaceId);
      consumeAtlasFocus();
      if (!place) return;
      const activeId = useStream.getState().selectedId;
      const activeLoc = activeId ? recordLocation(activeId) : undefined;
      if (
        activeLoc &&
        activeLoc.placeId === pendingAtlasPlaceId &&
        activeLoc.waypoints &&
        activeLoc.waypoints.length >= 2
      ) {
        const pts = activeLoc.waypoints
          .map((wp) => placeById(wp.placeId))
          .filter((p): p is AtlasPlace => p != null)
          .map((p) => ({ lon: p.lon, lat: p.lat }));
        if (pts.length >= 2) {
          flyTo(fitBoundsView(pts, sizeRef.current.width, sizeRef.current.height, 88, 7.6));
          return;
        }
      }
      const curZoom = viewRef.current.zoom;
      const nextZoom =
        place.region === "Ancient Judah" || place.region === "Judah" || place.region === "Samaria" || place.region === "Galilee"
          ? Math.max(curZoom, 7.2)
          : Math.max(curZoom, 5.4);
      flyTo({ lon: place.lon, lat: place.lat, zoom: nextZoom });
      return;
    }
    if (pendingAtlasFitRecordIds && pendingAtlasFitRecordIds.length > 0) {
      const ids = pendingAtlasFitRecordIds;
      consumeAtlasFocus();
      const pts: { lon: number; lat: number }[] = [];
      for (const id of ids) {
        const place = placeForRecord(id);
        if (place) pts.push({ lon: place.lon, lat: place.lat });
      }
      if (pts.length > 0) {
        const target = fitBoundsView(pts, sizeRef.current.width, sizeRef.current.height, 76, 7.8);
        flyTo(target);
      }
    }
  }, [pendingAtlasPlaceId, pendingAtlasFitRecordIds, consumeAtlasFocus, flyTo]);

  // Non-passive wheel listener for smooth zoom-to-cursor without scrolling the page.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const onWheel = (event: WheelEvent) => {
      if (shouldIgnorePanStart(event.target)) return;
      event.preventDefault();
      cancelAnimations();
      const rect = stage.getBoundingClientRect();
      const cursorX = event.clientX - rect.left;
      const cursorY = event.clientY - rect.top;
      const factor = Math.pow(1.0018, -event.deltaY);
      const next = zoomAtlasAt(viewRef.current, cursorX, cursorY, factor, rect.width, rect.height);
      viewRef.current = next;
      setView(next);
    };
    stage.addEventListener("wheel", onWheel, { passive: false });
    return () => stage.removeEventListener("wheel", onWheel);
  }, [cancelAnimations]);

  // Escape closes the place popover or unlocated drawer if no modal dialog is open.
  useEffect(() => {
    if (!openMarkerId && !unlocatedOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.querySelector('[role="dialog"][aria-modal="true"]')) {
        event.stopPropagation();
        setOpenMarkerId(null);
        setUnlocatedOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [openMarkerId, unlocatedOpen]);

  const highlightSet = useMemo(() => new Set(highlightedIds), [highlightedIds]);
  const mappedHighlightIds = useMemo(
    () => highlightedIds.filter((id) => Boolean(placeForRecord(id))),
    [highlightedIds],
  );
  const mappedHighlightCount = mappedHighlightIds.length;

  useEffect(() => {
    if (onlyChapter && mappedHighlightCount === 0) setOnlyChapter(false);
  }, [onlyChapter, mappedHighlightCount]);

  useEffect(() => {
    if (onlySlice && pinnedYear == null) setOnlySlice(false);
  }, [onlySlice, pinnedYear]);

  const sliceSnapshot = useMemo(
    () => (pinnedYear != null ? recordsAtYear(pinnedYear, RECORDS, filters) : null),
    [pinnedYear, filters],
  );
  const sliceActiveSet = useMemo(
    () => (sliceSnapshot ? new Set(sliceSnapshot.activeIds) : null),
    [sliceSnapshot],
  );

  const visibleUnlocatedRecords = useMemo(() => {
    const out: TimelineRecord[] = [];
    for (const id of UNLOCATED_RECORD_IDS) {
      const rec = recordById(id);
      if (!rec) continue;
      if (!isRecordVisible(rec, filters)) continue;
      if (!recordMatchesAtlasEra(rec, eraId)) continue;
      if (onlyChapter && mappedHighlightCount > 0 && !highlightSet.has(rec.id)) continue;
      if (onlySlice && pinnedYear != null && sliceActiveSet && !sliceActiveSet.has(rec.id)) {
        continue;
      }
      out.push(rec);
    }
    return out.sort((a, b) => a.startYear - b.startYear || a.rank - b.rank);
  }, [filters, eraId, onlyChapter, mappedHighlightCount, highlightSet, onlySlice, pinnedYear, sliceActiveSet]);

  const activeJourney = useMemo(
    () => (activeJourneyId ? journeyById(activeJourneyId) : undefined),
    [activeJourneyId],
  );

  const guidedTour = useMemo(
    () =>
      activeJourney
        ? buildGuidedTourData(activeJourney, activeJourneyStep, placeForRecord)
        : null,
    [activeJourney, activeJourneyStep],
  );

  // Smoothly frame each guided lesson stop below the floating JourneyBar.
  useEffect(() => {
    if (!activeJourneyId) return;
    const journey = journeyById(activeJourneyId);
    if (!journey || journey.steps.length === 0) return;
    const clampedIdx = clamp(Math.round(activeJourneyStep), 0, journey.steps.length - 1);
    const step = journey.steps[clampedIdx];
    const stepPlace = placeForRecord(step.recordId);
    const comparePlace = step.compareId ? placeForRecord(step.compareId) : undefined;
    setOpenMarkerId(null);
    setUnlocatedOpen(false);
    const { width, height } = sizeRef.current;
    if (stepPlace && comparePlace && stepPlace.id !== comparePlace.id) {
      const pts = [
        { lon: stepPlace.lon, lat: stepPlace.lat },
        { lon: comparePlace.lon, lat: comparePlace.lat },
      ];
      const topReserve = Math.min(narrow ? 200 : 230, Math.round(height * 0.4));
      const usableH = Math.max(180, height - topReserve);
      const fitted = fitBoundsView(pts, width, usableH, 72, 6.8);
      flyTo(panAtlasByPixels(fitted, 0, Math.round(topReserve / 2)), 520);
      return;
    }
    if (stepPlace) {
      const curZoom = viewRef.current.zoom;
      const isLevant =
        stepPlace.region === "Ancient Judah" ||
        stepPlace.region === "Judah" ||
        stepPlace.region === "Samaria" ||
        stepPlace.region === "Galilee";
      const targetZoom = isLevant ? Math.max(6.0, Math.min(curZoom, 7.6)) : clamp(curZoom, 4.8, 7.0);
      const baseView: AtlasView = { lon: stepPlace.lon, lat: stepPlace.lat, zoom: targetZoom };
      // Shift center slightly north so the active stop clears the floating JourneyBar above it.
      flyTo(panAtlasByPixels(baseView, 0, Math.min(84, height * 0.14)), 500);
    }
  }, [activeJourneyId, activeJourneyStep, narrow, flyTo]);

  const { markers, totalVisibleCount } = useMemo(
    () =>
      buildAtlasMarkers({
        records: RECORDS,
        placeByRecordId: placeForRecord,
        view,
        width: size.width,
        height: size.height,
        filters,
        eraId,
        selectedId,
        compareId,
        highlightedIds,
        sliceActiveIds: sliceActiveSet,
        studyMarkedIds,
        onlyHighlighted: onlyChapter && mappedHighlightCount > 0,
        onlySliceActive: onlySlice && pinnedYear != null,
        clusterRadiusPx: narrow ? 48 : 42,
      }),
    [
      view,
      size.width,
      size.height,
      filters,
      eraId,
      selectedId,
      compareId,
      highlightedIds,
      sliceActiveSet,
      studyMarkedIds,
      onlyChapter,
      mappedHighlightCount,
      onlySlice,
      pinnedYear,
      narrow,
    ],
  );

  const openMarker = useMemo(
    () => (openMarkerId ? markers.find((m) => m.id === openMarkerId) ?? null : null),
    [openMarkerId, markers],
  );

  const selectedRecord = selectedId ? recordById(selectedId) : undefined;
  const compareRecord = compareId ? recordById(compareId) : undefined;
  const selectedPlace = selectedId ? placeForRecord(selectedId) : undefined;
  const comparePlace = compareId ? placeForRecord(compareId) : undefined;
  const selectedLocation = selectedId ? recordLocation(selectedId) : undefined;

  // Compute journey trail screen points for selected record waypoints.
  const journeyTrail = useMemo(() => {
    const waypoints = selectedLocation?.waypoints;
    if (!waypoints || waypoints.length < 2) return null;
    const stops = waypoints
      .map((wp, idx) => {
        const place = placeById(wp.placeId);
        if (!place) return null;
        const pos = projectPoint(place.lon, place.lat, view, size.width, size.height);
        return { ...wp, index: idx + 1, place, x: pos.x, y: pos.y };
      })
      .filter((s): s is NonNullable<typeof s> => s != null);
    return stops.length >= 2 ? stops : null;
  }, [selectedLocation, view, size.width, size.height]);

  // Relationship arcs when "Links" toggle is enabled on the map.
  const relationArcs = useMemo(() => {
    if (!showArcs || !selectedRecord || !selectedPlace) return [];
    const from = projectPoint(selectedPlace.lon, selectedPlace.lat, view, size.width, size.height);
    const seenPlaces = new Set<string>([selectedPlace.id]);
    const arcs: { key: string; path: string; targetName: string; tx: number; ty: number }[] = [];
    for (const relId of selectedRecord.relatedIds) {
      const targetPlace = placeForRecord(relId);
      if (!targetPlace || seenPlaces.has(targetPlace.id)) continue;
      seenPlaces.add(targetPlace.id);
      const to = projectPoint(targetPlace.lon, targetPlace.lat, view, size.width, size.height);
      arcs.push({
        key: `${selectedPlace.id}-${targetPlace.id}`,
        path: curvedSegmentPath(from.x, from.y, to.x, to.y, 0.14),
        targetName: targetPlace.name,
        tx: to.x,
        ty: to.y,
      });
    }
    return arcs;
  }, [showArcs, selectedRecord, selectedPlace, view, size.width, size.height]);

  // Compare arc with great-circle distance and chronological gap badge.
  const compareArc = useMemo(() => {
    if (!selectedRecord || !compareRecord || !selectedPlace || !comparePlace) return null;
    if (selectedPlace.id === comparePlace.id) return null;
    const from = projectPoint(selectedPlace.lon, selectedPlace.lat, view, size.width, size.height);
    const to = projectPoint(comparePlace.lon, comparePlace.lat, view, size.width, size.height);
    const path = curvedSegmentPath(from.x, from.y, to.x, to.y, -0.16);
    const mid = curvedMidpoint(from.x, from.y, to.x, to.y, -0.16);
    const km = haversineKm(selectedPlace, comparePlace);
    const yrs = Math.abs(yearsBetween(selectedRecord.startYear, compareRecord.startYear));
    return {
      path,
      mid,
      label: `${formatDistance(km)} · ${yrs.toLocaleString("en-US")} yrs`,
    };
  }, [selectedRecord, compareRecord, selectedPlace, comparePlace, view, size.width, size.height]);

  const scaleBar = useMemo(() => computeScaleBar(view.lat, view.zoom, narrow ? 88 : 112), [view.lat, view.zoom, narrow]);
  const activeFilterCount = countActiveFilters(filters);

  const eraIds = useMemo(() => ATLAS_ERAS.map((e) => e.id), []);
  const { getItemProps: getEraItemProps } = useRovingGroup(eraIds, eraId, (next) => {
    setEraId(next);
    setOpenMarkerId(null);
  });

  const guidedTourOverlay = useMemo(() => {
    if (!guidedTour) return null;
    const nodeScreen = new Map<string, { x: number; y: number }>();
    for (const node of guidedTour.placeNodes) {
      nodeScreen.set(
        node.place.id,
        projectPoint(node.place.lon, node.place.lat, view, size.width, size.height),
      );
    }
    const legs = guidedTour.legs.map((leg) => {
      const fromPt =
        nodeScreen.get(leg.from.place.id) ??
        projectPoint(leg.from.place.lon, leg.from.place.lat, view, size.width, size.height);
      const toPt =
        nodeScreen.get(leg.to.place.id) ??
        projectPoint(leg.to.place.lon, leg.to.place.lat, view, size.width, size.height);
      return {
        key: leg.key,
        status: leg.status,
        d: curvedSegmentPath(fromPt.x, fromPt.y, toPt.x, toPt.y, 0.14),
      };
    });
    const nodes = guidedTour.placeNodes.map((node) => {
      const pt =
        nodeScreen.get(node.place.id) ??
        projectPoint(node.place.lon, node.place.lat, view, size.width, size.height);
      return {
        node,
        x: pt.x,
        y: pt.y,
        badge: formatTourNodeBadge(node.stops),
      };
    });
    return { legs, nodes };
  }, [guidedTour, view, size.width, size.height]);

  const handleFrameTour = useCallback(() => {
    if (!guidedTour || guidedTour.stops.length === 0) return;
    const pts = guidedTour.stops.map((s) => ({ lon: s.place.lon, lat: s.place.lat }));
    const { width, height } = sizeRef.current;
    const topReserve = Math.min(narrow ? 200 : 230, Math.round(height * 0.4));
    const usableH = Math.max(180, height - topReserve);
    const fitted = fitBoundsView(pts, width, usableH, 72, 6.8);
    // Shift center north so all tour stops sit cleanly below the floating JourneyBar.
    flyTo(panAtlasByPixels(fitted, 0, Math.round(topReserve / 2)));
  }, [guidedTour, narrow, flyTo]);

  const handleAskPlace = useCallback(
    (prompt: string) => {
      setOpenMarkerId(null);
      if (onAskAboutPlace) {
        onAskAboutPlace(prompt);
      } else {
        useAskWindow.getState().requestAskPrompt(prompt);
      }
    },
    [onAskAboutPlace],
  );

  const handlePresetClick = (presetId: AtlasPresetId) => {
    const preset = ATLAS_PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    setOpenMarkerId(null);
    setUnlocatedOpen(false);
    flyTo(preset.view);
  };

  const handleStageKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable)
    ) {
      return;
    }

    if (event.key === "Escape") {
      if (openMarkerId || unlocatedOpen || filtersOpen || layersOpen) {
        event.preventDefault();
        event.stopPropagation();
        setOpenMarkerId(null);
        setUnlocatedOpen(false);
        setFiltersOpen(false);
        setLayersOpen(false);
      }
      return;
    }

    if (
      target &&
      (target.closest('[role="radiogroup"]') || target.closest('[data-timeline-popover="true"]'))
    ) {
      return;
    }

    const step = event.shiftKey ? 180 : 80;
    const { width, height } = sizeRef.current;
    if (event.key === "ArrowUp") {
      event.preventDefault();
      event.stopPropagation();
      flyTo(panAtlasByPixels(viewRef.current, 0, step), 140);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      event.stopPropagation();
      flyTo(panAtlasByPixels(viewRef.current, 0, -step), 140);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      event.stopPropagation();
      flyTo(panAtlasByPixels(viewRef.current, step, 0), 140);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      event.stopPropagation();
      flyTo(panAtlasByPixels(viewRef.current, -step, 0), 140);
    } else if (event.key === "+" || event.key === "=") {
      event.preventDefault();
      event.stopPropagation();
      flyTo(zoomAtlasAt(viewRef.current, width / 2, height / 2, 1.4, width, height), 180);
    } else if (event.key === "-" || event.key === "_") {
      event.preventDefault();
      event.stopPropagation();
      flyTo(zoomAtlasAt(viewRef.current, width / 2, height / 2, 1 / 1.4, width, height), 180);
    } else if (event.key === "0") {
      event.preventDefault();
      event.stopPropagation();
      flyTo(DEFAULT_ATLAS_VIEW);
    }
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (shouldIgnorePanStart(event.target)) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    cancelAnimations();
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointersRef.current.size === 2) {
      const [a, b] = [...pointersRef.current.values()];
      pinchRef.current = {
        dist: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)),
        midX: (a.x + b.x) / 2,
        midY: (a.y + b.y) / 2,
      };
      dragStateRef.current = null;
      return;
    }

    dragStateRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      lastTime: performance.now(),
      pointerType: event.pointerType,
      moved: false,
      vx: 0,
      vy: 0,
    };
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(event.pointerId)) return;
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointersRef.current.size === 2 && pinchRef.current && stageRef.current) {
      const [a, b] = [...pointersRef.current.values()];
      const nextDist = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
      const nextMidX = (a.x + b.x) / 2;
      const nextMidY = (a.y + b.y) / 2;
      const rect = stageRef.current.getBoundingClientRect();

      let next = panAtlasByPixels(
        viewRef.current,
        nextMidX - pinchRef.current.midX,
        nextMidY - pinchRef.current.midY,
      );
      next = zoomAtlasAt(
        next,
        nextMidX - rect.left,
        nextMidY - rect.top,
        nextDist / pinchRef.current.dist,
        rect.width,
        rect.height,
      );
      pinchRef.current = { dist: nextDist, midX: nextMidX, midY: nextMidY };
      viewRef.current = next;
      setView(next);
      return;
    }

    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const totalDx = event.clientX - drag.startX;
    const totalDy = event.clientY - drag.startY;
    if (!drag.moved && hasExceededDragThreshold(totalDx, totalDy, drag.pointerType)) {
      drag.moved = true;
      setOpenMarkerId(null);
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Ignore pointer capture issues in synthetic tests.
      }
    }
    if (!drag.moved) return;
    const dx = event.clientX - drag.lastX;
    const dy = event.clientY - drag.lastY;
    const now = performance.now();
    const dt = Math.max(1, now - drag.lastTime);
    drag.vx = dx / dt;
    drag.vy = dy / dt;
    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
    drag.lastTime = now;

    const next = panAtlasByPixels(viewRef.current, dx, dy);
    viewRef.current = next;
    setView(next);
  };

  const finishPointer = (event: ReactPointerEvent<HTMLDivElement>, allowInertia: boolean) => {
    pointersRef.current.delete(event.pointerId);
    if (pointersRef.current.size < 2) pinchRef.current = null;

    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragStateRef.current = null;

    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore release errors.
    }

    if (drag.moved) {
      suppressClickRef.current = { active: true, expiresAt: performance.now() + CLICK_SUPPRESS_MS };
      const speed = Math.hypot(drag.vx, drag.vy);
      if (allowInertia && !prefersReducedMotion() && speed > 0.12) {
        let vx = clamp(drag.vx, -2.5, 2.5);
        let vy = clamp(drag.vy, -2.5, 2.5);
        let last = performance.now();
        const step = (now: number) => {
          const dt = Math.min(32, now - last);
          last = now;
          const decay = Math.pow(0.92, dt / 16);
          vx *= decay;
          vy *= decay;
          const next = panAtlasByPixels(viewRef.current, vx * dt, vy * dt);
          viewRef.current = next;
          setView(next);
          if (Math.hypot(vx, vy) > 0.04) {
            inertiaRafRef.current = requestAnimationFrame(step);
          } else {
            inertiaRafRef.current = null;
          }
        };
        inertiaRafRef.current = requestAnimationFrame(step);
      }
    }
  };

  const handleMarkerClick = (marker: AtlasMarker, event: ReactMouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (shouldSuppressClick(suppressClickRef.current, performance.now())) return;
    cancelAnimations();
    setUnlocatedOpen(false);

    if (marker.kind === "single") {
      const rec = marker.primaryRecord;
      setOpenMarkerId(null);
      if (event.shiftKey && selectedId && rec.id !== selectedId) {
        setCompareId(rec.id);
        return;
      }
      if (narrow && !pickingCompare && rec.id === selectedId) {
        onOpenDetails?.();
        return;
      }
      selectRecord(rec.id, { pan: false });
      return;
    }

    if (marker.kind === "region-cluster" && viewRef.current.zoom < 8.4) {
      const pts = marker.places.map((p) => ({ lon: p.lon, lat: p.lat }));
      const next = fitBoundsView(pts, sizeRef.current.width, sizeRef.current.height, 84, 9.2);
      setOpenMarkerId(null);
      flyTo(next, 380);
      return;
    }

    setOpenMarkerId((cur) => (cur === marker.id ? null : marker.id));
  };

  const handleDoubleClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (shouldIgnorePanStart(event.target)) return;
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const target = zoomAtlasAt(
      viewRef.current,
      event.clientX - rect.left,
      event.clientY - rect.top,
      1.8,
      rect.width,
      rect.height,
    );
    flyTo(target, 280);
  };

  const popoverStyle = useMemo(() => {
    if (!openMarker || narrow) return undefined;
    const popW = 320;
    const left = clamp(openMarker.x + 18, 12, Math.max(12, size.width - popW - 12));
    const preferTop = openMarker.y > size.height * 0.52;
    return preferTop
      ? { left, bottom: clamp(size.height - openMarker.y + 18, 12, size.height - 160), width: popW }
      : { left, top: clamp(openMarker.y + 18, 60, Math.max(60, size.height - 260)), width: popW };
  }, [openMarker, narrow, size.width, size.height]);

  return (
    <section id="geo-atlas" className="flex h-full min-h-0" aria-label="Historical atlas map">
      <div className="relative flex min-w-0 flex-1 flex-col">
        <div
          ref={stageRef}
          tabIndex={0}
          role="application"
          aria-label="Interactive historical atlas map. Use arrow keys to pan, plus and minus to zoom, zero to reset."
          aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight + - 0 Escape"
          className="relative min-h-0 flex-1 cursor-grab touch-none overflow-hidden select-none focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent active:cursor-grabbing"
          onKeyDown={handleStageKeyDown}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={(event) => finishPointer(event, true)}
          onPointerCancel={(event) => finishPointer(event, false)}
          onDoubleClick={handleDoubleClick}
          onClick={() => {
            if (shouldSuppressClick(suppressClickRef.current, performance.now())) return;
            setOpenMarkerId(null);
            setFiltersOpen(false);
            setLayersOpen(false);
            setUnlocatedOpen(false);
          }}
        >
          <canvas
            ref={canvasRef}
            data-atlas-canvas="true"
            className="block h-full w-full"
            aria-hidden="true"
          />

          {/* Cartographic SVG overlays: journey trail, guided tour legs, relationship arcs, compare distance arc */}
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full overflow-hidden"
          >
            {relationArcs.map((arc) => (
              <path
                key={arc.key}
                d={arc.path}
                fill="none"
                stroke={palette.arc}
                strokeWidth="1.6"
                strokeDasharray="4 4"
              />
            ))}

            {compareArc ? (
              <path
                d={compareArc.path}
                fill="none"
                stroke="var(--compare-accent)"
                strokeWidth="2.4"
                strokeDasharray="7 5"
              />
            ) : null}

            {guidedTourOverlay ? (
              <g data-atlas-guided-tour="true">
                {guidedTourOverlay.legs.map((leg) => (
                  <g key={leg.key}>
                    <path
                      d={leg.d}
                      fill="none"
                      stroke={palette.land}
                      strokeOpacity={leg.status === "upcoming" ? "0.45" : "0.85"}
                      strokeWidth={leg.status === "active" ? "6" : "4.5"}
                      strokeLinecap="round"
                    />
                    <path
                      d={leg.d}
                      fill="none"
                      stroke={palette.route}
                      strokeOpacity={
                        leg.status === "active" ? "1" : leg.status === "completed" ? "0.85" : "0.4"
                      }
                      strokeWidth={leg.status === "active" ? "2.8" : leg.status === "completed" ? "2.2" : "1.6"}
                      strokeDasharray={
                        leg.status === "active" ? "7 5" : leg.status === "upcoming" ? "4 5" : undefined
                      }
                      strokeLinecap="round"
                      className={leg.status === "active" ? "atlas-route-dash" : undefined}
                    />
                  </g>
                ))}
              </g>
            ) : null}

            {!guidedTourOverlay && journeyTrail ? (
              <g data-atlas-journey-trail="true">
                {journeyTrail.slice(0, -1).map((stop, idx) => {
                  const next = journeyTrail[idx + 1];
                  const d = curvedSegmentPath(stop.x, stop.y, next.x, next.y, 0.14);
                  return (
                    <g key={`seg-${stop.placeId}-${next.placeId}-${idx}`}>
                      <path
                        d={d}
                        fill="none"
                        stroke={palette.land}
                        strokeOpacity="0.8"
                        strokeWidth="5"
                        strokeLinecap="round"
                      />
                      <path
                        d={d}
                        fill="none"
                        stroke={palette.route}
                        strokeWidth="2.2"
                        strokeDasharray="6 5"
                        strokeLinecap="round"
                        className="atlas-route-dash"
                      />
                    </g>
                  );
                })}
                {journeyTrail.map((stop) => (
                  <g key={`wp-${stop.index}-${stop.placeId}`} transform={`translate(${stop.x}, ${stop.y})`}>
                    <circle r="9" fill={palette.route} stroke={palette.land} strokeWidth="2" />
                    <text
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="10"
                      fontWeight="700"
                      fill="#fbf6ea"
                    >
                      {stop.index}
                    </text>
                  </g>
                ))}
              </g>
            ) : null}
          </svg>

          {/* Compare arc distance + year gap midpoint pill */}
          {compareArc ? (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2 rounded-full border border-compare bg-surface/95 px-3 py-1 text-xs font-semibold whitespace-nowrap text-compare shadow-[var(--shadow-popover)] tabular-nums"
              style={{ left: compareArc.mid.x, top: compareArc.mid.y }}
            >
              {compareArc.label}
            </div>
          ) : null}

          {/* Accessible HTML pin & cluster overlay */}
          <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
            {markers.map((marker) => {
              const showLabel = marker.hasSelected || marker.hasCompared;
              const isUncertain =
                marker.kind !== "region-cluster" && marker.primaryPlace.certainty !== "known";
              const isFolklore =
                marker.kind === "single" && marker.primaryRecord.scope === "folklore";
              const isOpen = marker.id === openMarkerId;

              if (marker.kind === "region-cluster") {
                return (
                  <button
                    key={marker.id}
                    type="button"
                    data-atlas-marker={marker.id}
                    data-atlas-marker-kind="cluster"
                    onClick={(event) => handleMarkerClick(marker, event)}
                    style={{
                      transform: `translate3d(${marker.x}px, ${marker.y}px, 0) translate(-50%, -50%)`,
                    }}
                    aria-label={`${marker.records.length} entries near ${marker.primaryPlace.name} (${marker.places.length} sites)`}
                    title={`${marker.places.map((p) => p.name).join(", ")} (${marker.records.length} entries)`}
                    className={`pointer-events-auto group absolute top-0 left-0 inline-flex min-h-11 min-w-11 items-center justify-center rounded-full hover:z-30 focus-visible:z-40 desk:min-h-10 desk:min-w-10 ${
                      marker.hasHighlighted ? "z-20" : ""
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border-2 px-2 text-xs font-bold tabular-nums shadow-md transition-[transform,scale,box-shadow,border-color,background-color] duration-150 group-hover:scale-105 group-active:scale-95 desk:min-h-10 desk:min-w-10 ${
                        marker.hasHighlighted
                          ? "border-accent bg-accent-solid text-on-accent ring-4 ring-accent/25"
                          : "border-surface bg-fg text-fg-inverse group-hover:ring-2 group-hover:ring-accent/60"
                      }`}
                    >
                      {marker.records.length}
                    </span>
                  </button>
                );
              }

              if (marker.kind === "place-stack") {
                const stackZClass =
                  marker.hasSelected || marker.hasCompared || isOpen
                    ? "z-30"
                    : marker.hasHighlighted
                      ? "z-20"
                      : "";

                return (
                  <button
                    key={marker.id}
                    type="button"
                    data-atlas-marker={marker.primaryPlace.id}
                    data-atlas-marker-kind="stack"
                    onClick={(event) => handleMarkerClick(marker, event)}
                    style={{
                      transform: `translate3d(${marker.x}px, ${marker.y}px, 0) translate(-50%, -50%)`,
                    }}
                    aria-label={`${marker.primaryPlace.name}: ${marker.records.length} entries`}
                    aria-expanded={isOpen}
                    title={`${marker.primaryPlace.name} · ${marker.records.length} entries`}
                    className={`pointer-events-auto group absolute top-0 left-0 inline-flex min-h-11 items-center justify-center rounded-full hover:z-30 focus-visible:z-40 desk:min-h-8 ${stackZClass}`}
                  >
                    <span
                      className={`pointer-events-none inline-flex min-h-11 items-center gap-1 rounded-full border px-2 py-1 text-xs leading-none font-semibold whitespace-nowrap shadow-md transition-[transform,scale,box-shadow,border-color,background-color] duration-150 group-hover:scale-105 group-active:scale-95 desk:min-h-8 ${
                        marker.hasSelected
                          ? "border-accent bg-highlight text-fg ring-2 ring-accent"
                          : marker.hasCompared
                            ? "border-compare bg-surface text-fg ring-2 ring-compare"
                            : marker.hasHighlighted
                              ? "border-accent bg-surface text-fg ring-2 ring-accent/70"
                              : isOpen
                                ? "border-accent bg-highlight text-fg"
                                : isUncertain
                                  ? "border-dashed border-border-strong bg-surface/95 text-fg group-hover:border-accent"
                                  : "border-border-strong bg-surface/95 text-fg group-hover:border-accent"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="size-2 shrink-0 rounded-full"
                        style={{ backgroundColor: `var(--band-${marker.bandId}-accent)` }}
                      />
                      <span>{marker.primaryPlace.name}</span>
                      <span className="rounded-full bg-inset px-1 py-0 text-xs leading-4 font-bold text-fg-soft tabular-nums">
                        {marker.records.length}
                      </span>
                      {marker.hasStudyMarked ? (
                        <span aria-hidden="true" className="size-2 rounded-full bg-accent" />
                      ) : null}
                    </span>
                  </button>
                );
              }

              // Single record marker
              const rec = marker.primaryRecord;
              const ringClass = marker.hasSelected
                ? "ring-4 ring-accent/35 scale-110 group-active:scale-100"
                : marker.hasCompared
                  ? "ring-4 ring-compare/40 scale-110 group-active:scale-100"
                  : marker.hasHighlighted
                    ? "ring-4 ring-accent/25 group-hover:scale-110 group-active:scale-95"
                    : "group-hover:scale-110 group-active:scale-95";

              return (
                <button
                  key={marker.id}
                  type="button"
                  data-atlas-marker={rec.id}
                  data-atlas-marker-kind="single"
                  onClick={(event) => handleMarkerClick(marker, event)}
                  style={{
                    transform: `translate3d(${marker.x}px, ${marker.y}px, 0) translate(-50%, -50%)`,
                  }}
                  aria-label={`${rec.name} at ${marker.primaryPlace.name}, ${formatSpan(rec.startYear, rec.endYear)}`}
                  title={`${rec.name} · ${marker.primaryPlace.name} (${formatSpan(rec.startYear, rec.endYear)})`}
                  className={`pointer-events-auto group absolute top-0 left-0 flex min-h-11 min-w-11 flex-col items-center justify-center rounded-full hover:z-30 focus-visible:z-40 desk:min-h-9 desk:min-w-9 ${
                    marker.hasSelected || marker.hasCompared ? "z-30" : marker.hasHighlighted ? "z-20" : ""
                  }`}
                >
                  <span
                    className={`pointer-events-none relative inline-flex size-4 items-center justify-center rounded-full border-2 border-surface shadow-sm transition-[transform,scale,box-shadow] duration-150 ${
                      isUncertain || isFolklore ? "outline-1 outline-dashed outline-border-strong outline-offset-2" : ""
                    } ${ringClass}`}
                    style={{ backgroundColor: `var(--band-${marker.bandId}-accent)` }}
                  >
                    {marker.hasQuranParallel && filters.lens === "quran" ? (
                      <span aria-hidden="true" className="size-2 rounded-full bg-surface" />
                    ) : null}
                  </span>
                  {showLabel ? (
                    <span
                      className={`pointer-events-none absolute top-full mt-0 rounded border px-1 py-0 text-xs leading-4 font-medium whitespace-nowrap shadow-sm ${
                        marker.hasSelected
                          ? "border-accent bg-highlight text-fg"
                          : marker.hasCompared
                            ? "border-compare bg-surface text-compare"
                            : "border-border bg-surface/92 text-fg"
                      }`}
                    >
                      {rec.name}
                    </span>
                  ) : null}
                </button>
              );
            })}

            {guidedTourOverlay
              ? guidedTourOverlay.nodes.map(({ node, x, y, badge }) => {
                  const isActive = node.hasCurrent;
                  const isDone = !isActive && node.allCompleted;
                  return (
                    <button
                      key={`tour-node-${node.place.id}`}
                      type="button"
                      data-atlas-tour-stop={node.place.id}
                      onPointerDown={(event) => event.stopPropagation()}
                      onClick={(event) => {
                        event.stopPropagation();
                        goToJourneyStep(nextStepIndexForPlaceNode(node, activeJourneyStep));
                      }}
                      aria-label={`Tour stop ${badge} at ${node.place.name}`}
                      title={`Stop ${badge}: ${node.place.name} — click to jump`}
                      style={{
                        transform: `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`,
                      }}
                      className={`pointer-events-auto group absolute top-0 left-0 inline-flex min-h-11 min-w-11 items-center justify-center rounded-full hover:z-40 focus-visible:z-40 desk:min-h-8 desk:min-w-8 ${
                        isActive ? "z-40" : "z-30"
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border-2 px-2 text-xs font-bold whitespace-nowrap tabular-nums shadow-md transition-[transform,scale,box-shadow,border-color,background-color] duration-150 desk:min-h-8 desk:min-w-8 ${
                          isActive
                            ? "scale-110 border-surface bg-accent-solid text-on-accent ring-4 ring-accent/35 group-active:scale-100"
                            : isDone
                              ? "border-surface bg-accent text-on-accent group-hover:scale-105 group-active:scale-95"
                              : "border-accent/60 bg-surface text-fg group-hover:scale-105 group-hover:border-accent group-active:scale-95"
                        }`}
                      >
                        {badge}
                      </span>
                    </button>
                  );
                })
              : null}
          </div>

          {/* Top floating HUD: Era filter pills + contextual chapter/slice pills + Region presets */}
          <div
            data-timeline-popover="true"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => event.stopPropagation()}
            className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-wrap items-center justify-between gap-2 p-2 desk:p-3"
          >
            <div
              role="radiogroup"
              aria-label="Filter atlas by era"
              className="pointer-events-auto flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-xl border border-border bg-chrome/90 p-1 shadow-[var(--shadow-popover)] backdrop-blur-md [scrollbar-width:none]"
            >
              {ATLAS_ERAS.map((era, idx) => {
                const active = eraId === era.id;
                return (
                  <button
                    key={era.id}
                    type="button"
                    role="radio"
                    {...getEraItemProps(era.id, idx)}
                    aria-checked={active}
                    data-atlas-era={era.id}
                    onClick={() => {
                      setEraId(era.id);
                      setOpenMarkerId(null);
                    }}
                    className={`min-h-11 min-w-11 shrink-0 rounded-lg px-2 text-xs font-medium whitespace-nowrap transition-colors desk:min-h-8 desk:min-w-0 desk:px-3 ${
                      active
                        ? "bg-fg text-fg-inverse"
                        : "text-fg-soft hover:bg-surface/80 hover:text-fg"
                    }`}
                  >
                    {narrow ? era.shortLabel : era.label}
                  </button>
                );
              })}
            </div>

            <div className="pointer-events-auto flex max-w-full flex-wrap items-center gap-1">
              {mappedHighlightCount > 0 ? (
                <button
                  type="button"
                  data-atlas-chapter-filter="true"
                  aria-pressed={onlyChapter}
                  onClick={() => {
                    const turningOn = !onlyChapter;
                    setOnlyChapter(turningOn);
                    if (turningOn) {
                      const pts = mappedHighlightIds
                        .map((id) => placeForRecord(id))
                        .filter((p): p is AtlasPlace => p != null)
                        .map((p) => ({ lon: p.lon, lat: p.lat }));
                      if (pts.length > 0) {
                        flyTo(fitBoundsView(pts, size.width, size.height, 76, 7.6));
                      }
                    }
                  }}
                  className={`inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full border px-3 text-xs font-semibold shadow-sm backdrop-blur-md transition-colors desk:min-h-9 ${
                    onlyChapter
                      ? "border-accent bg-accent-solid text-on-accent"
                      : "border-border bg-surface/92 text-fg hover:border-accent"
                  }`}
                >
                  <BookOpen className="size-4 shrink-0" aria-hidden="true" />
                  <span>This chapter ({mappedHighlightCount})</span>
                </button>
              ) : null}

              {pinnedYear != null ? (
                <button
                  type="button"
                  data-atlas-slice-filter="true"
                  aria-pressed={onlySlice}
                  onClick={() => setOnlySlice((prev) => !prev)}
                  className={`inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full border px-3 text-xs font-semibold shadow-sm backdrop-blur-md transition-colors desk:min-h-9 ${
                    onlySlice
                      ? "border-accent bg-highlight text-accent"
                      : "border-border bg-surface/92 text-fg hover:border-accent"
                  }`}
                >
                  <Crosshair className="size-4 shrink-0" aria-hidden="true" />
                  <span>{formatYear(pinnedYear)} only</span>
                </button>
              ) : null}

              <div
                aria-label="Map region presets"
                className="flex flex-nowrap items-center gap-1 overflow-x-auto rounded-xl border border-border bg-chrome/90 p-1 shadow-[var(--shadow-popover)] backdrop-blur-md [scrollbar-width:none]"
              >
                {ATLAS_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    data-atlas-preset={preset.id}
                    onClick={() => handlePresetClick(preset.id)}
                    className="min-h-11 min-w-11 shrink-0 rounded-lg px-2 text-xs font-medium whitespace-nowrap text-fg hover:bg-surface active:bg-inset desk:min-h-8 desk:min-w-0"
                    title={`Frame ${preset.label}`}
                  >
                    {narrow ? preset.shortLabel : preset.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Active historical empires cartouche legend */}
          {activeEmpires.length > 0 && !activeJourneyId && !pickingCompare ? (
            <div
              data-atlas-empire-legend="true"
              data-timeline-popover="true"
              aria-label="Active historical empires"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => event.stopPropagation()}
              className={`pointer-events-auto absolute right-2 z-20 flex max-w-[calc(100%-1rem)] flex-nowrap items-center gap-2 overflow-x-auto rounded-lg border border-border/80 bg-surface/92 px-3 py-1 text-xs text-fg shadow-[var(--shadow-popover)] backdrop-blur-md [scrollbar-width:none] medium:right-3 medium:max-w-[calc(100%-13rem)] ${
                journeyTrail && selectedRecord
                  ? "bottom-28 medium:bottom-16"
                  : "bottom-14 medium:bottom-5"
              }`}
            >
              {activeEmpires.map((empire) => (
                <span
                  key={empire.id}
                  title={empire.subtitle}
                  className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-fg-soft"
                >
                  <span
                    aria-hidden="true"
                    className="size-2 shrink-0 rounded-full"
                    style={{ backgroundColor: `var(--band-${empire.band}-accent)` }}
                  />
                  <span className="font-medium text-fg">{empire.name}</span>
                </span>
              ))}
            </div>
          ) : null}

          {/* Journey trail legend pill when selected record has multi-stop route */}
          {journeyTrail && selectedRecord && !activeJourneyId && !pickingCompare ? (
            <button
              type="button"
              data-timeline-popover="true"
              data-atlas-journey-pill="true"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                const pts = journeyTrail.map((s) => ({ lon: s.place.lon, lat: s.place.lat }));
                flyTo(fitBoundsView(pts, size.width, size.height, 88, 7.6));
              }}
              title="Click to frame the full journey on the map"
              className="absolute bottom-14 left-1/2 z-20 flex min-h-11 max-w-[calc(100%-1.5rem)] -translate-x-1/2 items-center gap-2 overflow-hidden rounded-full border border-accent/45 bg-surface/95 px-3 py-1 text-left text-xs text-fg shadow-[var(--shadow-popover)] backdrop-blur-md transition-colors hover:border-accent hover:bg-highlight active:bg-highlight medium:right-3 medium:bottom-5 medium:left-auto medium:max-w-[calc(100%-14rem)] medium:translate-x-0 desk:min-h-9"
            >
              <Route className="size-4 shrink-0 text-accent" aria-hidden="true" />
              <span className="shrink-0 font-semibold">{selectedRecord.name}:</span>
              <span className="truncate text-fg-soft">
                {journeyTrail.map((s) => s.label).join(" → ")}
              </span>
            </button>
          ) : null}

          {/* Bottom-left compass rose, dynamic cartographic scale bar & optional tile attribution */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-5 left-3 z-10 flex items-end gap-2 text-fg"
          >
            <div className="hidden medium:block">
              <CompassRose />
            </div>
            <div className="rounded-md bg-surface/75 px-2 py-1 backdrop-blur-sm">
              <div
                className="mb-1 h-1 border-r border-b border-l border-fg/75"
                style={{ width: scaleBar.widthPx }}
              />
              <p className="text-xs leading-none font-medium text-fg-soft tabular-nums">
                {scaleBar.imperialLabel} · {scaleBar.metricLabel}
              </p>
            </div>
            {layers.basemap !== "classic" ? (
              <div
                data-atlas-attribution="true"
                className="rounded-md bg-surface/80 px-2 py-1 text-[11px] leading-none font-medium text-fg-soft backdrop-blur-sm"
              >
                {tileStatus === "offline"
                  ? "Offline · Classic"
                  : activeBasemapOption.attribution}
              </div>
            ) : null}
          </div>

          {/* Shared floating overlays matching TimelineMap */}
          {!filtersOpen && !layersOpen ? (
            pickingCompare && selectedRecord ? (
              <div
                role="status"
                data-timeline-popover="true"
                data-compare-picker-banner="true"
                onPointerDown={(event) => event.stopPropagation()}
                onClick={(event) => event.stopPropagation()}
                className="absolute top-16 left-1/2 z-40 flex max-w-[calc(100%-1rem)] -translate-x-1/2 items-center gap-2 rounded-2xl border border-compare bg-surface px-3 py-2 text-xs text-fg shadow-[var(--shadow-popover)] medium:rounded-full"
              >
                <Scale className="size-4 shrink-0 text-compare" aria-hidden="true" />
                <span className="truncate">
                  <span className="hidden medium:inline">Tap any pin to compare</span>
                  <span className="medium:hidden">Compare</span> with{" "}
                  <strong>{selectedRecord.name}</strong>
                </span>
                <button
                  type="button"
                  onClick={cancelPickingCompare}
                  className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-border bg-inset px-3 text-xs font-medium hover:bg-subtle/70 active:bg-subtle desk:min-h-9"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <JourneyBar
                onOpenBible={onOpenBible}
                onInspectRecord={onOpenDetails}
                onFrameTour={guidedTour && guidedTour.stops.length > 0 ? handleFrameTour : undefined}
              />
            )
          ) : null}

          {!filtersOpen && !layersOpen && pinnedYear != null ? <TimeSliceInspector /> : null}

          {/* Place / Cluster Popover (Desktop card or Mobile bottom sheet) */}
          {openMarker ? (
            narrow ? (
              <ModalShell
                size="md"
                title={
                  openMarker.kind === "region-cluster" && openMarker.places.length > 1
                    ? `${openMarker.primaryPlace.name} + ${openMarker.places.length - 1} ${openMarker.places.length === 2 ? "site" : "sites"}`
                    : openMarker.primaryPlace.name
                }
                titleId="atlas-place-sheet-title"
                closeLabel="Close place entries"
                headerTrailing={
                  openMarker.kind !== "region-cluster" ? (
                    <AtlasSharePlaceButton place={openMarker.primaryPlace} />
                  ) : undefined
                }
                dataAttributes={{
                  "data-atlas-popover": "true",
                  "data-timeline-popover": "true",
                }}
                onClose={() => setOpenMarkerId(null)}
              >
                <div className="flex max-h-[60dvh] flex-col">
                  <AtlasPopoverContent
                    marker={openMarker}
                    selectedId={selectedId}
                    compareId={compareId}
                    highlightSet={highlightSet}
                    hideHeader
                    onAskPlace={handleAskPlace}
                    onClose={() => setOpenMarkerId(null)}
                    onSelectRecord={(recordId) => {
                      setOpenMarkerId(null);
                      selectRecord(recordId, { pan: false });
                    }}
                  />
                </div>
              </ModalShell>
            ) : (
              <div
                data-atlas-popover="true"
                data-timeline-popover="true"
                role="dialog"
                aria-label={`Entries at ${openMarker.primaryPlace.name}`}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={(event) => event.stopPropagation()}
                style={popoverStyle}
                className="absolute z-40 flex max-h-[65%] flex-col overflow-hidden rounded-xl border border-border bg-surface text-fg shadow-[var(--shadow-popover)]"
              >
                <AtlasPopoverContent
                  marker={openMarker}
                  selectedId={selectedId}
                  compareId={compareId}
                  highlightSet={highlightSet}
                  onAskPlace={handleAskPlace}
                  onClose={() => setOpenMarkerId(null)}
                  onSelectRecord={(recordId) => {
                    setOpenMarkerId(null);
                    selectRecord(recordId, { pan: false });
                  }}
                />
              </div>
            )
          ) : null}
        </div>

        {/* Footer matching TimelineMap's structure & filter controls */}
        <div
          data-atlas-footer="true"
          className="@container relative border-t border-border bg-chrome px-2 py-2 desk:px-3"
        >
          {filtersOpen ? (
            narrow ? (
              <ModalShell
                size="md"
                title="Filters & Lenses"
                titleId="atlas-mobile-filters-title"
                closeLabel="Close filters"
                headerTrailing={<TimelineFiltersResetButton />}
                dataAttributes={{
                  "data-filters-popover": "true",
                  "data-timeline-popover": "true",
                }}
                onClose={() => setFiltersOpen(false)}
              >
                <TimelineFiltersBody />
              </ModalShell>
            ) : (
              <TimelineFiltersPopover onClose={() => setFiltersOpen(false)} />
            )
          ) : null}

          {layersOpen ? (
            narrow ? (
              <ModalShell
                size="md"
                title="Map Style & Layers"
                titleId="atlas-mobile-layers-title"
                closeLabel="Close map layers"
                headerTrailing={
                  <AtlasLayersResetButton layers={layers} onReset={handleResetLayers} />
                }
                dataAttributes={{
                  "data-atlas-layers-popover": "true",
                  "data-timeline-popover": "true",
                }}
                onClose={() => setLayersOpen(false)}
              >
                <AtlasLayersBody
                  layers={layers}
                  tileStatus={tileStatus}
                  activeEmpireCount={activeEmpires.length}
                  eraLabel={activeEraLabel}
                  onChangeBasemap={handleChangeBasemap}
                  onToggleEmpires={handleToggleEmpires}
                  onToggleRoads={handleToggleRoads}
                  onToggleTerrain={handleToggleTerrain}
                  onToggleModernBorders={handleToggleModernBorders}
                />
              </ModalShell>
            ) : (
              <AtlasLayersPopover
                layers={layers}
                tileStatus={tileStatus}
                activeEmpireCount={activeEmpires.length}
                eraLabel={activeEraLabel}
                onChangeBasemap={handleChangeBasemap}
                onToggleEmpires={handleToggleEmpires}
                onToggleRoads={handleToggleRoads}
                onToggleTerrain={handleToggleTerrain}
                onToggleModernBorders={handleToggleModernBorders}
                onReset={handleResetLayers}
                onClose={() => setLayersOpen(false)}
              />
            )
          ) : null}

          {unlocatedOpen && visibleUnlocatedRecords.length > 0 ? (
            narrow ? (
              <ModalShell
                size="md"
                title={`Off-map entries (${visibleUnlocatedRecords.length})`}
                titleId="atlas-unlocated-sheet-title"
                closeLabel="Close off-map entries"
                dataAttributes={{
                  "data-atlas-unlocated-popover": "true",
                  "data-timeline-popover": "true",
                }}
                onClose={() => setUnlocatedOpen(false)}
              >
                <div className="flex max-h-[60dvh] flex-col">
                  <p className="shrink-0 border-b border-border/70 pb-2 text-xs leading-relaxed text-fg-muted">
                    These entries are cosmic, pre-geographic, or conceptual spans with no settled map coordinate.
                  </p>
                  <ul className="min-h-0 flex-1 divide-y divide-border/50 overflow-y-auto overscroll-contain">
                    {visibleUnlocatedRecords.map((rec) => (
                      <li key={rec.id}>
                        <button
                          type="button"
                          data-atlas-unlocated-item={rec.id}
                          onClick={() => {
                            setUnlocatedOpen(false);
                            selectRecord(rec.id, { pan: false });
                            onOpenDetails?.();
                          }}
                          className={`flex min-h-11 w-full items-center gap-2 px-2 py-2 text-left transition-colors ${
                            rec.id === selectedId
                              ? "bg-highlight text-fg"
                              : "hover:bg-inset/70 active:bg-inset"
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className="size-2 shrink-0 rounded-full"
                            style={{ backgroundColor: `var(--band-${rec.band}-accent)` }}
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium text-fg">
                              {rec.name}
                            </span>
                            <span className="block truncate text-xs text-fg-muted tabular-nums">
                              {formatSpan(rec.startYear, rec.endYear)}
                            </span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </ModalShell>
            ) : (
              <div
                data-atlas-unlocated-popover="true"
                data-timeline-popover="true"
                role="dialog"
                aria-label="Entries not placed on the map"
                onPointerDown={(event) => event.stopPropagation()}
                onClick={(event) => event.stopPropagation()}
                className="absolute bottom-full left-2 z-40 mb-2 flex max-h-80 w-80 flex-col overflow-hidden rounded-xl border border-border bg-surface text-fg shadow-[var(--shadow-popover)]"
              >
                <div className="flex items-start justify-between gap-2 border-b border-border bg-chrome/70 px-3 py-2">
                  <div className="min-w-0">
                    <h3 className="font-serif text-sm font-semibold text-fg">
                      Not placed on map ({visibleUnlocatedRecords.length})
                    </h3>
                    <p className="mt-1 text-xs leading-4 text-fg-muted">
                      Pre-geographic, cosmic, or conceptual spans with no settled coordinate.
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Close off-map entries"
                    onClick={() => setUnlocatedOpen(false)}
                    className="inline-flex size-9 shrink-0 items-center justify-center rounded-md text-fg-soft hover:bg-inset hover:text-fg"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </div>
                <ul className="min-h-0 flex-1 divide-y divide-border/50 overflow-y-auto overscroll-contain">
                  {visibleUnlocatedRecords.map((rec) => (
                    <li key={rec.id}>
                      <button
                        type="button"
                        data-atlas-unlocated-item={rec.id}
                        onClick={() => {
                          setUnlocatedOpen(false);
                          selectRecord(rec.id, { pan: false });
                        }}
                        className={`flex min-h-11 w-full items-center gap-2 px-3 py-2 text-left transition-colors ${
                          rec.id === selectedId
                            ? "bg-highlight text-fg"
                            : "hover:bg-inset/70 active:bg-inset"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="size-2 shrink-0 rounded-full"
                          style={{ backgroundColor: `var(--band-${rec.band}-accent)` }}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-fg">
                            {rec.name}
                          </span>
                          <span className="block truncate text-xs text-fg-muted tabular-nums">
                            {formatSpan(rec.startYear, rec.endYear)}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )
          ) : null}

          {narrow && selectedRecord && !detailSheetOpen && !pickingCompare && !activeJourneyId ? (
            <div
              data-selection-peek="true"
              className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-border bg-surface px-2 py-1 shadow-sm"
            >
              <button
                type="button"
                onClick={() => onOpenDetails?.()}
                className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-left transition-colors active:bg-inset"
              >
                <span
                  aria-hidden="true"
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: `var(--band-${selectedRecord.band}-accent)` }}
                />
                <span className="truncate text-sm font-semibold text-fg">
                  {selectedRecord.name}
                  {selectedPlace ? (
                    <span className="font-normal text-fg-muted"> · {selectedPlace.name}</span>
                  ) : null}
                </span>
              </button>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  data-selection-peek-details="true"
                  onClick={() => onOpenDetails?.()}
                  className="inline-flex min-h-11 items-center rounded-lg border border-accent/35 bg-accent/10 px-3 text-xs font-semibold text-accent hover:bg-accent/15 active:bg-accent/20"
                >
                  Details
                </button>
                <button
                  type="button"
                  aria-label={`Clear selection (${selectedRecord.name})`}
                  onClick={closeDetail}
                  className="inline-flex size-11 items-center justify-center rounded-lg text-fg-muted hover:bg-inset hover:text-fg active:bg-inset"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ) : null}

          {recentSpots.length > 0 ? (
            <div
              role="region"
              data-recent-spots="true"
              aria-label="Recent spots"
              className="mb-2 hidden items-center gap-2 overflow-x-auto pb-1 medium:flex"
            >
              <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold tracking-wide text-fg-muted uppercase">
                <History className="size-4" aria-hidden="true" />
                <span>Recent</span>
              </span>
              {recentSpots.map((spot) => (
                <button
                  key={spot.id}
                  type="button"
                  data-recent-spot={spot.id}
                  onClick={() => {
                    cancelAnimations();
                    if (onNavigateSpot) onNavigateSpot(spot);
                    else jumpToRecentSpot(spot);
                  }}
                  title={`${spot.label} · ${spot.sublabel}`}
                  className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full border border-border bg-surface px-3 text-xs font-medium text-fg transition-colors hover:border-accent hover:bg-highlight active:bg-highlight desk:min-h-9"
                >
                  {spot.kind === "bible" ? (
                    <BookOpen className="size-4 shrink-0 text-accent" aria-hidden="true" />
                  ) : spot.kind === "quran" ? (
                    <BookMarked className="size-4 shrink-0 text-accent" aria-hidden="true" />
                  ) : (
                    <MapPin className="size-4 shrink-0 text-accent" aria-hidden="true" />
                  )}
                  <span className="max-w-32 truncate">{spot.label}</span>
                </button>
              ))}
              <button
                type="button"
                data-recent-spots-clear="true"
                aria-label="Clear recent spots"
                title="Clear recent spots"
                onClick={clearRecentSpots}
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-fg-muted hover:bg-surface hover:text-fg active:bg-surface desk:size-9"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 @[28rem]:flex-nowrap">
            <div className="flex min-w-0 items-center gap-2 text-xs text-fg-soft">
              <MapPin className="size-4 shrink-0 text-accent" aria-hidden="true" />
              <span className="truncate tabular-nums">
                <strong className="font-semibold text-fg">{totalVisibleCount}</strong>{" "}
                <span className="hidden @[26rem]:inline">located entries</span>
                {selectedRecord && !selectedPlace ? (
                  <span className="text-accent"> · {selectedRecord.name} not on map</span>
                ) : !basemap ? (
                  <span className="text-fg-muted"> · Loading coastline…</span>
                ) : null}
              </span>
              {visibleUnlocatedRecords.length > 0 ? (
                <button
                  type="button"
                  data-atlas-unlocated-toggle="true"
                  aria-expanded={unlocatedOpen}
                  aria-haspopup="dialog"
                  aria-label={`${visibleUnlocatedRecords.length} unlocated entries not placed on the map`}
                  onClick={() => {
                    setFiltersOpen(false);
                    setLayersOpen(false);
                    setOpenMarkerId(null);
                    setUnlocatedOpen((prev) => !prev);
                  }}
                  className={`inline-flex min-h-11 shrink-0 items-center rounded-full border px-2 text-xs font-medium whitespace-nowrap tabular-nums transition-colors desk:min-h-8 ${
                    unlocatedOpen
                      ? "border-accent bg-highlight text-accent"
                      : "border-border bg-surface text-fg-soft hover:border-accent hover:text-fg"
                  }`}
                >
                  <span>{visibleUnlocatedRecords.length} unlocated</span>
                </button>
              ) : null}
            </div>

            <div className="flex shrink-0 items-center gap-1 @[38rem]:gap-2">
              <button
                type="button"
                data-world-history-toggle="true"
                aria-pressed={filters.showWorldHistory}
                aria-label={
                  filters.showWorldHistory
                    ? "Hide broader world history events"
                    : "Show broader world history events"
                }
                title={
                  filters.showWorldHistory
                    ? "World history shown — click for biblical history only"
                    : "Biblical history only — click to show world history context"
                }
                onClick={() => {
                  setFiltersOpen(false);
                  setLayersOpen(false);
                  setUnlocatedOpen(false);
                  toggleWorldHistory();
                }}
                className={`inline-flex size-11 items-center justify-center gap-1 rounded-md border text-xs font-medium transition-colors desk:size-10 @[38rem]:size-auto @[38rem]:min-h-11 desk:@[38rem]:min-h-10 @[38rem]:px-3 ${
                  filters.showWorldHistory
                    ? "border-accent bg-highlight text-fg"
                    : "border-border bg-surface text-fg-soft hover:bg-inset hover:text-fg"
                }`}
              >
                <Globe className="size-4 shrink-0" aria-hidden="true" />
                <span className="hidden @[38rem]:inline">World</span>
              </button>

              <button
                type="button"
                data-filters-toggle="true"
                aria-haspopup="dialog"
                aria-expanded={filtersOpen}
                aria-label="Filters and lenses"
                title="Filters and lenses"
                onClick={() => {
                  setUnlocatedOpen(false);
                  setLayersOpen(false);
                  setFiltersOpen((open) => !open);
                }}
                className={`relative inline-flex size-11 items-center justify-center gap-1 rounded-md border text-xs font-medium transition-colors desk:size-10 @[38rem]:size-auto @[38rem]:min-h-11 desk:@[38rem]:min-h-10 @[38rem]:px-3 ${
                  filtersOpen || activeFilterCount > 0
                    ? "border-accent bg-highlight text-fg"
                    : "border-border bg-surface text-fg hover:bg-inset"
                }`}
              >
                <SlidersHorizontal className="size-4 shrink-0" aria-hidden="true" />
                <span className="hidden @[38rem]:inline">Filters</span>
                {activeFilterCount > 0 ? (
                  <span className="absolute -top-1 -right-1 inline-flex min-w-5 items-center justify-center rounded-full bg-accent-solid px-1 text-xs leading-4 font-semibold text-on-accent tabular-nums @[38rem]:static">
                    {activeFilterCount}
                  </span>
                ) : null}
              </button>

              <button
                type="button"
                data-arcs-toggle="true"
                aria-pressed={showArcs}
                aria-label="Toggle relationship arcs"
                title={
                  selectedRecord
                    ? "Toggle geographic links to related entries"
                    : "Select a pin to show geographic links"
                }
                onClick={toggleShowArcs}
                className={`inline-flex size-11 items-center justify-center gap-1 rounded-md border text-xs font-medium transition-colors desk:size-10 @[38rem]:size-auto @[38rem]:min-h-11 desk:@[38rem]:min-h-10 @[38rem]:px-3 ${
                  showArcs
                    ? "border-accent bg-highlight text-fg"
                    : "border-border bg-surface text-fg hover:bg-inset"
                }`}
              >
                <GitFork className="size-4 shrink-0" aria-hidden="true" />
                <span className="hidden @[38rem]:inline">Links</span>
              </button>

              <button
                type="button"
                data-atlas-layers-toggle="true"
                aria-haspopup="dialog"
                aria-expanded={layersOpen}
                aria-label="Map style and layers"
                title="Map style (Classic, Topography, Satellite) and detail layers"
                onClick={() => {
                  setFiltersOpen(false);
                  setUnlocatedOpen(false);
                  setOpenMarkerId(null);
                  setLayersOpen((open) => !open);
                }}
                className={`relative inline-flex size-11 items-center justify-center gap-1 rounded-md border text-xs font-medium transition-colors desk:size-10 @[38rem]:size-auto @[38rem]:min-h-11 desk:@[38rem]:min-h-10 @[38rem]:px-3 ${
                  layersOpen || hasCustomAtlasLayers(layers)
                    ? "border-accent bg-highlight text-fg"
                    : "border-border bg-surface text-fg hover:bg-inset"
                }`}
              >
                <Layers className="size-4 shrink-0" aria-hidden="true" />
                <span className="hidden @[38rem]:inline">Layers</span>
                {layers.basemap !== "classic" ? (
                  <span className="absolute -top-1 -right-1 inline-flex items-center justify-center rounded-full bg-accent-solid px-1.5 text-[10px] leading-4 font-semibold text-on-accent @[38rem]:static">
                    {activeBasemapOption.shortLabel}
                  </span>
                ) : null}
              </button>

              <button
                type="button"
                aria-label="Zoom out"
                title="Zoom out"
                onClick={() =>
                  flyTo(
                    zoomAtlasAt(
                      viewRef.current,
                      sizeRef.current.width / 2,
                      sizeRef.current.height / 2,
                      0.65,
                      sizeRef.current.width,
                      sizeRef.current.height,
                    ),
                    220,
                  )
                }
                className="inline-flex size-11 items-center justify-center rounded-md border border-border bg-surface text-fg hover:bg-inset active:bg-inset desk:size-10"
              >
                <Minus className="size-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                aria-label="Zoom in"
                title="Zoom in"
                onClick={() =>
                  flyTo(
                    zoomAtlasAt(
                      viewRef.current,
                      sizeRef.current.width / 2,
                      sizeRef.current.height / 2,
                      1.55,
                      sizeRef.current.width,
                      sizeRef.current.height,
                    ),
                    220,
                  )
                }
                className="inline-flex size-11 items-center justify-center rounded-md border border-border bg-surface text-fg hover:bg-inset active:bg-inset desk:size-10"
              >
                <Plus className="size-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                aria-label="Reset map view"
                title="Reset to Biblical World"
                onClick={() => {
                  setOpenMarkerId(null);
                  setOnlyChapter(false);
                  setOnlySlice(false);
                  setEraId("all");
                  flyTo(DEFAULT_ATLAS_VIEW);
                }}
                className="inline-flex size-11 items-center justify-center rounded-md border border-border bg-surface text-fg hover:bg-inset active:bg-inset desk:size-10"
              >
                <RotateCcw className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {!narrow && selectedId ? (
        <div className="hidden w-80 shrink-0 desk:block">
          <DetailPanel />
        </div>
      ) : null}
    </section>
  );
}
