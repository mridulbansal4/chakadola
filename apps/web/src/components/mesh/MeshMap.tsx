"use client";
import "maplibre-gl/dist/maplibre-gl.css";
import type { GeoJSONSource, Map as MLMap, MapLayerMouseEvent } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import { useCssVars } from "@/hooks/use-css-var";
import { boundsOf } from "@/lib/geo";
import { hospitalFC, linesFC, pointsFC, type FC, type MapLine, type MapPoint } from "@/lib/map-features";
import { NH16_POLYLINE, type HospitalState } from "@/lib/seed";
import { baseStyle } from "./map-style";
import { SchematicMap } from "./SchematicMap";

const VARS = [
  "--bg-canvas-warm", "--bg-surface", "--ink-muted", "--accent-indigo", "--accent-link", "--state-p1-critical",
  "--state-p2-urgent", "--state-p3-ready", "--state-rahat-sealed", "--brand-gold", "--action-primary",
] as const;

export interface MeshLayers {
  hospitals: HospitalState[];
  incidents: MapPoint[];
  ambulances: MapPoint[];
  rakshaks: MapPoint[];
  leases: MapPoint[];
  routes: MapLine[];
}

const SOURCES = ["nh16", "routes", "hospitals", "rakshaks", "ambulances", "leases", "incidents"] as const;
const CLICKABLE = ["hospitals", "incidents", "ambulances", "rakshaks", "leases"] as const;

function popupNode(label: string, detail: string): HTMLElement {
  const root = document.createElement("div");
  const t = document.createElement("strong");
  t.textContent = label;
  const d = document.createElement("p");
  d.textContent = detail;
  root.append(t, d);
  return root;
}

function addLayers(map: MLMap) {
  const empty: FC = { type: "FeatureCollection", features: [] };
  for (const s of SOURCES) map.addSource(s, { type: "geojson", data: empty });
  map.addLayer({ id: "nh16", type: "line", source: "nh16", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-width": 4 } });
  map.addLayer({ id: "routes", type: "line", source: "routes", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-width": 5 } });
  map.addLayer({ id: "hospitals", type: "circle", source: "hospitals", paint: { "circle-radius": ["case", ["get", "chc"], 6, 8], "circle-stroke-width": 2, "circle-color": ["get", "colour"] } });
  map.addLayer({ id: "rakshaks", type: "circle", source: "rakshaks", paint: { "circle-radius": 4, "circle-stroke-width": 1 } });
  map.addLayer({ id: "ambulances", type: "circle", source: "ambulances", paint: { "circle-radius": 6, "circle-stroke-width": 2 } });
  map.addLayer({ id: "leases", type: "circle", source: "leases", paint: { "circle-radius": 6, "circle-stroke-width": 2 } });
  map.addLayer({ id: "incidents-halo", type: "circle", source: "incidents", paint: { "circle-radius": 18, "circle-opacity": 0.22 } });
  map.addLayer({ id: "incidents", type: "circle", source: "incidents", paint: { "circle-radius": 9, "circle-stroke-width": 2 } });
}

export function MeshMap({ layers, tiles, onSelectIncident }: {
  layers: MeshLayers;
  tiles: boolean;
  onSelectIncident?: (id: string) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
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
      map.addControl(new ml.NavigationControl({ showCompass: false }), "top-right");
      map.on("error", () => undefined); // tile fetch errors are expected offline; corridor layers still draw
      map.on("load", () => {
        if (!map) return;
        addLayers(map);
        for (const id of CLICKABLE) {
          map.on("click", id, (e: MapLayerMouseEvent) => {
            const f = e.features?.[0];
            if (!f || !map) return;
            const p = f.properties as Record<string, string>;
            if (id === "incidents" && p.id) selectRef.current?.(p.id);
            new ml.Popup({ closeButton: true, maxWidth: "280px" })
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
      map?.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Theme-driven paint (token values resolved at runtime; no raw colours in source).
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !c) return;
    const night = document.documentElement.getAttribute("data-theme") === "night-command";
    map.setPaintProperty("bg", "background-color", c["--bg-canvas-warm"]);
    map.setPaintProperty("osm", "raster-brightness-max", night ? 0.42 : 1);
    map.setPaintProperty("nh16", "line-color", c["--ink-muted"]);
    map.setPaintProperty("routes", "line-color", c["--accent-indigo"]);
    map.setPaintProperty("hospitals", "circle-stroke-color", c["--bg-surface"]);
    map.setPaintProperty("rakshaks", "circle-color", c["--state-rahat-sealed"]);
    map.setPaintProperty("rakshaks", "circle-stroke-color", c["--bg-surface"]);
    map.setPaintProperty("ambulances", "circle-color", c["--accent-link"]);
    map.setPaintProperty("ambulances", "circle-stroke-color", c["--bg-surface"]);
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
    const map = mapRef.current;
    if (!ready || !map || !c) return;
    const set = (id: string, data: FC) => (map.getSource(id) as GeoJSONSource | undefined)?.setData(data);
    set("nh16", linesFC([{ id: "nh16", label: "NH-16", points: NH16_POLYLINE }]));
    set("routes", linesFC(layers.routes));
    set("hospitals", hospitalFC(layers.hospitals, c));
    set("rakshaks", pointsFC(layers.rakshaks));
    set("ambulances", pointsFC(layers.ambulances));
    set("leases", pointsFC(layers.leases));
    set("incidents", pointsFC(layers.incidents));
  }, [ready, c, layers]);

  if (failed) return <SchematicMap layers={layers} />;
  return (
    <div
      ref={el}
      role="application"
      aria-label="NH-16 trauma mesh map. Hospital, incident and fleet details are also listed beside the map."
      className="h-full w-full"
    />
  );
}
