"use client";
import { FilePlus2 } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { PMRahatPreAuthCase } from "@chakadola/shared-schemas";
import { Card, CardTitle, PageHeading } from "@/components/ui/Card";
import { Pill, PillLink } from "@/components/ui/Pill";
import { EmptyState, LoadingState, OfflineState } from "@/components/ui/States";
import { useLive } from "@/components/live/LiveProvider";
import { useApi } from "@/hooks/use-api";
import { useNow } from "@/hooks/use-now";
import { apiPost, asArray, describeError } from "@/lib/api";
import { rahatCountdown } from "@/lib/countdown";
import { formatCountdown, shortHash } from "@/lib/format";
import { CaseDetail } from "./CaseDetail";
import { StatutoryClockControl } from "./StatutoryClockControl";
import {
  deriveJurisdictionDefaults,
  describeMvafBucket,
  resolveCaseEffectiveNowMs,
} from "./sho-helpers";

type FilterMode = "all" | "pending" | "verified";
type DraftScenarioId = "insured" | "hit_and_run" | "uninsured";

const ICON = { size: 16, strokeWidth: 1.5, "aria-hidden": true } as const;

const DRAFT_SCENARIOS: Record<
  DraftScenarioId,
  {
    id: DraftScenarioId;
    shortLabel: string;
    lat: number;
    lon: number;
    chainage: string;
    vrn: string | null;
    cam: string;
  }
> = {
  insured: {
    id: "insured",
    shortLabel: "Insured",
    lat: 20.0481,
    lon: 85.4712,
    chainage: "NH-16 Km 364+200 LHS (Tangi)",
    vrn: "OD02BX4819",
    cam: "NH16-OMC-TANGI-CAM04",
  },
  hit_and_run: {
    id: "hit_and_run",
    shortLabel: "Hit-and-run",
    lat: 20.1864,
    lon: 85.6223,
    chainage: "NH-16 Km 388+450 RHS (Khordha Bypass)",
    vrn: null,
    cam: "NH16-OMC-KHD-CAM09",
  },
  uninsured: {
    id: "uninsured",
    shortLabel: "Uninsured",
    lat: 20.3695,
    lon: 85.8802,
    chainage: "NH-16 Km 432+100 LHS (Phulnakhara)",
    vrn: "OD33Q1234",
    cam: "NH16-OMC-PHL-CAM12",
  },
};

function randomHex64(): string {
  const buf = new Uint8Array(32);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(buf);
    return Array.from(buf, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  return `${Date.now().toString(16)}${"a5c3".repeat(16)}`.slice(0, 64);
}

export function ShoView() {
  const params = useSearchParams();
  const now = useNow();
  const reduceMotion = useReducedMotion();
  const { state } = useLive();
  const api = useApi<unknown>("/api/v1/pm-rahat/cases", 15000);
  const healthApi = useApi<{ clock_offset_hours?: number }>("/health", 20000);
  const [selected, setSelected] = useState<string | null>(params.get("case"));
  const urlCaseParam = params.get("case");

  useEffect(() => {
    if (urlCaseParam && urlCaseParam.trim().length > 0) {
      setSelected(urlCaseParam.trim());
    }
  }, [urlCaseParam]);
  const [filter, setFilter] = useState<FilterMode>("all");
  const [draftScenario, setDraftScenario] = useState<DraftScenarioId>("insured");
  const [window48h, setWindow48h] = useState(false);
  const [overrides, setOverrides] = useState<Record<string, PMRahatPreAuthCase>>({});
  const [draftBusy, setDraftBusy] = useState(false);
  const [draftErr, setDraftErr] = useState<string | null>(null);
  const draftBusyRef = useRef(false);
  const draftSeqRef = useRef(0);

  const clockOffsetHours =
    typeof healthApi.data?.clock_offset_hours === "number"
      ? healthApi.data.clock_offset_hours
      : 0;

  const caseEvents = state.events.filter((e) => e.type === "pmrahat.case_updated").length;

  useEffect(() => {
    if (caseEvents > 0) void api.reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caseEvents]);

  const allCases = useMemo(() => {
    const serverRows = asArray<PMRahatPreAuthCase>(api.data, "cases")
      .filter((c) => Boolean(c?.case_id))
      .map((c) => {
        const local = overrides[c.case_id];
        if (!local) return c;
        // Prefer fresh server clock/escalation telemetry unless local holds an optimistic approval
        return local.police_verified_at && !c.police_verified_at ? { ...c, ...local } : c;
      });
    const seen = new Set(serverRows.map((c) => c.case_id));
    const localOnly = Object.values(overrides).filter((c) => Boolean(c?.case_id) && !seen.has(c.case_id));
    return [...localOnly.reverse(), ...serverRows];
  }, [api.data, overrides]);

  const pendingCount = useMemo(
    () => allCases.filter((c) => !c.police_verified_at && c.case_status !== "POLICE_VERIFIED_ACTIVE").length,
    [allCases],
  );
  const verifiedCount = allCases.length - pendingCount;

  const filteredCases = useMemo(() => {
    if (filter === "pending") {
      return allCases.filter((c) => !c.police_verified_at && c.case_status !== "POLICE_VERIFIED_ACTIVE");
    }
    if (filter === "verified") {
      return allCases.filter((c) => Boolean(c.police_verified_at) || c.case_status === "POLICE_VERIFIED_ACTIVE");
    }
    return allCases;
  }, [allCases, filter]);

  const current =
    filteredCases.find((c) => c.case_id === selected) ??
    allCases.find((c) => c.case_id === selected) ??
    filteredCases[0] ??
    allCases[0] ??
    null;

  const draftPendingCase = async (scenarioOverride?: DraftScenarioId, force48h?: boolean) => {
    if (draftBusyRef.current) return;
    draftBusyRef.current = true;
    setDraftBusy(true);
    setDraftErr(null);
    try {
      const idx = draftSeqRef.current;
      draftSeqRef.current += 1;
      const chosenId = scenarioOverride ?? draftScenario;
      const use48h = force48h ?? window48h;
      const spot = DRAFT_SCENARIOS[chosenId];
      // Step >200m per draft so each click mints a fresh incident while RTSP + Mobile SOS fuse together
      const lat = Number((spot.lat + ((idx % 17) + 1) * 0.0026 + Math.random() * 0.0006).toFixed(6));
      const lon = Number((spot.lon + ((idx % 11) + 1) * 0.0019).toFixed(6));
      const nonce = `${Date.now().toString(36).slice(-6)}${idx}`;
      const simCaptureIso = new Date(Date.now() + clockOffsetHours * 3_600_000).toISOString();

      const rtsp = await apiPost<{ incident_id: string }>(
        "/api/v1/ingest/rtsp-moi",
        {
          camera_or_sensor_id: spot.cam,
          captured_at_utc: simCaptureIso,
          ntp_synced: true,
          lat,
          lon,
          chainage_nh: spot.chainage,
          delta_v_kmh: 54.6,
          peak_g: 18.4,
          rollover_flag: false,
          ejection_flag: true,
          fire_smoke_flag: false,
          entrapment_flag: false,
          offending_vrn_anpr: spot.vrn,
          faces_plates_redacted_in_ram: true,
          redacted_clip_gcs_uri: `gs://chakadola-worm-mumbai/live/inc_${nonce}_redacted.mp4`,
          sha256_digest: randomHex64(),
        },
        true,
      );
      const incidentId = rtsp.incident_id;

      await apiPost(
        "/api/v1/ingest/mobile-sos",
        {
          transport_channel: "HTTPS_PWA",
          lat,
          lon,
          peak_g: 17.9,
          pre_impact_speed_kmh: 64.0,
          acoustic_crash_prob: 0.92,
          tcn_crash_confidence: 0.96,
          cancel_window_15s_elapsed: true,
        },
        true,
      );

      await apiPost(`/api/v1/incidents/${encodeURIComponent(incidentId)}/triage/voice`, {
        current_fsm_node: "Q1_AIRWAY",
        language_code: "or",
        button_override: "YES",
      });
      await apiPost(`/api/v1/incidents/${encodeURIComponent(incidentId)}/triage/voice`, {
        current_fsm_node: "Q2_HEMORRHAGE",
        language_code: "or",
        button_override: "YES",
      });

      const routeRes = await apiPost<{ selected_optimal_hfr?: string }>(
        `/api/v1/incidents/${encodeURIComponent(incidentId)}/route`,
        {
          force_recompute: true,
        },
      );

      const candidateHfr =
        typeof routeRes?.selected_optimal_hfr === "string" && routeRes.selected_optimal_hfr
          ? routeRes.selected_optimal_hfr
          : "IN0410000009";

      let created: PMRahatPreAuthCase;
      try {
        created = await apiPost<PMRahatPreAuthCase>(
          "/api/v1/pm-rahat/preauth",
          {
            incident_id: incidentId,
            receiving_hfr_id: candidateHfr,
            tms_patient_reg_id: `TMS2-PMR-OD-${nonce}`,
            life_threatening_48h_window: use48h,
          },
          true,
        );
      } catch {
        created = await apiPost<PMRahatPreAuthCase>(
          "/api/v1/pm-rahat/preauth",
          {
            incident_id: incidentId,
            receiving_hfr_id: "IN0410000009",
            tms_patient_reg_id: `TMS2-PMR-OD-${nonce}`,
            life_threatening_48h_window: use48h,
          },
          true,
        );
      }

      setOverrides((prev) => ({ ...prev, [created.case_id]: created }));
      setFilter("pending");
      setSelected(created.case_id);
      await api.reload();
    } catch (err) {
      setDraftErr(describeError(err));
    } finally {
      draftBusyRef.current = false;
      setDraftBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        title="SHO eDAR desk"
        lede="Gazette S.O. 2489(E) · Clauses 6.3–7.9 statutory verification unlocking ₹1,50,000 NHA TMS 2.0 cashless trauma cover"
      >
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="MVAF statutory scenario preset" className="inline-flex items-center gap-1 rounded-pill bg-surface-subtle p-1">
            {(["insured", "hit_and_run", "uninsured"] as const).map((scId) => {
              const active = draftScenario === scId;
              return (
                <button
                  key={scId}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setDraftScenario(scId)}
                  className={`press min-h-[44px] cursor-pointer rounded-pill px-3 text-xs font-medium sm:h-7 sm:min-h-0 sm:px-2.5 ${
                    active ? "bg-action text-on-action" : "text-ink-2 hover:text-ink"
                  }`}
                >
                  {DRAFT_SCENARIOS[scId].shortLabel}
                </button>
              );
            })}
          </div>

          <div role="group" aria-label="Statutory verification window" className="inline-flex items-center gap-1 rounded-pill bg-surface-subtle p-1">
            {(
              [
                { value: false, label: "24h" },
                { value: true, label: "48h" },
              ] as const
            ).map((w) => {
              const active = window48h === w.value;
              return (
                <button
                  key={w.label}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setWindow48h(w.value)}
                  className={`press min-h-[44px] cursor-pointer rounded-pill px-3 font-mono tabular text-xs font-medium sm:h-7 sm:min-h-0 sm:px-2.5 ${
                    active ? "bg-action text-on-action" : "text-ink-2 hover:text-ink"
                  }`}
                >
                  {w.label}
                </button>
              );
            })}
          </div>

          <Pill
            tone="sky"
            size="sm"
            className="min-h-[44px] sm:min-h-0"
            icon={<FilePlus2 {...ICON} />}
            busy={draftBusy}
            busyLabel="Drafting dossier…"
            onClick={() => void draftPendingCase()}
          >
            Draft pending PM-RAHAT case
          </Pill>
        </div>
      </PageHeading>

      {draftErr ? (
        <p role="alert" className="rounded-2xl bg-tint-p1 px-4 py-3 text-xs font-medium text-p1">
          {draftErr}
        </p>
      ) : null}

      {api.status === "error" && !api.data && allCases.length === 0 ? (
        <OfflineState what="PM-RAHAT case queue" detail={api.error} />
      ) : null}

      {api.status === "loading" && !api.data && allCases.length === 0 ? (
        <LoadingState label="Loading PM-RAHAT statutory queue" />
      ) : null}

      {api.data && allCases.length === 0 ? (
        <Card className="p-6">
          <EmptyState title="No PM-RAHAT pre-authorisation dossiers in queue">
            Provisional <code className="font-mono text-xs">S.O. 2489(E)</code> dossiers assemble automatically once a
            multi-sensor crash reaches pre-authorisation
          </EmptyState>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4 text-xs text-ink-2">
            <span>Draft a live unverified multi-sensor dossier right here to test 1-tap SHO eDAR sign-off and the 24h/48h countdown ring</span>
            <div className="flex flex-wrap items-center gap-2">
              <PillLink href="/simulator" tone="chip" size="sm">
                Open simulator
              </PillLink>
              <Pill
                tone="sky"
                size="sm"
                icon={<FilePlus2 {...ICON} />}
                busy={draftBusy}
                busyLabel="Drafting dossier…"
                onClick={() => void draftPendingCase()}
              >
                Draft pending PM-RAHAT case
              </Pill>
            </div>
          </div>
        </Card>
      ) : null}

      {allCases.length > 0 ? (
        <div className="grid items-start gap-6 xl:grid-cols-12">
          {/* 4 Cols: Hairline-Divided Jurisdiction Queue */}
          <Card aria-labelledby="queue-title" className="min-w-0 p-6 xl:col-span-4">
            <CardTitle
              id="queue-title"
              aside={
                <span className="font-mono tabular text-xs text-ink-muted">
                  {pendingCount} pending · {verifiedCount} sealed
                </span>
              }
            >
              Jurisdiction queue
            </CardTitle>

            <div className="mb-4 flex flex-wrap gap-1.5" role="group" aria-label="Filter PM-RAHAT dossiers">
              {(
                [
                  { id: "all", label: `All (${allCases.length})` },
                  { id: "pending", label: `Pending (${pendingCount})` },
                  { id: "verified", label: `Verified (${verifiedCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={filter === tab.id}
                  onClick={() => setFilter(tab.id)}
                  className={`press min-h-[44px] cursor-pointer rounded-pill px-3.5 text-xs font-medium sm:h-8 sm:min-h-0 ${
                    filter === tab.id ? "bg-sky text-on-sky" : "bg-chip text-ink hover:bg-surface-subtle"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {pendingCount === 0 && filter !== "verified" ? (
              <div className="mb-3 flex flex-col gap-2.5 border-t border-border-subtle pt-3.5 text-xs text-ink-2">
                <span>
                  Zero unverified dossiers waiting in queue - draft a provisional S.O. 2489(E) case to exercise 1-tap
                  SHO sign-off
                </span>
                <div>
                  <Pill
                    tone="sky"
                    size="sm"
                    icon={<FilePlus2 {...ICON} />}
                    busy={draftBusy}
                    busyLabel="Drafting dossier…"
                    onClick={() => void draftPendingCase()}
                  >
                    Draft pending PM-RAHAT case
                  </Pill>
                </div>
              </div>
            ) : null}

            {filteredCases.length === 0 ? (
              <p className="border-t border-border-subtle py-4 text-xs text-ink-2">No dossiers match this filter</p>
            ) : (
              <ul className="max-h-60 divide-y divide-border-subtle overflow-y-auto overscroll-contain border-t border-border-subtle pr-0.5 xl:max-h-[580px]">
                {filteredCases.map((c) => {
                  const rawObj = c as unknown as Record<string, unknown>;
                  const isVerified = Boolean(c.police_verified_at) || c.case_status === "POLICE_VERIFIED_ACTIVE";
                  const startIso = rawObj.crash_detected_at_utc;
                  const effectiveNowMs = resolveCaseEffectiveNowMs(rawObj, now || Date.now(), clockOffsetHours);
                  const cd = rahatCountdown(
                    c.deadline_24h_48h_utc,
                    effectiveNowMs,
                    typeof startIso === "string" ? startIso : null,
                  );
                  const active = current?.case_id === c.case_id;
                  const ps = deriveJurisdictionDefaults(
                    c as PMRahatPreAuthCase & { elapsed_unverified_hours?: number },
                    null,
                    effectiveNowMs,
                  );
                  const mvaf = describeMvafBucket(c.mvaf_account_bucket, c.vahan_insurer_code);

                  return (
                    <li key={c.case_id}>
                      <button
                        type="button"
                        aria-current={active ? "true" : undefined}
                        onClick={() => {
                          setSelected(c.case_id);
                          if (typeof window !== "undefined" && window.innerWidth < 1280) {
                            document.getElementById("case-title")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
                          }
                        }}
                        className={`press relative flex w-full cursor-pointer flex-col gap-1.5 px-3.5 py-3.5 text-left ${
                          active
                            ? "bg-surface-subtle text-ink"
                            : "bg-transparent text-ink hover:bg-surface-subtle"
                        }`}
                      >
                        {active ? (
                          <span aria-hidden="true" className="absolute inset-y-2 left-0 w-0.5 rounded-pill bg-sky" />
                        ) : null}
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="font-mono tabular text-xs font-semibold text-ink">
                            {shortHash(c.case_id, 8, 4)}
                          </span>
                          <time
                            aria-live="off"
                            className={`font-mono tabular text-xs font-semibold ${
                              isVerified
                                ? "text-sealed"
                                : cd.tone === "critical" || cd.tone === "expired"
                                  ? "text-p1"
                                  : cd.tone === "warn"
                                    ? "text-p2"
                                    : "text-ink-2"
                            }`}
                          >
                            {isVerified ? "Verified" : formatCountdown(cd.remaining_ms)}
                          </time>
                        </div>
                        <div className="flex w-full items-center justify-between gap-2 text-xs text-ink-2">
                          <span className="truncate">{ps.stationLabel}</span>
                          <span className="shrink-0 font-mono text-ink-2">
                            {mvaf.label.split(" ")[0]}
                          </span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          {/* 8 Cols: Spacious PM-RAHAT Dossier */}
          {current ? (
            <motion.div
              key={current.case_id}
              initial={reduceMotion ? false : { opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: "spring", bounce: 0, duration: 0.35 }}
              className="min-w-0 xl:col-span-8"
            >
              <CaseDetail
                c={current}
                now={now}
                clockOffsetHours={clockOffsetHours}
                onApproved={(next) => {
                  setOverrides((prev) => ({ ...prev, [next.case_id]: next }));
                  void api.reload();
                }}
              />
            </motion.div>
          ) : null}
        </div>
      ) : null}

      {/* Gazette S.O. 2489(E) Sandbox Clock Fast-Forward & E-13 DPDP Sec 7(f) Inspector */}
      <StatutoryClockControl
        caseId={current?.case_id}
        activeCase={current}
        clockOffsetHours={clockOffsetHours}
        onUpdated={() => {
          void api.reload();
          void healthApi.reload();
        }}
      />
    </div>
  );
}
