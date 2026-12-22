"use client";
import {
  AlertTriangle,
  ChevronDown,
  Clock,
  Loader2,
  RotateCcw,
  Scale,
  Shield,
  ShieldAlert,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { PMRahatPreAuthCase } from "@chakadola/shared-schemas";
import { useLive } from "@/components/live/LiveProvider";
import { Card, CardTitle } from "@/components/ui/Card";
import { useApi } from "@/hooks/use-api";
import { useNow } from "@/hooks/use-now";
import { apiPost, asArray, describeError } from "@/lib/api";
import { formatCountdown, pad2, shortHash } from "@/lib/format";

const HOUR_MS = 3_600_000;
const ICON = { size: 16, strokeWidth: 1.5, "aria-hidden": true } as const;

export interface StatutoryClockControlProps {
  caseId?: string | null;
  activeCase?: PMRahatPreAuthCase | null;
  clockOffsetHours?: number;
  onUpdated?: () => void;
}

interface EscalationEntry {
  level: string;
  fired_at_utc: string;
  elapsed_h: number;
}

interface InterPsTransfer {
  from_ps_code: string;
  to_ps_code: string;
  inter_district?: boolean;
  handoff_lock_until_utc: string;
  rule?: string;
}

type StatutoryCaseRow = PMRahatPreAuthCase & {
  window_hours?: number;
  crash_detected_at_utc?: string;
  created_at_utc?: string;
  dc_escalation_due_utc?: string;
  stabilization_cover_expires_utc?: string;
  escalations?: EscalationEntry[];
  clauses_applied?: string[];
  deadline_lapsed?: boolean;
  elapsed_unverified_hours?: number;
  approved_by_sho?: string;
  inter_ps_transfer?: InterPsTransfer | null;
};

interface DpdpEmergencyLogRecord {
  log_id?: string;
  incident_id?: string;
  legal_basis?: string;
  invoked_at?: string;
  abdm_consent_artefact_id?: string | null;
  auto_purge_scheduled_at?: string;
}

interface IncidentDetailProbe {
  incident_id: string;
  status?: string;
  detected_at_utc?: string;
  ntp_synced?: boolean;
  dpdp_log?: DpdpEmergencyLogRecord | null;
}

interface VisionDpdpFeed {
  records?: DpdpEmergencyLogRecord[];
  count?: number;
  legal_basis?: string;
}

interface HealthProbe {
  status?: string;
  dpi_adapter_mode?: string;
  adapter_mode_serving?: string;
  clock_offset_hours?: number;
}

interface ClockAdvanceCaseSummary {
  case_id: string;
  case_status: string;
}

interface ClockAdvanceResponse {
  now_utc: string;
  offset_hours: number;
  cases: ClockAdvanceCaseSummary[];
}

interface AdvanceStep {
  id: "shift_6h" | "collector_18h" | "cliff_25h" | "reset_0h";
  hours: number;
  reset?: boolean;
  label: string;
  busyLabel: string;
  testId: string;
  primary?: boolean;
}

const IST_TIME_FMT = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

const IST_DATE_TIME_FMT = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

function formatIstTimestamp(isoStr: string | null | undefined, includeDate = false): string {
  if (!isoStr) return "-";
  const ms = Date.parse(isoStr);
  if (Number.isNaN(ms)) return "-";
  const d = new Date(ms);
  try {
    if (!includeDate) {
      return `${IST_TIME_FMT.format(d)} IST`;
    }
    return `${IST_DATE_TIME_FMT.format(d)} IST`;
  } catch {
    const istMs = ms + 5.5 * HOUR_MS;
    const ist = new Date(istMs);
    const hh = pad2(ist.getUTCHours());
    const mm = pad2(ist.getUTCMinutes());
    const ss = pad2(ist.getUTCSeconds());
    if (!includeDate) return `${hh}:${mm}:${ss} IST`;
    return `${ist.getUTCFullYear()}-${pad2(ist.getUTCMonth() + 1)}-${pad2(ist.getUTCDate())} ${hh}:${mm} IST`;
  }
}

function formatOffsetHours(hours: number): string {
  const sign = hours >= 0 ? "+" : "-";
  return `${sign}${Math.abs(hours).toFixed(1)}h`;
}

function formatPurgeCountdown(purgeIso: string | null | undefined, simNowMs: number | null): string {
  if (!purgeIso || simNowMs === null) return "T0 + 30d window";
  const purgeMs = Date.parse(purgeIso);
  if (Number.isNaN(purgeMs)) return "T0 + 30d window";
  const diffMs = purgeMs - simNowMs;
  if (diffMs <= 0) return "Purge due now";
  const totalHours = Math.floor(diffMs / HOUR_MS);
  const days = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;
  return `${days}d ${pad2(remHours)}h left`;
}

function sentenceStatus(raw: string | null | undefined): string {
  const clean = (raw ?? "PROVISIONAL_STABILIZATION").replace(/_/g, " ").trim().toLowerCase();
  return clean ? clean.charAt(0).toUpperCase() + clean.slice(1) : "Provisional stabilization";
}

/**
 * Hairline Gazette S.O. 2489(E) Statutory Clock & DPDP Act 2023 Sec 7(f) Inspector for `/sho`.
 * Lets judges fast-forward the sandbox statutory clock (`POST /api/v1/simulator/clock/advance`)
 * across +6h shift check, +18h District Collector escalation (Clause 7.9), and +25h timeout cliff
 * alongside the live E-13 DPDPEmergencyLog (`DPDP_SEC_7F_MEDICAL_EMERGENCY` · 30-day auto-purge).
 */
export function StatutoryClockControl({
  caseId = null,
  activeCase: activeCaseProp,
  clockOffsetHours: clockOffsetProp,
  onUpdated,
}: StatutoryClockControlProps) {
  const now = useNow(1000);
  const { state } = useLive();
  const healthApi = useApi<HealthProbe>(clockOffsetProp === undefined ? "/health" : null, 20000);
  const casesApi = useApi<unknown>(activeCaseProp === undefined ? "/api/v1/pm-rahat/cases" : null, 15000);

  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [pendingStep, setPendingStep] = useState<AdvanceStep["id"] | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastAdvance, setLastAdvance] = useState<{
    nowUtc: string;
    offsetHours: number;
    cases: ClockAdvanceCaseSummary[];
    stepLabel: string;
    recordedClientMs: number;
  } | null>(null);

  const advanceLockRef = useRef(false);

  const liveCaseEventCount = useMemo(
    () =>
      state.events.filter(
        (e) =>
          e.type === "pmrahat.case_updated" ||
          e.type === "incident.detected" ||
          e.type === "incident.updated",
      ).length,
    [state.events],
  );

  useEffect(() => {
    if (liveCaseEventCount > 0 && activeCaseProp === undefined) {
      void casesApi.reload();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveCaseEventCount, activeCaseProp]);

  useEffect(() => {
    if (caseId && activeCaseProp === undefined) {
      void casesApi.reload();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caseId, activeCaseProp]);

  const allCases = useMemo(
    () => asArray<StatutoryCaseRow>(casesApi.data, "cases").filter((c) => Boolean(c?.case_id)),
    [casesApi.data],
  );

  const activeCase = useMemo<StatutoryCaseRow | null>(() => {
    if (activeCaseProp !== undefined) {
      return (activeCaseProp as StatutoryCaseRow | null) ?? null;
    }
    if (caseId) {
      const exact = allCases.find((c) => c.case_id === caseId);
      if (exact) return exact;
    }
    const firstPending = allCases.find(
      (c) => !c.police_verified_at && c.case_status !== "POLICE_VERIFIED_ACTIVE",
    );
    return firstPending ?? allCases[0] ?? null;
  }, [activeCaseProp, allCases, caseId]);

  const incidentPath = activeCase?.incident_id
    ? `/api/v1/incidents/${encodeURIComponent(activeCase.incident_id)}`
    : null;
  const incidentApi = useApi<IncidentDetailProbe>(incidentPath);
  const dpdpFeedApi = useApi<VisionDpdpFeed>(incidentPath ? null : "/api/v1/vision/dpdp-log");

  const offsetHours =
    lastAdvance?.offsetHours ??
    (typeof clockOffsetProp === "number"
      ? clockOffsetProp
      : typeof healthApi.data?.clock_offset_hours === "number"
        ? healthApi.data.clock_offset_hours
        : 0);

  const simNowMs = useMemo<number | null>(() => {
    if (lastAdvance) {
      const baseMs = Date.parse(lastAdvance.nowUtc);
      if (!Number.isNaN(baseMs)) {
        const drift = now > 0 && lastAdvance.recordedClientMs > 0 ? Math.max(0, now - lastAdvance.recordedClientMs) : 0;
        return baseMs + drift;
      }
    }
    if (now > 0) {
      return now + offsetHours * HOUR_MS;
    }
    return null;
  }, [lastAdvance, now, offsetHours]);

  const simClockLabel = useMemo(() => {
    if (simNowMs !== null) {
      return formatIstTimestamp(new Date(simNowMs).toISOString(), false);
    }
    if (lastAdvance?.nowUtc) {
      return formatIstTimestamp(lastAdvance.nowUtc, false);
    }
    return "NIC NTP sync (IST)";
  }, [simNowMs, lastAdvance]);

  const windowHours = activeCase?.window_hours === 48 ? 48 : 24;
  const dcDueHours = windowHours === 48 ? 30 : 18;
  const cliffHours = windowHours === 48 ? 49 : 25;

  const advanceSteps = useMemo<readonly AdvanceStep[]>(
    () => [
      {
        id: "shift_6h",
        hours: 6,
        label: "+6h shift check",
        busyLabel: "Advancing +6h…",
        testId: "sho-clock-advance-6h",
      },
      {
        id: "collector_18h",
        hours: dcDueHours,
        label: `+${dcDueHours}h Collector escalation`,
        busyLabel: `Advancing +${dcDueHours}h…`,
        testId: "sho-clock-advance-18h",
        primary: true,
      },
      {
        id: "cliff_25h",
        hours: cliffHours,
        label: `+${cliffHours}h timeout cliff test`,
        busyLabel: `Advancing +${cliffHours}h…`,
        testId: "sho-clock-advance-25h",
      },
      {
        id: "reset_0h",
        hours: 0,
        reset: true,
        label: "Reset 0h (NTP)",
        busyLabel: "Resetting…",
        testId: "sho-clock-reset",
      },
    ],
    [cliffHours, dcDueHours],
  );

  const advanceClock = async (step: AdvanceStep) => {
    if (advanceLockRef.current) return;
    advanceLockRef.current = true;
    setPendingStep(step.id);
    setErrorMsg(null);
    try {
      const payload = step.reset
        ? { hours: 0, minutes: 0, reset: true }
        : { hours: step.hours, minutes: 0 };
      const res = await apiPost<ClockAdvanceResponse>(
        "/api/v1/simulator/clock/advance",
        payload,
        false,
        25_000,
      );
      setLastAdvance({
        nowUtc: res.now_utc,
        offsetHours: res.offset_hours,
        cases: Array.isArray(res.cases) ? res.cases : [],
        stepLabel: step.label,
        recordedClientMs: Date.now(),
      });
      await Promise.all([
        activeCaseProp === undefined ? casesApi.reload() : Promise.resolve(),
        clockOffsetProp === undefined ? healthApi.reload() : Promise.resolve(),
        incidentPath ? incidentApi.reload() : Promise.resolve(),
      ]);
      onUpdated?.();
    } catch (err) {
      setErrorMsg(describeError(err));
    } finally {
      advanceLockRef.current = false;
      setPendingStep(null);
    }
  };

  // Derive live S.O. 2489(E) statutory state for activeCase
  const isVerified = Boolean(
    activeCase &&
      (activeCase.police_verified_at || activeCase.case_status === "POLICE_VERIFIED_ACTIVE"),
  );
  const escalations = activeCase?.escalations ?? [];
  const clausesApplied = useMemo(() => new Set(activeCase?.clauses_applied ?? ["6.3"]), [activeCase?.clauses_applied]);

  const shoReminder = escalations.find((e) => e.level === "T2H_SHO_REMINDER") ?? null;
  const sdpoEscalation = escalations.find((e) => e.level === "T12H_SDPO_ESCALATION") ?? null;
  const dcEscalationEntry =
    escalations.find((e) => e.level === "DC_ESCALATED_T18H_CLAUSE_7_9") ?? null;

  const dcEscalated = Boolean(
    activeCase?.case_status === "DC_ESCALATED_T18H" ||
      dcEscalationEntry ||
      clausesApplied.has("7.9"),
  );

  const deadlineMs = activeCase?.deadline_24h_48h_utc
    ? Date.parse(activeCase.deadline_24h_48h_utc)
    : NaN;
  const remainingWindowMs =
    !Number.isNaN(deadlineMs) && simNowMs !== null ? deadlineMs - simNowMs : null;
  const deadlineLapsed = Boolean(
    activeCase?.deadline_lapsed || (remainingWindowMs !== null && remainingWindowMs < 0),
  );

  const elapsedHours = useMemo<number | null>(() => {
    if (typeof activeCase?.elapsed_unverified_hours === "number") {
      return activeCase.elapsed_unverified_hours;
    }
    const startIso = activeCase?.crash_detected_at_utc ?? activeCase?.created_at_utc;
    if (!startIso || simNowMs === null) return null;
    const startMs = Date.parse(startIso);
    if (Number.isNaN(startMs)) return null;
    return Math.max(0, (simNowMs - startMs) / HOUR_MS);
  }, [activeCase, simNowMs]);

  const escalatedCountInAdvance = useMemo(() => {
    const source = lastAdvance?.cases ?? allCases;
    return source.filter((c) => c.case_status === "DC_ESCALATED_T18H").length;
  }, [lastAdvance, allCases]);

  // Derive E-13 DPDPEmergencyLog telemetry
  const fallbackDpdp = useMemo(() => {
    const rows = dpdpFeedApi.data?.records;
    return Array.isArray(rows) && rows.length > 0 ? (rows[rows.length - 1] ?? null) : null;
  }, [dpdpFeedApi.data?.records]);
  const dpdp = incidentApi.data?.dpdp_log ?? fallbackDpdp;
  const legalBasis = dpdp?.legal_basis ?? dpdpFeedApi.data?.legal_basis ?? "DPDP_SEC_7F_MEDICAL_EMERGENCY";
  const invokedIso =
    dpdp?.invoked_at ??
    incidentApi.data?.detected_at_utc ??
    activeCase?.crash_detected_at_utc ??
    null;
  const purgeIso = useMemo(() => {
    if (dpdp?.auto_purge_scheduled_at) return dpdp.auto_purge_scheduled_at;
    if (!invokedIso) return null;
    const t0 = Date.parse(invokedIso);
    return Number.isNaN(t0) ? null : new Date(t0 + 30 * 24 * HOUR_MS).toISOString();
  }, [dpdp?.auto_purge_scheduled_at, invokedIso]);

  const liveModeDisabled =
    healthApi.data?.dpi_adapter_mode === "production_nic" ||
    healthApi.data?.adapter_mode_serving === "production_nic";

  return (
    <Card
      as="section"
      data-testid="sho-statutory-clock"
      aria-labelledby="sho-statutory-clock-title"
      className="p-6"
    >
      <CardTitle
        id="sho-statutory-clock-title"
        subtitle="Gazette S.O. 2489(E) Clauses 6.3–7.9 sandbox clock fast-forward & E-13 DPDP Act 2023 Sec 7(f) audit"
        aside={
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-2 font-mono tabular text-ink-2">
              <span
                aria-hidden="true"
                className={`size-1.5 shrink-0 rounded-pill ${
                  offsetHours > 0 ? "bg-p2" : "bg-sealed"
                }`}
              />
              <span>Offset {formatOffsetHours(offsetHours)}</span>
              <span className="text-ink-muted">·</span>
              <span>{simClockLabel}</span>
            </span>
          </div>
        }
      >
        Statutory clock &amp; DPDP Sec 7(f) inspector
      </CardTitle>

      {/* Hairline Control Bar: 3 Judge Clock-Advance Pills + Disclosure Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
        <div
          role="group"
          aria-label="Advance sandbox statutory clock"
          className="flex flex-wrap items-center gap-2"
        >
          {advanceSteps.map((step) => {
            const isBusy = pendingStep === step.id;
            const isDisabled = pendingStep !== null || liveModeDisabled;
            const toneCls = step.primary
              ? "border-transparent bg-sky text-on-sky hover:brightness-[0.97]"
              : step.reset
                ? "border-hairline bg-surface text-ink hover:bg-surface-subtle hover:text-ink-black"
                : "border-transparent bg-chip text-ink hover:bg-surface-subtle hover:text-ink-black";
            const StepIcon =
              step.id === "collector_18h"
                ? ShieldAlert
                : step.id === "cliff_25h"
                  ? AlertTriangle
                  : step.id === "reset_0h"
                    ? RotateCcw
                    : Clock;

            return (
              <button
                key={step.id}
                type="button"
                data-testid={step.testId}
                disabled={isDisabled}
                aria-busy={isBusy || undefined}
                onClick={() => void advanceClock(step)}
                className={`press inline-grid min-h-[44px] cursor-pointer place-items-center rounded-pill border px-4 text-[13px] leading-5 font-medium whitespace-nowrap select-none disabled:cursor-default disabled:opacity-50 sm:h-9 sm:min-h-0 ${toneCls}`}
              >
                <span
                  className={`col-start-1 row-start-1 inline-flex items-center gap-2 ${
                    isBusy ? "invisible" : ""
                  }`}
                  aria-hidden={isBusy ? "true" : undefined}
                >
                  <StepIcon
                    {...ICON}
                    className={step.primary ? "shrink-0" : "shrink-0 text-ink-icon"}
                  />
                  <span className="tabular">{step.label}</span>
                </span>
                <span
                  className={`col-start-1 row-start-1 inline-flex items-center gap-2 ${
                    isBusy ? "" : "invisible"
                  }`}
                  aria-hidden={isBusy ? undefined : "true"}
                >
                  <Loader2
                    {...ICON}
                    className={isBusy ? "spin shrink-0" : "shrink-0"}
                  />
                  <span className="tabular">{step.busyLabel}</span>
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          aria-expanded={inspectorOpen}
          aria-controls="sho-statutory-inspector-panel"
          onClick={() => setInspectorOpen((prev) => !prev)}
          className="press inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-pill px-3 text-xs font-medium text-ink-2 transition-colors duration-150 hover:bg-surface-subtle hover:text-ink-black sm:h-9 sm:min-h-0"
        >
          <span>{inspectorOpen ? "Hide statutory ledger" : "Show statutory ledger"}</span>
          <ChevronDown
            {...ICON}
            className={`text-ink-icon transition-transform duration-200 ${
              inspectorOpen ? "rotate-180" : ""
            }`}
          />
        </button>
      </div>

      {/* Live Advance Feedback or Error Line */}
      {errorMsg ? (
        <p role="alert" className="mt-3 text-xs font-medium text-p1">
          {errorMsg}
        </p>
      ) : lastAdvance ? (
        <p role="status" className="mt-3 font-mono tabular text-xs text-ink-2">
          Applied {lastAdvance.stepLabel} · simulated clock {formatIstTimestamp(lastAdvance.nowUtc, true)} (
          {formatOffsetHours(lastAdvance.offsetHours)})
          {lastAdvance.cases.length > 0
            ? ` · ${escalatedCountInAdvance} of ${lastAdvance.cases.length} dossier(s) at District Collector escalation`
            : " · draft a pending PM-RAHAT case to observe live transitions"}
        </p>
      ) : liveModeDisabled ? (
        <p className="mt-3 text-xs text-ink-muted">
          Clock fast-forward is disabled outside sandbox_local adapter mode
        </p>
      ) : null}

      {/* Smooth min-h-0 CSS Grid 0fr <-> 1fr Collapsible Clauses 6.3–7.9 & E-13 DPDP Ledger */}
      <div
        id="sho-statutory-inspector-panel"
        data-open={inspectorOpen ? "true" : "false"}
        aria-hidden={!inspectorOpen}
        inert={!inspectorOpen || undefined}
        className={`disclosure-collapse ${inspectorOpen ? "" : "pointer-events-none"}`}
      >
        <div className="min-h-0">
          <div className="mt-4 grid grid-cols-1 divide-y divide-border-subtle border-t border-border-subtle lg:grid-cols-12 lg:divide-x lg:divide-y-0">
            {/* Left 7 Cols: Gazette S.O. 2489(E) Clauses 6.3–7.9 State Transitions */}
            <div className="min-w-0 py-4 lg:col-span-7 lg:pr-6">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-xs font-medium text-ink">
                  <Scale {...ICON} className="shrink-0 text-ink-icon" />
                  <span>Clauses 6.3–7.9 state transitions</span>
                </span>
                {activeCase ? (
                  <span className="inline-flex items-center gap-1.5 font-mono tabular text-xs text-ink-2">
                    <span
                      aria-hidden="true"
                      className={`size-1.5 shrink-0 rounded-pill ${
                        isVerified
                          ? "bg-sealed"
                          : dcEscalated || deadlineLapsed
                            ? "bg-p1"
                            : "bg-p2"
                      }`}
                    />
                    <span>{shortHash(activeCase.case_id, 8, 4)}</span>
                    <span className="text-ink-muted">·</span>
                    <span
                      className={
                        isVerified
                          ? "font-medium text-sealed"
                          : dcEscalated || deadlineLapsed
                            ? "font-medium text-p1"
                            : "text-ink-2"
                      }
                    >
                      {sentenceStatus(activeCase.case_status)}
                    </span>
                    {elapsedHours !== null && !isVerified ? (
                      <span className="text-ink-muted">· T+{elapsedHours.toFixed(1)}h</span>
                    ) : null}
                  </span>
                ) : (
                  <span className="font-mono tabular text-xs text-ink-muted">
                    No active dossier selected
                  </span>
                )}
              </div>

              <ul
                className="divide-y divide-border-subtle border-y border-border-subtle text-xs"
                aria-label="Gazette S.O. 2489(E) statutory checkpoints"
              >
                {/* Step 1: Clause 6.3 Provisional Stabilization */}
                <li className="flex items-start justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="font-medium text-ink">
                      Clause 6.3 · T+0h provisional stabilization unlock
                    </p>
                    <p className="mt-1 text-ink-2">
                      ₹1,50,000 NHA TMS 2.0 7-day cap unlocked on 2+ orthogonal crash proofs
                    </p>
                  </div>
                  <span
                    className={`shrink-0 font-mono tabular font-medium ${
                      activeCase && clausesApplied.has("6.3") ? "text-sealed" : "text-ink-muted"
                    }`}
                  >
                    {activeCase && clausesApplied.has("6.3") ? "Clause 6.3 active" : "Standby"}
                  </span>
                </li>

                {/* Step 2: T+2h SHO & T+12h SDPO Escalation + 3h Inter-PS Rule */}
                <li className="flex items-start justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="font-medium text-ink">
                      Watchdog · T+2h SHO &amp; T+12h SDPO beat alerts
                    </p>
                    <p className="mt-1 text-ink-2">
                      {activeCase?.inter_ps_transfer
                        ? `3h inter-PS lock (${activeCase.inter_ps_transfer.from_ps_code} to ${activeCase.inter_ps_transfer.to_ps_code}) · shift alerts before cliff`
                        : "Automated beat reminders at T+2.0h (SHO) and T+12.0h (SDPO) while unverified"}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 font-mono tabular font-medium ${
                      sdpoEscalation
                        ? "text-p2"
                        : shoReminder
                          ? "text-ink"
                          : isVerified
                            ? "text-sealed"
                            : "text-ink-muted"
                    }`}
                  >
                    {sdpoEscalation
                      ? `T+12h SDPO (${formatIstTimestamp(sdpoEscalation.fired_at_utc)})`
                      : shoReminder
                        ? `T+2h SHO (${formatIstTimestamp(shoReminder.fired_at_utc)})`
                        : isVerified
                          ? "Cleared"
                          : "Pending T+2h"}
                  </span>
                </li>

                {/* Step 3: Clause 7.9 District Collector Escalation */}
                <li className="flex items-start justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="font-medium text-ink">
                      Clause 7.9 · T+{dcDueHours}h District Collector escalation
                    </p>
                    <p className="mt-1 text-ink-2">
                      Escalates to District Collector 6h before 24h lock (T+30h on 48h window) to stop 19.3% timeout loss
                    </p>
                  </div>
                  <span
                    className={`shrink-0 font-mono tabular font-medium ${
                      dcEscalated
                        ? "text-p1"
                        : isVerified
                          ? "text-sealed"
                          : "text-ink-muted"
                    }`}
                  >
                    {dcEscalated
                      ? dcEscalationEntry
                        ? `Escalated (${formatIstTimestamp(dcEscalationEntry.fired_at_utc)})`
                        : "Collector escalated"
                      : isVerified
                        ? "Not needed"
                        : `Due T+${dcDueHours}h`}
                  </span>
                </li>

                {/* Step 4: Clause 6.8 SHO eDAR Verification & 24h/48h Timeout Cliff */}
                <li className="flex items-start justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="font-medium text-ink">
                      Clause 6.8 · {windowHours}h eDAR sign-off &amp; timeout cliff guard
                    </p>
                    <p className="mt-1 text-ink-2">
                      {isVerified
                        ? `Verified on eDAR (${activeCase?.edar_victim_id ?? "recorded"}) · immune to statutory timeout`
                        : deadlineLapsed && dcEscalated
                          ? `Past ${windowHours}h deadline · Collector Clause 7.9 override keeps SHO sign-off open`
                          : remainingWindowMs !== null && activeCase
                            ? `${formatCountdown(remainingWindowMs)} remaining before NHA TMS 2.0 surgical package lock`
                            : "1-tap SHO sign-off seals T4 Merkle leaf and unlocks surgical packages"}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 font-mono tabular font-medium ${
                      isVerified
                        ? "text-sealed"
                        : deadlineLapsed
                          ? "text-p1"
                          : "text-ink-2"
                    }`}
                  >
                    {isVerified
                      ? "Clause 6.8 sealed"
                      : deadlineLapsed && dcEscalated
                        ? "DC override active"
                        : deadlineLapsed
                          ? "Window lapsed"
                          : `${windowHours}h window`}
                  </span>
                </li>
              </ul>
            </div>

            {/* Right 5 Cols: E-13 DPDPEmergencyLog Legal Basis & Auto-Purge Inspector */}
            <div className="min-w-0 py-4 lg:col-span-5 lg:pl-6">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-xs font-medium text-ink">
                  <Shield {...ICON} className="shrink-0 text-ink-icon" />
                  <span>E-13 DPDPEmergencyLog</span>
                </span>
                <span className="font-mono tabular text-xs text-ink-muted">
                  {dpdp?.log_id ? `Log ${shortHash(dpdp.log_id, 8, 4)}` : "DPDP Act 2023 Sec 8"}
                </span>
              </div>

              <dl className="divide-y divide-border-subtle border-y border-border-subtle text-xs">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-3">
                  <dt className="text-ink-2">Legal basis</dt>
                  <dd className="font-mono tabular font-semibold text-sealed">
                    {legalBasis}
                  </dd>
                  <dd className="w-full text-ink-muted">
                    Golden-Hour vital medical emergency exemption (Minutes 0–60, zero consent wall)
                  </dd>
                </div>

                <div className="flex items-baseline justify-between gap-3 py-3">
                  <dt className="text-ink-2">Invoked at (NIC NTP)</dt>
                  <dd className="font-mono tabular font-medium text-ink">
                    {invokedIso ? formatIstTimestamp(invokedIso, true) : "At T0 crash fusion"}
                  </dd>
                </div>

                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-3">
                  <dt className="text-ink-2">Auto-purge window</dt>
                  <dd className="font-mono tabular font-medium text-ink">
                    {formatPurgeCountdown(purgeIso, simNowMs)}
                  </dd>
                  <dd className="w-full font-mono tabular text-ink-muted">
                    {purgeIso
                      ? `Scheduled ${formatIstTimestamp(purgeIso, true)} · 30d transient transcript erasure`
                      : "T0 + 30 days transient triage audio/transcript erasure (DPDP Sec 8(7))"}
                  </dd>
                </div>

                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-3">
                  <dt className="text-ink-2">ABDM consent handoff</dt>
                  <dd className="font-mono tabular font-medium text-ink-2">
                    {dpdp?.abdm_consent_artefact_id
                      ? shortHash(dpdp.abdm_consent_artefact_id, 8, 4)
                      : "Post-stabilization Sec 6"}
                  </dd>
                  <dd className="w-full text-ink-muted">
                    In-RAM face/plate blur active · 0 B bystander PII stored in eDAR
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}
