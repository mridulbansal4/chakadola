"use client";
import {
  Activity,
  Download,
  Droplets,
  Radio,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { AmbulanceUnit, PMRahatPreAuthCase } from "@chakadola/shared-schemas";
import { PageHeading } from "@/components/ui/Card";
import { apiGet, apiPost, describeError } from "@/lib/api";
import { formatLatency } from "@/lib/format";
import { capabilityOf } from "@/lib/hospitals";
import type { LiveIncident } from "@/lib/live-state";
import { DEMO_CLIPS, type HospitalState } from "@/lib/seed";
import { ActionPill } from "./ActionPill";
import { buildAis140EpbFrame } from "./corridor-geometry";

const CRASH_CLIP_ROTATION = ["B", "D", "C", "A"] as const;

const AIS140_SPOTS = [
  { lat: 20.2961, lon: 85.8245, vrn: "OD02BX4819", sector: "NH-16 Jaydev Vihar" },
  { lat: 20.048112, lon: 85.471204, vrn: "OD05AW7721", sector: "NH-16 Tangi bypass" },
  { lat: 20.1868, lon: 85.6223, vrn: "OD33Q1234", sector: "NH-16 Khordha junction" },
  { lat: 20.3695, lon: 85.8852, vrn: "OD05K9912", sector: "NH-16 Phulnakhara" },
] as const;

const SIMULATE_LABELS = [
  "Simulate P1 crash",
  "Simulating crash…",
  "P1 crash live",
] as const;

const AIS140_LABELS = [
  "Inject AIS-140 $EPB",
  "Ingesting $EPB…",
  "AIS-140 $EPB live",
] as const;

const EXPORT_LABELS = [
  "Export GeoJSON",
  "Exporting…",
  "Exported GeoJSON",
] as const;

interface Ais140IngestApiResult {
  packet_id?: number;
  alert_id?: number;
  alert_label?: string;
  fused_incident_id?: string | null;
  parse_latency_us?: number;
  packet?: { vrn?: string };
}

export interface CorridorHeaderProps {
  incidents: LiveIncident[];
  hospitals: HospitalState[];
  hospitalsSource: "seed" | "live";
  ambulanceUnits: AmbulanceUnit[];
  bloodStats: {
    totalONeg: number;
    khordhaONeg: number;
    cuttackONeg: number;
    shockReadyCentres: number;
    source: "seed" | "live";
  };
  pmRahatCases: PMRahatPreAuthCase[];
  onIncidentSimulated: (incidentId: string | null) => void;
  onReload: () => void;
}

export function CorridorHeader({
  incidents,
  hospitals,
  hospitalsSource,
  ambulanceUnits,
  bloodStats,
  pmRahatCases,
  onIncidentSimulated,
  onReload,
}: CorridorHeaderProps) {
  const simBusyRef = useRef(false);
  const aisBusyRef = useRef(false);
  const exportBusyRef = useRef(false);
  const simTimerRef = useRef<number | null>(null);
  const aisTimerRef = useRef<number | null>(null);
  const exportTimerRef = useRef<number | null>(null);
  const clipIdxRef = useRef(0);
  const aisIdxRef = useRef(0);

  useEffect(
    () => () => {
      if (simTimerRef.current !== null) window.clearTimeout(simTimerRef.current);
      if (aisTimerRef.current !== null) window.clearTimeout(aisTimerRef.current);
      if (exportTimerRef.current !== null) window.clearTimeout(exportTimerRef.current);
    },
    [],
  );

  const [simState, setSimState] = useState<"idle" | "busy" | "done">("idle");
  const [aisState, setAisState] = useState<"idle" | "busy" | "done">("idle");
  const [exportState, setExportState] = useState<"idle" | "busy" | "done">("idle");
  const [feedback, setFeedback] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const handleSimulateCrash = async () => {
    if (simBusyRef.current) return;
    simBusyRef.current = true;
    setSimState("busy");
    setFeedback(null);

    const clipId = CRASH_CLIP_ROTATION[clipIdxRef.current % CRASH_CLIP_ROTATION.length]!;
    clipIdxRef.current += 1;
    const clip = DEMO_CLIPS.find((c) => c.clip_id === clipId) ?? DEMO_CLIPS[1]!;

    try {
      const res = await apiPost<{ incident_id?: string }>(
        "/api/v1/simulator/replay",
        {
          scenario_id: `NH16_LIVE_CONSOLE_${clip.clip_id}`,
          cadp_clip_id: clip.clip_id,
          monte_carlo_iterations: 500,
        },
        false,
        45_000,
      );
      const incId = typeof res?.incident_id === "string" ? res.incident_id : null;
      onIncidentSimulated(incId);
      onReload();
      setSimState("done");
      setFeedback({
        tone: "ok",
        text: `Fused P1 crash at ${clip.chainage_nh} - ATLS triage, CoERS TPL route & PM-RAHAT dossier active`,
      });
      if (simTimerRef.current !== null) window.clearTimeout(simTimerRef.current);
      simTimerRef.current = window.setTimeout(() => setSimState("idle"), 2600);
    } catch (err) {
      setSimState("idle");
      setFeedback({ tone: "error", text: describeError(err) });
    } finally {
      simBusyRef.current = false;
    }
  };

  const handleInjectAis140 = async () => {
    if (aisBusyRef.current) return;
    aisBusyRef.current = true;
    setAisState("busy");
    setFeedback(null);

    const spot = AIS140_SPOTS[aisIdxRef.current % AIS140_SPOTS.length]!;
    aisIdxRef.current += 1;
    const rawFrame = buildAis140EpbFrame({
      lat: spot.lat,
      lon: spot.lon,
      vrn: spot.vrn,
      speedKmh: 68.4,
      alertId: 19,
    });

    try {
      const res = await apiPost<Ais140IngestApiResult>("/api/v1/ingest/ais140", {
        source_gateway: "ODISHA_STA_VLTD_TAP",
        raw_ascii_frame: rawFrame,
      });
      const incId = typeof res?.fused_incident_id === "string" ? res.fused_incident_id : null;
      const micros = typeof res?.parse_latency_us === "number" ? res.parse_latency_us : null;
      const vrn = res?.packet?.vrn ?? spot.vrn;
      onIncidentSimulated(incId);
      onReload();
      setAisState("done");
      setFeedback({
        tone: "ok",
        text: `AIS-140 $EPB Alert 19 (${spot.sector}, ${vrn}) · Parsed in ${micros !== null ? formatLatency(micros) : "<1 ms"}`,
      });
      if (aisTimerRef.current !== null) window.clearTimeout(aisTimerRef.current);
      aisTimerRef.current = window.setTimeout(() => setAisState("idle"), 2600);
    } catch (err) {
      setAisState("idle");
      setFeedback({ tone: "error", text: describeError(err) });
    } finally {
      aisBusyRef.current = false;
    }
  };

  const handleExportGeoJson = async () => {
    if (exportBusyRef.current) return;
    exportBusyRef.current = true;
    setExportState("busy");
    setFeedback(null);

    try {
      const fc = await apiGet<{ type?: string; features?: unknown[] }>(
        "/api/v1/export/sanjaya-geojson?corridor=NH-16&days=30",
      );
      const count = Array.isArray(fc?.features) ? fc.features.length : 0;
      const blob = new Blob([JSON.stringify(fc, null, 2)], { type: "application/geo+json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "chakadola-nh16-sanjaya-rath.geojson";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      setExportState("done");
      setFeedback({
        tone: "ok",
        text: `Exported ${count} corridor ${count === 1 ? "feature" : "features"} (CoERS Sanjaya & Odisha RATH EPSG:4326)`,
      });
      if (exportTimerRef.current !== null) window.clearTimeout(exportTimerRef.current);
      exportTimerRef.current = window.setTimeout(() => setExportState("idle"), 2600);
    } catch (err) {
      setExportState("idle");
      setFeedback({ tone: "error", text: describeError(err) });
    } finally {
      exportBusyRef.current = false;
    }
  };

  const p1Count = incidents.filter(
    (i) => i.predicted_iss_tier === "CRITICAL_25_PLUS" || i.predicted_iss_tier === "SEVERE_16_24",
  ).length;

  const definitiveCentres = hospitals.filter((h) => h.tpl_tier !== "LEVEL_4_CHC");
  const tplVerifiedCentres = definitiveCentres.filter((h) => capabilityOf(h) === "ready");
  const airwayPitstops = hospitals.filter((h) => h.tpl_tier === "LEVEL_4_CHC" && h.airway_bay_ready !== false);
  const totalVentsFree = hospitals.reduce((acc, h) => acc + (h.icu_ventilators_free ?? 0), 0);

  const alsAvailable = ambulanceUnits.filter((a) => a.unit_class === "ALS" && a.status === "AVAILABLE").length;

  const verifiedCases = pmRahatCases.filter(
    (c) => c.case_status === "POLICE_VERIFIED_ACTIVE" || Boolean(c.police_verified_at),
  ).length;
  const pendingCases = pmRahatCases.filter(
    (c) => c.case_status === "PROVISIONAL_STABILIZATION" && !c.police_verified_at,
  ).length;

  const simLabel =
    simState === "busy" ? SIMULATE_LABELS[1] : simState === "done" ? SIMULATE_LABELS[2] : SIMULATE_LABELS[0];
  const aisLabel =
    aisState === "busy" ? AIS140_LABELS[1] : aisState === "done" ? AIS140_LABELS[2] : AIS140_LABELS[0];
  const exportLabel =
    exportState === "busy" ? EXPORT_LABELS[1] : exportState === "done" ? EXPORT_LABELS[2] : EXPORT_LABELS[0];

  return (
    <div>
      <PageHeading
        title="NH-16 trauma mesh"
        lede="Live corridor dispatch, CoERS TPL readiness, and S.O. 2489(E) pre-authorisation"
      >
        <ActionPill
          tone="sky"
          data-testid="simulate-p1-crash"
          onClick={() => void handleSimulateCrash()}
          busy={simState === "busy"}
          activeLabel={simLabel}
          reserveLabels={SIMULATE_LABELS}
          icon={<Activity size={16} strokeWidth={1.5} aria-hidden="true" />}
        />
        <ActionPill
          tone="chip"
          data-testid="inject-ais140-epb"
          onClick={() => void handleInjectAis140()}
          busy={aisState === "busy"}
          activeLabel={aisLabel}
          reserveLabels={AIS140_LABELS}
          icon={<Radio size={16} strokeWidth={1.5} aria-hidden="true" />}
        />
        <ActionPill
          tone="ghost"
          data-testid="export-sanjaya-geojson"
          onClick={() => void handleExportGeoJson()}
          busy={exportState === "busy"}
          activeLabel={exportLabel}
          reserveLabels={EXPORT_LABELS}
          icon={<Download size={16} strokeWidth={1.5} aria-hidden="true" />}
        />
      </PageHeading>

      {feedback ? (
        <div
          data-testid="corridor-action-readout"
          role="status"
          aria-live="polite"
          className={`mb-4 flex items-center justify-between gap-3 border-y border-border-subtle py-2 text-xs ${
            feedback.tone === "ok" ? "text-ink-2" : "text-p1"
          }`}
        >
          <span className="min-w-0 truncate font-mono tabular">{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center rounded-pill px-2.5 text-xs font-medium text-ink-muted transition-colors duration-150 hover:bg-chip hover:text-ink-black outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring-focus)] sm:min-h-0 sm:h-7"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* Architectural 4-Column KPI Strip: monochrome 1.5-stroke icons, 4px-grid rhythm, semantic dot only on live incident */}
      <section
        aria-label="Corridor live telemetry"
        className="my-6 grid grid-cols-2 gap-4 sm:gap-5 xl:grid-cols-4"
      >
        <div className="bezel-card flex min-w-0 flex-col justify-between gap-2 rounded-card p-4 sm:p-5">
          <div className="flex min-w-0 items-center justify-between gap-2 text-[13px] font-medium text-ink-2">
            <span className="inline-flex min-w-0 items-center gap-2">
              <Activity size={16} strokeWidth={1.5} className="shrink-0 text-ink-icon" aria-hidden="true" />
              <span className="truncate whitespace-nowrap">Active incidents</span>
            </span>
            {incidents.length > 0 ? (
              <span aria-hidden="true" className="inline-block size-1.5 shrink-0 rounded-full bg-p1" />
            ) : null}
          </div>
          <p
            data-kpi-primary
            className="font-mono tabular text-[26px] leading-[34px] font-medium tracking-tight whitespace-nowrap text-ink sm:text-[30px] sm:leading-[36px]"
          >
            {incidents.length}
          </p>
          <p className="truncate text-[12.5px] leading-5 text-ink-muted">
            {incidents.length > 0
              ? `${p1Count} P1 critical · ${alsAvailable} ALS ready`
              : `Corridor clear · ${alsAvailable} ALS ready`}
          </p>
        </div>

        <div className="bezel-card flex min-w-0 flex-col justify-between gap-2 rounded-card p-4 sm:p-5">
          <div className="flex min-w-0 items-center gap-2 text-[13px] font-medium text-ink-2">
            <Stethoscope size={16} strokeWidth={1.5} className="shrink-0 text-ink-icon" aria-hidden="true" />
            <span className="truncate whitespace-nowrap">Verified TPL bays</span>
          </div>
          <p
            data-kpi-primary
            className="font-mono tabular text-[26px] leading-[34px] font-medium tracking-tight whitespace-nowrap text-ink sm:text-[30px] sm:leading-[36px]"
          >
            {tplVerifiedCentres.length}
            <span className="text-[18px] font-normal text-ink-muted"> / {definitiveCentres.length}</span>
          </p>
          <p className="truncate text-[12.5px] leading-5 text-ink-muted">
            {totalVentsFree} ICU vents · {airwayPitstops.length} CHC bays ({hospitalsSource})
          </p>
        </div>

        <div className="bezel-card flex min-w-0 flex-col justify-between gap-2 rounded-card p-4 sm:p-5">
          <div className="flex min-w-0 items-center gap-2 text-[13px] font-medium text-ink-2">
            <Droplets size={16} strokeWidth={1.5} className="shrink-0 text-ink-icon" aria-hidden="true" />
            <span className="truncate whitespace-nowrap">O-negative stock</span>
          </div>
          <p
            data-kpi-primary
            className="font-mono tabular text-[26px] leading-[34px] font-medium tracking-tight whitespace-nowrap text-ink sm:text-[30px] sm:leading-[36px]"
          >
            {bloodStats.totalONeg}
            <span className="ml-1.5 font-sans text-[14px] font-normal text-ink-muted">units</span>
          </p>
          <p className="truncate text-[12.5px] leading-5 text-ink-muted">
            Khordha {bloodStats.khordhaONeg} · Cuttack {bloodStats.cuttackONeg} ({bloodStats.source})
          </p>
        </div>

        <div className="bezel-card flex min-w-0 flex-col justify-between gap-2 rounded-card p-4 sm:p-5">
          <div className="flex min-w-0 items-center gap-2 text-[13px] font-medium text-ink-2">
            <ShieldCheck size={16} strokeWidth={1.5} className="shrink-0 text-ink-icon" aria-hidden="true" />
            <span className="truncate whitespace-nowrap">PM-RAHAT SLA</span>
          </div>
          <p
            data-kpi-primary
            className="font-mono tabular text-[26px] leading-[34px] font-medium tracking-tight whitespace-nowrap text-ink sm:text-[30px] sm:leading-[36px]"
          >
            ₹1.5L
          </p>
          <p className="truncate text-[12.5px] leading-5 text-ink-muted">
            {pendingCases > 0 ? `${pendingCases} awaiting SHO` : "<5 min eDAR target"} · {verifiedCases} verified
          </p>
        </div>
      </section>
    </div>
  );
}
