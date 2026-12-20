"use client";
import {
  Brain,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Lock,
  Navigation,
  Radio,
  RefreshCw,
  ScanEye,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Users,
  Wind,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { AmbulanceUnit, PMRahatPreAuthCase, SseEnvelope } from "@chakadola/shared-schemas";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { useApi } from "@/hooks/use-api";
import { apiPost, describeError } from "@/lib/api";
import { formatLatency, formatPct, pad2 } from "@/lib/format";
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
  if (!tsMs) return "—";
  const d = new Date(tsMs);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

function formatIssBadge(tier?: string): { label: string; tone: "critical" | "urgent" | "info" | "neutral" } {
  switch (tier) {
    case "CRITICAL_25_PLUS":
      return { label: "P1 critical", tone: "critical" };
    case "SEVERE_16_24":
      return { label: "P1 severe", tone: "critical" };
    case "MODERATE_9_15":
      return { label: "P2 moderate", tone: "urgent" };
    case "MINOR_1_8":
      return { label: "P3 minor", tone: "info" };
    default:
      return { label: "Evaluating", tone: "neutral" };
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
  const detailApi = useApi<IncidentDetailResponse>(
    incident ? `/api/v1/incidents/${encodeURIComponent(incident.incident_id)}` : null,
    8000,
  );

  const solverBusyRef = useRef(false);
  const rakshakBusyRef = useRef(false);
  const atcsBusyRef = useRef(false);
  const emptySimBusyRef = useRef(false);

  const [solverState, setSolverState] = useState<"idle" | "busy" | "done">("idle");
  const [rakshakState, setRakshakState] = useState<"idle" | "busy" | "done">("idle");
  const [atcsState, setAtcsState] = useState<"idle" | "busy" | "done">("idle");
  const [emptySimBusy, setEmptySimBusy] = useState(false);

  const [localDecision, setLocalDecision] = useState<Obj | null>(null);
  const [actionNote, setActionNote] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  useEffect(() => {
    setLocalDecision(null);
    setActionNote(null);
    setSolverState("idle");
    setRakshakState("idle");
    setAtcsState("idle");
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
        25_000,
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
      <Card aria-labelledby="inc-title" className="flex flex-col justify-between p-6 xl:h-[520px]">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h2 id="inc-title" className="text-[17px] font-[540] tracking-[-0.01em] text-ink">
              Active incident dossier
            </h2>
            <Badge tone="neutral">Standby watch</Badge>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-ink-2">
            Zero active crashes along NH-16. Monitoring roadside RTSP kinematics, Odisha STA AIS-140 VLTD frames, and
            offline 1D-TCN mobile triggers across Balugaon to Cuttack.
          </p>

          <dl className="mt-5 grid grid-cols-3 gap-3 rounded-[16px] bg-surface-subtle p-4 text-center">
            <div>
              <dt className="text-xs text-ink-muted">RTSP + MOI</dt>
              <dd className="mt-1 font-mono tabular text-sm font-semibold text-ink">Online</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">AIS-140 bus</dt>
              <dd className="mt-1 font-mono tabular text-sm font-semibold text-ink">&lt;1.8 ms</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">TPL solver</dt>
              <dd className="mt-1 font-mono tabular text-sm font-semibold text-ink">&lt;4.0 ms</dd>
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
            icon={<Sparkles size={15} strokeWidth={1.75} aria-hidden="true" />}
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
              icon={<ScanEye size={13} strokeWidth={1.75} aria-hidden="true" />}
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
  const iss = formatIssBadge(incident.predicted_iss_tier ?? detail?.predicted_iss_tier);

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

  // Deterministic 2x2 ATLS clinical status cells
  const airwayRaw = typeof triage?.airway_status === "string" ? triage.airway_status : null;
  const airwayCell =
    airwayRaw === "OBSTRUCTED" || airwayRaw === "COMPROMISED"
      ? { label: `Airway ${airwayRaw.toLowerCase()}`, textCls: "text-p1" }
      : airwayRaw === "CLEAR"
        ? { label: "Airway clear", textCls: "text-p3" }
        : { label: "Airway pending", textCls: "text-ink-2" };

  const hemRaw = typeof triage?.hemorrhage_severe === "boolean" ? triage.hemorrhage_severe : null;
  const hemCell =
    hemRaw === true
      ? { label: "Severe bleeding", textCls: "text-p1" }
      : hemRaw === false
        ? { label: "Bleeding controlled", textCls: "text-p3" }
        : { label: "Bleeding pending", textCls: "text-ink-2" };

  const gcsRaw = typeof triage?.gcs_proxy_unconscious === "boolean" ? triage.gcs_proxy_unconscious : null;
  const gcsCell =
    gcsRaw === true
      ? { label: "GCS unconscious", textCls: "text-p2" }
      : gcsRaw === false
        ? { label: "GCS responsive", textCls: "text-p3" }
        : { label: "GCS pending", textCls: "text-ink-2" };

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
        : { label: "Entrapment check", textCls: "text-ink-2" };

  // Survival comparison metrics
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

  const preferredAlsUnit = (() => {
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
      setActionNote({ tone: "ok", text: `Route locked to ${targetLabel}` });
      void detailApi.reload();
      onActionSuccess?.();
      window.setTimeout(() => setSolverState("idle"), 2400);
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
      const res = await apiPost<{ mobilized_count?: number }>(
        `/api/v1/incidents/${encodeURIComponent(incident.incident_id)}/rakshak-dispatch`,
        { radius_meters: 1500, max_responders: 3, preferred_languages: ["or", "hi", "en"] },
      );
      const count = res?.mobilized_count ?? 3;
      setRakshakState("done");
      setActionNote({ tone: "ok", text: `Mobilized ${count} Rakshaks within 1.5 km` });
      onActionSuccess?.();
      window.setTimeout(() => setRakshakState("idle"), 2400);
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
    try {
      const res = await apiPost<{ ttl_seconds?: number }>("/api/v1/corridor/preempt", {
        ambulance_id: preferredAlsUnit,
        incident_id: incident.incident_id,
        junction_id: junc.id,
        distance_to_junction_meters: 280,
        phase_requested: "NB_THROUGH_GREEN_EXT",
        ttl_seconds: 45,
        trigger_veera_extrication: Boolean(entrappedRaw || moi?.fire_smoke_flag),
      });
      setAtcsState("done");
      setActionNote({ tone: "ok", text: `300m ATCS green wave at ${junc.name} (${res?.ttl_seconds ?? 45}s)` });
      onActionSuccess?.();
      window.setTimeout(() => setAtcsState("idle"), 2400);
    } catch (err) {
      setAtcsState("idle");
      setActionNote({ tone: "error", text: describeError(err) });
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
      transition={{ type: "spring", bounce: 0, duration: 0.35 }}
    >
      <Card aria-labelledby="inc-title" className="flex flex-col justify-between gap-2.5 p-5 sm:p-6 xl:h-[520px]">
        <h2 id="inc-title" className="sr-only">
          Active incident dossier
        </h2>

        {/* Single clean header + graceful location line */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <Badge tone={iss.tone}>{iss.label}</Badge>
              <span className="font-mono tabular text-xs font-medium text-ink">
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
                    className="inline-flex size-6 cursor-pointer items-center justify-center rounded-pill bg-chip text-ink-2 hover:text-ink outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring-focus)]"
                  >
                    <ChevronLeft size={13} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                  <span className="px-1 font-mono tabular text-[11px] text-ink-muted">
                    {activeIdx + 1}/{incidents.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => stepIncident(1)}
                    aria-label="Next active incident"
                    className="inline-flex size-6 cursor-pointer items-center justify-center rounded-pill bg-chip text-ink-2 hover:text-ink outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring-focus)]"
                  >
                    <ChevronRight size={13} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </span>
              ) : null}
            </div>

            <Badge tone={pmRahatVerified ? "sealed" : "neutral"}>
              {pmRahatVerified ? "PM-RAHAT verified" : "PM-RAHAT S.O. 2489(E)"}
            </Badge>
          </div>

          <div className="mt-2 flex items-center justify-between gap-2">
            <p className="min-w-0 truncate text-[14px] font-medium text-ink">
              {formatIncidentLocation(incident)}
            </p>
            <Link
              href="/vision"
              className="inline-flex h-7 shrink-0 items-center gap-1 rounded-pill bg-chip px-2.5 text-xs font-medium text-link hover:bg-surface-subtle outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring-focus)]"
            >
              <ScanEye size={12} strokeWidth={1.75} aria-hidden="true" />
              <span>Inspect YOLO clip</span>
            </Link>
          </div>
        </div>

        {/* Borderless 3-column kinematic telemetry strip */}
        <dl className="grid grid-cols-3 gap-3 rounded-[14px] bg-surface-subtle px-3.5 py-2.5">
          <div className="min-w-0">
            <dt className="truncate text-xs text-ink-muted">Impact Δv</dt>
            <dd className="mt-0.5 font-mono tabular text-[15px] font-semibold whitespace-nowrap text-ink">
              {dv !== null ? `${dv.toFixed(1)} km/h` : "—"}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="truncate text-xs text-ink-muted">Peak g</dt>
            <dd className="mt-0.5 font-mono tabular text-[15px] font-semibold whitespace-nowrap text-ink">
              {g !== null ? `${g.toFixed(1)} g` : "—"}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="truncate text-xs text-ink-muted">Shock index</dt>
            <dd className="mt-0.5 font-mono tabular text-[15px] font-semibold whitespace-nowrap text-ink">
              {shockIdx !== null ? shockIdx.toFixed(2) : "—"}
            </dd>
          </div>
        </dl>

        {/* Clean 2x2 deterministic ATLS clinical status grid */}
        <ul className="grid grid-cols-2 gap-2" aria-label="ATLS clinical status">
          <li className="flex min-w-0 items-center gap-2 rounded-[12px] bg-surface-subtle px-3 py-1.5 text-xs font-medium">
            <Wind size={14} strokeWidth={1.75} className={`shrink-0 ${airwayCell.textCls}`} aria-hidden="true" />
            <span className={`truncate ${airwayCell.textCls}`}>{airwayCell.label}</span>
          </li>
          <li className="flex min-w-0 items-center gap-2 rounded-[12px] bg-surface-subtle px-3 py-1.5 text-xs font-medium">
            <Droplets size={14} strokeWidth={1.75} className={`shrink-0 ${hemCell.textCls}`} aria-hidden="true" />
            <span className={`truncate ${hemCell.textCls}`}>{hemCell.label}</span>
          </li>
          <li className="flex min-w-0 items-center gap-2 rounded-[12px] bg-surface-subtle px-3 py-1.5 text-xs font-medium">
            <Brain size={14} strokeWidth={1.75} className={`shrink-0 ${gcsCell.textCls}`} aria-hidden="true" />
            <span className={`truncate ${gcsCell.textCls}`}>{gcsCell.label}</span>
          </li>
          <li className="flex min-w-0 items-center gap-2 rounded-[12px] bg-surface-subtle px-3 py-1.5 text-xs font-medium">
            <Wrench size={14} strokeWidth={1.75} className={`shrink-0 ${entrapCell.textCls}`} aria-hidden="true" />
            <span className={`truncate ${entrapCell.textCls}`}>{entrapCell.label}</span>
          </li>
        </ul>

        {/* Concise 2-row scaleX survival comparison + persistent Re-solve TPL control */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="min-w-0 truncate font-medium text-ink-2">
              {pitName ? `8m pit-stop · ${pitName}` : "Euclidean vs Chakadola"}
              {gainPts !== null ? (
                <span className="ml-1.5 font-mono tabular font-semibold text-p3">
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
                className="h-7 px-2.5 text-[11.5px]"
                onClick={() => void handleRunSolver()}
                busy={solverState === "busy"}
                activeLabel={resolveLabel}
                reserveLabels={RESOLVE_LABELS}
                icon={<RefreshCw size={11} strokeWidth={1.75} aria-hidden="true" />}
              />
            ) : null}
          </div>

          {decision && optName ? (
            <div className="space-y-1.5 text-xs">
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-ink-muted">Euclidean: {eucName ?? "—"}</span>
                  <span className="shrink-0 font-mono tabular text-ink-2">
                    {pEuc !== null ? formatPct(pEuc) : "—"}
                    {legMin !== null ? ` · ${legMin.toFixed(0)}m` : ""}
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-clip rounded-pill bg-chip">
                  <div
                    className="h-full w-full origin-left rounded-pill bg-p1 transition-transform duration-300 ease-out"
                    style={{ transform: `scaleX(${eucScale.toFixed(3)})` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate font-medium text-ink">Chakadola: {optName}</span>
                  <span className="shrink-0 font-mono tabular font-semibold text-p3">
                    {pChk !== null ? formatPct(pChk) : "—"}
                    {chkMin !== null ? ` · ${chkMin.toFixed(0)}m` : ""}
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-clip rounded-pill bg-chip">
                  <div
                    className="h-full w-full origin-left rounded-pill bg-indigo transition-transform duration-300 ease-out"
                    style={{ transform: `scaleX(${chkScale.toFixed(3)})` }}
                  />
                </div>
              </div>
            </div>
          ) : (
            <p className="rounded-[12px] bg-surface-subtle px-3 py-2 text-xs text-ink-2">
              Run the CoERS TPL + e-RaktKosh solver below to lock definitive bay routing and compute survival delta
            </p>
          )}
        </div>

        {/* Clean 2-row footer: live dispatch triggers + 1-click ER / SHO / Merkle deep links */}
        <div className="space-y-2">
          {!decision ? (
            <ActionPill
              tone="sky"
              size="sm"
              className="h-9 w-full"
              onClick={() => void handleRunSolver()}
              busy={solverState === "busy"}
              activeLabel={solverLabel}
              reserveLabels={SOLVER_LABELS}
              icon={<Navigation size={14} strokeWidth={1.75} aria-hidden="true" />}
            />
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <ActionPill
                tone="chip"
                size="sm"
                className="w-full"
                onClick={() => void handleMobilizeRakshaks()}
                busy={rakshakState === "busy"}
                activeLabel={rakshakLabel}
                reserveLabels={RAKSHAK_LABELS}
                icon={<Users size={13} strokeWidth={1.75} aria-hidden="true" />}
              />
              <ActionPill
                tone="chip"
                size="sm"
                className="w-full"
                onClick={() => void handlePreemptAtcs()}
                busy={atcsState === "busy"}
                activeLabel={atcsLabel}
                reserveLabels={ATCS_LABELS}
                icon={<Radio size={13} strokeWidth={1.75} aria-hidden="true" />}
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            <ActionPillLink
              href={shoCaseId ? `/sho?case=${encodeURIComponent(shoCaseId)}` : "/sho"}
              tone={decision ? "sky" : "chip"}
              size="sm"
              className="w-full px-2.5 text-xs"
              icon={<ShieldCheck size={13} strokeWidth={1.75} aria-hidden="true" />}
            >
              SHO eDAR
            </ActionPillLink>
            <ActionPillLink
              href={optHfr ? `/er?hfr=${encodeURIComponent(optHfr)}` : "/er"}
              tone="chip"
              size="sm"
              className="w-full px-2.5 text-xs"
              icon={<Stethoscope size={13} strokeWidth={1.75} aria-hidden="true" />}
            >
              Open ER bay
            </ActionPillLink>
            <ActionPillLink
              href={`/audit?incident=${encodeURIComponent(incident.incident_id)}`}
              tone="ghost"
              size="sm"
              className="col-span-2 w-full px-2.5 text-xs sm:col-span-1"
              icon={<Lock size={12} strokeWidth={1.75} aria-hidden="true" />}
            >
              Verify Merkle
            </ActionPillLink>
          </div>

          {actionNote ? (
            <p
              role="status"
              aria-live="polite"
              className={`truncate text-[11.5px] ${actionNote.tone === "ok" ? "text-ink-muted" : "text-p1"}`}
            >
              {actionNote.text}
            </p>
          ) : null}
        </div>
      </Card>
    </motion.div>
  );
}
