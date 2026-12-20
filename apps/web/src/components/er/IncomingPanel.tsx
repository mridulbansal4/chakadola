"use client";
import {
  Activity,
  ArrowUpRight,
  Clock,
  Droplets,
  Flame,
  Gauge,
  Lock,
  ShieldCheck,
  Siren,
  Truck,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { PreAlertResponse, SseEnvelope } from "@chakadola/shared-schemas";
import { Badge } from "@/components/ui/Badge";
import { Card, CardTitle } from "@/components/ui/Card";
import { Pill, PillLink } from "@/components/ui/Pill";
import { EmptyState } from "@/components/ui/States";
import { useLive } from "@/components/live/LiveProvider";
import { useApi } from "@/hooks/use-api";
import { useNow } from "@/hooks/use-now";
import { apiPost, apiRequest, asArray, describeError } from "@/lib/api";
import { formatClock, formatCountdown, formatPct, shortHash } from "@/lib/format";
import type { HospitalState } from "@/lib/seed";
import {
  computeClientM09Fallback,
  doesRouteTargetHfr,
  extractAtlsChips,
  extractMoiMetrics,
  formatIssTier,
  normalizeM09Response,
  resolveFacilityBlood,
  type M09RiskSummary,
  type M09SurvivalInput,
} from "./er-helpers";

type Obj = Record<string, unknown>;
const s = (v: unknown) => (typeof v === "string" && v.length > 0 ? v : undefined);
const asObj = (v: unknown): Obj | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : null);
const ICON = { size: 15, strokeWidth: 1.75, "aria-hidden": true } as const;

function randomHex64(): string {
  const buf = new Uint8Array(32);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(buf);
    return Array.from(buf, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  return `${Date.now().toString(16)}${"b4e2".repeat(16)}`.slice(0, 64);
}

interface InboundCandidate {
  key: string;
  incidentId: string;
  tsMs: number;
  routePayload: Obj | null;
  prealertPayload: Obj | null;
}

const SKY_LOCK_BTN =
  "press inline-grid h-10 cursor-pointer place-items-center rounded-pill border border-transparent bg-sky px-5 text-sm font-medium " +
  "leading-none whitespace-nowrap text-on-sky transition-[background-color,color,border-color,opacity,scale,transform] duration-150 " +
  "ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100 " +
  "disabled:cursor-default disabled:opacity-50";

function SoftLockCountdownStrip({ lock, now }: { lock: Obj; now: number }) {
  const exp = s(lock.expires_at_utc) ?? s(lock.soft_lock_expires_at);
  const remaining = exp ? Date.parse(exp) - now : NaN;
  const expired = Number.isFinite(remaining) && remaining <= 0;
  const reservedUnits = lock.o_neg_units_reserved ?? 0;
  const ventHeld = lock.ventilator_reserved !== false;

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={expired ? "urgent" : "sealed"} icon={<Droplets {...ICON} />}>
          {expired ? "Soft-lock elapsed" : "30-min bay & O-neg lock"}
        </Badge>
        <span className="text-xs font-medium text-ink">
          O-neg <span className="font-mono tabular">{String(reservedUnits)}</span> u
          {ventHeld ? " · ventilator held" : ""}
        </span>
      </div>
      {Number.isFinite(remaining) ? (
        <div className="flex items-center gap-1.5 text-xs text-ink-2">
          <Clock {...ICON} />
          <time aria-live="off" className="font-mono tabular text-sm font-semibold text-ink">
            {formatCountdown(remaining)}
          </time>
        </div>
      ) : null}
    </div>
  );
}

function InboundPatientItem({
  item,
  hfr,
  hospital,
  now,
}: {
  item: InboundCandidate;
  hfr: string;
  hospital?: HospitalState;
  now: number;
}) {
  const { state } = useLive();
  const detailApi = useApi<Obj>(`/api/v1/incidents/${encodeURIComponent(item.incidentId)}`);
  const [localLock, setLocalLock] = useState<PreAlertResponse | null>(null);
  const [status, setStatus] = useState<"idle" | "locking" | "locked">("idle");
  const [err, setErr] = useState<string | null>(null);
  const busyRef = useRef(false);

  const detail = detailApi.data;
  const liveInc = state.incidents[item.incidentId];
  const latestRoute = asObj(detail?.latest_route) ?? item.routePayload ?? state.routes[item.incidentId]?.decision ?? null;
  const latestTriage = asObj(detail?.latest_triage);
  const evidenceList = Array.isArray(detail?.evidence) ? (detail.evidence as Obj[]) : [];
  const moiSource = asObj(detail?.moi_vector) ?? liveInc?.moi ?? null;
  const moi = extractMoiMetrics(moiSource, evidenceList[0] ?? null);
  const atlsChips = extractAtlsChips(latestTriage);

  const optimalHfr =
    s(latestRoute?.selected_optimal_hfr) ??
    s(latestRoute?.selected_hfr) ??
    s(item.routePayload?.selected_optimal_hfr) ??
    s(item.routePayload?.selected_hfr);
  const pitstopHfr =
    s(latestRoute?.stabilize_pitstop_hfr) ?? s(item.routePayload?.stabilize_pitstop_hfr);
  const prealertRole = s(item.prealertPayload?.role);
  const isChcFacility = hospital?.tpl_tier === "LEVEL_4_CHC";
  const isPitstopOnly = (pitstopHfr === hfr && optimalHfr !== hfr) || isChcFacility;
  const role: "PITSTOP_8MIN_AIRWAY" | "DEFINITIVE_TRAUMA_CENTRE" =
    prealertRole === "PITSTOP_8MIN_AIRWAY" || isPitstopOnly
      ? "PITSTOP_8MIN_AIRWAY"
      : "DEFINITIVE_TRAUMA_CENTRE";

  const maxONeg = useMemo(() => {
    if (!hospital) return 8;
    const b = resolveFacilityBlood(hospital);
    return Math.max(0, b.oNegAfterLocks ?? b.oNeg);
  }, [hospital]);

  const [units, setUnits] = useState(() => (role === "PITSTOP_8MIN_AIRWAY" ? 0 : Math.min(2, maxONeg)));
  const [holdVent, setHoldVent] = useState(() => role === "DEFINITIVE_TRAUMA_CENTRE");

  useEffect(() => {
    if (role === "PITSTOP_8MIN_AIRWAY") {
      setUnits(0);
      setHoldVent(false);
    } else if (units > maxONeg) {
      setUnits(Math.min(2, maxONeg));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, maxONeg]);

  const decisionId = s(latestRoute?.decision_id) ?? s(item.routePayload?.decision_id);
  const amb =
    s(detail?.ambulance_unit_id) ??
    s(latestRoute?.ambulance_unit_id) ??
    s(item.routePayload?.ambulance_unit_id) ??
    s(item.prealertPayload?.ambulance_unit_id) ??
    "OD-108-ALS-001";
  const rawChainage = s(detail?.chainage_nh) ?? liveInc?.chainage_nh;
  const chainage = rawChainage && rawChainage.length > 3 ? rawChainage : "NH-16 corridor sector";
  const issTierRaw = s(detail?.predicted_iss_tier) ?? liveInc?.predicted_iss_tier;
  const iss = formatIssTier(issTierRaw);
  const survivalProb =
    typeof latestRoute?.survival_prob_chakadola === "number" ? latestRoute.survival_prob_chakadola : null;
  const etaMin =
    typeof latestRoute?.chakadola_total_min === "number"
      ? latestRoute.chakadola_total_min
      : typeof latestRoute?.chakadola_eta_min === "number"
        ? latestRoute.chakadola_eta_min
        : null;
  const legacyTotalMin =
    typeof latestRoute?.legacy_total_min === "number" ? latestRoute.legacy_total_min : 58.0;

  // Build deterministic M-09 physiological input from live incident kinematics + ATLS + routing
  const m09Input = useMemo<M09SurvivalInput>(() => {
    const airwayRaw = s(latestTriage?.airway_status);
    const airwayComp = airwayRaw === "OBSTRUCTED" || airwayRaw === "COMPROMISED";
    const severeBleed =
      typeof latestTriage?.hemorrhage_severe === "boolean"
        ? latestTriage.hemorrhage_severe
        : issTierRaw === "CRITICAL_25_PLUS" || issTierRaw === "SEVERE_16_24";
    const unconscious =
      typeof latestTriage?.gcs_proxy_unconscious === "boolean"
        ? latestTriage.gcs_proxy_unconscious
        : issTierRaw === "CRITICAL_25_PLUS";
    const entrapped = latestTriage?.entrapped === true || moi.flags.includes("Cabin entrapment");
    const ejection = moi.flags.includes("Rider ejection");
    const rollover = moi.flags.includes("Vehicle rollover");
    const chakEta = etaMin ?? 22.0;
    const euclidFirst = Math.min(18.0, Math.max(8.0, legacyTotalMin * 0.25));
    const secondaryMin = Math.max(20.0, legacyTotalMin - euclidFirst);

    return {
      delta_v_kmh: moi.deltaVKmh ?? 48.0,
      peak_g: moi.peakG ?? 6.8,
      airway_compromised: airwayComp,
      severe_hemorrhage: severeBleed,
      unconscious_tbi: unconscious,
      entrapped,
      rider_ejection: ejection,
      rollover,
      rakshak_response_min: 4.5,
      euclidean_eta_min: euclidFirst,
      secondary_transfer_min: secondaryMin,
      pitstop_eta_min: 9.0,
      chakadola_eta_min: chakEta,
    };
  }, [etaMin, issTierRaw, latestTriage, legacyTotalMin, moi.deltaVKmh, moi.flags, moi.peakG]);

  const m09Key = JSON.stringify(m09Input);
  const [m09, setM09] = useState<M09RiskSummary>(() => computeClientM09Fallback(m09Input));

  useEffect(() => {
    const ctrl = new AbortController();
    setM09(computeClientM09Fallback(m09Input));
    void (async () => {
      try {
        const res = await apiRequest<unknown>("/api/v1/ml/survival-curve", {
          method: "POST",
          body: m09Input,
          signal: ctrl.signal,
          timeoutMs: 3500,
        });
        if (!ctrl.signal.aborted) {
          setM09(normalizeM09Response(res, m09Input));
        }
      } catch {
        // Fast client fallback already active when :8080 is offline or building
      }
    })();
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m09Key]);

  const activeLock = (localLock as unknown as Obj | null) ?? item.prealertPayload;
  const erBriefObj = asObj(detail?.er_brief);
  const mistText = s(activeLock?.mist_er_brief) ?? s(erBriefObj?.mist_er_brief);
  const pmRahatCaseId = s(detail?.pm_rahat_case_id);

  const unitInputId = `er-oneg-${item.incidentId}`;
  const ventInputId = `er-vent-${item.incidentId}`;

  const placeSoftLock = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setStatus("locking");
    setErr(null);
    try {
      let resolvedDecisionId = decisionId;
      if (!resolvedDecisionId) {
        const rt = await apiPost<{ decision_id?: string }>(
          `/api/v1/incidents/${encodeURIComponent(item.incidentId)}/route`,
          { ambulance_unit_id: amb },
        );
        resolvedDecisionId = s(rt?.decision_id);
      }
      if (!resolvedDecisionId) {
        throw new Error("Routing decision UUID unavailable for pre-alert soft-lock");
      }

      const safeUnits = role === "PITSTOP_8MIN_AIRWAY" ? 0 : Math.min(units, maxONeg);
      const safeVent =
        role === "DEFINITIVE_TRAUMA_CENTRE" &&
        holdVent &&
        (hospital ? (resolveFacilityBlood(hospital).ventsAfterLocks ?? hospital.icu_ventilators_free) > 0 : true);

      const res = await apiPost<PreAlertResponse>(
        `/api/v1/hospitals/${encodeURIComponent(hfr)}/pre-alert`,
        {
          incident_id: item.incidentId,
          decision_id: resolvedDecisionId,
          ambulance_unit_id: amb,
          role,
          reserve_o_neg_units: safeUnits,
          reserve_ventilator: safeVent,
        },
        true,
      );
      setLocalLock(res);
      setStatus("locked");
    } catch (e) {
      setErr(describeError(e));
      setStatus("idle");
    } finally {
      busyRef.current = false;
    }
  };

  return (
    <li className="rounded-[20px] bg-surface-subtle p-5">
      {/* Header row */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={iss.tone}>{iss.label}</Badge>
            <Badge tone={role === "PITSTOP_8MIN_AIRWAY" ? "urgent" : "info"}>
              {role === "PITSTOP_8MIN_AIRWAY" ? "Airway pit-stop (8 min)" : "Definitive trauma bay"}
            </Badge>
            <span className="font-mono tabular text-xs text-ink-2">
              {shortHash(item.incidentId, 6, 4)} · {formatClock(item.tsMs).slice(0, 8)}
            </span>
          </div>
          <p className="mt-1.5 text-sm font-medium text-ink">
            <span className="text-link">{chainage}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {amb ? (
            <span className="inline-flex items-center gap-1.5 rounded-pill bg-surface px-3 py-1 font-mono tabular text-xs font-medium text-ink">
              <Truck {...ICON} />
              {amb}
            </span>
          ) : null}
          {etaMin !== null ? (
            <span className="inline-flex items-center gap-1 rounded-pill bg-surface px-3 py-1 font-mono tabular text-xs font-semibold text-ink">
              <Clock {...ICON} />
              ETA {etaMin.toFixed(1)}m
            </span>
          ) : null}
        </div>
      </div>

      {/* Borderless Kinematic MOI Tiles */}
      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl bg-surface px-3.5 py-2.5">
          <span className="flex items-center gap-1 text-xs text-ink-2">
            <Gauge {...ICON} />
            Impact delta-v
          </span>
          <span className="mt-1 block font-mono tabular text-sm font-semibold text-ink">
            {moi.deltaVKmh !== null ? `${moi.deltaVKmh.toFixed(1)} km/h` : "—"}
          </span>
        </div>
        <div className="rounded-xl bg-surface px-3.5 py-2.5">
          <span className="flex items-center gap-1 text-xs text-ink-2">
            <Activity {...ICON} />
            Peak g
          </span>
          <span className="mt-1 block font-mono tabular text-sm font-semibold text-ink">
            {moi.peakG !== null ? `${moi.peakG.toFixed(1)} g` : "—"}
          </span>
        </div>
        <div className="rounded-xl bg-surface px-3.5 py-2.5">
          <span className="text-xs text-ink-2">Survival est</span>
          <span className="mt-1 block font-mono tabular text-sm font-semibold text-ink">
            {survivalProb !== null ? formatPct(survivalProb) : "—"}
          </span>
        </div>
        <div className="rounded-xl bg-surface px-3.5 py-2.5">
          <span className="flex items-center gap-1 text-xs text-ink-2">
            <Flame {...ICON} />
            Mechanism
          </span>
          <span className="mt-1 block truncate text-xs font-medium text-ink">
            {moi.flags.length > 0 ? moi.flags.join(", ") : "Standard"}
          </span>
        </div>
      </div>

      {/* Compact Borderless bg-chip Physiological Risk & MTP Strip (M-09 · R-01 Telemetry Only) */}
      <div
        className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 rounded-xl bg-chip px-3.5 py-2.5 text-xs"
        aria-label="M-09 physiological risk and massive transfusion telemetry"
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-ink-2">
          <span className="font-mono text-ink-muted">M-09</span>
          <span>
            Occult hemorrhage{" "}
            <strong className="font-mono tabular font-semibold text-ink">
              {Math.round(m09.occultHemorrhagePct)}%
            </strong>
          </span>
          <span>
            Evolving TBI{" "}
            <strong className="font-mono tabular font-semibold text-ink">
              {Math.round(m09.evolvingTbiPct)}%
            </strong>
          </span>
          {m09.activateMtp ? (
            <span className="font-semibold text-p1">
              MTP: <span className="font-mono tabular">{m09.oNegUnits}u</span> O-neg +{" "}
              <span className="font-mono tabular">{m09.ffpUnits}u</span> FFP
            </span>
          ) : (
            <span className="font-medium text-ink">Standard crossmatch</span>
          )}
        </div>

        <div className="flex items-center gap-3">
          <span className="font-mono tabular font-semibold text-p3">
            60m survival +{m09.gainPct.toFixed(1)}%
          </span>
          <Link
            href="/vision"
            className="inline-flex items-center gap-1 font-medium text-link hover:underline"
          >
            Hazard curve
            <ArrowUpRight size={13} strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Deterministic ATLS Status Chips (R-01 Clinical Lock) */}
      <div className="mt-3 rounded-xl bg-surface px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-2">
            <ShieldCheck {...ICON} className="text-sealed" />
            Deterministic ATLS status (R-01 lock · 0 LLM free-text)
          </span>
          {pmRahatCaseId ? (
            <Link
              href={`/sho?case=${encodeURIComponent(pmRahatCaseId)}`}
              className="inline-flex items-center gap-1 text-xs font-medium text-link hover:underline"
            >
              PM-RAHAT dossier
              <ArrowUpRight size={13} strokeWidth={1.75} aria-hidden="true" />
            </Link>
          ) : null}
        </div>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {atlsChips.map((chip) => (
            <Badge key={chip.key} tone={chip.tone}>
              <span>{chip.label}:</span>{" "}
              <span className={chip.mono ? "font-mono tabular font-semibold" : "font-semibold"}>{chip.value}</span>
            </Badge>
          ))}
        </div>
        {mistText ? (
          <p className="mt-2.5 text-xs leading-relaxed text-ink-2">{mistText}</p>
        ) : null}
      </div>

      {/* 30-Min Trauma Bay + e-RaktKosh O-Neg Soft-Lock Bar */}
      {activeLock ? (
        <SoftLockCountdownStrip lock={activeLock} now={now} />
      ) : (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface px-4 py-3">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <label htmlFor={unitInputId} className="text-xs font-medium text-ink-2">
                O-neg units
              </label>
              <input
                id={unitInputId}
                type="number"
                min={0}
                max={Math.max(0, maxONeg)}
                value={units}
                onChange={(e) => setUnits(Math.max(0, Math.min(maxONeg, Number(e.target.value) || 0)))}
                className="h-9 w-16 rounded-pill border border-hairline bg-surface-subtle px-3 font-mono tabular text-base text-ink sm:text-sm"
              />
            </div>
            {role === "DEFINITIVE_TRAUMA_CENTRE" ? (
              <div className="flex items-center gap-2">
                <input
                  id={ventInputId}
                  type="checkbox"
                  checked={holdVent}
                  onChange={(e) => setHoldVent(e.target.checked)}
                  className="h-4 w-4 cursor-pointer accent-[var(--accent-indigo)]"
                />
                <label htmlFor={ventInputId} className="cursor-pointer text-xs font-medium text-ink-2">
                  Hold ventilator
                </label>
              </div>
            ) : null}
          </div>

          <button
            type="button"
            disabled={status === "locking"}
            aria-busy={status === "locking"}
            onClick={() => void placeSoftLock()}
            className={SKY_LOCK_BTN}
          >
            <span className="col-start-1 row-start-1 invisible inline-flex items-center gap-2" aria-hidden="true">
              <Lock {...ICON} />
              <span>Place soft-lock</span>
            </span>
            <span className="col-start-1 row-start-1 invisible inline-flex items-center gap-2" aria-hidden="true">
              <Lock {...ICON} />
              <span>Locking bay…</span>
            </span>
            <span className="col-start-1 row-start-1 inline-flex items-center gap-2">
              <Lock {...ICON} />
              <span>{status === "locking" ? "Locking bay…" : "Place soft-lock"}</span>
            </span>
          </button>

          {err ? (
            <p role="alert" className="w-full text-xs font-medium text-p1">
              {err}
            </p>
          ) : null}
        </div>
      )}
    </li>
  );
}

export function IncomingPanel({ hfr, hospital }: { hfr: string; hospital?: HospitalState }) {
  const { state } = useLive();
  const now = useNow();
  const reduceMotion = useReducedMotion();
  const incidentsApi = useApi<unknown>("/api/v1/incidents", 15000);
  const [simulatedByHfr, setSimulatedByHfr] = useState<Record<string, InboundCandidate[]>>({});
  const [simBusy, setSimBusy] = useState(false);
  const [simErr, setSimErr] = useState<string | null>(null);
  const simBusyRef = useRef(false);
  const simSeqRef = useRef(0);

  const simulateInboundToBay = async () => {
    if (simBusyRef.current) return;
    simBusyRef.current = true;
    setSimBusy(true);
    setSimErr(null);
    try {
      const idx = simSeqRef.current;
      simSeqRef.current += 1;
      const baseLat = hospital?.lat ?? 20.2569;
      const baseLon = hospital?.lon ?? 85.7792;
      const lat = Number((baseLat + ((idx % 13) + 1) * 0.0028 + Math.random() * 0.0006).toFixed(6));
      const lon = Number((baseLon + ((idx % 9) + 1) * 0.0021).toFixed(6));
      const nonce = `${Date.now().toString(36).slice(-6)}${idx}`;
      const isChc = hospital?.tpl_tier === "LEVEL_4_CHC";
      const chainage = `NH-16 approach · ${hospital?.name ?? hfr}`;

      const rtsp = await apiPost<{ incident_id: string }>(
        "/api/v1/ingest/rtsp-moi",
        {
          camera_or_sensor_id: "NH16-OMC-BAY-FEED01",
          captured_at_utc: new Date().toISOString(),
          ntp_synced: true,
          lat,
          lon,
          chainage_nh: chainage,
          delta_v_kmh: 56.4,
          peak_g: 18.8,
          rollover_flag: false,
          ejection_flag: true,
          fire_smoke_flag: false,
          entrapment_flag: false,
          offending_vrn_anpr: "OD02BX4819",
          faces_plates_redacted_in_ram: true,
          redacted_clip_gcs_uri: `gs://chakadola-worm-mumbai/live/inc_${nonce}_redacted.mp4`,
          sha256_digest: randomHex64(),
        },
        true,
      );
      const iid = rtsp.incident_id;

      await apiPost(`/api/v1/incidents/${encodeURIComponent(iid)}/triage/voice`, {
        current_fsm_node: "Q1_AIRWAY",
        language_code: "or",
        button_override: isChc ? "NO" : "YES",
      });
      await apiPost(`/api/v1/incidents/${encodeURIComponent(iid)}/triage/voice`, {
        current_fsm_node: "Q2_HEMORRHAGE",
        language_code: "or",
        button_override: "YES",
      });

      const routeRes = await apiPost<Obj>(
        `/api/v1/incidents/${encodeURIComponent(iid)}/route`,
        {
          ambulance_unit_id: "OD-108-ALS-001",
          force_recompute: true,
        },
      );

      const candidate: InboundCandidate = {
        key: iid,
        incidentId: iid,
        tsMs: Date.now(),
        routePayload: {
          ...routeRes,
          ambulance_unit_id: s(routeRes?.ambulance_unit_id) ?? "OD-108-ALS-001",
          selected_optimal_hfr: isChc ? s(routeRes?.selected_optimal_hfr) : hfr,
          stabilize_pitstop_hfr: isChc ? hfr : s(routeRes?.stabilize_pitstop_hfr),
        },
        prealertPayload: null,
      };

      setSimulatedByHfr((prev) => ({
        ...prev,
        [hfr]: [candidate, ...(prev[hfr] ?? []).filter((c) => c.incidentId !== iid)],
      }));
      await incidentsApi.reload();
    } catch (e) {
      setSimErr(describeError(e));
    } finally {
      simBusyRef.current = false;
      setSimBusy(false);
    }
  };

  const inbound = useMemo(() => {
    const byIncident = new Map<string, InboundCandidate>();

    for (const c of simulatedByHfr[hfr] ?? []) {
      byIncident.set(c.incidentId, c);
    }

    for (const ev of state.prealerts) {
      const p = ev.payload as Obj;
      if (p.hfr_id !== hfr) continue;
      const iid = ev.incident_id ?? s(p.incident_id);
      if (!iid) continue;
      const existing = byIncident.get(iid);
      byIncident.set(iid, {
        key: iid,
        incidentId: iid,
        tsMs: Math.max(ev.ts_ms, existing?.tsMs ?? 0),
        routePayload: existing?.routePayload ?? null,
        prealertPayload: existing?.prealertPayload ?? p,
      });
    }

    for (const ev of state.events as SseEnvelope[]) {
      if (ev.type !== "route.decided") continue;
      const p = ev.payload as Obj;
      if (!doesRouteTargetHfr(p, hfr)) continue;
      const iid = ev.incident_id ?? s(p.incident_id);
      if (!iid) continue;
      const existing = byIncident.get(iid);
      byIncident.set(iid, {
        key: iid,
        incidentId: iid,
        tsMs: Math.max(ev.ts_ms, existing?.tsMs ?? 0),
        routePayload: existing?.routePayload ?? p,
        prealertPayload: existing?.prealertPayload ?? null,
      });
    }

    for (const [iid, rt] of Object.entries(state.routes)) {
      const p = rt.decision as Obj;
      if (!doesRouteTargetHfr(p, hfr)) continue;
      if (!byIncident.has(iid)) {
        byIncident.set(iid, {
          key: iid,
          incidentId: iid,
          tsMs: rt.ts_ms,
          routePayload: p,
          prealertPayload: null,
        });
      }
    }

    for (const row of asArray<Obj>(incidentsApi.data, "incidents")) {
      const iid = s(row.incident_id);
      if (!iid || byIncident.has(iid)) continue;
      if (doesRouteTargetHfr(row, hfr)) {
        const tsMs = Date.parse(s(row.detected_at_utc) ?? "") || Date.now();
        byIncident.set(iid, {
          key: iid,
          incidentId: iid,
          tsMs,
          routePayload: {
            selected_optimal_hfr: s(row.selected_optimal_hfr) ?? s(row.selected_hfr),
            stabilize_pitstop_hfr: s(row.stabilize_pitstop_hfr),
            ambulance_unit_id: s(row.ambulance_unit_id),
          },
          prealertPayload: null,
        });
      }
    }

    return [...byIncident.values()].sort((a, b) => b.tsMs - a.tsMs);
  }, [hfr, incidentsApi.data, simulatedByHfr, state.events, state.prealerts, state.routes]);

  return (
    <Card aria-labelledby="in-title" className="p-6">
      <CardTitle
        id="in-title"
        subtitle="Kinematic MOI, M-09 physiological risk telemetry, R-01 ATLS flags, and 30-min blood holds"
        aside={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={inbound.length > 0 ? "critical" : "neutral"}>
              <span className="font-mono tabular">{inbound.length}</span> inbound
            </Badge>
            {inbound.length > 0 ? (
              <Pill
                tone="chip"
                size="sm"
                icon={<Siren {...ICON} />}
                busy={simBusy}
                busyLabel="Routing P1…"
                onClick={() => void simulateInboundToBay()}
              >
                Simulate P1
              </Pill>
            ) : null}
          </div>
        }
      >
        Incoming pre-alerts & bay soft-locks
      </CardTitle>

      {simErr ? (
        <p role="alert" className="mb-3 rounded-2xl bg-tint-p1 px-4 py-2.5 text-xs font-medium text-p1">
          {simErr}
        </p>
      ) : null}

      {inbound.length === 0 ? (
        <div className="space-y-4 pt-2">
          <EmptyState title="No inbound polytrauma units routed to this bay">
            Pre-alerts appear automatically when the survival solver selects this facility, or you can dispatch a live
            inbound P1 unit directly to this bay.
          </EmptyState>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface-subtle px-4 py-3.5 text-xs text-ink-2">
            <span>Dispatch a live 15-minute pre-alert with M-09 MTP scoring and 1-tap O-neg soft-lock into this bay</span>
            <div className="flex flex-wrap items-center gap-2">
              <PillLink href="/vision" tone="chip" size="sm">
                M-09 hazard model
              </PillLink>
              <Pill
                tone="sky"
                size="sm"
                icon={<Siren {...ICON} />}
                busy={simBusy}
                busyLabel="Routing P1…"
                onClick={() => void simulateInboundToBay()}
              >
                Simulate inbound P1 to this bay
              </Pill>
            </div>
          </div>
        </div>
      ) : (
        <motion.ul
          aria-live="polite"
          initial={reduceMotion ? false : { opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", bounce: 0, duration: 0.35 }}
          className="max-h-[640px] space-y-4 overflow-y-auto overscroll-contain pr-0.5"
        >
          {inbound.map((item) => (
            <InboundPatientItem
              key={item.key}
              item={item}
              hfr={hfr}
              hospital={hospital}
              now={now || Date.now()}
            />
          ))}
        </motion.ul>
      )}
    </Card>
  );
}
