"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLive } from "@/components/live/LiveProvider";
import { apiPost, describeError } from "@/lib/api";
import { mergeSteps, normalizeReplay, normalizeTimeline, type ReplaySummary, type TimelineStep } from "@/lib/replay";
import type { DemoClip } from "@/lib/seed";
import { primaryLevel1HfrForClip } from "./ChaosToggle";

export type ReplayLang = "or" | "ta" | "hi" | "en";

export interface ChaosFaultState {
  ctDown: boolean;
  cut4g: boolean;
  airwayPitstop: boolean;
}

export const DEFAULT_CHAOS_FAULTS: ChaosFaultState = {
  ctDown: false,
  cut4g: false,
  airwayPitstop: false,
};

export interface ExtraReplayMeta {
  isCrash: boolean;
  deltaVKmh: number | null;
  peakG: number | null;
  ejection: boolean;
  rollover: boolean;
  entrapment: boolean;
  fireSmoke: boolean;
  anprVrn: string | null;
  selectedOptimalHfr: string | null;
  veeraUnitId: string | null;
  veeraDispatched: boolean;
  veeraEtaMin: number | null;
  bypassReasons: string[];
  mvafBucket: string | null;
  pmRahatCapInr: number | null;
  pmRahatCaseStatus: string | null;
  pmRahatCaseId: string | null;
  legacyTimeoutRate: number | null;
  legacyMedianHours: number | null;
  triageTurnsCount: number;
  triggerSources: string[];
  visionSource: string | null;
  routingSource: string | null;
}

export interface RunRecord {
  summary: ReplaySummary;
  meta: ExtraReplayMeta;
  clip: string;
  clipTitle: string;
  language: ReplayLang;
  roundTripMs: number;
  chaos: boolean;
  faults: ChaosFaultState;
  at: number;
}

const SESSION_RUNS_KEY = "chakadola:sim-runs:v2";

export function sameChaosFaults(a: ChaosFaultState, b: ChaosFaultState): boolean {
  return a.ctDown === b.ctDown && a.cut4g === b.cut4g && a.airwayPitstop === b.airwayPitstop;
}

/**
 * Builds the API-17 replay payload without hijacking clip_id when chaos faults are active,
 * targeting the active clip's primary Level-1 HFR (`IN0410000009` on A/B/D, `IN0410000028` on C)
 * and passing structured `chaos: { ct_down, cut_4g, airway_pitstop }` to the orchestrator.
 */
export function buildReplayPayload(
  clip: Pick<DemoClip, "clip_id" | "scenario">,
  faults: ChaosFaultState,
  language: ReplayLang = "or",
): Record<string, unknown> {
  const ctTarget = primaryLevel1HfrForClip(clip.clip_id);
  const tags = [
    `CLIP_${clip.clip_id}_${clip.scenario.toUpperCase()}`,
    faults.ctDown ? `${ctTarget.hfrId}_CT_DOWN` : null,
    faults.cut4g ? "4G_CUT_2G_SMS" : null,
    faults.airwayPitstop ? "AIRWAY_PITSTOP_8MIN" : null,
  ]
    .filter(Boolean)
    .join("_");

  return {
    scenario_id: tags,
    cadp_clip_id: clip.clip_id,
    clip_id: clip.clip_id,
    monte_carlo_iterations: 500,
    language_code: language,
    chaos: {
      ct_down: faults.ctDown ? [ctTarget.hfrId] : [],
      cut_4g: faults.cut4g,
      airway_pitstop: faults.airwayPitstop,
    },
  };
}

function extractExtraMeta(raw: Record<string, unknown>): ExtraReplayMeta {
  const isCrash = raw.is_crash !== false;
  const vis = (raw.vision && typeof raw.vision === "object" ? raw.vision : {}) as Record<string, unknown>;
  const dec = (raw.routing_decision && typeof raw.routing_decision === "object" ? raw.routing_decision : {}) as Record<
    string,
    unknown
  >;
  const verif = (raw.verification && typeof raw.verification === "object" ? raw.verification : {}) as Record<
    string,
    unknown
  >;
  const pm = (raw.pm_rahat && typeof raw.pm_rahat === "object" ? raw.pm_rahat : {}) as Record<string, unknown>;
  const pmLegacy = (pm.legacy && typeof pm.legacy === "object" ? pm.legacy : {}) as Record<string, unknown>;
  const pmChak = (pm.chakadola && typeof pm.chakadola === "object" ? pm.chakadola : {}) as Record<string, unknown>;
  const pmCase = (pmChak.case && typeof pmChak.case === "object" ? pmChak.case : {}) as Record<string, unknown>;
  const triage = (raw.triage && typeof raw.triage === "object" ? raw.triage : {}) as Record<string, unknown>;
  const sources = (raw.sources && typeof raw.sources === "object" ? raw.sources : {}) as Record<string, unknown>;
  const turns = Array.isArray(triage.turns) ? triage.turns : [];
  const bypassRaw = Array.isArray(dec.bypass_reasons) ? dec.bypass_reasons : [];

  let triggerSources: string[] = [];
  if (Array.isArray(verif.trigger_sources)) {
    triggerSources = verif.trigger_sources.filter((x): x is string => typeof x === "string");
  } else if (Array.isArray(raw.steps)) {
    for (const s of raw.steps) {
      if (s && typeof s === "object" && (s as Record<string, unknown>).step === "INCIDENT_FUSED") {
        const det = ((s as Record<string, unknown>).detail ?? {}) as Record<string, unknown>;
        if (Array.isArray(det.trigger_sources)) {
          triggerSources = det.trigger_sources.filter((x): x is string => typeof x === "string");
        }
      }
    }
  }

  const veeraUnitId =
    typeof dec.veera_unit_id === "string" && dec.veera_unit_id.length > 0 ? dec.veera_unit_id : null;
  const selectedOptimalHfr =
    typeof dec.selected_optimal_hfr === "string" && dec.selected_optimal_hfr.length > 0
      ? dec.selected_optimal_hfr
      : null;

  return {
    isCrash,
    deltaVKmh: typeof vis.delta_v_kmh === "number" ? vis.delta_v_kmh : null,
    peakG: typeof vis.peak_g === "number" ? vis.peak_g : null,
    ejection: Boolean(vis.rider_ejection_flag ?? vis.ejection_flag),
    rollover: Boolean(vis.rollover_flag),
    entrapment: Boolean(vis.entrapment_flag),
    fireSmoke: Boolean(vis.fire_smoke_flag),
    anprVrn: typeof vis.offending_vrn_anpr === "string" && vis.offending_vrn_anpr ? vis.offending_vrn_anpr : null,
    selectedOptimalHfr,
    veeraUnitId,
    veeraDispatched: Boolean(dec.veera_dispatched || veeraUnitId),
    veeraEtaMin: typeof dec.veera_eta_to_scene_min === "number" ? dec.veera_eta_to_scene_min : null,
    bypassReasons: bypassRaw.filter((x): x is string => typeof x === "string" && x.length > 0),
    mvafBucket: typeof pmCase.mvaf_account_bucket === "string" ? pmCase.mvaf_account_bucket : null,
    pmRahatCapInr: typeof pmCase.cap_inr === "number" ? pmCase.cap_inr : null,
    pmRahatCaseStatus: typeof pmCase.case_status === "string" ? pmCase.case_status : null,
    pmRahatCaseId: typeof pmCase.case_id === "string" ? pmCase.case_id : null,
    legacyTimeoutRate: typeof pmLegacy.national_timeout_rate === "number" ? pmLegacy.national_timeout_rate : null,
    legacyMedianHours:
      typeof pmLegacy.median_police_verification_hours === "number"
        ? pmLegacy.median_police_verification_hours
        : null,
    triageTurnsCount: turns.length,
    triggerSources,
    visionSource: typeof sources.vision === "string" ? sources.vision : null,
    routingSource: typeof sources.routing === "string" ? sources.routing : null,
  };
}

/** Filters raw SSE debug steps so completed lane timelines only gain non-duplicate chaos/VEERA fault markers. */
function filterDistinctChaosSteps(baseTimeline: TimelineStep[], rawCandidates: unknown[]): TimelineStep[] {
  if (baseTimeline.length === 0) return normalizeTimeline(rawCandidates);

  const hasSms = baseTimeline.some((s) => /2g|chk1|sms/i.test(s.label));
  const hasPitstop = baseTimeline.some((s) => /pit-?stop|airway/i.test(s.label));
  const hasCtDown = baseTimeline.some((s) => /ct offline|ct scanner|ct down/i.test(s.label));
  const hasVeera = baseTimeline.some((s) => /veera/i.test(s.label));

  const kept: unknown[] = [];
  for (const item of rawCandidates) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const stepCode = String(o.step ?? o.label ?? "").toUpperCase();
    if (!stepCode.startsWith("CHAOS_") && !stepCode.includes("VEERA")) continue;
    if (/2G|SMS|4G/.test(stepCode) && hasSms) continue;
    if (/AIRWAY|PITSTOP/.test(stepCode) && hasPitstop) continue;
    if (/CT_DOWN/.test(stepCode) && hasCtDown) continue;
    if (/VEERA/.test(stepCode) && hasVeera) continue;
    kept.push(item);
  }
  return normalizeTimeline(kept);
}

/** POST /api/v1/simulator/replay with ref-locked double-submit guard and sessionStorage persistence across navigations. */
export function useReplay() {
  const { state } = useLive();
  const [runs, setRuns] = useState<RunRecord[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const saved = window.sessionStorage.getItem(SESSION_RUNS_KEY);
      if (!saved) return;
      const parsed = JSON.parse(saved) as unknown;
      if (Array.isArray(parsed) && parsed.length > 0) {
        setRuns((prev) => (prev.length > 0 ? prev : (parsed as RunRecord[]).slice(0, 8)));
      }
    } catch {
      // ignore malformed sessionStorage
    }
  }, []);

  const persistRuns = useCallback((nextRuns: RunRecord[]) => {
    setRuns(nextRuns);
    if (typeof window !== "undefined") {
      try {
        window.sessionStorage.setItem(SESSION_RUNS_KEY, JSON.stringify(nextRuns));
      } catch {
        // ignore quota errors
      }
    }
  }, []);

  const run = useCallback(
    async (clip: DemoClip, faults: ChaosFaultState, language: ReplayLang = "or") => {
      if (inFlightRef.current) return null;
      inFlightRef.current = true;
      setBusy(true);
      setError(null);
      const t0 = performance.now();
      try {
        const payload = buildReplayPayload(clip, faults, language);
        const raw = await apiPost<unknown>("/api/v1/simulator/replay", payload, false, 45_000);
        const summary = normalizeReplay(raw);
        const meta = extractExtraMeta(summary.raw);

        const rawSteps = Array.isArray(summary.raw.steps) ? summary.raw.steps : [];
        const chaosSteps = filterDistinctChaosSteps(summary.chakadola.timeline, rawSteps);
        if (chaosSteps.length > 0) {
          summary.chakadola.timeline = mergeSteps(summary.chakadola.timeline, chaosSteps);
        }

        if (faults.cut4g && meta.isCrash) {
          const hasSmsStep = summary.chakadola.timeline.some((s) => /2g|chk1|sms/i.test(s.label));
          if (!hasSmsStep) {
            summary.chakadola.timeline = mergeSteps(summary.chakadola.timeline, [
              { t_min: 0.2, label: "Chaos fault: 4G cut → CHK1 2G SMS fallback (R-07)" },
            ]);
          }
        }

        const rec: RunRecord = {
          summary,
          meta,
          clip: clip.clip_id,
          clipTitle: clip.title,
          language,
          roundTripMs: performance.now() - t0,
          chaos: faults.ctDown || faults.cut4g || faults.airwayPitstop,
          faults: { ...faults },
          at: Date.now(),
        };
        setRuns((prev) => {
          const deduped = prev.filter(
            (r) => !(r.clip === rec.clip && r.language === rec.language && sameChaosFaults(r.faults, rec.faults)),
          );
          const next = [rec, ...deduped].slice(0, 8);
          if (typeof window !== "undefined") {
            try {
              window.sessionStorage.setItem(SESSION_RUNS_KEY, JSON.stringify(next));
            } catch {
              // ignore quota errors
            }
          }
          return next;
        });
        return rec;
      } catch (err) {
        setError(describeError(err));
        return null;
      } finally {
        inFlightRef.current = false;
        setBusy(false);
      }
    },
    [],
  );

  const stepsFor = useCallback(
    (target: RunRecord | null): { legacy: TimelineStep[]; chakadola: TimelineStep[] } => {
      if (!target) return { legacy: [], chakadola: [] };
      const runId = target.summary.replay_run_id;
      const legacyRaw: unknown[] = [];
      const chakRaw: unknown[] = [];
      for (const ev of state.simSteps) {
        const p = ev.payload as Record<string, unknown>;
        if (p.replay_run_id !== runId) continue;
        const lane = String(p.lane ?? p.side ?? "").toLowerCase().startsWith("legacy") ? "legacy" : "chakadola";
        if (lane === "legacy") legacyRaw.push(p);
        else chakRaw.push(p);
      }
      return {
        legacy:
          target.summary.legacy.timeline.length > 0
            ? target.summary.legacy.timeline
            : normalizeTimeline(legacyRaw),
        chakadola: mergeSteps(
          target.summary.chakadola.timeline,
          filterDistinctChaosSteps(target.summary.chakadola.timeline, chakRaw),
        ),
      };
    },
    [state.simSteps],
  );

  const latest = runs[0] ?? null;
  const steps = stepsFor(latest);

  return { run, runs, persistRuns, latest, steps, stepsFor, busy, error };
}
