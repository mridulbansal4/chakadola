"use client";
import {
  Activity,
  ArrowUpRight,
  ChevronDown,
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
const ICON = { size: 16, strokeWidth: 1.5, "aria-hidden": true } as const;

function randomHex64(): string {
  const buf = new Uint8Array(32);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(buf);
    return Array.from(buf, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  return `${Date.now().toString(16)}${"b4e2".repeat(16)}`.slice(0, 64);
}

const clamp = (v: number, lo: number, hi: number): number =>
  Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : lo));

interface InboundCandidate {
  key: string;
  incidentId: string;
  tsMs: number;
  routePayload: Obj | null;
  prealertPayload: Obj | null;
  knownInOrchestrator?: boolean;
}

const SKY_LOCK_BTN =
  "press inline-grid min-h-[44px] sm:min-h-0 sm:h-10 cursor-pointer place-items-center rounded-pill border border-transparent bg-sky px-5 text-sm font-medium " +
  "leading-none whitespace-nowrap text-on-sky hover:brightness-[0.97] " +
  "disabled:cursor-default disabled:opacity-50";

const PITSTOP_CAP_MS = 8 * 60_000;

function SoftLockCountdownStrip({
  lock,
  now,
  role,
  lockedAtMs,
  ffpUnits,
  txaEligible,
}: {
  lock: Obj;
  now: number;
  role: "PITSTOP_8MIN_AIRWAY" | "DEFINITIVE_TRAUMA_CENTRE";
  lockedAtMs: number;
  ffpUnits: number;
  txaEligible: boolean;
}) {
  const isPitstop = role === "PITSTOP_8MIN_AIRWAY";
  const exp = s(lock.expires_at_utc) ?? s(lock.soft_lock_expires_at);
  const parsedExpRemaining = exp ? Date.parse(exp) - now : NaN;
  const localPitstopRemaining = PITSTOP_CAP_MS - Math.max(0, now - lockedAtMs);
  const rawRemaining = isPitstop
    ? Number.isFinite(parsedExpRemaining) && parsedExpRemaining <= PITSTOP_CAP_MS
      ? parsedExpRemaining
      : localPitstopRemaining
    : parsedExpRemaining;
  const expired = Number.isFinite(rawRemaining) && rawRemaining <= 0;
  const reservedUnits = lock.o_neg_units_reserved ?? 0;
  const ventHeld = lock.ventilator_reserved !== false;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle bg-surface-subtle/50 px-5 py-3.5">
      <div className="flex flex-wrap items-center gap-2.5">
        <Badge tone={expired ? "urgent" : "sealed"} icon={<Droplets {...ICON} />}>
          {expired
            ? isPitstop
              ? "8-min airway cap elapsed"
              : "Soft-lock elapsed"
            : isPitstop
              ? "08:00 ALS-at-door airway hold (480s cap)"
              : "30-min bay & O-neg lock"}
        </Badge>
        {isPitstop ? (
          <span className="text-xs font-medium text-ink">
            Supraglottic/ETT + MILS · 1g IV TXA · roll to Level-1
          </span>
        ) : (
          <span className="text-xs font-medium text-ink">
            O-neg <span className="font-mono tabular">{String(reservedUnits)}</span> u · 1:1 FFP{" "}
            <span className="font-mono tabular">{ffpUnits}</span>u
            {ventHeld ? " · ventilator held" : ""}
            {txaEligible ? " · <3h CRASH-2 TXA" : ""}
          </span>
        )}
      </div>
      {Number.isFinite(rawRemaining) ? (
        <div className="flex items-center gap-1.5 text-xs text-ink-2">
          <Clock {...ICON} className="text-ink-icon" />
          <time aria-live="off" className="font-mono tabular text-sm font-semibold text-ink">
            {formatCountdown(Math.max(0, rawRemaining))}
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
  defaultExpanded = true,
}: {
  item: InboundCandidate;
  hfr: string;
  hospital?: HospitalState;
  now: number;
  defaultExpanded?: boolean;
}) {
  const { state, hospitals, refreshHospitals } = useLive();
  const liveInc = state.incidents[item.incidentId];
  const shouldFetchDetail = Boolean(item.knownInOrchestrator || liveInc);
  const detailApi = useApi<Obj>(
    shouldFetchDetail ? `/api/v1/incidents/${encodeURIComponent(item.incidentId)}` : null,
  );
  const [localLock, setLocalLock] = useState<PreAlertResponse | null>(null);
  const [lockedAtMs, setLockedAtMs] = useState<number>(() => item.tsMs || Date.now());
  const [status, setStatus] = useState<"idle" | "locking" | "locked">("idle");
  const [err, setErr] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(defaultExpanded);
  const userEditedUnitsRef = useRef(false);
  const busyRef = useRef(false);

  const detail = detailApi.data;
  const latestRoute = asObj(detail?.latest_route) ?? item.routePayload ?? state.routes[item.incidentId]?.decision ?? null;
  const liveTriage = asObj((liveInc as unknown as Obj | undefined)?.triage);
  const latestTriage = asObj(detail?.latest_triage) ?? liveTriage;
  const isSyncingDetail = shouldFetchDetail && detailApi.status === "loading" && !detail && !latestTriage;
  const evidenceList = Array.isArray(detail?.evidence) ? (detail.evidence as Obj[]) : [];
  const moiSource = asObj(detail?.moi_vector) ?? liveInc?.moi ?? null;
  const moi = extractMoiMetrics(moiSource, evidenceList[0] ?? null);
  const atlsChips = extractAtlsChips(latestTriage);
  const allAtlsPending = atlsChips.every((c) => c.value === "Pending");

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

  const facilityBlood = useMemo(
    () => (hospital ? resolveFacilityBlood(hospital) : null),
    [hospital],
  );
  const maxONeg = facilityBlood ? Math.max(0, facilityBlood.oNegAfterLocks ?? facilityBlood.oNeg) : 8;
  const ffpAvailable = facilityBlood?.ffp ?? 0;

  const [units, setUnits] = useState(() => (role === "PITSTOP_8MIN_AIRWAY" ? 0 : Math.min(2, maxONeg)));
  const [holdVent, setHoldVent] = useState(() => role === "DEFINITIVE_TRAUMA_CENTRE");

  const decisionId = s(latestRoute?.decision_id) ?? s(item.routePayload?.decision_id);
  const resolvedAmb =
    s(detail?.ambulance_unit_id) ??
    s(latestRoute?.ambulance_unit_id) ??
    s(item.routePayload?.ambulance_unit_id) ??
    s(item.prealertPayload?.ambulance_unit_id);
  const amb = resolvedAmb ?? "OD-108-ALS-001";
  const rawChainage = s(detail?.chainage_nh) ?? liveInc?.chainage_nh;
  const chainage = rawChainage && rawChainage.length > 3 ? rawChainage : "NH-16 corridor sector";
  const issTierRaw = s(detail?.predicted_iss_tier) ?? liveInc?.predicted_iss_tier;
  const iss = formatIssTier(issTierRaw);
  const survivalProb =
    typeof latestRoute?.survival_prob_chakadola === "number" ? latestRoute.survival_prob_chakadola : null;

  const pitstopEtaMin =
    typeof latestRoute?.eta_pitstop_seconds === "number"
      ? latestRoute.eta_pitstop_seconds / 60
      : null;
  const definitiveEtaMin =
    typeof latestRoute?.chakadola_total_min === "number"
      ? latestRoute.chakadola_total_min
      : typeof latestRoute?.chakadola_eta_min === "number"
        ? latestRoute.chakadola_eta_min
        : typeof latestRoute?.eta_definitive_seconds === "number"
          ? latestRoute.eta_definitive_seconds / 60
          : null;
  const etaMin = role === "PITSTOP_8MIN_AIRWAY" ? (pitstopEtaMin ?? definitiveEtaMin) : definitiveEtaMin;

  const legacyTotalMin =
    typeof latestRoute?.legacy_total_min === "number" ? latestRoute.legacy_total_min : 58.0;

  const resolveHospitalName = (targetId: string | undefined): string => {
    if (!targetId) return "Level-1 trauma centre";
    const found = hospitals.find((x) => x.hfr_id === targetId);
    if (!found) return targetId;
    const comma = found.name.indexOf(",");
    return comma > 0 ? found.name.slice(0, comma) : found.name;
  };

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
    const chakEta = definitiveEtaMin ?? 22.0;
    const euclidFirst = Math.min(18.0, Math.max(8.0, legacyTotalMin * 0.25));
    const secondaryMin = Math.max(20.0, legacyTotalMin - euclidFirst);

    return {
      delta_v_kmh: clamp(moi.deltaVKmh ?? 48.0, 5.0, 180.0),
      peak_g: clamp(moi.peakG ?? 6.8, 0.5, 80.0),
      airway_compromised: airwayComp,
      severe_hemorrhage: severeBleed,
      unconscious_tbi: unconscious,
      entrapped,
      rider_ejection: ejection,
      rollover,
      rakshak_response_min: clamp(4.5, 1.0, 30.0),
      euclidean_eta_min: clamp(euclidFirst, 1.0, 60.0),
      secondary_transfer_min: clamp(secondaryMin, 5.0, 180.0),
      pitstop_eta_min: clamp(pitstopEtaMin ?? 9.0, 1.0, 60.0),
      chakadola_eta_min: clamp(chakEta, 1.0, 120.0),
    };
  }, [definitiveEtaMin, issTierRaw, latestTriage, legacyTotalMin, moi.deltaVKmh, moi.flags, moi.peakG, pitstopEtaMin]);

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

  const recommendedONeg = role === "PITSTOP_8MIN_AIRWAY" ? 0 : (m09.activateMtp ? m09.oNegUnits : 2);
  const stockShortfall = role === "DEFINITIVE_TRAUMA_CENTRE" && maxONeg < recommendedONeg;

  useEffect(() => {
    if (role === "PITSTOP_8MIN_AIRWAY") {
      setUnits(0);
      setHoldVent(false);
    } else if (!userEditedUnitsRef.current) {
      setUnits(Math.min(recommendedONeg, maxONeg));
      setHoldVent(true);
    } else if (units > maxONeg) {
      setUnits(Math.min(recommendedONeg, maxONeg));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, maxONeg, recommendedONeg]);

  const activeLock = (localLock as unknown as Obj | null) ?? item.prealertPayload;
  const erBriefObj = asObj(detail?.er_brief);
  const lockMist = s(activeLock?.mist_er_brief);
  const copilotMist = s(erBriefObj?.mist_er_brief);
  const mistText =
    lockMist && !lockMist.includes("M: not reported")
      ? lockMist
      : (copilotMist ?? lockMist);
  const pmRahatCaseId = s(detail?.pm_rahat_case_id);
  const veeraUnitId = s(latestRoute?.veera_unit_id);

  const unitInputId = `er-oneg-${item.incidentId}`;
  const ventInputId = `er-vent-${item.incidentId}`;

  const placeSoftLock = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setStatus("locking");
    setErr(null);
    try {
      let resolvedDecisionId = decisionId;
      let routeAmb = resolvedAmb;
      if (!resolvedDecisionId) {
        const rt = await apiPost<{ decision_id?: string; ambulance_unit_id?: string }>(
          `/api/v1/incidents/${encodeURIComponent(item.incidentId)}/route`,
          resolvedAmb ? { ambulance_unit_id: resolvedAmb } : { force_recompute: true },
        );
        resolvedDecisionId = s(rt?.decision_id);
        routeAmb = s(rt?.ambulance_unit_id) ?? routeAmb;
        refreshHospitals();
      }
      if (!resolvedDecisionId) {
        throw new Error("Routing decision UUID unavailable for pre-alert soft-lock");
      }

      const safeUnits = role === "PITSTOP_8MIN_AIRWAY" ? 0 : Math.min(units, maxONeg);
      const safeVent =
        role === "DEFINITIVE_TRAUMA_CENTRE" &&
        holdVent &&
        (facilityBlood ? (facilityBlood.ventsAfterLocks ?? hospital!.icu_ventilators_free) > 0 : true);

      const res = await apiPost<PreAlertResponse>(
        `/api/v1/hospitals/${encodeURIComponent(hfr)}/pre-alert`,
        {
          incident_id: item.incidentId,
          decision_id: resolvedDecisionId,
          ambulance_unit_id: routeAmb ?? amb,
          role,
          reserve_o_neg_units: safeUnits,
          reserve_ventilator: safeVent,
        },
        true,
      );
      setLockedAtMs(Date.now());
      setLocalLock(res);
      setStatus("locked");
      refreshHospitals();
    } catch (e) {
      setErr(describeError(e));
      setStatus("idle");
    } finally {
      busyRef.current = false;
    }
  };

  return (
    <li className="overflow-clip rounded-card border border-border-subtle bg-surface">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3 px-5 py-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Badge tone={iss.tone}>{iss.label}</Badge>
            {role === "PITSTOP_8MIN_AIRWAY" ? (
              <Badge tone="urgent">Airway pit-stop (8 min)</Badge>
            ) : (
              <span className="text-xs text-ink-2">Definitive trauma bay</span>
            )}
            <span className="font-mono tabular text-xs text-ink-muted">
              {shortHash(item.incidentId, 6, 4)} · {formatClock(item.tsMs).slice(0, 8)}
            </span>
          </div>
          <p className="mt-1 text-sm font-medium text-ink">
            <span className="text-link">{chainage}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-ink-2">
          {amb ? (
            <span className="inline-flex items-center gap-1.5 font-mono tabular text-ink">
              <Truck {...ICON} className="text-ink-icon" />
              {amb}
              {veeraUnitId ? ` + ${veeraUnitId}` : ""}
            </span>
          ) : null}
          {etaMin !== null ? (
            <span className="inline-flex items-center gap-1.5 font-mono tabular font-semibold text-ink">
              <Clock {...ICON} className="text-ink-icon" />
              {role === "PITSTOP_8MIN_AIRWAY" ? "CHC ETA" : "ETA"} {etaMin.toFixed(1)}m
            </span>
          ) : null}
          <button
            type="button"
            aria-expanded={expanded}
            aria-label={expanded ? "Compact clinical telemetry" : "Details - clinical telemetry"}
            onClick={() => setExpanded((v) => !v)}
            className="press inline-flex min-h-[44px] items-center gap-1 rounded-pill bg-chip px-3 text-xs font-medium text-ink hover:bg-surface-subtle sm:h-9 sm:min-h-0"
          >
            <span>{expanded ? "Compact" : "Details"}</span>
            <ChevronDown
              {...ICON}
              className={`text-ink-icon transition-transform duration-200 ${expanded ? "rotate-180" : ""}`}
            />
          </button>
        </div>
      </div>

      {/* 2-Leg R-02 Stabilize-and-Roll Handoff Strip (shown on both CHC pit-stop & onward Level-1 bay) */}
      {(pitstopHfr || role === "PITSTOP_8MIN_AIRWAY") ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle bg-surface-subtle/40 px-5 py-2.5 text-xs">
          <span className="text-ink-2">
            <strong className="font-medium text-ink">R-02 2-leg route:</strong> Scene →{" "}
            <strong className="font-medium text-p2">
              {resolveHospitalName(pitstopHfr ?? hfr)} (480s airway cap)
            </strong>{" "}
            →{" "}
            <strong className="font-medium text-ink">
              {resolveHospitalName(optimalHfr && optimalHfr !== (pitstopHfr ?? hfr) ? optimalHfr : "IN0410000009")}
            </strong>
          </span>
          {role === "PITSTOP_8MIN_AIRWAY" && optimalHfr && optimalHfr !== hfr ? (
            <Link
              href={`/er?hfr=${encodeURIComponent(optimalHfr)}`}
              className="inline-flex items-center gap-1 font-medium text-link hover:text-ink-black hover:underline"
            >
              Onward Level-1 bay
              <ArrowUpRight {...ICON} />
            </Link>
          ) : pitstopHfr && pitstopHfr !== hfr ? (
            <Link
              href={`/er?hfr=${encodeURIComponent(pitstopHfr)}`}
              className="inline-flex items-center gap-1 font-medium text-link hover:text-ink-black hover:underline"
            >
              Inspect 8m pit-stop bay
              <ArrowUpRight {...ICON} />
            </Link>
          ) : null}
        </div>
      ) : null}

      {/* Hairline-Divided 4-Column Kinematic MOI Ledger */}
      <dl className="grid grid-cols-2 divide-y divide-border-subtle border-t border-border-subtle sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="px-4 py-3">
          <dt className="flex items-center gap-1.5 text-xs text-ink-2">
            <Gauge {...ICON} className="text-ink-icon" />
            Impact delta-v
          </dt>
          <dd className="mt-1 font-mono tabular text-sm font-semibold text-ink">
            {moi.deltaVKmh !== null ? `${moi.deltaVKmh.toFixed(1)} km/h` : "-"}
          </dd>
        </div>
        <div className="px-4 py-3">
          <dt className="flex items-center gap-1.5 text-xs text-ink-2">
            <Activity {...ICON} className="text-ink-icon" />
            Peak g
          </dt>
          <dd className="mt-1 font-mono tabular text-sm font-semibold text-ink">
            {moi.peakG !== null ? `${moi.peakG.toFixed(1)} g` : "-"}
          </dd>
        </div>
        <div className="px-4 py-3">
          <dt className="text-xs text-ink-2">Survival est</dt>
          <dd className="mt-1 font-mono tabular text-sm font-semibold text-ink">
            {survivalProb !== null ? formatPct(survivalProb) : "-"}
          </dd>
        </div>
        <div className="px-4 py-3">
          <dt className="flex items-center gap-1.5 text-xs text-ink-2">
            <Flame {...ICON} className="text-ink-icon" />
            Mechanism
          </dt>
          <dd className="mt-1 truncate text-xs font-medium text-ink">
            {moi.flags.length > 0 ? moi.flags.join(", ") : "Standard"}
          </dd>
        </div>
      </dl>

      {/* Smooth Compression / Extension on Secondary M-09 & ATLS Telemetry */}
      <div
        data-open={expanded ? "true" : "false"}
        aria-hidden={!expanded}
        inert={!expanded || undefined}
        className={`disclosure-collapse ${
          expanded
            ? ""
            : "pointer-events-none [visibility:hidden] [transition:grid-template-rows_280ms_cubic-bezier(0.22,1,0.36,1),opacity_220ms_ease,visibility_0s_linear_280ms]"
        }`}
      >
        <div className="min-h-0 overflow-clip">
          {/* Hairline M-09 Physiological Risk & MTP Row */}
          <div
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-t border-border-subtle px-5 py-3 text-xs"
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
                  MTP 1:1: <span className="font-mono tabular">{m09.oNegUnits}u</span> O-neg +{" "}
                  <span className="font-mono tabular">{m09.ffpUnits}u</span> FFP · &lt;3h CRASH-2 1g IV TXA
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
                href="/vision?tab=survival"
                className="inline-flex items-center gap-1 font-medium text-link transition-colors duration-150 hover:text-ink-black hover:underline"
              >
                Hazard curve
                <ArrowUpRight {...ICON} />
              </Link>
            </div>
          </div>

          {/* Deterministic ATLS Status Hairline Row (R-01 Clinical Lock) */}
          <div className="border-t border-border-subtle px-5 py-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-medium text-ink-2">
                <ShieldCheck {...ICON} className="text-sealed" />
                Deterministic ATLS status (R-01 lock · 0 LLM free-text)
              </span>
              {pmRahatCaseId ? (
                <Link
                  href={`/sho?case=${encodeURIComponent(pmRahatCaseId)}`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-link transition-colors duration-150 hover:text-ink-black hover:underline"
                >
                  PM-RAHAT dossier
                  <ArrowUpRight {...ICON} />
                </Link>
              ) : null}
            </div>
            {isSyncingDetail ? (
              <p className="mt-2 font-mono text-xs text-ink-muted">
                Syncing live ATLS triage telemetry…
              </p>
            ) : allAtlsPending ? (
              <p className="mt-2 font-mono text-xs text-ink-muted">
                ATLS Q1–Q4 voice triage awaiting responder input - unasked slots stay Pending
              </p>
            ) : (
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                {atlsChips.map((chip) => (
                  <Badge key={chip.key} tone={chip.tone}>
                    <span>{chip.label}:</span>{" "}
                    <span className={chip.mono ? "font-mono tabular font-semibold" : "font-semibold"}>
                      {chip.value}
                    </span>
                  </Badge>
                ))}
              </div>
            )}
            {mistText ? (
              <p className="mt-2.5 text-xs leading-relaxed text-ink-2">{mistText}</p>
            ) : null}
          </div>
        </div>
      </div>

      {/* Pit-Stop 08:00 (480s) Airway Door Bar OR 30-Min Trauma Bay + 1:1 MTP O-Neg Soft-Lock Footer */}
      {activeLock ? (
        <SoftLockCountdownStrip
          lock={activeLock}
          now={now}
          role={role}
          lockedAtMs={lockedAtMs}
          ffpUnits={ffpAvailable}
          txaEligible={m09.activateMtp}
        />
      ) : role === "PITSTOP_8MIN_AIRWAY" ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle bg-surface-subtle/50 px-5 py-3.5">
          <div className="text-xs text-ink-2">
            <p className="font-medium text-ink">
              08:00 (480s) ALS-at-door airway pit-stop · Supraglottic/ETT + MILS · 1g IV TXA
            </p>
            <p className="mt-0.5 text-ink-muted">
              Zero ward admission · roll onward to{" "}
              {resolveHospitalName(optimalHfr && optimalHfr !== hfr ? optimalHfr : "IN0410000009")}
            </p>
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
              <span>Hold 8-min airway bay</span>
            </span>
            <span className="col-start-1 row-start-1 invisible inline-flex items-center gap-2" aria-hidden="true">
              <Lock {...ICON} />
              <span>Holding bay…</span>
            </span>
            <span className="col-start-1 row-start-1 inline-flex items-center gap-2">
              <Lock {...ICON} />
              <span>{status === "locking" ? "Holding bay…" : "Hold 8-min airway bay"}</span>
            </span>
          </button>

          {err ? (
            <p role="alert" className="w-full text-xs font-medium text-p1">
              {err}
            </p>
          ) : null}
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle bg-surface-subtle/50 px-5 py-3.5">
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
                onChange={(e) => {
                  userEditedUnitsRef.current = true;
                  setUnits(Math.max(0, Math.min(maxONeg, Number(e.target.value) || 0)));
                }}
                className="min-h-[44px] w-16 rounded-pill border border-hairline bg-surface px-3 font-mono tabular text-[16px] text-ink sm:h-9 sm:min-h-0 sm:text-sm"
              />
            </div>

            <span className="font-mono tabular text-xs text-ink-2">
              1:1 FFP {ffpAvailable}u · &lt;3h TXA
            </span>

            <label
              htmlFor={ventInputId}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2.5 py-1.5 text-xs font-medium text-ink-2 sm:min-h-9"
            >
              <input
                id={ventInputId}
                type="checkbox"
                checked={holdVent}
                onChange={(e) => setHoldVent(e.target.checked)}
                className="h-5 w-5 cursor-pointer accent-[var(--accent-indigo)] sm:h-4 sm:w-4"
              />
              <span>Hold ventilator</span>
            </label>

            {stockShortfall ? (
              <button
                type="button"
                onClick={() => {
                  window.dispatchEvent(
                    new CustomEvent("chakadola:open-uhi-blood", { detail: { preset: "o_neg" } }),
                  );
                }}
                className="press min-h-[44px] cursor-pointer rounded-pill bg-tint-p2 px-3 text-xs font-medium text-p2 sm:h-8 sm:min-h-0"
              >
                Query UHI e-RaktKosh ({recommendedONeg}u needed)
              </button>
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

export function IncomingPanel({
  hfr,
  hospital,
  incidentsData,
  onReloadIncidents,
}: {
  hfr: string;
  hospital?: HospitalState;
  incidentsData?: unknown;
  onReloadIncidents?: () => Promise<unknown> | void;
}) {
  const { state, hospitals, refreshHospitals } = useLive();
  const now = useNow();
  const reduceMotion = useReducedMotion();
  const fallbackIncidentsApi = useApi<unknown>(incidentsData === undefined ? "/api/v1/incidents" : null, 15000);
  const resolvedIncidentsData = incidentsData !== undefined ? incidentsData : fallbackIncidentsApi.data;
  const [simulatedByHfr, setSimulatedByHfr] = useState<Record<string, InboundCandidate[]>>({});
  const [diversionBanner, setDiversionBanner] = useState<{
    incidentId: string;
    targetHfr: string;
    targetName: string;
    reason: string | null;
  } | null>(null);
  const [simBusy, setSimBusy] = useState(false);
  const [simErr, setSimErr] = useState<string | null>(null);
  const simBusyRef = useRef(false);
  const simSeqRef = useRef(0);

  useEffect(() => {
    setDiversionBanner(null);
  }, [hfr]);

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
      await apiPost(`/api/v1/incidents/${encodeURIComponent(iid)}/triage/voice`, {
        current_fsm_node: "Q3_UNCONSCIOUS",
        language_code: "or",
        button_override: "YES",
      });
      await apiPost(`/api/v1/incidents/${encodeURIComponent(iid)}/triage/voice`, {
        current_fsm_node: "Q4_ENTRAPPED",
        language_code: "or",
        button_override: "NO",
      });

      const routeRes = await apiPost<Obj>(
        `/api/v1/incidents/${encodeURIComponent(iid)}/route`,
        {
          force_recompute: true,
        },
      );
      refreshHospitals();

      const routedOptimal = s(routeRes?.selected_optimal_hfr) ?? s(routeRes?.selected_hfr);
      const routedPitstop = s(routeRes?.stabilize_pitstop_hfr);

      const candidate: InboundCandidate = {
        key: iid,
        incidentId: iid,
        tsMs: Date.now(),
        routePayload: {
          ...routeRes,
          ambulance_unit_id: s(routeRes?.ambulance_unit_id) ?? "OD-108-ALS-001",
          selected_optimal_hfr: routedOptimal,
          stabilize_pitstop_hfr: routedPitstop ?? (isChc ? hfr : undefined),
        },
        prealertPayload: null,
        knownInOrchestrator: true,
      };

      const targetsCurrentBay = doesRouteTargetHfr(candidate.routePayload ?? {}, hfr);
      if (targetsCurrentBay) {
        setDiversionBanner(null);
        setSimulatedByHfr((prev) => ({
          ...prev,
          [hfr]: [candidate, ...(prev[hfr] ?? []).filter((c) => c.incidentId !== iid)],
        }));
      } else if (routedOptimal) {
        const targetFac = hospitals.find((x) => x.hfr_id === routedOptimal);
        const bypassArr = Array.isArray(routeRes?.bypass_reasons) ? routeRes.bypass_reasons : [];
        const firstReason = typeof bypassArr[0] === "string" ? bypassArr[0] : null;
        setDiversionBanner({
          incidentId: iid,
          targetHfr: routedOptimal,
          targetName: targetFac ? targetFac.name.split(",")[0] ?? targetFac.name : routedOptimal,
          reason: firstReason,
        });
        setSimulatedByHfr((prev) => ({
          ...prev,
          [routedOptimal]: [candidate, ...(prev[routedOptimal] ?? []).filter((c) => c.incidentId !== iid)],
        }));
      }
      if (onReloadIncidents) {
        await onReloadIncidents();
      } else {
        await fallbackIncidentsApi.reload();
      }
    } catch (e) {
      setSimErr(describeError(e));
    } finally {
      simBusyRef.current = false;
      setSimBusy(false);
    }
  };

  const inbound = useMemo(() => {
    const byIncident = new Map<string, InboundCandidate>();
    const orchestratorRows = asArray<Obj>(resolvedIncidentsData, "incidents");
    const knownIds = new Set<string>();
    for (const row of orchestratorRows) {
      const id = s(row.incident_id);
      if (id) knownIds.add(id);
    }
    for (const id of Object.keys(state.incidents)) {
      knownIds.add(id);
    }

    for (const c of simulatedByHfr[hfr] ?? []) {
      byIncident.set(c.incidentId, { ...c, knownInOrchestrator: true });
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
        knownInOrchestrator: existing?.knownInOrchestrator ?? knownIds.has(iid),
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
        knownInOrchestrator: existing?.knownInOrchestrator ?? knownIds.has(iid),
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
          knownInOrchestrator: knownIds.has(iid),
        });
      }
    }

    for (const row of orchestratorRows) {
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
          knownInOrchestrator: true,
        });
      }
    }

    return [...byIncident.values()].sort((a, b) => b.tsMs - a.tsMs);
  }, [hfr, resolvedIncidentsData, simulatedByHfr, state.events, state.incidents, state.prealerts, state.routes]);

  return (
    <Card aria-labelledby="in-title" className="p-6">
      <CardTitle
        id="in-title"
        subtitle="Kinematic MOI, M-09 physiological risk telemetry, R-01 ATLS flags, and 30-min blood holds"
        aside={
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 font-mono tabular text-xs text-ink-2">
              {inbound.length > 0 ? (
                <span aria-hidden="true" className="size-1.5 rounded-pill bg-p1" />
              ) : null}
              <span>{inbound.length} inbound</span>
            </span>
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

      {diversionBanner ? (
        <div
          role="status"
          className="mb-3 flex flex-wrap items-center justify-between gap-2 border-y border-border-subtle bg-tint-p2 px-4 py-2.5 text-xs"
        >
          <span className="font-medium text-p2">
            Solver diverted P1 unit {shortHash(diversionBanner.incidentId, 6, 4)} from this bay to{" "}
            <strong className="font-semibold text-ink">{diversionBanner.targetName}</strong>
            {diversionBanner.reason ? ` (${diversionBanner.reason})` : ""}
          </span>
          <Link
            href={`/er?hfr=${encodeURIComponent(diversionBanner.targetHfr)}`}
            className="inline-flex min-h-[44px] items-center gap-1 font-semibold text-link hover:text-ink-black hover:underline sm:min-h-0"
          >
            Open {diversionBanner.targetName} bay
            <ArrowUpRight {...ICON} />
          </Link>
        </div>
      ) : null}

      {inbound.length === 0 ? (
        <div className="space-y-4 pt-2">
          <EmptyState title="No inbound polytrauma units routed to this bay">
            Pre-alerts appear automatically when the survival solver selects this facility, or you can dispatch a live
            inbound P1 unit directly to this bay
          </EmptyState>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4 text-xs text-ink-2">
            <span>Dispatch a live 15-minute pre-alert with M-09 MTP scoring and 1-tap O-neg soft-lock into this bay</span>
            <div className="flex flex-wrap items-center gap-2">
              <PillLink href="/vision?tab=survival" tone="chip" size="sm">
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
          {inbound.map((item, idx) => (
            <InboundPatientItem
              key={item.key}
              item={item}
              hfr={hfr}
              hospital={hospital}
              now={now || Date.now()}
              defaultExpanded={idx === 0}
            />
          ))}
        </motion.ul>
      )}
    </Card>
  );
}
