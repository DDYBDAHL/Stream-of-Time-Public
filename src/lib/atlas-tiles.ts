import type { AtlasBasemapStyle } from "./atlas-layers.ts";
import { clamp, lonLatToWorld, worldSizeAtZoom, type AtlasView } from "./atlas-viewport.ts";

export const ATLAS_TILE_MAX_ZOOM = 11;
export const ATLAS_TILE_MIN_ZOOM = 1;
const MAX_CACHE_ENTRIES = 240;
const ERROR_RETRY_COOLDOWN_MS = 15_000;
const MAX_PARENT_FALLBACK_LEVELS = 3;

export interface VisibleTile {
  z: number;
  tx: number;
  ty: number;
  sx: number;
  sy: number;
  size: number;
}

export interface ParentTileCrop {
  z: number;
  tx: number;
  ty: number;
  cropX: number;
  cropY: number;
  cropSize: number;
}

export interface DrawTilesResult {
  visibleCount: number;
  loadedCount: number;
  loadingCount: number;
  failedCount: number;
  hasAnyLoaded: boolean;
  hasAllFailed: boolean;
}

export function tileUrlForStyle(
  style: AtlasBasemapStyle,
  z: number,
  x: number,
  y: number,
): string | null {
  if (style === "topography") {
    return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/${z}/${y}/${x}`;
  }
  if (style === "satellite") {
    return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;
  }
  return null;
}

export function computeVisibleTiles(
  view: AtlasView,
  width: number,
  height: number,
  maxTileZoom = ATLAS_TILE_MAX_ZOOM,
): { tileZoom: number; tiles: VisibleTile[] } {
  if (width <= 0 || height <= 0) {
    return { tileZoom: ATLAS_TILE_MIN_ZOOM, tiles: [] };
  }
  const tileZoom = clamp(Math.round(view.zoom), ATLAS_TILE_MIN_ZOOM, maxTileZoom);
  const tilesPerAxis = Math.pow(2, tileZoom);
  const worldScale = worldSizeAtZoom(view.zoom);
  const tileScreenSize = worldScale / tilesPerAxis;
  const center = lonLatToWorld(view.lon, view.lat);
  const halfW = width / 2;
  const halfH = height / 2;

  const minWx = center.wx - halfW / worldScale;
  const maxWx = center.wx + halfW / worldScale;
  const minWy = center.wy - halfH / worldScale;
  const maxWy = center.wy + halfH / worldScale;

  const startTx = Math.floor(minWx * tilesPerAxis);
  const endTx = Math.floor(maxWx * tilesPerAxis);
  const startTy = Math.max(0, Math.floor(minWy * tilesPerAxis));
  const endTy = Math.min(tilesPerAxis - 1, Math.floor(maxWy * tilesPerAxis));

  const tiles: VisibleTile[] = [];
  for (let rawTx = startTx; rawTx <= endTx; rawTx += 1) {
    const wrappedTx = ((rawTx % tilesPerAxis) + tilesPerAxis) % tilesPerAxis;
    const tileMinWx = rawTx / tilesPerAxis;
    const sx = halfW + (tileMinWx - center.wx) * worldScale;
    for (let ty = startTy; ty <= endTy; ty += 1) {
      const tileMinWy = ty / tilesPerAxis;
      const sy = halfH + (tileMinWy - center.wy) * worldScale;
      tiles.push({
        z: tileZoom,
        tx: wrappedTx,
        ty,
        sx,
        sy,
        size: tileScreenSize,
      });
    }
  }

  return { tileZoom, tiles };
}

export function parentTileCrop(
  z: number,
  tx: number,
  ty: number,
  parentZ: number,
): ParentTileCrop {
  const delta = Math.max(0, z - parentZ);
  const divisor = Math.pow(2, delta);
  const ptx = Math.floor(tx / divisor);
  const pty = Math.floor(ty / divisor);
  const cropSize = 1 / divisor;
  return {
    z: parentZ,
    tx: ptx,
    ty: pty,
    cropX: (tx - ptx * divisor) * cropSize,
    cropY: (ty - pty * divisor) * cropSize,
    cropSize,
  };
}

interface TileEntry {
  status: "loading" | "loaded" | "error";
  img: HTMLImageElement | null;
  failedAt: number;
}

function tileKey(style: AtlasBasemapStyle, z: number, tx: number, ty: number): string {
  return `${style}:${z}/${tx}/${ty}`;
}

export class AtlasTileCache {
  private entries = new Map<string, TileEntry>();
  private maxEntries: number;

  constructor(maxEntries = MAX_CACHE_ENTRIES) {
    this.maxEntries = maxEntries;
  }

  private touch(key: string, entry: TileEntry): void {
    this.entries.delete(key);
    this.entries.set(key, entry);
  }

  private evictIfNeeded(): void {
    while (this.entries.size > this.maxEntries) {
      const oldestKey = this.entries.keys().next().value;
      if (oldestKey === undefined) break;
      const oldest = this.entries.get(oldestKey);
      if (oldest?.status === "loading" && oldest.img) {
        oldest.img.onload = null;
        oldest.img.onerror = null;
      }
      this.entries.delete(oldestKey);
    }
  }

  private requestTile(
    style: AtlasBasemapStyle,
    z: number,
    tx: number,
    ty: number,
    onTileReady: () => void,
  ): TileEntry {
    const key = tileKey(style, z, tx, ty);
    const existing = this.entries.get(key);
    const now = Date.now();
    if (existing) {
      if (existing.status === "error" && now - existing.failedAt >= ERROR_RETRY_COOLDOWN_MS) {
        this.entries.delete(key);
      } else {
        this.touch(key, existing);
        return existing;
      }
    }

    const url = tileUrlForStyle(style, z, tx, ty);
    if (!url || typeof Image === "undefined") {
      const errEntry: TileEntry = { status: "error", img: null, failedAt: now };
      this.entries.set(key, errEntry);
      this.evictIfNeeded();
      return errEntry;
    }

    const img = new Image();
    img.decoding = "async";
    img.referrerPolicy = "no-referrer";
    const entry: TileEntry = { status: "loading", img, failedAt: 0 };
    this.entries.set(key, entry);
    this.evictIfNeeded();

    img.onload = () => {
      const current = this.entries.get(key);
      if (current !== entry) return;
      entry.status = "loaded";
      onTileReady();
    };
    img.onerror = () => {
      const current = this.entries.get(key);
      if (current !== entry) return;
      entry.status = "error";
      entry.img = null;
      entry.failedAt = Date.now();
      onTileReady();
    };
    img.src = url;
    return entry;
  }

  private findAncestor(
    style: AtlasBasemapStyle,
    z: number,
    tx: number,
    ty: number,
  ): { entry: TileEntry; crop: ParentTileCrop } | null {
    for (let step = 1; step <= MAX_PARENT_FALLBACK_LEVELS; step += 1) {
      const parentZ = z - step;
      if (parentZ < ATLAS_TILE_MIN_ZOOM) break;
      const crop = parentTileCrop(z, tx, ty, parentZ);
      const key = tileKey(style, crop.z, crop.tx, crop.ty);
      const candidate = this.entries.get(key);
      if (candidate?.status === "loaded" && candidate.img && candidate.img.complete && candidate.img.naturalWidth > 0) {
        this.touch(key, candidate);
        return { entry: candidate, crop };
      }
    }
    return null;
  }

  drawTiles(
    ctx: CanvasRenderingContext2D,
    style: AtlasBasemapStyle,
    view: AtlasView,
    width: number,
    height: number,
    onTileReady: () => void,
  ): DrawTilesResult {
    if (style === "classic") {
      return {
        visibleCount: 0,
        loadedCount: 0,
        loadingCount: 0,
        failedCount: 0,
        hasAnyLoaded: false,
        hasAllFailed: false,
      };
    }

    const { tiles } = computeVisibleTiles(view, width, height);
    let loadedCount = 0;
    let loadingCount = 0;
    let failedCount = 0;
    let drawnFallbackCount = 0;

    // Slight overlap avoids 1px hairlines between adjacent scaled raster tiles.
    const seamPad = 0.6;

    for (const tile of tiles) {
      const entry = this.requestTile(style, tile.z, tile.tx, tile.ty, onTileReady);
      if (entry.status === "loaded" && entry.img && entry.img.complete && entry.img.naturalWidth > 0) {
        ctx.drawImage(entry.img, tile.sx, tile.sy, tile.size + seamPad, tile.size + seamPad);
        loadedCount += 1;
        continue;
      }

      const ancestor = this.findAncestor(style, tile.z, tile.tx, tile.ty);
      if (ancestor?.entry.img) {
        const iw = ancestor.entry.img.naturalWidth;
        const ih = ancestor.entry.img.naturalHeight;
        ctx.drawImage(
          ancestor.entry.img,
          ancestor.crop.cropX * iw,
          ancestor.crop.cropY * ih,
          ancestor.crop.cropSize * iw,
          ancestor.crop.cropSize * ih,
          tile.sx,
          tile.sy,
          tile.size + seamPad,
          tile.size + seamPad,
        );
        drawnFallbackCount += 1;
      }

      if (entry.status === "loading") loadingCount += 1;
      else if (entry.status === "error") failedCount += 1;
    }

    const visibleCount = tiles.length;
    const hasAnyLoaded = loadedCount > 0 || drawnFallbackCount > 0;
    const hasAllFailed = visibleCount > 0 && failedCount === visibleCount && !hasAnyLoaded;

    return {
      visibleCount,
      loadedCount,
      loadingCount,
      failedCount,
      hasAnyLoaded,
      hasAllFailed,
    };
  }
}
