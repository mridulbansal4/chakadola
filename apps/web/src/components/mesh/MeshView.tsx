"use client";
import { Compass, Crosshair, Layers, Navigation } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Card } from "@/components/ui/Card";
import { OfflineState } from "@/components/ui/States";
import { apiPost } from "@/lib/api";
import type { MapPoint } from "@/lib/map-features";
import { SEED_DISCLAIMER } from "@/lib/seed";
import { CorridorDpiActionsDrawer } from "./CorridorDpiActionsDrawer";
import { resolveTacticalVectors } from "./corridor-geometry";
import {
  computeClientM10Fallback,
  formatM10SummaryLine,
  normalizeM10Response,
  type M10StagingPlan,
} from "./corridor-staging";
import { CorridorHeader } from "./CorridorHeader";
import { EventFeed } from "./EventFeed";
import { HospitalList } from "./HospitalList";
import { IncidentCard } from "./IncidentCard";
import { MeshMap, type MeshLayers } from "./MeshMap";
import { SchematicMap } from "./SchematicMap";
import { useMeshData } from "./use-mesh-data";

const TILES_KEY = "chakadola.map.tiles";
const VIEW_MODE_KEY = "chakadola.map.view_mode";

function TacticalLegend({ stagingActive }: { stagingActive: boolean }) {
  const dot = (token: string) => (
    <span
      aria-hidden="true"
      className="inline-block size-2 shrink-0 rounded-full"
      style={{ background: `var(${token})` }}
    />
  );
  const line = (token: string, dashed = false) => (
    <span
      aria-hidden="true"
      className="inline-block h-0 w-3.5 shrink-0"
      style={{
        borderTopWidth: "2px",
        borderTopStyle: dashed ? "dashed" : "solid",
        borderTopColor: `var(${token})`,
      }}
    />
  );

  return (
    <ul
      aria-label="Corridor tactical legend"
      className="glass flex max-w-full flex-wrap items-center gap-x-2.5 gap-y-1 rounded-2xl border border-hairline px-2.5 py-1 text-[11px] text-ink-2 sm:gap-x-3 sm:px-3 sm:py-1.5"
    >
      <li className="inline-flex items-center gap-1">{dot("--state-p3-ready")}TPL ready</li>
      <li className="inline-flex items-center gap-1">{dot("--state-p2-urgent")}8m bay</li>
      <li className="inline-flex items-center gap-1">{dot("--state-p1-critical")}P1 crash</li>
      <li className="inline-flex items-center gap-1">{line("--accent-indigo")}Optimal</li>
      <li className="hidden items-center gap-1 sm:inline-flex">{line("--state-p1-critical", true)}Bypassed</li>
      <li className="hidden items-center gap-1 sm:inline-flex">{dot("--state-rahat-sealed")}1.5 km ring</li>
      <li className="inline-flex items-center gap-1">{dot("--brand-gold")}300m ATCS</li>
      {stagingActive ? (
        <li className="inline-flex items-center gap-1">{line("--state-rahat-sealed", true)}M-10 staging</li>
      ) : null}
    </ul>
  );
}

export function MeshView() {
  const {
    live,
    incidents,
    ambulances,
    ambulanceUnits,
    rakshaks,
    leases,
    routes,
    bloodByFacility,
    bloodStats,
    pmRahatCases,
    offline,
    reloadAll,
  } = useMeshData();

  const [tiles, setTiles] = useState(true);
  const [viewMode, setViewMode] = useState<"map" | "schematic">("map");
  const [selected, setSelected] = useState<string | null>(null);
  const [fitTrigger, setFitTrigger] = useState(0);
  const [stagingEnabled, setStagingEnabled] = useState(false);
  const [liveStagingPlan, setLiveStagingPlan] = useState<M10StagingPlan | null>(null);
  const stagingReqRef = useRef(0);

  useEffect(() => {
    const storedTiles = window.localStorage.getItem(TILES_KEY);
    setTiles(storedTiles ? storedTiles === "on" : navigator.onLine);
    const storedView = window.localStorage.getItem(VIEW_MODE_KEY);
    if (storedView === "schematic" || storedView === "map") {
      setViewMode(storedView);
    }
    const qInc = new URLSearchParams(window.location.search).get("incident");
    if (qInc && qInc.trim().length > 0) {
      setSelected(qInc.trim());
    }
  }, []);

  const fallbackStaging = useMemo(
    () => computeClientM10Fallback(ambulanceUnits, incidents, "MONSOON_RAIN", 21),
    [ambulanceUnits, incidents],
  );

  const loadStaging = useCallback(async () => {
    const seq = ++stagingReqRef.current;
    try {
      const raw = await apiPost<unknown>(
        "/api/v1/ml/corridor-staging",
        { condition: "MONSOON_RAIN", hour_ist: 21 },
        false,
        6000,
      );
      if (seq !== stagingReqRef.current) return;
      setLiveStagingPlan(normalizeM10Response(raw, fallbackStaging));
    } catch {
      if (seq !== stagingReqRef.current) return;
      setLiveStagingPlan(null);
    }
  }, [fallbackStaging]);

  const toggleStaging = () => {
    setStagingEnabled((prev) => {
      const next = !prev;
      if (next) void loadStaging();
      return next;
    });
  };

  const activeStaging = stagingEnabled ? (liveStagingPlan ?? fallbackStaging) : null;

  const toggleTiles = () => {
    setTiles((t) => {
      const next = !t;
      window.localStorage.setItem(TILES_KEY, next ? "on" : "off");
      return next;
    });
  };

  const selectViewMode = (next: "map" | "schematic") => {
    setViewMode(next);
    window.localStorage.setItem(VIEW_MODE_KEY, next);
  };

  const incidentPoints = useMemo<MapPoint[]>(
    () =>
      incidents.flatMap((i) =>
        i.position
          ? [
              {
                id: i.incident_id,
                ...i.position,
                label: `Incident ${i.incident_id.slice(0, 8)}`,
                detail: `${i.status.replace(/_/g, " ").toLowerCase()}`,
              },
            ]
          : [],
      ),
    [incidents],
  );

  const layers = useMemo<MeshLayers>(
    () => ({
      hospitals: live.hospitals,
      incidents: incidentPoints,
      ambulances,
      rakshaks,
      leases,
      routes,
    }),
    [live.hospitals, incidentPoints, ambulances, rakshaks, leases, routes],
  );

  const current = incidents.find((i) => i.incident_id === selected) ?? incidents[0] ?? null;
  const currentRoute = current ? live.state.routes[current.incident_id] : undefined;

  const vectors = useMemo(
    () => resolveTacticalVectors(current, currentRoute, live.hospitals),
    [current, currentRoute, live.hospitals],
  );

  return (
    <div className="flex min-w-0 flex-col">
      <CorridorHeader
        incidents={incidents}
        hospitals={live.hospitals}
        hospitalsSource={live.hospitalsSource}
        ambulanceUnits={ambulanceUnits}
        bloodStats={bloodStats}
        pmRahatCases={pmRahatCases}
        onIncidentSimulated={(incId) => {
          if (incId) setSelected(incId);
        }}
        onReload={reloadAll}
      />

      {offline ? (
        <div className="mb-6">
          <OfflineState what="Incidents and fleet" />
        </div>
      ) : null}

      {/* Balanced 12-Col Primary Stage: 7 cols Corridor Map + 5 cols Active Incident Dossier */}
      <div className="grid items-stretch gap-6 xl:grid-cols-12">
        <section
          aria-label="NH-16 tactical corridor map"
          className="bezel-card relative min-h-[340px] min-w-0 overflow-clip rounded-panel bg-canvas-warm sm:min-h-[440px] xl:col-span-7 xl:h-[520px]"
        >
          {viewMode === "schematic" ? (
            <SchematicMap
              layers={layers}
              vectors={vectors}
              staging={activeStaging}
              selectedIncidentId={current?.incident_id ?? null}
              onSelectIncident={setSelected}
            />
          ) : (
            <MeshMap
              layers={layers}
              vectors={vectors}
              staging={activeStaging}
              selectedIncidentId={current?.incident_id ?? null}
              tiles={tiles}
              fitTrigger={fitTrigger}
              onSelectIncident={setSelected}
            />
          )}

          {/* Top corner HUD: concise 1-line target pill on left, M-10 + Map/Schematic + Tiles + Fit NH-16 on right */}
          <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex items-center justify-between gap-1.5 sm:inset-x-4 sm:top-4 sm:gap-2">
            <div className="glass pointer-events-auto hidden min-w-0 max-w-[36%] items-center gap-2 rounded-pill border border-hairline px-3 py-1.5 text-xs text-ink md:flex lg:max-w-[42%]">
              <Navigation size={16} strokeWidth={1.5} className="shrink-0 text-ink-icon" aria-hidden="true" />
              <span className="truncate font-medium">
                {vectors?.optimalHospital
                  ? `${vectors.isDecided ? "Locked" : "Target"}: ${vectors.optimalHospital.name.split(",")[0]}`
                  : "NH-16 · Balugaon km 0 to Cuttack km 96"}
              </span>
            </div>

            <div className="pointer-events-auto ml-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
              <button
                type="button"
                data-testid="toggle-m10-staging"
                aria-pressed={stagingEnabled}
                onClick={toggleStaging}
                className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-pill border px-2.5 text-xs font-medium outline-none transition-[transform,background-color,color,border-color] duration-150 active:scale-[0.98] motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-[var(--ring-focus)] sm:min-h-0 sm:h-8 sm:px-3 ${
                  stagingEnabled
                    ? "border-transparent bg-sky text-on-sky"
                    : "glass border-hairline text-ink hover:bg-surface hover:text-ink-black"
                }`}
              >
                <Crosshair size={16} strokeWidth={1.5} aria-hidden="true" />
                <span className="sm:hidden">M-10</span>
                <span className="hidden sm:inline">M-10 staging</span>
              </button>

              <div
                role="group"
                aria-label="Corridor display mode"
                className="glass inline-flex min-h-[44px] items-center gap-0.5 rounded-pill border border-hairline p-0.5 sm:min-h-0 sm:h-8"
              >
                <button
                  type="button"
                  aria-pressed={viewMode === "map"}
                  onClick={() => selectViewMode("map")}
                  className={`inline-flex min-h-[40px] cursor-pointer items-center rounded-pill px-2.5 text-xs font-medium outline-none transition-[transform,background-color,color] duration-150 active:scale-[0.98] motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-[var(--ring-focus)] sm:min-h-0 sm:h-7 ${
                    viewMode === "map" ? "bg-action text-on-action" : "text-ink-2 hover:bg-chip hover:text-ink-black"
                  }`}
                >
                  Map
                </button>
                <button
                  type="button"
                  aria-pressed={viewMode === "schematic"}
                  onClick={() => selectViewMode("schematic")}
                  className={`inline-flex min-h-[40px] cursor-pointer items-center rounded-pill px-2.5 text-xs font-medium outline-none transition-[transform,background-color,color] duration-150 active:scale-[0.98] motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-[var(--ring-focus)] sm:min-h-0 sm:h-7 ${
                    viewMode === "schematic" ? "bg-action text-on-action" : "text-ink-2 hover:bg-chip hover:text-ink-black"
                  }`}
                >
                  Schematic
                </button>
              </div>

              {viewMode === "map" ? (
                <>
                  <button
                    type="button"
                    onClick={toggleTiles}
                    aria-pressed={tiles}
                    title={tiles ? "Tiles - hide street raster" : "Tiles - show street raster"}
                    className="glass inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-pill border border-hairline px-2 text-xs font-medium text-ink outline-none transition-[transform,background-color,color] duration-150 hover:bg-surface hover:text-ink-black active:scale-[0.98] motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-[var(--ring-focus)] sm:min-h-0 sm:min-w-0 sm:h-8 sm:px-2.5"
                  >
                    <Layers size={16} strokeWidth={1.5} className="text-ink-icon" aria-hidden="true" />
                    <span className="sr-only sm:not-sr-only">Tiles</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFitTrigger((n) => n + 1)}
                    title="Fit NH-16 - reset zoom to full corridor"
                    className="glass inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-pill border border-hairline px-2 text-xs font-medium text-ink outline-none transition-[transform,background-color,color] duration-150 hover:bg-surface hover:text-ink-black active:scale-[0.98] motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-[var(--ring-focus)] sm:min-h-0 sm:min-w-0 sm:h-8 sm:px-2.5"
                  >
                    <Compass size={16} strokeWidth={1.5} className="text-ink-icon" aria-hidden="true" />
                    <span className="sr-only sm:not-sr-only">Fit NH-16</span>
                  </button>
                </>
              ) : null}
            </div>
          </div>

          {/* Compact 1-line floating M-10 Hawkes staging summary pill when enabled */}
          {activeStaging ? (
            <div className="pointer-events-none absolute inset-x-3 top-16 z-10 flex sm:inset-x-4 sm:top-14">
              <p
                data-testid="m10-staging-summary"
                role="status"
                aria-live="polite"
                className="glass pointer-events-auto max-w-full truncate rounded-pill border border-hairline px-3 py-1 font-mono tabular text-xs font-medium text-ink"
              >
                {formatM10SummaryLine(activeStaging)}
              </p>
            </div>
          ) : null}

          {/* Sleek translucent legend pill at bottom-left with generous clearance from bottom-right MapLibre controls */}
          <div className="pointer-events-none absolute bottom-4 left-4 right-24 z-10 sm:right-28">
            <div className="pointer-events-auto inline-block max-w-full">
              <TacticalLegend stagingActive={Boolean(activeStaging)} />
            </div>
          </div>
        </section>

        <div className="min-w-0 xl:col-span-5">
          <IncidentCard
            incident={current}
            incidents={incidents}
            onSelectIncident={setSelected}
            route={currentRoute}
            hospitals={live.hospitals}
            ambulanceUnits={ambulanceUnits}
            events={live.state.events}
            pmRahatCases={pmRahatCases}
            onIncidentSimulated={(incId) => {
              if (incId) setSelected(incId);
            }}
            onActionSuccess={reloadAll}
          />
        </div>
      </div>

      {/* Collapsible 3-column CoERS & Odisha DPI Field Dispatch Bar (API-06 Rakshak R-tree, API-15 ATCS + VEERA, API-16 Sanjaya/RATH GeoJSON) */}
      <CorridorDpiActionsDrawer
        incidentId={current?.incident_id}
        lat={current?.position?.lat}
        lon={current?.position?.lon}
        entrapped={Boolean(current?.moi?.entrapment_flag)}
        ambulanceUnitId={
          typeof currentRoute?.decision?.ambulance_unit_id === "string"
            ? currentRoute.decision.ambulance_unit_id
            : null
        }
      />

      {/* Below Stage: 7 cols Hospital Capability Matrix + 5 cols Live SSE Event Stream */}
      <div className="mt-2 grid items-start gap-6 xl:grid-cols-12">
        <Card aria-labelledby="hosp-title" className="min-w-0 overflow-clip p-6 xl:col-span-7">
          <HospitalList
            hospitals={live.hospitals}
            bloodByFacility={bloodByFacility}
            optimalHfrId={vectors?.optimalHospital?.hfr_id ?? null}
            pitstopHfrId={vectors?.pitstopHospital?.hfr_id ?? null}
          />
        </Card>

        <div className="min-w-0 xl:col-span-5">
          <EventFeed />
        </div>
      </div>

      {live.hospitalsSource === "seed" ? (
        <p className="mt-4 text-xs text-ink-muted">
          Corridor baseline: seed bootstrap (<code className="font-mono">data/seed/odisha_nh16.json</code>) until live
          gateway telemetry supersedes it. {SEED_DISCLAIMER}
        </p>
      ) : null}
    </div>
  );
}
