"use client";
import "maplibre-gl/dist/maplibre-gl.css";
import type { GeoJSONSource, Map as MLMap, MapLayerMouseEvent } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import { useCssVars } from "@/hooks/use-css-var";
import { boundsOf } from "@/lib/geo";
import { hospitalFC, linesFC, pointsFC, type FC, type MapLine, type MapPoint } from "@/lib/map-features";
import { NH16_POLYLINE, type HospitalState } from "@/lib/seed";
import { geodesicRing, NH16_CHAINAGE_MARKERS, type TacticalVectors } from "./corridor-geometry";
import type { M10StagingPlan } from "./corridor-staging";
import { baseStyle } from "./map-style";
import { SchematicMap } from "./SchematicMap";

const VARS = [
  "--bg-canvas-warm",
  "--bg-surface",
  "--ink-primary",
  "--ink-secondary",
  "--ink-muted",
  "--border-hairline",
  "--accent-indigo",
  "--accent-gemini-sky",
  "--accent-link",
  "--state-p1-critical",
  "--state-p2-urgent",
  "--state-p3-ready",
  "--state-rahat-sealed",
  "--brand-gold",
  "--action-primary",
] as const;

export interface MeshLayers {
  hospitals: HospitalState[];
  incidents: MapPoint[];
  ambulances: MapPoint[];
  rakshaks: MapPoint[];
  leases: MapPoint[];
  routes: MapLine[];
}

interface PolyFC {
  type: "FeatureCollection";
  features: Array<{
    type: "Feature";
    id?: number;
    properties: Record<string, string | number | boolean>;
    geometry: { type: "Polygon"; coordinates: Array<Array<[number, number]>> };
  }>;
}

const SOURCES = [
  "nh16",
  "chainage",
  "staging-hotspot-rings",
  "staging-hotspots",
  "staging-vectors",
  "staging-targets",
  "rakshak-rings",
  "atcs-rings",
  "rejected-route",
  "routes",
  "pitstops",
  "optimal-target",
  "hospitals",
  "rakshaks",
  "ambulances",
  "leases",
  "incidents",
] as const;

const CLICKABLE = [
  "hospitals",
  "incidents",
  "ambulances",
  "rakshaks",
  "leases",
  "staging-hotspots",
  "staging-targets",
] as const;

function ringsFC(centers: MapPoint[], radiusMeters: number): PolyFC {
  return {
    type: "FeatureCollection",
    features: centers.map((c, idx) => ({
      type: "Feature",
      id: idx,
      properties: { id: c.id, label: c.label },
      geometry: { type: "Polygon", coordinates: [geodesicRing(c, radiusMeters, 48)] },
    })),
  };
}

function incidentsPointsFC(items: MapPoint[], selectedIncidentId: string | null): FC {
  return {
    type: "FeatureCollection",
    features: items.map((p, idx) => ({
      type: "Feature",
      id: idx,
      properties: {
        id: p.id,
        label: p.label,
        detail: p.detail ?? "",
        selected: p.id === selectedIncidentId,
      },
      geometry: { type: "Point", coordinates: [p.lon, p.lat] },
    })),
  };
}

function popupNode(label: string, detail: string): HTMLElement {
  const root = document.createElement("div");
  root.style.color = "var(--ink-primary)";
  const t = document.createElement("strong");
  t.textContent = label;
  const d = document.createElement("p");
  d.style.marginTop = "2px";
  d.style.color = "var(--ink-secondary)";
  d.textContent = detail;
  root.append(t, d);
  return root;
}

function addLayers(map: MLMap) {
  const empty: FC = { type: "FeatureCollection", features: [] };
  for (const s of SOURCES) map.addSource(s, { type: "geojson", data: empty });

  map.addLayer({
    id: "nh16-casing",
    type: "line",
    source: "nh16",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-width": 8, "line-opacity": 0.6 },
  });
  map.addLayer({
    id: "nh16",
    type: "line",
    source: "nh16",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-width": 3.5 },
  });

  map.addLayer({
    id: "staging-hotspot-fill",
    type: "fill",
    source: "staging-hotspot-rings",
    paint: { "fill-opacity": 0.14 },
  });
  map.addLayer({
    id: "staging-hotspot-stroke",
    type: "line",
    source: "staging-hotspot-rings",
    paint: { "line-width": 1.75, "line-dasharray": [2, 2] },
  });
  map.addLayer({
    id: "staging-vectors",
    type: "line",
    source: "staging-vectors",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-width": 2.75, "line-dasharray": [3, 2] },
  });
  map.addLayer({
    id: "staging-hotspots",
    type: "circle",
    source: "staging-hotspots",
    paint: { "circle-radius": 5, "circle-stroke-width": 1.5 },
  });
  map.addLayer({
    id: "staging-targets",
    type: "circle",
    source: "staging-targets",
    paint: { "circle-radius": 6.5, "circle-stroke-width": 2.5 },
  });

  map.addLayer({
    id: "rakshak-ring-fill",
    type: "fill",
    source: "rakshak-rings",
    paint: { "fill-opacity": 0.1 },
  });
  map.addLayer({
    id: "rakshak-ring-stroke",
    type: "line",
    source: "rakshak-rings",
    paint: { "line-width": 1.75, "line-dasharray": [3, 2] },
  });

  map.addLayer({
    id: "atcs-ring-fill",
    type: "fill",
    source: "atcs-rings",
    paint: { "fill-opacity": 0.2 },
  });
  map.addLayer({
    id: "atcs-ring-stroke",
    type: "line",
    source: "atcs-rings",
    paint: { "line-width": 2, "line-dasharray": [2, 2] },
  });

  map.addLayer({
    id: "rejected-route",
    type: "line",
    source: "rejected-route",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-width": 3, "line-dasharray": [2, 2], "line-opacity": 0.9 },
  });

  map.addLayer({
    id: "routes-glow",
    type: "line",
    source: "routes",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-width": 10, "line-opacity": 0.28 },
  });
  map.addLayer({
    id: "routes",
    type: "line",
    source: "routes",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-width": 4.5 },
  });

  map.addLayer({
    id: "chainage",
    type: "circle",
    source: "chainage",
    paint: { "circle-radius": 3.5, "circle-stroke-width": 1.5 },
  });

  map.addLayer({
    id: "pitstops",
    type: "circle",
    source: "pitstops",
    paint: { "circle-radius": 14, "circle-opacity": 0.18, "circle-stroke-width": 2 },
  });

  map.addLayer({
    id: "optimal-target",
    type: "circle",
    source: "optimal-target",
    paint: { "circle-radius": 14, "circle-opacity": 0, "circle-stroke-width": 2 },
  });

  map.addLayer({
    id: "rakshaks",
    type: "circle",
    source: "rakshaks",
    paint: { "circle-radius": 3.5, "circle-stroke-width": 1, "circle-opacity": 0.85 },
  });

  map.addLayer({
    id: "hospitals",
    type: "circle",
    source: "hospitals",
    paint: {
      "circle-radius": ["case", ["get", "chc"], 6, 8.5],
      "circle-stroke-width": 2,
      "circle-color": ["get", "colour"],
    },
  });

  map.addLayer({
    id: "ambulances",
    type: "circle",
    source: "ambulances",
    paint: { "circle-radius": 5.5, "circle-stroke-width": 2 },
  });

  map.addLayer({
    id: "leases-halo",
    type: "circle",
    source: "leases",
    paint: { "circle-radius": 14, "circle-opacity": 0.22 },
  });
  map.addLayer({
    id: "leases",
    type: "circle",
    source: "leases",
    paint: { "circle-radius": 6.5, "circle-stroke-width": 2 },
  });

  map.addLayer({
    id: "incidents-halo",
    type: "circle",
    source: "incidents",
    paint: {
      "circle-radius": ["case", ["boolean", ["get", "selected"], false], 20, 12],
      "circle-opacity": ["case", ["boolean", ["get", "selected"], false], 0.28, 0.14],
    },
  });
  map.addLayer({
    id: "incidents",
    type: "circle",
    source: "incidents",
    paint: {
      "circle-radius": ["case", ["boolean", ["get", "selected"], false], 9.5, 7.5],
      "circle-stroke-width": 2.5,
    },
  });
}

export function MeshMap({
  layers,
  vectors = null,
  staging = null,
  selectedIncidentId = null,
  tiles,
  fitTrigger = 0,
  onSelectIncident,
}: {
  layers: MeshLayers;
  vectors?: TacticalVectors | null;
  staging?: M10StagingPlan | null;
  selectedIncidentId?: string | null;
  tiles: boolean;
  fitTrigger?: number;
  onSelectIncident?: (id: string) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const popupRef = useRef<{ remove: () => void } | null>(null);
  const prevSelectedRef = useRef<string | null>(null);
  const initialMountRef = useRef(true);
  const selectRef = useRef(onSelectIncident);
  selectRef.current = onSelectIncident;
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const c = useCssVars(VARS);

  useEffect(() => {
    let cancelled = false;
    let map: MLMap | null = null;
    void (async () => {
      const ml = (await import("maplibre-gl")).default;
      if (cancelled || !el.current) return;
      const cs = getComputedStyle(document.documentElement);
      const night = document.documentElement.getAttribute("data-theme") === "night-command";
      const b = boundsOf(NH16_POLYLINE, 0.08);
      try {
        map = new ml.Map({
          container: el.current,
          style: baseStyle(cs.getPropertyValue("--bg-canvas-warm").trim(), night, tiles),
          bounds: [b.minLon, b.minLat, b.maxLon, b.maxLat],
          attributionControl: { compact: true },
          cooperativeGestures: false,
        });
      } catch {
        setFailed(true);
        return;
      }
      map.addControl(new ml.NavigationControl({ showCompass: false }), "bottom-right");
      map.on("error", () => undefined);
      map.on("load", () => {
        if (!map) return;
        addLayers(map);
        for (const id of CLICKABLE) {
          map.on("click", id, (e: MapLayerMouseEvent) => {
            const f = e.features?.[0];
            if (!f || !map) return;
            const p = f.properties as Record<string, string>;
            if (id === "incidents" && p.id) selectRef.current?.(p.id);
            popupRef.current?.remove();
            popupRef.current = new ml.Popup({ closeButton: true, maxWidth: "280px" })
              .setLngLat(e.lngLat)
              .setDOMContent(popupNode(p.label ?? "", p.detail ?? ""))
              .addTo(map);
          });
          map.on("mouseenter", id, () => map && (map.getCanvas().style.cursor = "pointer"));
          map.on("mouseleave", id, () => map && (map.getCanvas().style.cursor = ""));
        }
        mapRef.current = map;
        setReady(true);
      });
    })();
    return () => {
      cancelled = true;
      popupRef.current?.remove();
      popupRef.current = null;
      map?.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Theme-driven paint resolved exclusively from CSS custom properties (all 4 OSM raster props synced).
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !c) return;
    const night = document.documentElement.getAttribute("data-theme") === "night-command";
    map.setPaintProperty("bg", "background-color", c["--bg-canvas-warm"]);
    map.setPaintProperty("osm", "raster-saturation", night ? -0.85 : -0.62);
    map.setPaintProperty("osm", "raster-brightness-max", night ? 0.38 : 1);
    map.setPaintProperty("osm", "raster-contrast", night ? 0.14 : 0);
    map.setPaintProperty("osm", "raster-opacity", night ? 1 : 0.86);
    map.setPaintProperty("nh16-casing", "line-color", c["--border-hairline"]);
    map.setPaintProperty("nh16", "line-color", c["--ink-muted"]);
    map.setPaintProperty("staging-hotspot-fill", "fill-color", c["--state-p2-urgent"]);
    map.setPaintProperty("staging-hotspot-stroke", "line-color", c["--state-p2-urgent"]);
    map.setPaintProperty("staging-vectors", "line-color", c["--state-rahat-sealed"]);
    map.setPaintProperty("staging-hotspots", "circle-color", c["--state-p2-urgent"]);
    map.setPaintProperty("staging-hotspots", "circle-stroke-color", c["--bg-surface"]);
    map.setPaintProperty("staging-targets", "circle-color", c["--bg-surface"]);
    map.setPaintProperty("staging-targets", "circle-stroke-color", c["--state-rahat-sealed"]);
    map.setPaintProperty("rakshak-ring-fill", "fill-color", c["--state-rahat-sealed"]);
    map.setPaintProperty("rakshak-ring-stroke", "line-color", c["--state-rahat-sealed"]);
    map.setPaintProperty("atcs-ring-fill", "fill-color", c["--brand-gold"]);
    map.setPaintProperty("atcs-ring-stroke", "line-color", c["--brand-gold"]);
    map.setPaintProperty("rejected-route", "line-color", c["--state-p1-critical"]);
    map.setPaintProperty("routes-glow", "line-color", c["--accent-gemini-sky"]);
    map.setPaintProperty("routes", "line-color", c["--accent-indigo"]);
    map.setPaintProperty("chainage", "circle-color", c["--bg-surface"]);
    map.setPaintProperty("chainage", "circle-stroke-color", c["--ink-secondary"]);
    map.setPaintProperty("pitstops", "circle-color", c["--state-p2-urgent"]);
    map.setPaintProperty("pitstops", "circle-stroke-color", c["--state-p2-urgent"]);
    map.setPaintProperty("optimal-target", "circle-stroke-color", c["--accent-indigo"]);
    map.setPaintProperty("hospitals", "circle-stroke-color", c["--bg-surface"]);
    map.setPaintProperty("rakshaks", "circle-color", c["--state-rahat-sealed"]);
    map.setPaintProperty("rakshaks", "circle-stroke-color", c["--bg-surface"]);
    map.setPaintProperty("ambulances", "circle-color", c["--accent-link"]);
    map.setPaintProperty("ambulances", "circle-stroke-color", c["--bg-surface"]);
    map.setPaintProperty("leases-halo", "circle-color", c["--brand-gold"]);
    map.setPaintProperty("leases", "circle-color", c["--brand-gold"]);
    map.setPaintProperty("leases", "circle-stroke-color", c["--action-primary"]);
    map.setPaintProperty("incidents-halo", "circle-color", c["--state-p1-critical"]);
    map.setPaintProperty("incidents", "circle-color", c["--state-p1-critical"]);
    map.setPaintProperty("incidents", "circle-stroke-color", c["--bg-surface"]);
  }, [ready, c]);

  useEffect(() => {
    const map = mapRef.current;
    if (ready && map) map.setLayoutProperty("osm", "visibility", tiles ? "visible" : "none");
  }, [ready, tiles]);

  useEffect(() => {
    if (!ready || !mapRef.current || fitTrigger === 0) return;
    const b = boundsOf(NH16_POLYLINE, 0.08);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    mapRef.current.fitBounds(
      [
        [b.minLon, b.minLat],
        [b.maxLon, b.maxLat],
      ],
      { padding: 28, duration: reduced ? 0 : 420 },
    );
  }, [ready, fitTrigger]);

  // Smooth sector framing when an active incident is newly selected or simulated
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    if (initialMountRef.current) {
      initialMountRef.current = false;
      prevSelectedRef.current = selectedIncidentId;
      return;
    }
    if (!selectedIncidentId || selectedIncidentId === prevSelectedRef.current) {
      prevSelectedRef.current = selectedIncidentId;
      return;
    }
    prevSelectedRef.current = selectedIncidentId;
    if (!vectors) return;
    const sectorPts =
      vectors.optimalLine.length >= 2 ? vectors.optimalLine : [vectors.incidentPos];
    const b = boundsOf(sectorPts, 0.025);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    map.fitBounds(
      [
        [b.minLon, b.minLat],
        [b.maxLon, b.maxLat],
      ],
      { padding: 56, maxZoom: 13.2, duration: reduced ? 0 : 420 },
    );
  }, [ready, selectedIncidentId, vectors]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !c) return;
    type SourcePayload = Parameters<GeoJSONSource["setData"]>[0];
    const set = (id: string, data: FC | PolyFC) =>
      (map.getSource(id) as GeoJSONSource | undefined)?.setData(data as unknown as SourcePayload);

    set("nh16", linesFC([{ id: "nh16", label: "NH-16", points: NH16_POLYLINE }]));
    set(
      "chainage",
      pointsFC(
        NH16_CHAINAGE_MARKERS.map((m) => ({
          id: m.id,
          lat: m.lat,
          lon: m.lon,
          label: m.shortLabel,
          detail: m.corridorNote,
        })),
      ),
    );

    const activeRingTargets = selectedIncidentId
      ? layers.incidents.filter((i) => i.id === selectedIncidentId)
      : layers.incidents.slice(0, 2);
    set("rakshak-rings", ringsFC(activeRingTargets, 1500));
    set("atcs-rings", ringsFC(layers.leases, 300));

    const hotspotPts: MapPoint[] = staging
      ? staging.hotspots.map((hs) => ({
          id: `hs-${hs.km}`,
          lat: hs.lat,
          lon: hs.lon,
          label: `${hs.name} (${Math.round(hs.risk_intensity * 100)}% risk)`,
          detail: hs.primary_hazard,
        }))
      : [];
    set("staging-hotspot-rings", ringsFC(hotspotPts, 2200));
    set("staging-hotspots", pointsFC(hotspotPts));
    set(
      "staging-vectors",
      linesFC(
        staging
          ? staging.staging_plan.map((mv) => ({
              id: `vec-${mv.unit_id}`,
              label: `${mv.unit_id} staging vector`,
              points: [
                { lat: mv.from_lat, lon: mv.from_lon },
                { lat: mv.to_lat, lon: mv.to_lon },
              ],
            }))
          : [],
      ),
    );
    set(
      "staging-targets",
      pointsFC(
        staging
          ? staging.staging_plan.map((mv) => ({
              id: `tgt-${mv.unit_id}`,
              lat: mv.to_lat,
              lon: mv.to_lon,
              label: `${mv.unit_id} → ${mv.target_sector}`,
              detail: `Staged ETA ${mv.staged_eta_min.toFixed(1)}m (-${mv.eta_saved_min.toFixed(1)}m vs baseline)`,
            }))
          : [],
      ),
    );

    const routeLines: MapLine[] = [...layers.routes];
    if (
      vectors?.optimalLine &&
      vectors.optimalLine.length >= 2 &&
      !routeLines.some((r) => r.id === selectedIncidentId)
    ) {
      routeLines.push({
        id: selectedIncidentId ?? "preview-optimal",
        points: vectors.optimalLine,
        label: "Optimal CoERS TPL survival route",
      });
    }
    set("routes", linesFC(routeLines));

    set(
      "rejected-route",
      linesFC(
        vectors?.rejectedLine && vectors.rejectedLine.length >= 2
          ? [{ id: "rejected-euc", points: vectors.rejectedLine, label: "Bypassed Euclidean clinic" }]
          : [],
      ),
    );

    set(
      "pitstops",
      pointsFC(
        vectors?.pitstopHospital
          ? [
              {
                id: vectors.pitstopHospital.hfr_id,
                lat: vectors.pitstopHospital.lat,
                lon: vectors.pitstopHospital.lon,
                label: `8-min airway pit-stop: ${vectors.pitstopHospital.name}`,
                detail: "R-02 stabilize-and-roll bay",
              },
            ]
          : [],
      ),
    );

    set(
      "optimal-target",
      pointsFC(
        vectors?.optimalHospital
          ? [
              {
                id: vectors.optimalHospital.hfr_id,
                lat: vectors.optimalHospital.lat,
                lon: vectors.optimalHospital.lon,
                label: `Optimal bay: ${vectors.optimalHospital.name}`,
                detail: "CoERS TPL definitive target",
              },
            ]
          : [],
      ),
    );

    set("hospitals", hospitalFC(layers.hospitals, c));
    set("rakshaks", pointsFC(layers.rakshaks));
    set("ambulances", pointsFC(layers.ambulances));
    set("leases", pointsFC(layers.leases));
    set("incidents", incidentsPointsFC(layers.incidents, selectedIncidentId));
  }, [ready, c, layers, vectors, staging, selectedIncidentId]);

  if (failed) {
    return (
      <SchematicMap
        layers={layers}
        vectors={vectors}
        staging={staging}
        selectedIncidentId={selectedIncidentId}
        onSelectIncident={onSelectIncident}
        fallbackReason="Schematic HUD · WebGL unavailable"
      />
    );
  }

  return (
    <div
      ref={el}
      role="region"
      aria-label="NH-16 trauma mesh map. Hospital, incident and fleet details are also listed beside the map."
      className="h-full w-full"
    />
  );
}
