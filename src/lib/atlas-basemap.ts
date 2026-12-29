import { feature, mesh } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import { ATLAS_EMPIRES, type AtlasEmpire } from "@/data/atlas-empires";
import {
  ATLAS_LAKES,
  ATLAS_RIVERS,
  ATLAS_ROADS,
  ATLAS_TERRAINS,
  type AtlasRiver,
  type AtlasRoad,
  type AtlasTerrainRegion,
} from "@/data/atlas-geography";
import { lonLatToWorld } from "@/lib/atlas-viewport";

export interface ProjectedRing {
  /** Flat interleaved normalized Mercator coordinates [wx0, wy0, wx1, wy1, ...]. */
  coords: Float32Array;
  minWx: number;
  maxWx: number;
  minWy: number;
  maxWy: number;
}

export interface ProjectedPolygon {
  rings: ProjectedRing[];
  minWx: number;
  maxWx: number;
  minWy: number;
  maxWy: number;
}

export interface ProjectedRiver {
  id: string;
  tier: AtlasRiver["tier"];
  minZoom: number;
  coords: Float32Array;
  minWx: number;
  maxWx: number;
  minWy: number;
  maxWy: number;
}

export interface ProjectedLake {
  id: string;
  minZoom: number;
  ring: ProjectedRing;
}

export interface ProjectedEmpire {
  empire: AtlasEmpire;
  rings: ProjectedRing[];
  minWx: number;
  maxWx: number;
  minWy: number;
  maxWy: number;
}

export interface ProjectedRoad {
  road: AtlasRoad;
  ring: ProjectedRing;
}

export interface ProjectedTerrain {
  terrain: AtlasTerrainRegion;
  ring: ProjectedRing;
}

export interface AtlasBasemap {
  land: ProjectedPolygon[];
  borders: ProjectedRing[];
  lakes: ProjectedLake[];
  rivers: ProjectedRiver[];
  roads: ProjectedRoad[];
  terrains: ProjectedTerrain[];
  empires: ProjectedEmpire[];
}

function shiftRingX(ring: ProjectedRing, dx: number): ProjectedRing {
  if (dx === 0) return ring;
  const coords = new Float32Array(ring.coords.length);
  for (let i = 0; i < ring.coords.length; i += 2) {
    coords[i] = ring.coords[i] + dx;
    coords[i + 1] = ring.coords[i + 1];
  }
  return {
    coords,
    minWx: ring.minWx + dx,
    maxWx: ring.maxWx + dx,
    minWy: ring.minWy,
    maxWy: ring.maxWy,
  };
}

function projectCoordList(points: readonly (readonly [number, number])[]): ProjectedRing {
  const coords = new Float32Array(points.length * 2);
  let minWx = Infinity;
  let maxWx = -Infinity;
  let minWy = Infinity;
  let maxWy = -Infinity;
  let prevWx = 0;
  let isPolarWrap = false;
  for (let i = 0; i < points.length; i += 1) {
    const [lon, lat] = points[i];
    if (lat <= -83) isPolarWrap = true;
    const raw = lonLatToWorld(lon, lat);
    let wx = raw.wx;
    if (i > 0 && !isPolarWrap) {
      while (wx - prevWx > 0.5) wx -= 1;
      while (wx - prevWx < -0.5) wx += 1;
    }
    prevWx = wx;
    coords[i * 2] = wx;
    coords[i * 2 + 1] = raw.wy;
    if (wx < minWx) minWx = wx;
    if (wx > maxWx) maxWx = wx;
    if (raw.wy < minWy) minWy = raw.wy;
    if (raw.wy > maxWy) maxWy = raw.wy;
  }
  const ring: ProjectedRing = { coords, minWx, maxWx, minWy, maxWy };
  if (isPolarWrap || !Number.isFinite(minWx) || !Number.isFinite(maxWx)) return ring;
  const shift = -Math.floor((minWx + maxWx) / 2);
  return shiftRingX(ring, shift);
}

function convertPolygon(rawRings: number[][][]): ProjectedPolygon {
  const projected = rawRings.map((ring) => projectCoordList(ring as unknown as [number, number][]));
  const outer = projected[0];
  const rings = projected.map((ring, idx) => {
    if (idx === 0 || !outer) return ring;
    let dx = 0;
    while ((ring.minWx + ring.maxWx) / 2 + dx < outer.minWx) dx += 1;
    while ((ring.minWx + ring.maxWx) / 2 + dx > outer.maxWx) dx -= 1;
    return shiftRingX(ring, dx);
  });
  let minWx = Infinity;
  let maxWx = -Infinity;
  let minWy = Infinity;
  let maxWy = -Infinity;
  for (const ring of rings) {
    if (ring.minWx < minWx) minWx = ring.minWx;
    if (ring.maxWx > maxWx) maxWx = ring.maxWx;
    if (ring.minWy < minWy) minWy = ring.minWy;
    if (ring.maxWy > maxWy) maxWy = ring.maxWy;
  }
  return { rings, minWx, maxWx, minWy, maxWy };
}

let cachedPromise: Promise<AtlasBasemap> | null = null;

export function loadAtlasBasemap(): Promise<AtlasBasemap> {
  if (cachedPromise) return cachedPromise;
  cachedPromise = import("world-atlas/countries-50m.json").then((mod) => {
    const topo = (mod.default ?? mod) as unknown as Topology<{
      land: GeometryCollection;
      countries: GeometryCollection;
    }>;
    const geo = feature(topo, topo.objects.land);
    const land: ProjectedPolygon[] = [];

    if (geo.type === "FeatureCollection") {
      for (const f of geo.features) {
        if (!f.geometry) continue;
        if (f.geometry.type === "Polygon") {
          land.push(convertPolygon(f.geometry.coordinates));
        } else if (f.geometry.type === "MultiPolygon") {
          for (const poly of f.geometry.coordinates) {
            land.push(convertPolygon(poly));
          }
        }
      }
    }

    const borderMesh = mesh(topo, topo.objects.countries, (a, b) => a !== b);
    const borders: ProjectedRing[] = [];
    if (borderMesh.type === "MultiLineString") {
      for (const line of borderMesh.coordinates) {
        if (line.length >= 2) {
          borders.push(projectCoordList(line as unknown as [number, number][]));
        }
      }
    }

    const lakes: ProjectedLake[] = ATLAS_LAKES.map((lake) => ({
      id: lake.id,
      minZoom: lake.minZoom,
      ring: projectCoordList(lake.points),
    }));

    const rivers: ProjectedRiver[] = ATLAS_RIVERS.map((river) => {
      const projected = projectCoordList(river.points);
      return {
        id: river.id,
        tier: river.tier,
        minZoom: river.minZoom,
        coords: projected.coords,
        minWx: projected.minWx,
        maxWx: projected.maxWx,
        minWy: projected.minWy,
        maxWy: projected.maxWy,
      };
    });

    const roads: ProjectedRoad[] = ATLAS_ROADS.map((road) => ({
      road,
      ring: projectCoordList(road.points),
    }));

    const terrains: ProjectedTerrain[] = ATLAS_TERRAINS.map((terrain) => ({
      terrain,
      ring: projectCoordList(terrain.points),
    }));

    const empires: ProjectedEmpire[] = ATLAS_EMPIRES.map((empire) => {
      const rings = empire.rings.map((ring) => projectCoordList(ring));
      let minWx = Infinity;
      let maxWx = -Infinity;
      let minWy = Infinity;
      let maxWy = -Infinity;
      for (const ring of rings) {
        if (ring.minWx < minWx) minWx = ring.minWx;
        if (ring.maxWx > maxWx) maxWx = ring.maxWx;
        if (ring.minWy < minWy) minWy = ring.minWy;
        if (ring.maxWy > maxWy) maxWy = ring.maxWy;
      }
      return { empire, rings, minWx, maxWx, minWy, maxWy };
    });

    return { land, borders, lakes, rivers, roads, terrains, empires };
  });
  return cachedPromise;
}
