"use client";
import { useRef, useState } from "react";
import { boundsOf } from "@/lib/geo";
import { capabilityOf, CAPABILITY_LABEL, CAPABILITY_TOKEN } from "@/lib/hospitals";
import type { MapLine, MapPoint } from "@/lib/map-features";
import { NH16_POLYLINE, type HospitalState, type LatLon } from "@/lib/seed";
import { ATCS_JUNCTIONS, NH16_CHAINAGE_MARKERS, type TacticalVectors } from "./corridor-geometry";
import type { M10StagingPlan } from "./corridor-staging";
import { useVisibilityGate } from "./use-visibility-gate";

export interface SchematicLayers {
  hospitals: HospitalState[];
  incidents: MapPoint[];
  ambulances: MapPoint[];
  rakshaks: MapPoint[];
  leases: MapPoint[];
  routes: MapLine[];
}

const W = 960;
const H = 560;
const PAD_X = 76;
const PAD_Y = 46;

function projectPadded(p: LatLon, minLat: number, maxLat: number, minLon: number, maxLon: number): { x: number; y: number } {
  const innerW = W - PAD_X * 2;
  const innerH = H - PAD_Y * 2;
  const x = PAD_X + ((p.lon - minLon) / Math.max(0.0001, maxLon - minLon)) * innerW;
  const y = H - PAD_Y - ((p.lat - minLat) / Math.max(0.0001, maxLat - minLat)) * innerH;
  return { x, y };
}

/**
 * Precision Anduril Lattice / Palantir Foundry NH-16 SVG Tactical Corridor Display.
 * Used both as a 1-tap schematic HUD mode and as the zero-WebGL / offline map fallback.
 */
export function SchematicMap({
  layers,
  vectors = null,
  staging = null,
  selectedIncidentId = null,
  onSelectIncident,
  fallbackReason,
}: {
  layers: SchematicLayers;
  vectors?: TacticalVectors | null;
  staging?: M10StagingPlan | null;
  selectedIncidentId?: string | null;
  onSelectIncident?: (id: string) => void;
  fallbackReason?: string;
}) {
  const figRef = useRef<HTMLElement>(null);
  const pulseActive = useVisibilityGate(figRef);
  const [inspected, setInspected] = useState<{ title: string; detail: string } | null>(null);

  const inCorridorIncidents = layers.incidents.filter(
    (i) => i.lat >= 19.5 && i.lat <= 20.7 && i.lon >= 85.0 && i.lon <= 86.2,
  );
  const b = boundsOf([...NH16_POLYLINE, ...layers.hospitals, ...inCorridorIncidents], 0.035);
  const xy = (p: LatLon) => projectPadded(p, b.minLat, b.maxLat, b.minLon, b.maxLon);
  const polyPath = (pts: readonly LatLon[]) =>
    pts.map((p, i) => `${i === 0 ? "M" : "L"}${xy(p).x.toFixed(1)},${xy(p).y.toFixed(1)}`).join(" ");

  // Approximate pixel radius for 1.5 km Rakshak ring and 300m ATCS green wave at 20.2°N.
  const pxPerDegLat = (H - PAD_Y * 2) / Math.max(0.0001, b.maxLat - b.minLat);
  const rakshakRadiusPx = Math.max(22, Math.min(44, (1.5 / 111.0) * pxPerDegLat));
  const atcsRadiusPx = Math.max(12, Math.min(24, (0.3 / 111.0) * pxPerDegLat));
  const scale10KmPx = Math.round((10 / 111.0) * pxPerDegLat);

  const latTicks = [19.8, 20.0, 20.2, 20.4];
  const lonTicks = [85.3, 85.5, 85.7, 85.9];

  const activeIncidentPoint =
    layers.incidents.find((i) => i.id === selectedIncidentId) ?? layers.incidents[0] ?? null;

  const optimalPts = vectors?.optimalLine && vectors.optimalLine.length >= 2 ? vectors.optimalLine : [];
  const rejectedPts = vectors?.rejectedLine && vectors.rejectedLine.length >= 2 ? vectors.rejectedLine : [];

  return (
    <figure ref={figRef} className="relative h-full w-full overflow-clip bg-canvas-warm select-none">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-full w-full"
        role="group"
        aria-label="Tactical schematic of NH-16 trauma corridor from Balugaon km 0 to SCB Cuttack km 96"
      >
        <title>NH-16 sovereign tactical corridor schematic</title>

        {/* Coordinate graticule grid */}
        <g aria-hidden="true">
          {latTicks.map((lat) => {
            const y = xy({ lat, lon: b.minLon }).y;
            return (
              <g key={`lat-${lat}`}>
                <line
                  x1={PAD_X - 18}
                  y1={y}
                  x2={W - PAD_X + 18}
                  y2={y}
                  style={{ stroke: "var(--border-hairline)", strokeWidth: 1, strokeDasharray: "3 5" }}
                />
                <text
                  x={14}
                  y={y + 4}
                  style={{
                    fill: "var(--ink-muted)",
                    fontSize: "10px",
                    fontFamily: "var(--font-mono)",
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {lat.toFixed(1)}°N
                </text>
              </g>
            );
          })}
          {lonTicks.map((lon) => {
            const x = xy({ lat: b.minLat, lon }).x;
            return (
              <g key={`lon-${lon}`}>
                <line
                  x1={x}
                  y1={PAD_Y - 14}
                  x2={x}
                  y2={H - PAD_Y + 14}
                  style={{ stroke: "var(--border-hairline)", strokeWidth: 1, strokeDasharray: "3 5" }}
                />
                <text
                  x={x - 16}
                  y={H - 12}
                  style={{
                    fill: "var(--ink-muted)",
                    fontSize: "10px",
                    fontFamily: "var(--font-mono)",
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {lon.toFixed(1)}°E
                </text>
              </g>
            );
          })}
        </g>

        {/* NH-16 dual-carriageway highway spine */}
        <path
          d={polyPath(NH16_POLYLINE)}
          style={{
            fill: "none",
            stroke: "var(--border-hairline)",
            strokeWidth: 11,
            strokeLinecap: "round",
            strokeLinejoin: "round",
          }}
        />
        <path
          d={polyPath(NH16_POLYLINE)}
          style={{
            fill: "none",
            stroke: "var(--ink-muted)",
            strokeWidth: 4.5,
            strokeLinecap: "round",
            strokeLinejoin: "round",
            opacity: 0.72,
          }}
        />
        <path
          d={polyPath(NH16_POLYLINE)}
          style={{
            fill: "none",
            stroke: "var(--bg-surface)",
            strokeWidth: 1.25,
            strokeDasharray: "5 5",
            strokeLinecap: "round",
          }}
        />

        {/* Chainage milestones along NH-16 */}
        <g aria-hidden="true">
          {NH16_CHAINAGE_MARKERS.map((m) => {
            const p = xy(m);
            const dx = m.labelSide === "left" ? -12 : 12;
            const anchor = m.labelSide === "left" ? "end" : "start";
            return (
              <g key={m.id} transform={`translate(${p.x.toFixed(1)},${p.y.toFixed(1)})`}>
                <circle r={3} style={{ fill: "var(--bg-surface)", stroke: "var(--ink-secondary)", strokeWidth: 1.5 }} />
                <line x1={0} y1={0} x2={dx * 0.75} y2={0} style={{ stroke: "var(--ink-muted)", strokeWidth: 1 }} />
                <text
                  x={dx}
                  y={3.5}
                  textAnchor={anchor}
                  style={{
                    fill: "var(--ink-secondary)",
                    fontSize: "11px",
                    fontWeight: 500,
                    fontFamily: "var(--font-sans)",
                  }}
                >
                  {m.shortLabel}
                </text>
              </g>
            );
          })}
        </g>

        {/* Static ATCS urban corridor nodes (subtle baseline) */}
        <g aria-hidden="true">
          {Object.entries(ATCS_JUNCTIONS).map(([jid, j]) => {
            const p = xy(j);
            return (
              <rect
                key={jid}
                x={p.x - 3}
                y={p.y - 3}
                width={6}
                height={6}
                rx={1.5}
                style={{ fill: "var(--bg-surface)", stroke: "var(--brand-gold)", strokeWidth: 1.25, opacity: 0.75 }}
              />
            );
          })}
        </g>

        {/* M-10 Hawkes risk hotspot halos & predictive 108 ALS staging vectors */}
        {staging ? (
          <g>
            {staging.hotspots.map((hs) => {
              const p = xy(hs);
              return (
                <g
                  key={`hs-${hs.name}`}
                  transform={`translate(${p.x.toFixed(1)},${p.y.toFixed(1)})`}
                  onMouseEnter={() =>
                    setInspected({
                      title: `${hs.name} (${Math.round(hs.risk_intensity * 100)}% risk)`,
                      detail: hs.primary_hazard,
                    })
                  }
                  onMouseLeave={() => setInspected(null)}
                >
                  <circle
                    r={22}
                    style={{
                      fill: "var(--state-p2-urgent)",
                      fillOpacity: 0.14,
                      stroke: "var(--state-p2-urgent)",
                      strokeWidth: 1.5,
                      strokeDasharray: "4 3",
                    }}
                  />
                </g>
              );
            })}
            {staging.staging_plan.map((mv) => {
              const from = xy({ lat: mv.from_lat, lon: mv.from_lon });
              const to = xy({ lat: mv.to_lat, lon: mv.to_lon });
              return (
                <g
                  key={`stage-${mv.unit_id}`}
                  onMouseEnter={() =>
                    setInspected({
                      title: `${mv.unit_id} staged to ${mv.target_sector}`,
                      detail: `ETA ${mv.baseline_eta_min.toFixed(1)}m to ${mv.staged_eta_min.toFixed(1)}m (-${mv.eta_saved_min.toFixed(1)}m)`,
                    })
                  }
                  onMouseLeave={() => setInspected(null)}
                >
                  <line
                    x1={from.x}
                    y1={from.y}
                    x2={to.x}
                    y2={to.y}
                    style={{
                      stroke: "var(--state-rahat-sealed)",
                      strokeWidth: 2.25,
                      strokeDasharray: "5 3",
                      strokeLinecap: "round",
                    }}
                  />
                  <circle
                    cx={to.x}
                    cy={to.y}
                    r={6}
                    style={{
                      fill: "var(--bg-surface)",
                      stroke: "var(--state-rahat-sealed)",
                      strokeWidth: 2.25,
                    }}
                  >
                    <title>{`${mv.unit_id} staged for ${mv.target_sector} (-${mv.eta_saved_min.toFixed(1)} min ETA)`}</title>
                  </circle>
                </g>
              );
            })}
          </g>
        ) : null}

        {/* Rakshak certified community responder mesh */}
        <g aria-hidden="true">
          {layers.rakshaks.map((r) => {
            const p = xy(r);
            return (
              <circle
                key={r.id}
                cx={p.x}
                cy={p.y}
                r={2.5}
                style={{ fill: "var(--state-rahat-sealed)", opacity: 0.65 }}
              />
            );
          })}
        </g>

        {/* Active SSE routes for other incidents */}
        {layers.routes
          .filter((r) => !selectedIncidentId || r.id !== selectedIncidentId)
          .map((r) => (
            <path
              key={r.id}
              d={polyPath(r.points)}
              style={{
                fill: "none",
                stroke: "var(--accent-indigo)",
                strokeWidth: 3,
                strokeLinecap: "round",
                opacity: 0.45,
              }}
            />
          ))}

        {/* Dashed rejected Euclidean clinic vector */}
        {rejectedPts.length >= 2 ? (
          <g>
            <path
              d={polyPath(rejectedPts)}
              style={{
                fill: "none",
                stroke: "var(--state-p1-critical)",
                strokeWidth: 2.5,
                strokeDasharray: "6 5",
                strokeLinecap: "round",
              }}
            />
            {vectors?.rejectedHospital ? (
              <g transform={`translate(${xy(vectors.rejectedHospital).x.toFixed(1)},${(xy(vectors.rejectedHospital).y - 14).toFixed(1)})`}>
                <text
                  textAnchor="middle"
                  style={{
                    fill: "var(--state-p1-critical)",
                    fontSize: "10.5px",
                    fontWeight: 600,
                    fontFamily: "var(--font-sans)",
                  }}
                >
                  Bypassed nearest clinic
                </text>
              </g>
            ) : null}
          </g>
        ) : null}

        {/* Solid optimal CoERS TPL + e-RaktKosh survival vector */}
        {optimalPts.length >= 2 ? (
          <g>
            <path
              d={polyPath(optimalPts)}
              style={{
                fill: "none",
                stroke: "var(--accent-gemini-sky)",
                strokeWidth: 9,
                strokeLinecap: "round",
                strokeLinejoin: "round",
                opacity: 0.34,
              }}
            />
            <path
              d={polyPath(optimalPts)}
              style={{
                fill: "none",
                stroke: "var(--accent-indigo)",
                strokeWidth: 3.75,
                strokeLinecap: "round",
                strokeLinejoin: "round",
              }}
            />
          </g>
        ) : null}

        {/* 8-Min CHC Airway Stabilize-and-Roll Pit-Stop highlight */}
        {vectors?.pitstopHospital ? (
          <g transform={`translate(${xy(vectors.pitstopHospital).x.toFixed(1)},${xy(vectors.pitstopHospital).y.toFixed(1)})`}>
            <circle
              r={15}
              style={{
                fill: "none",
                stroke: "var(--state-p2-urgent)",
                strokeWidth: 2,
                strokeDasharray: "4 3",
              }}
            />
            <text
              x={18}
              y={-6}
              style={{
                fill: "var(--state-p2-urgent)",
                fontSize: "10.5px",
                fontWeight: 600,
                fontFamily: "var(--font-sans)",
              }}
            >
              8-min CHC airway pit-stop
            </text>
          </g>
        ) : null}

        {/* 1.5 km concentric Rakshak mobilization perimeter ring around active incident */}
        {activeIncidentPoint ? (
          <g transform={`translate(${xy(activeIncidentPoint).x.toFixed(1)},${xy(activeIncidentPoint).y.toFixed(1)})`}>
            <circle
              r={rakshakRadiusPx}
              style={{
                fill: "var(--state-rahat-sealed)",
                fillOpacity: 0.08,
                stroke: "var(--state-rahat-sealed)",
                strokeWidth: 1.5,
                strokeDasharray: "5 4",
              }}
            />
            <circle
              r={rakshakRadiusPx * 0.45}
              style={{
                fill: "none",
                stroke: "var(--state-rahat-sealed)",
                strokeWidth: 1,
                strokeOpacity: 0.45,
              }}
            />
            <text
              x={0}
              y={-rakshakRadiusPx - 6}
              textAnchor="middle"
              style={{
                fill: "var(--state-rahat-sealed)",
                fontSize: "10px",
                fontWeight: 600,
                fontFamily: "var(--font-mono)",
              }}
            >
              1.5 km Rakshak zone
            </text>
          </g>
        ) : null}

        {/* 300m ATCS green-corridor signal wave leases */}
        {layers.leases.map((l) => {
          const p = xy(l);
          return (
            <g
              key={l.id}
              transform={`translate(${p.x.toFixed(1)},${p.y.toFixed(1)})`}
              onMouseEnter={() => setInspected({ title: l.label, detail: l.detail ?? "300m ATCS green wave active" })}
              onMouseLeave={() => setInspected(null)}
            >
              <circle
                r={atcsRadiusPx}
                style={{
                  fill: "var(--brand-gold)",
                  fillOpacity: 0.16,
                  stroke: "var(--brand-gold)",
                  strokeWidth: 1.75,
                  strokeDasharray: "3 3",
                }}
              />
              <circle r={5.5} style={{ fill: "var(--brand-gold)", stroke: "var(--bg-surface)", strokeWidth: 2 }}>
                <title>{`${l.label} - ${l.detail ?? ""}`}</title>
              </circle>
              <text
                x={atcsRadiusPx + 5}
                y={4}
                style={{
                  fill: "var(--ink-primary)",
                  fontSize: "10px",
                  fontWeight: 600,
                  fontFamily: "var(--font-mono)",
                }}
              >
                300m ATCS green wave
              </text>
            </g>
          );
        })}

        {/* Hospitals: Level 1 Apex target rings, Level 2/3 circles, Level 4 CHC diamonds */}
        {layers.hospitals.map((h) => {
          const p = xy(h);
          const cap = capabilityOf(h);
          const fillVar = `var(${CAPABILITY_TOKEN[cap]})`;
          const isChc = h.tpl_tier === "LEVEL_4_CHC";
          const isLevel1 = h.tpl_tier === "LEVEL_1";
          const isOptimal = vectors?.optimalHospital?.hfr_id === h.hfr_id;
          const summary = `${h.tpl_tier.replace(/_/g, " ")} · ${CAPABILITY_LABEL[cap]} · CT ${h.ct_functional ? "up" : "down"} · ${h.icu_ventilators_free} ICU vents`;

          return (
            <g
              key={h.hfr_id}
              transform={`translate(${p.x.toFixed(1)},${p.y.toFixed(1)})`}
              onMouseEnter={() => setInspected({ title: h.name, detail: summary })}
              onMouseLeave={() => setInspected(null)}
              style={{ cursor: "pointer" }}
            >
              <title>{`${h.name} (${summary})`}</title>
              {isOptimal ? (
                <circle r={13} style={{ fill: "none", stroke: "var(--accent-indigo)", strokeWidth: 2 }} />
              ) : null}
              {isChc ? (
                <polygon
                  points="0,-7 7,0 0,7 -7,0"
                  style={{ fill: fillVar, stroke: "var(--bg-surface)", strokeWidth: 2 }}
                />
              ) : (
                <>
                  {isLevel1 ? (
                    <circle r={9.5} style={{ fill: "var(--bg-surface)", stroke: fillVar, strokeWidth: 2 }} />
                  ) : null}
                  <circle
                    r={isLevel1 ? 5.5 : 6.5}
                    style={{ fill: fillVar, stroke: "var(--bg-surface)", strokeWidth: isLevel1 ? 1.5 : 2 }}
                  />
                </>
              )}
            </g>
          );
        })}

        {/* 108 EMAS & VEERA fleet units */}
        {layers.ambulances.map((a) => {
          const p = xy(a);
          const isVeera = a.label.includes("VEERA");
          return (
            <g
              key={a.id}
              transform={`translate(${p.x.toFixed(1)},${p.y.toFixed(1)})`}
              onMouseEnter={() => setInspected({ title: a.label, detail: a.detail ?? "108 fleet unit" })}
              onMouseLeave={() => setInspected(null)}
            >
              <title>{`${a.label} (${a.detail ?? "active"})`}</title>
              <circle
                r={isVeera ? 5.5 : 4.5}
                style={{
                  fill: isVeera ? "var(--accent-indigo)" : "var(--accent-link)",
                  stroke: "var(--bg-surface)",
                  strokeWidth: 1.75,
                }}
              />
            </g>
          );
        })}

        {/* Active crash incidents (off-viewBox coordinates clamped & non-focusable) */}
        {layers.incidents.map((inc) => {
          const rawP = xy(inc);
          const inBounds = rawP.x >= 12 && rawP.x <= W - 12 && rawP.y >= 12 && rawP.y <= H - 12;
          if (!inBounds) {
            return (
              <g key={inc.id} tabIndex={-1} aria-hidden="true" style={{ display: "none" }} />
            );
          }
          const p = rawP;
          const isSelected = inc.id === (selectedIncidentId ?? activeIncidentPoint?.id);
          return (
            <g
              key={inc.id}
              role="button"
              tabIndex={0}
              aria-label={`${inc.label} - ${inc.detail ?? "active crash incident"}`}
              transform={`translate(${p.x.toFixed(1)},${p.y.toFixed(1)})`}
              onClick={() => onSelectIncident?.(inc.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectIncident?.(inc.id);
                }
              }}
              onFocus={() => setInspected({ title: inc.label, detail: inc.detail ?? "Active crash incident" })}
              onBlur={() => setInspected(null)}
              onMouseEnter={() => setInspected({ title: inc.label, detail: inc.detail ?? "Active crash incident" })}
              onMouseLeave={() => setInspected(null)}
              style={{ cursor: "pointer" }}
            >
              <title>{`${inc.label} (${inc.detail ?? "active"})`}</title>
              <circle
                r={isSelected ? 17 : 13}
                pointerEvents="none"
                className={pulseActive && isSelected ? "eye-pulse" : undefined}
                style={{
                  fill: "var(--state-p1-critical)",
                  fillOpacity: 0.24,
                  pointerEvents: "none",
                  animationPlayState: pulseActive ? "running" : "paused",
                }}
              />
              <circle
                r={isSelected ? 8.5 : 7}
                style={{
                  fill: "var(--state-p1-critical)",
                  stroke: "var(--bg-surface)",
                  strokeWidth: 2.5,
                }}
              />
              <circle r={2.5} style={{ fill: "var(--bg-surface)" }} />
            </g>
          );
        })}

        {/* 10 km tactical scale bar */}
        <g transform={`translate(${PAD_X},${H - 28})`} aria-hidden="true">
          <line x1={0} y1={0} x2={scale10KmPx} y2={0} style={{ stroke: "var(--ink-secondary)", strokeWidth: 2 }} />
          <line x1={0} y1={-4} x2={0} y2={4} style={{ stroke: "var(--ink-secondary)", strokeWidth: 1.5 }} />
          <line x1={scale10KmPx} y1={-4} x2={scale10KmPx} y2={4} style={{ stroke: "var(--ink-secondary)", strokeWidth: 1.5 }} />
          <text
            x={scale10KmPx + 8}
            y={3.5}
            style={{
              fill: "var(--ink-muted)",
              fontSize: "10px",
              fontFamily: "var(--font-mono)",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            10 km · EPSG:4326
          </text>
        </g>
      </svg>

      {fallbackReason ? (
        <figcaption className="glass absolute right-3 top-3 rounded-pill border border-hairline px-3 py-1 text-xs text-ink-2">
          {fallbackReason}
        </figcaption>
      ) : null}

      {inspected ? (
        <div
          role="status"
          className="glass pointer-events-none absolute bottom-14 right-3 max-w-xs rounded-[14px] border border-hairline px-3 py-2 text-xs"
        >
          <p className="font-semibold text-ink">{inspected.title}</p>
          <p className="mt-0.5 text-ink-2">{inspected.detail}</p>
        </div>
      ) : null}
    </figure>
  );
}
