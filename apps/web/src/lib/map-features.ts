/** Build GeoJSON FeatureCollections for the mesh map. Colours are resolved token values passed in. */
import { capabilityOf, CAPABILITY_TOKEN } from "./hospitals";
import type { HospitalState, LatLon } from "./seed";

export interface FC {
  type: "FeatureCollection";
  features: Array<{
    type: "Feature";
    id?: number;
    properties: Record<string, string | number | boolean>;
    geometry: { type: "Point"; coordinates: [number, number] } | { type: "LineString"; coordinates: Array<[number, number]> };
  }>;
}

export interface MapPoint extends LatLon {
  id: string;
  label: string;
  detail?: string;
}

export interface MapLine {
  id: string;
  points: LatLon[];
  label: string;
}

const pt = (p: LatLon): [number, number] => [p.lon, p.lat];

export function hospitalFC(list: HospitalState[], colours: Record<string, string>): FC {
  return {
    type: "FeatureCollection",
    features: list.map((h, i) => {
      const cap = capabilityOf(h);
      return {
        type: "Feature",
        id: i,
        properties: {
          id: h.hfr_id,
          label: h.name,
          detail: `${h.tpl_tier.replace(/_/g, " ")} · CT ${h.ct_functional ? "up" : "down"} · ICU vents ${h.icu_ventilators_free} · ${h.source === "live" ? "live" : "seed bootstrap"}`,
          colour: colours[CAPABILITY_TOKEN[cap]] ?? "",
          chc: h.tpl_tier === "LEVEL_4_CHC",
        },
        geometry: { type: "Point", coordinates: pt(h) },
      };
    }),
  };
}

export function pointsFC(list: MapPoint[]): FC {
  return {
    type: "FeatureCollection",
    features: list.map((p, i) => ({
      type: "Feature",
      id: i,
      properties: { id: p.id, label: p.label, detail: p.detail ?? "" },
      geometry: { type: "Point", coordinates: pt(p) },
    })),
  };
}

export function linesFC(list: MapLine[]): FC {
  return {
    type: "FeatureCollection",
    features: list
      .filter((l) => l.points.length >= 2)
      .map((l, i) => ({
        type: "Feature",
        id: i,
        properties: { id: l.id, label: l.label },
        geometry: { type: "LineString", coordinates: l.points.map(pt) },
      })),
  };
}
