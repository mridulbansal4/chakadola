"use client";
import {
  Activity,
  Brain,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Lock,
  Navigation,
  Radio,
  RefreshCw,
  ScanEye,
  ShieldCheck,
  Stethoscope,
  Users,
  Wind,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { AmbulanceUnit, PMRahatPreAuthCase, SseEnvelope } from "@chakadola/shared-schemas";
import { useLive } from "@/components/live/LiveProvider";
import { Card } from "@/components/ui/Card";
import { useApi } from "@/hooks/use-api";
import { ApiError, apiPost, describeError } from "@/lib/api";
import { formatLatency, formatPct, pad2, shortHash } from "@/lib/format";
import type { LiveIncident, LiveRoute } from "@/lib/live-state";
import { DEMO_CLIPS, type HospitalState } from "@/lib/seed";
import { ActionPill, ActionPillLink } from "./ActionPill";
import { haversineKm, nearestAtcsJunction } from "./corridor-geometry";

type Obj = Record<string, unknown>;

interface IncidentDetailResponse {
  incident_id: string;
  moi_vector?: Obj;
  predicted_iss_tier?: string;
  merkle_root_hash?: string;
  latest_triage?: Obj | null;
  latest_route?: Obj | null;
  pm_rahat_case_id?: string | null;
  er_brief?: Obj | string | null;
}

const SOLVER_LABELS = [
  "Run TPL + blood solver",
  "Solving TPL route…",
  "TPL route locked",
] as const;

const RESOLVE_LABELS = [
  "Re-solve TPL",
  "Solving…",
  "Re-solved",
] as const;

const RAKSHAK_LABELS = [
  "Mobilize 3 Rakshaks",
  "Mobilizing…",
  "3 Rakshaks alerted",
] as const;

const ATCS_LABELS = [
  "300m ATCS wave",
  "Preempting…",
  "ATCS green wave",
] as const;

const EMPTY_SIM_LABELS = [
  "Simulate NH-16 P1 crash",
  "Simulating crash…",
] as const;

const num = (o: Obj | null | undefined, k: string): number | null =>
  o && typeof o[k] === "number" && Number.isFinite(o[k] as number) ? (o[k] as number) : null;

function formatShortTime(tsMs: number): string {
  if (!tsMs) return "-";
  const d = new Date(tsMs);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

function formatIssState(tier?: string): { label: string; dotCls: string; textCls: string } {
  switch (tier) {
    case "CRITICAL_25_PLUS":
      return { label: "P1 critical", dotCls: "bg-p1", textCls: "text-p1" };
    case "SEVERE_16_24":
      return { label: "P1 severe", dotCls: "bg-p1", textCls: "text-p1" };
    case "MODERATE_9_15":
      return { label: "P2 moderate", dotCls: "bg-p2", textCls: "text-p2" };
    case "MINOR_1_8":
      return { label: "P3 minor", dotCls: "bg-p3", textCls: "text-p3" };
    default:
      return { label: "Evaluating", dotCls: "bg-ink-muted", textCls: "text-ink-2" };
  }
}

/** Gracefully formats synthetic/short chainages like "x" or "unresolved" into clean coordinates. */
function formatIncidentLocation(inc: LiveIncident): string {
  const raw = inc.chainage_nh?.trim() ?? "";
  const isMeaningful = raw.length >= 6 && !raw.toLowerCase().includes("unresolved");
  if (isMeaningful) return raw;
  if (inc.position) {
    return `NH-16 sector · ${inc.position.lat.toFixed(4)}°N, ${inc.position.lon.toFixed(4)}°E`;
  }
  return "NH-16 corridor sector";
}

function extractErBriefText(raw: Obj | string | null | undefined): string | null {
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  if (raw && typeof raw === "object") {
    for (const key of ["mist_er_brief", "summary", "brief", "text"] as const) {
      const val = raw[key];
      if (typeof val === "string" && val.trim().length > 0) {
        return val.trim();
      }
    }
  }
  return null;
}

export interface IncidentCardProps {
  incident: LiveIncident | null;
  incidents?: LiveIncident[];
  onSelectIncident?: (id: string) => void;
  route?: LiveRoute;
  hospitals?: HospitalState[];
  ambulanceUnits?: AmbulanceUnit[];
  events?: SseEnvelope[];
  pmRahatCases?: PMRahatPreAuthCase[];
  onIncidentSimulated?: (id: string | null) => void;
  onActionSuccess?: () => void;
}

export function IncidentCard({
  incident,
  incidents = [],
  onSelectIncident,
  route,
  hospitals = [],
  ambulanceUnits = [],
  events = [],
  pmRahatCases = [],
  onIncidentSimulated,
  onActionSuccess,
}: IncidentCardProps) {
  const reduce = useReducedMotion();
  const live = useLive();
  const detailApi = useApi<IncidentDetailResponse>(
    incident ? `/api/v1/incidents/${encodeURIComponent(incident.incident_id)}` : null,
    8000,
  );

  const solverBusyRef = useRef(false);
  const rakshakBusyRef = useRef(false);
  const atcsBusyRef = useRef(false);
  const emptySimBusyRef = useRef(false);
  const solverTimerRef = useRef<number | null>(null);
  const rakshakTimerRef = useRef<number | null>(null);
  const atcsTimerRef = useRef<number | null>(null);

  const [solverState, setSolverState] = useState<"idle" | "busy" | "done">("idle");
  const [rakshakState, setRakshakState] = useState<"idle" | "busy" | "done">("idle");
  const [atcsState, setAtcsState] = useState<"idle" | "busy" | "done">("idle");
  const [emptySimBusy, setEmptySimBusy] = useState(false);
  const [telemetryOpen, setTelemetryOpen] = useState(true);

  const [localDecision, setLocalDecision] = useState<Obj | null>(null);
  const [actionNote, setActionNote] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const clearFeedbackTimers = () => {
    if (solverTimerRef.current !== null) {
      window.clearTimeout(solverTimerRef.current);
      solverTimerRef.current = null;
    }
    if (rakshakTimerRef.current !== null) {
      window.clearTimeout(rakshakTimerRef.current);
      rakshakTimerRef.current = null;
    }
    if (atcsTimerRef.current !== null) {
      window.clearTimeout(atcsTimerRef.current);
      atcsTimerRef.current = null;
    }
  };

  useEffect(() => {
    clearFeedbackTimers();
    setLocalDecision(null);
    setActionNote(null);
    setSolverState("idle");
    setRakshakState("idle");
    setAtcsState("idle");
    return () => clearFeedbackTimers();
  }, [incident?.incident_id]);

  const hospitalById = useMemo(() => new Map(hospitals.map((h) => [h.hfr_id, h])), [hospitals]);

  const sseTriage = useMemo<Obj | null>(() => {
    if (!incident) return null;
    const hit = events.find((e) => e.type === "triage.updated" && e.incident_id === incident.incident_id);
    return hit && hit.payload && typeof hit.payload === "object" ? (hit.payload as Obj) : null;
  }, [events, incident]);

  const handleEmptySimulate = async () => {
    if (emptySimBusyRef.current) return;
    emptySimBusyRef.current = true;
    setEmptySimBusy(true);
    setActionNote(null);
    const clip = DEMO_CLIPS[1] ?? DEMO_CLIPS[0]!;
    try {
      const res = await apiPost<{ incident_id?: string }>(
        "/api/v1/simulator/replay",
        {
          scenario_id: "NH16_TANGI_P1_EJECTION",
          cadp_clip_id: clip.clip_id,
          monte_carlo_iterations: 500,
        },
        false,
        45_000,
      );
      onIncidentSimulated?.(typeof res?.incident_id === "string" ? res.incident_id : null);
      onActionSuccess?.();
    } catch (err) {
      setActionNote({ tone: "error", text: describeError(err) });
    } finally {
      emptySimBusyRef.current = false;
      setEmptySimBusy(false);
    }
  };

  if (!incident) {
    return (
      <Card aria-labelledby="inc-title" className="flex flex-col justify-between p-6 xl:min-h-[520px]">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h2 id="inc-title" className="text-[17px] font-[540] tracking-[-0.01em] text-ink">
              Active incident dossier
            </h2>
            <span className="inline-flex items-center gap-1.5 font-mono text-xs text-ink-muted">
              <span aria-hidden="true" className="inline-block size-1.5 rounded-full bg-p3" />
              <span>Standby watch</span>
            </span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-ink-2">
            Zero active crashes along NH-16. Monitoring roadside RTSP kinematics, Odisha STA AIS-140 VLTD frames, and
            offline 1D-TCN mobile triggers across Balugaon to Cuttack.
          </p>

          {/* Clean open 3-column hairline telemetry row (zero nested rounded boxes) */}
          <dl className="mt-6 grid grid-cols-3 divide-x divide-border-subtle border-y border-border-subtle py-4">
            <div className="pr-3">
              <dt className="text-xs text-ink-muted">RTSP + MOI</dt>
              <dd className="mt-1 font-mono tabular text-sm font-medium text-ink">Online</dd>
            </div>
            <div className="px-3">
              <dt className="text-xs text-ink-muted">AIS-140 bus</dt>
              <dd className="mt-1 font-mono tabular text-sm font-medium text-ink">&lt;1.8 ms</dd>
            </div>
            <div className="pl-3">
              <dt className="text-xs text-ink-muted">TPL solver</dt>
              <dd className="mt-1 font-mono tabular text-sm font-medium text-ink">&lt;4.0 ms</dd>
            </div>
          </dl>
        </div>

        <div className="space-y-2.5 pt-4">
          <ActionPill
            tone="sky"
            className="w-full"
            onClick={() => void handleEmptySimulate()}
            busy={emptySimBusy}
            activeLabel={emptySimBusy ? EMPTY_SIM_LABELS[1] : EMPTY_SIM_LABELS[0]}
            reserveLabels={EMPTY_SIM_LABELS}
            icon={<Activity size={16} strokeWidth={1.5} aria-hidden="true" />}
          />
          <div className="grid grid-cols-2 gap-2">
            <ActionPillLink href="/er" size="sm" tone="chip" className="w-full">
              Open ER bay
            </ActionPillLink>
            <ActionPillLink
              href="/vision"
              size="sm"
              tone="ghost"
              className="w-full"
              icon={<ScanEye size={16} strokeWidth={1.5} className="text-ink-icon" aria-hidden="true" />}
            >
              Inspect YOLO clip
            </ActionPillLink>
          </div>
          {actionNote ? <p className="truncate text-xs text-p1">{actionNote.text}</p> : null}
        </div>
      </Card>
    );
  }

  const detail = detailApi.data;
  const moi: Obj | null = incident.moi ?? (detail?.moi_vector as Obj | undefined) ?? null;
  const triage: Obj | null = sseTriage ?? detail?.latest_triage ?? null;
  const decision: Obj | null = localDecision ?? route?.decision ?? detail?.latest_route ?? null;

  const dv = num(moi, "delta_v_kmh");
  const g = num(moi, "peak_g");
  const shockIdx = num(triage, "shock_index_est");
  const iss = formatIssState(incident.predicted_iss_tier ?? detail?.predicted_iss_tier);
  const erBriefText = extractErBriefText(detail?.er_brief);

  const activeIdx = Math.max(
    0,
    incidents.findIndex((i) => i.incident_id === incident.incident_id),
  );
  const stepIncident = (delta: number) => {
    if (incidents.length < 2 || !onSelectIncident) return;
    const nextIdx = (activeIdx + delta + incidents.length) % incidents.length;
    const target = incidents[nextIdx];
    if (target) onSelectIncident(target.incident_id);
  };

  // Deterministic 2x2 ATLS clinical status cells (monochrome icons, semantic text strictly on clinical state)
  const airwayRaw = typeof triage?.airway_status === "string" ? triage.airway_status : null;
  const airwayCell =
    airwayRaw === "OBSTRUCTED" || airwayRaw === "COMPROMISED"
      ? { label: `Airway ${airwayRaw.toLowerCase()}`, textCls: "text-p1" }
      : airwayRaw === "CLEAR"
        ? { label: "Airway clear", textCls: "text-p3" }
        : { label: "Airway pending", textCls: "text-ink-muted" };

  const hemRaw = typeof triage?.hemorrhage_severe === "boolean" ? triage.hemorrhage_severe : null;
  const hemCell =
    hemRaw === true
      ? { label: "Severe bleeding", textCls: "text-p1" }
      : hemRaw === false
        ? { label: "Bleeding controlled", textCls: "text-p3" }
        : { label: "Bleeding pending", textCls: "text-ink-muted" };

  const gcsRaw = typeof triage?.gcs_proxy_unconscious === "boolean" ? triage.gcs_proxy_unconscious : null;
  const gcsCell =
    gcsRaw === true
      ? { label: "GCS unconscious", textCls: "text-p2" }
      : gcsRaw === false
        ? { label: "GCS responsive", textCls: "text-p3" }
        : { label: "GCS pending", textCls: "text-ink-muted" };

  const entrappedRaw =
    triage?.entrapped === true || moi?.entrapment_flag === true
      ? true
      : typeof triage?.entrapped === "boolean"
        ? false
        : null;
  const entrapCell =
    entrappedRaw === true
      ? { label: "Entrapped · VEERA", textCls: "text-p1" }
      : entrappedRaw === false
        ? { label: "No entrapment", textCls: "text-ink-2" }
        : { label: "Entrapment check", textCls: "text-ink-muted" };

  // Survival comparison, bypass reasons & VEERA co-dispatch metadata
  const eucHfr = typeof decision?.euclidean_nearest_hfr === "string" ? decision.euclidean_nearest_hfr : null;
  const optHfr =
    typeof decision?.selected_optimal_hfr === "string"
      ? decision.selected_optimal_hfr
      : typeof decision?.selected_hfr === "string"
        ? decision.selected_hfr
        : null;
  const pitHfr = typeof decision?.stabilize_pitstop_hfr === "string" ? decision.stabilize_pitstop_hfr : null;
  const eucName = eucHfr ? (hospitalById.get(eucHfr)?.name.split(",")[0] ?? eucHfr) : null;
  const optName = optHfr ? (hospitalById.get(optHfr)?.name.split(",")[0] ?? optHfr) : null;
  const pitName = pitHfr ? (hospitalById.get(pitHfr)?.name.split(",")[0] ?? pitHfr) : null;

  const bypassReason =
    Array.isArray(decision?.bypass_reasons) && typeof decision.bypass_reasons[0] === "string"
      ? decision.bypass_reasons[0]
      : null;
  const veeraUnitId =
    typeof decision?.veera_unit_id === "string" && decision.veera_unit_id.trim().length > 0
      ? decision.veera_unit_id.trim()
      : null;

  const pEuc = num(decision, "survival_prob_euclidean");
  const pChk = num(decision, "survival_prob_chakadola");
  const solveMs = num(decision, "solver_latency_ms");
  const solveUs = num(decision, "solve_micros") ?? (solveMs !== null ? solveMs * 1000 : null);
  const chkMin = num(decision, "chakadola_total_min");
  const legMin = num(decision, "legacy_total_min");
  const gainPts =
    pEuc !== null && pChk !== null
      ? (pChk <= 1 ? pChk * 100 : pChk) - (pEuc <= 1 ? pEuc * 100 : pEuc)
      : null;

  const matchingCase = pmRahatCases.find((c) => c.incident_id === incident.incident_id) ?? null;
  const shoCaseId = matchingCase?.case_id ?? detail?.pm_rahat_case_id ?? null;
  const pmRahatVerified =
    incident.status === "PM_RAHAT_VERIFIED" ||
    matchingCase?.case_status === "POLICE_VERIFIED_ACTIVE" ||
    Boolean(matchingCase?.police_verified_at);

  const merkleRoot =
    typeof detail?.merkle_root_hash === "string" && !detail.merkle_root_hash.startsWith("000000")
      ? shortHash(detail.merkle_root_hash, 6, 4)
      : null;

  const preferredAlsUnit = (() => {
    const routedUnit =
      typeof decision?.ambulance_unit_id === "string"
        ? decision.ambulance_unit_id
        : typeof decision?.selected_ambulance_id === "string"
          ? decision.selected_ambulance_id
          : null;
    if (routedUnit && routedUnit.trim().length > 0) return routedUnit.trim();

    const als = ambulanceUnits.filter((a) => a.unit_class === "ALS");
    const pool = als.length > 0 ? als : ambulanceUnits;
    if (pool.length === 0) return "OD-108-ALS-005";
    if (!incident.position) return pool[0]!.unit_id;
    const pos = incident.position;
    return pool.reduce((best, cur) => (haversineKm(pos, cur) < haversineKm(pos, best) ? cur : best), pool[0]!).unit_id;
  })();

  const handleRunSolver = async () => {
    if (solverBusyRef.current) return;
    solverBusyRef.current = true;
    setSolverState("busy");
    setActionNote(null);
    try {
      const res = await apiPost<Obj>(`/api/v1/incidents/${encodeURIComponent(incident.incident_id)}/route`, {
        ambulance_unit_id: preferredAlsUnit,
        force_recompute: true,
      });
      setLocalDecision(res);
      setSolverState("done");
      const targetId = typeof res?.selected_optimal_hfr === "string" ? res.selected_optimal_hfr : "";
      const targetLabel = hospitalById.get(targetId)?.name.split(",")[0] ?? targetId;
      const veeraNote =
        typeof res?.veera_unit_id === "string" ? ` · VEERA ${res.veera_unit_id}` : "";
      setActionNote({ tone: "ok", text: `Route locked to ${targetLabel}${veeraNote}` });
      void detailApi.reload();
      onActionSuccess?.();
      if (solverTimerRef.current !== null) window.clearTimeout(solverTimerRef.current);
      solverTimerRef.current = window.setTimeout(() => setSolverState("idle"), 2400);
    } catch (err) {
      setSolverState("idle");
      setActionNote({ tone: "error", text: describeError(err) });
    } finally {
      solverBusyRef.current = false;
    }
  };

  const handleMobilizeRakshaks = async () => {
    if (rakshakBusyRef.current) return;
    rakshakBusyRef.current = true;
    setRakshakState("busy");
    setActionNote(null);
    try {
      const res = await apiPost<{
        mobilized_count?: number;
        responders?: Array<{ rakshak_id?: string; distance_meters?: number }>;
      }>(
        `/api/v1/incidents/${encodeURIComponent(incident.incident_id)}/rakshak-dispatch`,
        { radius_meters: 1500, max_responders: 3, preferred_languages: ["or", "hi", "en"] },
      );
      const count = res?.mobilized_count ?? res?.responders?.length ?? 3;
      const nearestM =
        typeof res?.responders?.[0]?.distance_meters === "number"
          ? ` (nearest ${Math.round(res.responders[0].distance_meters)} m)`
          : "";
      setRakshakState("done");
      setActionNote({ tone: "ok", text: `Mobilized ${count} Rakshaks within 1.5 km${nearestM}` });
      onActionSuccess?.();
      if (rakshakTimerRef.current !== null) window.clearTimeout(rakshakTimerRef.current);
      rakshakTimerRef.current = window.setTimeout(() => setRakshakState("idle"), 2400);
    } catch (err) {
      setRakshakState("idle");
      setActionNote({ tone: "error", text: describeError(err) });
    } finally {
      rakshakBusyRef.current = false;
    }
  };

  const handlePreemptAtcs = async () => {
    if (atcsBusyRef.current) return;
    atcsBusyRef.current = true;
    setAtcsState("busy");
    setActionNote(null);
    const junc = nearestAtcsJunction(incident.position);

    const existingLease = Object.values(live.state.leases).find((raw) => {
      if (raw.junction_id !== junc.id) return false;
      const exp =
        typeof raw.expires_at === "string"
          ? Date.parse(raw.expires_at)
          : typeof raw.granted_at === "string" && typeof raw.ttl_seconds === "number"
            ? Date.parse(raw.granted_at) + raw.ttl_seconds * 1000
            : 0;
      return exp > Date.now() && typeof raw.ambulance_id === "string" && raw.ambulance_id !== preferredAlsUnit;
    });

    if (existingLease) {
      setAtcsState("done");
      setActionNote({
        tone: "ok",
        text: `300m ATCS green wave active at ${junc.name} (held by ${String(existingLease.ambulance_id)})`,
      });
      if (atcsTimerRef.current !== null) window.clearTimeout(atcsTimerRef.current);
      atcsTimerRef.current = window.setTimeout(() => setAtcsState("idle"), 2400);
      atcsBusyRef.current = false;
      return;
    }

    try {
      const res = await apiPost<{ ttl_seconds?: number; conflict_monitor_interlock?: string }>(
        "/api/v1/corridor/preempt",
        {
          ambulance_id: preferredAlsUnit,
          incident_id: incident.incident_id,
          junction_id: junc.id,
          distance_to_junction_meters: 240,
          phase_requested: "NB_THROUGH_GREEN_EXT",
          ttl_seconds: 45,
          trigger_veera_extrication: Boolean(entrappedRaw || moi?.fire_smoke_flag),
        },
      );
      setAtcsState("done");
      setActionNote({
        tone: "ok",
        text: `300m ATCS green wave at ${junc.name} (${res?.ttl_seconds ?? 45}s · PLC interlock active)`,
      });
      onActionSuccess?.();
      if (atcsTimerRef.current !== null) window.clearTimeout(atcsTimerRef.current);
      atcsTimerRef.current = window.setTimeout(() => setAtcsState("idle"), 2400);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setAtcsState("done");
        setActionNote({
          tone: "ok",
          text: `300m ATCS green wave already active at ${junc.name} (PLC corridor lease held)`,
        });
        if (atcsTimerRef.current !== null) window.clearTimeout(atcsTimerRef.current);
        atcsTimerRef.current = window.setTimeout(() => setAtcsState("idle"), 2400);
      } else {
        setAtcsState("idle");
        setActionNote({ tone: "error", text: describeError(err) });
      }
    } finally {
      atcsBusyRef.current = false;
    }
  };

  const solverLabel =
    solverState === "busy" ? SOLVER_LABELS[1] : solverState === "done" ? SOLVER_LABELS[2] : SOLVER_LABELS[0];
  const resolveLabel =
    solverState === "busy" ? RESOLVE_LABELS[1] : solverState === "done" ? RESOLVE_LABELS[2] : RESOLVE_LABELS[0];
  const rakshakLabel =
    rakshakState === "busy" ? RAKSHAK_LABELS[1] : rakshakState === "done" ? RAKSHAK_LABELS[2] : RAKSHAK_LABELS[0];
  const atcsLabel =
    atcsState === "busy" ? ATCS_LABELS[1] : atcsState === "done" ? ATCS_LABELS[2] : ATCS_LABELS[0];

  const eucScale = pEuc !== null ? Math.max(0.05, Math.min(1, pEuc <= 1 ? pEuc : pEuc / 100)) : 0;
  const chkScale = pChk !== null ? Math.max(0.05, Math.min(1, pChk <= 1 ? pChk : pChk / 100)) : 0;

  return (
    <motion.div
      className="h-full"
      initial={reduce ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", bounce: 0, duration: 0.34 }}
    >
      <Card aria-labelledby="inc-title" className="flex flex-col justify-between gap-3 p-5 sm:p-6 xl:min-h-[520px]">
        <div className="space-y-3">
          {/* Header: live clinical severity dot + quiet incident ID/time + statutory status + 16px card title */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${iss.textCls}`}>
                  <span aria-hidden="true" className={`inline-block size-1.5 rounded-full ${iss.dotCls}`} />
                  <span>{iss.label}</span>
                </span>
                <span aria-hidden="true" className="text-ink-muted">·</span>
                <span className="font-mono tabular text-xs text-ink">
                  {`#${incident.incident_id.slice(0, 6)}`}
                </span>
                <span className="font-mono tabular text-xs text-ink-muted">
                  {formatShortTime(incident.first_ts_ms)}
                </span>
                {incidents.length > 1 ? (
                  <span className="inline-flex items-center gap-0.5 pl-1">
                    <button
                      type="button"
                      onClick={() => stepIncident(-1)}
                      aria-label="Previous active incident"
                      className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-pill text-ink-icon transition-colors duration-150 hover:bg-chip hover:text-ink-black active:scale-[0.98] motion-reduce:transition-none outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring-focus)] sm:min-h-0 sm:min-w-0 sm:size-8"
                    >
                      <ChevronLeft size={16} strokeWidth={1.5} aria-hidden="true" />
                    </button>
                    <span className="px-1 font-mono tabular text-xs text-ink-muted">
                      {activeIdx + 1}/{incidents.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => stepIncident(1)}
                      aria-label="Next active incident"
                      className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-pill text-ink-icon transition-colors duration-150 hover:bg-chip hover:text-ink-black active:scale-[0.98] motion-reduce:transition-none outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring-focus)] sm:min-h-0 sm:min-w-0 sm:size-8"
                    >
                      <ChevronRight size={16} strokeWidth={1.5} aria-hidden="true" />
                    </button>
                  </span>
                ) : null}
              </div>

              <span
                className={`inline-flex items-center gap-1.5 font-mono text-xs ${
                  pmRahatVerified ? "font-medium text-sealed" : "text-ink-muted"
                }`}
              >
                {pmRahatVerified ? (
                  <span aria-hidden="true" className="inline-block size-1.5 rounded-full bg-sealed" />
                ) : null}
                <span>{pmRahatVerified ? "PM-RAHAT verified" : "S.O. 2489(E) provisional"}</span>
              </span>
            </div>

            <div className="mt-2 flex items-center justify-between gap-2">
              <h2
                id="inc-title"
                className="min-w-0 truncate text-[16px] leading-[22px] font-[540] tracking-[-0.01em] text-ink"
              >
                <span className="sr-only">Active incident dossier: </span>
                {formatIncidentLocation(incident)}
              </h2>
              <Link
                href="/vision"
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-pill px-2.5 text-xs font-medium text-ink-2 transition-colors duration-150 hover:bg-surface-subtle hover:text-ink-black outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring-focus)] sm:min-h-0 sm:h-8"
              >
                <ScanEye size={16} strokeWidth={1.5} className="text-ink-icon" aria-hidden="true" />
                <span>Inspect YOLO clip</span>
              </Link>
            </div>
          </div>

          {/* Open 3-column hairline kinematic ledger (zero nested bordered boxes) */}
          <dl className="grid grid-cols-3 divide-x divide-border-subtle border-y border-border-subtle py-3">
            <div className="min-w-0 pr-3">
              <dt className="truncate text-xs text-ink-muted">Impact Δv</dt>
              <dd className="mt-0.5 font-mono tabular text-[15px] font-medium whitespace-nowrap text-ink">
                {dv !== null ? `${dv.toFixed(1)} km/h` : "-"}
              </dd>
            </div>
            <div className="min-w-0 px-3">
              <dt className="truncate text-xs text-ink-muted">Peak g</dt>
              <dd className="mt-0.5 font-mono tabular text-[15px] font-medium whitespace-nowrap text-ink">
                {g !== null ? `${g.toFixed(1)} g` : "-"}
              </dd>
            </div>
            <div className="min-w-0 pl-3">
              <dt className="truncate text-xs text-ink-muted">Shock index</dt>
              <dd
                className={`mt-0.5 font-mono tabular text-[15px] font-medium whitespace-nowrap ${
                  shockIdx !== null && shockIdx >= 1.0 ? "text-p1" : "text-ink"
                }`}
              >
                {shockIdx !== null ? shockIdx.toFixed(2) : "-"}
              </dd>
            </div>
          </dl>

          {/* Smooth Apple Compression / Extension Disclosure on Secondary ATLS, MIST ER Brief & Sensor Telemetry */}
          <div className="border-b border-border-subtle pb-2.5">
            <button
              type="button"
              data-testid="toggle-incident-telemetry"
              aria-expanded={telemetryOpen}
              aria-controls="incident-secondary-telemetry"
              onClick={() => setTelemetryOpen((prev) => !prev)}
              className="flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 rounded-lg text-left text-xs font-medium text-ink-2 transition-colors duration-150 hover:text-ink-black outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring-focus)] sm:min-h-0 sm:h-8"
            >
              <span>ATLS &amp; MIST pre-arrival telemetry</span>
              <span className="inline-flex items-center gap-1 font-mono text-[11px] text-ink-muted">
                <span>{telemetryOpen ? "Collapse" : "Expand"}</span>
                <ChevronDown
                  size={16}
                  strokeWidth={1.5}
                  aria-hidden="true"
                  className={`text-ink-icon transition-transform duration-200 ease-out motion-reduce:transition-none ${
                    telemetryOpen ? "rotate-180" : "rotate-0"
                  }`}
                />
              </span>
            </button>

            <div
              id="incident-secondary-telemetry"
              inert={!telemetryOpen || undefined}
              className={`grid transition-[grid-template-rows,opacity] duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                telemetryOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
              }`}
            >
              <div className="min-h-0 overflow-clip">
                <ul
                  aria-label="ATLS clinical status"
                  className="mt-1.5 grid grid-cols-2 border-t border-border-subtle text-xs"
                >
                  <li className="flex min-w-0 items-center gap-2 border-b border-r border-border-subtle py-2 pr-2.5">
                    <Wind size={16} strokeWidth={1.5} className="shrink-0 text-ink-icon" aria-hidden="true" />
                    <span className={`truncate font-medium ${airwayCell.textCls}`}>{airwayCell.label}</span>
                  </li>
                  <li className="flex min-w-0 items-center gap-2 border-b border-border-subtle py-2 pl-2.5">
                    <Droplets size={16} strokeWidth={1.5} className="shrink-0 text-ink-icon" aria-hidden="true" />
                    <span className={`truncate font-medium ${hemCell.textCls}`}>{hemCell.label}</span>
                  </li>
                  <li className="flex min-w-0 items-center gap-2 border-r border-border-subtle py-2 pr-2.5">
                    <Brain size={16} strokeWidth={1.5} className="shrink-0 text-ink-icon" aria-hidden="true" />
                    <span className={`truncate font-medium ${gcsCell.textCls}`}>{gcsCell.label}</span>
                  </li>
                  <li className="flex min-w-0 items-center gap-2 py-2 pl-2.5">
                    <Wrench size={16} strokeWidth={1.5} className="shrink-0 text-ink-icon" aria-hidden="true" />
                    <span className={`truncate font-medium ${entrapCell.textCls}`}>{entrapCell.label}</span>
                  </li>
                </ul>

                {erBriefText ? (
                  <p className="mt-2 line-clamp-2 border-t border-border-subtle pt-2 text-xs leading-relaxed text-ink-2">
                    <span className="font-mono text-[11px] font-medium text-ink-muted">MIST ER brief: </span>
                    {erBriefText}
                  </p>
                ) : null}

                <p className="mt-1.5 flex items-center justify-between gap-2 font-mono tabular text-[11px] text-ink-muted">
                  <span className="truncate">
                    Trigger:{" "}
                    {(incident.trigger_sources.length > 0
                      ? incident.trigger_sources.join(" + ")
                      : "multi-sensor"
                    )
                      .replace(/_/g, " ")
                      .toLowerCase()}
                    {veeraUnitId ? ` · VEERA ${veeraUnitId}` : ""}
                  </span>
                  <span className="shrink-0">
                    {merkleRoot
                      ? `Merkle ${merkleRoot}`
                      : detailApi.status === "loading"
                        ? "Syncing…"
                        : solveUs !== null
                          ? `Solve ${formatLatency(solveUs)}`
                          : "ALS standby"}
                  </span>
                </p>
              </div>
            </div>
          </div>

          {/* Concise 2-row scaleX survival comparison + persistent Re-solve TPL control */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="min-w-0 truncate font-medium text-ink-2">
                {pitName ? `8m pit-stop · ${pitName}` : "Euclidean vs Chakadola"}
                {gainPts !== null ? (
                  <span className="ml-1.5 font-mono tabular font-medium text-p3">
                    {gainPts >= 0 ? `+${gainPts.toFixed(1)}` : gainPts.toFixed(1)} pts
                  </span>
                ) : solveUs !== null ? (
                  <span className="ml-1.5 font-mono tabular text-ink-muted">{formatLatency(solveUs)}</span>
                ) : null}
              </span>

              {decision ? (
                <ActionPill
                  tone="chip"
                  size="sm"
                  data-testid="resolve-tpl-btn"
                  className="px-3 text-xs sm:h-8"
                  onClick={() => void handleRunSolver()}
                  busy={solverState === "busy"}
                  activeLabel={resolveLabel}
                  reserveLabels={RESOLVE_LABELS}
                  icon={<RefreshCw size={16} strokeWidth={1.5} className="text-ink-icon" aria-hidden="true" />}
                />
              ) : null}
            </div>

            {decision && optName ? (
              <div className="space-y-2 text-xs">
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-ink-muted">Euclidean: {eucName ?? "-"}</span>
                    <span className="shrink-0 font-mono tabular text-ink-2">
                      {pEuc !== null ? formatPct(pEuc) : "-"}
                      {legMin !== null ? ` · ${legMin.toFixed(0)}m` : ""}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-clip rounded-pill bg-chip">
                    <div
                      className="h-full w-full origin-left rounded-pill bg-p1 transition-transform duration-300 ease-out"
                      style={{ transform: `scaleX(${eucScale.toFixed(3)})` }}
                    />
                  </div>
                  {bypassReason ? (
                    <p className="mt-1 truncate font-mono text-[11px] text-ink-muted">
                      Bypass: {bypassReason}
                    </p>
                  ) : null}
                </div>

                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate font-medium text-ink">Chakadola: {optName}</span>
                    <span className="shrink-0 font-mono tabular font-medium text-p3">
                      {pChk !== null ? formatPct(pChk) : "-"}
                      {chkMin !== null ? ` · ${chkMin.toFixed(0)}m` : ""}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-clip rounded-pill bg-chip">
                    <div
                      className="h-full w-full origin-left rounded-pill bg-p3 transition-transform duration-300 ease-out"
                      style={{ transform: `scaleX(${chkScale.toFixed(3)})` }}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <p className="border-l-2 border-border-subtle pl-3 text-xs leading-relaxed text-ink-muted">
                Run TPL + e-RaktKosh solver below to lock definitive bay routing and compute survival delta.
              </p>
            )}
          </div>
        </div>

        {/* Un-gated live dispatch triggers (API-05, API-06 Rakshak T1 <=15s, API-15 ATCS) + ER / SHO / Merkle deep links */}
        <div className="space-y-2 pt-1">
          {!decision ? (
            <ActionPill
              tone="sky"
              size="sm"
              className="w-full sm:h-9"
              onClick={() => void handleRunSolver()}
              busy={solverState === "busy"}
              activeLabel={solverLabel}
              reserveLabels={SOLVER_LABELS}
              icon={<Navigation size={16} strokeWidth={1.5} aria-hidden="true" />}
            />
          ) : null}

          <div className="grid grid-cols-2 gap-2">
            <ActionPill
              tone="chip"
              size="sm"
              className="w-full"
              onClick={() => void handleMobilizeRakshaks()}
              busy={rakshakState === "busy"}
              activeLabel={rakshakLabel}
              reserveLabels={RAKSHAK_LABELS}
              icon={<Users size={16} strokeWidth={1.5} className="text-ink-icon" aria-hidden="true" />}
            />
            <ActionPill
              tone="chip"
              size="sm"
              className="w-full"
              onClick={() => void handlePreemptAtcs()}
              busy={atcsState === "busy"}
              activeLabel={atcsLabel}
              reserveLabels={ATCS_LABELS}
              icon={<Radio size={16} strokeWidth={1.5} className="text-ink-icon" aria-hidden="true" />}
            />
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <ActionPillLink
              href={shoCaseId ? `/sho?case=${encodeURIComponent(shoCaseId)}` : "/sho"}
              tone={decision ? "sky" : "chip"}
              size="sm"
              className="w-full px-2.5 text-xs"
              icon={<ShieldCheck size={16} strokeWidth={1.5} aria-hidden="true" />}
            >
              SHO eDAR
            </ActionPillLink>
            <ActionPillLink
              href={optHfr ? `/er?hfr=${encodeURIComponent(optHfr)}` : "/er"}
              tone="chip"
              size="sm"
              className="w-full px-2.5 text-xs"
              icon={<Stethoscope size={16} strokeWidth={1.5} className="text-ink-icon" aria-hidden="true" />}
            >
              Open ER bay
            </ActionPillLink>
            <ActionPillLink
              href={`/audit?incident=${encodeURIComponent(incident.incident_id)}`}
              tone="ghost"
              size="sm"
              className="col-span-2 w-full px-2.5 text-xs sm:col-span-1"
              icon={<Lock size={16} strokeWidth={1.5} className="text-ink-icon" aria-hidden="true" />}
            >
              Verify Merkle
            </ActionPillLink>
          </div>

          {actionNote ? (
            <p
              role="status"
              aria-live="polite"
              className={`truncate text-xs ${actionNote.tone === "ok" ? "text-ink-muted" : "text-p1"}`}
            >
              {actionNote.text}
            </p>
          ) : null}
        </div>
      </Card>
    </motion.div>
  );
}
