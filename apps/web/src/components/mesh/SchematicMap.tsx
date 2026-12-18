"use client";
import { boundsOf, project } from "@/lib/geo";
import { capabilityOf, CAPABILITY_TOKEN } from "@/lib/hospitals";
import { NH16_POLYLINE } from "@/lib/seed";
import type { MeshLayers } from "./MeshMap";

const W = 600;
const H = 640;

/** No-WebGL fallback: NH-16 + hospitals + live markers on a plain token background (SVG). */
export function SchematicMap({ layers }: { layers: MeshLayers }) {
  const b = boundsOf([...NH16_POLYLINE, ...layers.hospitals], 0.05);
  const xy = (p: { lat: number; lon: number }) => project(p, b, W, H);
  const path = (pts: { lat: number; lon: number }[]) => pts.map((p, i) => `${i ? "L" : "M"}${xy(p).x.toFixed(1)},${xy(p).y.toFixed(1)}`).join(" ");
  return (
    <figure className="relative h-full w-full bg-canvas-warm">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-full w-full" role="img" aria-label="Schematic NH-16 corridor (map tiles unavailable)">
        <path d={path(NH16_POLYLINE)} style={{ fill: "none", stroke: "var(--ink-muted)", strokeWidth: 4, strokeLinecap: "round" }} />
        {layers.routes.map((r) => (
          <path key={r.id} d={path(r.points)} style={{ fill: "none", stroke: "var(--accent-indigo)", strokeWidth: 5 }} />
        ))}
        {layers.hospitals.map((h) => (
          <circle key={h.hfr_id} cx={xy(h).x} cy={xy(h).y} r={7} style={{ fill: `var(${CAPABILITY_TOKEN[capabilityOf(h)]})`, stroke: "var(--bg-surface)", strokeWidth: 2 }}>
            <title>{h.name}</title>
          </circle>
        ))}
        {layers.ambulances.map((a) => (
          <circle key={a.id} cx={xy(a).x} cy={xy(a).y} r={5} style={{ fill: "var(--accent-link)" }}>
            <title>{a.label}</title>
          </circle>
        ))}
        {layers.incidents.map((i) => (
          <circle key={i.id} cx={xy(i).x} cy={xy(i).y} r={10} style={{ fill: "var(--state-p1-critical)", stroke: "var(--bg-surface)", strokeWidth: 2 }}>
            <title>{i.label}</title>
          </circle>
        ))}
      </svg>
      <figcaption className="absolute left-3 top-3 rounded-pill border border-hairline bg-surface px-3 py-1 text-xs text-ink-2">
        Schematic view · WebGL map unavailable
      </figcaption>
    </figure>
  );
}
