import type { LatLon } from "./seed";

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/**
 * Normalise a route polyline from a route.decided payload. Accepts
 * `[[lon,lat],...]` (GeoJSON order), `[{lat,lon}|{lat,lng}]`, or a GeoJSON LineString / Feature.
 */
export function normalizePolyline(raw: unknown): LatLon[] {
  if (!raw) return [];
  if (typeof raw === "object" && !Array.isArray(raw)) {
    const o = raw as Record<string, unknown>;
    if (o.type === "Feature") return normalizePolyline(o.geometry);
    if (Array.isArray(o.coordinates)) return normalizePolyline(o.coordinates);
    return [];
  }
  if (!Array.isArray(raw)) return [];
  const out: LatLon[] = [];
  for (const p of raw) {
    if (Array.isArray(p) && isNum(p[0]) && isNum(p[1])) out.push({ lon: p[0], lat: p[1] });
    else if (p && typeof p === "object") {
      const o = p as Record<string, unknown>;
      const lon = isNum(o.lon) ? o.lon : isNum(o.lng) ? o.lng : undefined;
      if (isNum(o.lat) && lon !== undefined) out.push({ lat: o.lat, lon });
    }
  }
  return out;
}

export function readLatLon(o: Record<string, unknown> | null | undefined): LatLon | null {
  if (!o) return null;
  const lon = isNum(o.lon) ? o.lon : isNum(o.lng) ? o.lng : null;
  return isNum(o.lat) && lon !== null ? { lat: o.lat, lon } : null;
}

export interface Bounds {
  minLat: number;
  maxLat: number;
  minLon: number;
  maxLon: number;
}

export function boundsOf(points: LatLon[], padDeg = 0.04): Bounds {
  const lats = points.map((p) => p.lat);
  const lons = points.map((p) => p.lon);
  return {
    minLat: Math.min(...lats) - padDeg,
    maxLat: Math.max(...lats) + padDeg,
    minLon: Math.min(...lons) - padDeg,
    maxLon: Math.max(...lons) + padDeg,
  };
}

/** Equirectangular projection into a w×h box (used by the no-WebGL schematic fallback). */
export function project(p: LatLon, b: Bounds, w: number, h: number): { x: number; y: number } {
  const x = ((p.lon - b.minLon) / (b.maxLon - b.minLon)) * w;
  const y = h - ((p.lat - b.minLat) / (b.maxLat - b.minLat)) * h;
  return { x, y };
}
