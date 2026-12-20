"use client";
import { useCallback, useMemo, useRef, useState } from "react";
import { useLive } from "@/components/live/LiveProvider";
import { apiPost, describeError } from "@/lib/api";
import { mergeSteps, normalizeReplay, normalizeTimeline, type ReplaySummary, type TimelineStep } from "@/lib/replay";
import type { DemoClip } from "@/lib/seed";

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
  anprVrn: string | null;
  bypassReasons: string[];
  mvafBucket: string | null;
  pmRahatCapInr: number | null;
  pmRahatCaseStatus: string | null;
  legacyTimeoutRate: number | null;
  legacyMedianHours: number | null;
  triageTurnsCount: number;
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

const SCB_HFR = "IN0410000001";

function extractExtraMeta(raw: Record<string, unknown>): ExtraReplayMeta {
  const isCrash = raw.is_crash !== false;
  const vis = (raw.vision && typeof raw.vision === "object" ? raw.vision : {}) as Record<string, unknown>;
  const dec = (raw.routing_decision && typeof raw.routing_decision === "object" ? raw.routing_decision : {}) as Record<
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

  return {
    isCrash,
    deltaVKmh: typeof vis.delta_v_kmh === "number" ? vis.delta_v_kmh : null,
    peakG: typeof vis.peak_g === "number" ? vis.peak_g : null,
    ejection: Boolean(vis.rider_ejection_flag),
    rollover: Boolean(vis.rollover_flag),
    entrapment: Boolean(vis.entrapment_flag),
    anprVrn: typeof vis.offending_vrn_anpr === "string" && vis.offending_vrn_anpr ? vis.offending_vrn_anpr : null,
    bypassReasons: bypassRaw.filter((x): x is string => typeof x === "string" && x.length > 0),
    mvafBucket: typeof pmCase.mvaf_account_bucket === "string" ? pmCase.mvaf_account_bucket : null,
    pmRahatCapInr: typeof pmCase.cap_inr === "number" ? pmCase.cap_inr : null,
    pmRahatCaseStatus: typeof pmCase.case_status === "string" ? pmCase.case_status : null,
    legacyTimeoutRate: typeof pmLegacy.national_timeout_rate === "number" ? pmLegacy.national_timeout_rate : null,
    legacyMedianHours:
      typeof pmLegacy.median_police_verification_hours === "number"
        ? pmLegacy.median_police_verification_hours
        : null,
    triageTurnsCount: turns.length,
    visionSource: typeof sources.vision === "string" ? sources.vision : null,
    routingSource: typeof sources.routing === "string" ? sources.routing : null,
  };
}

/** POST /api/v1/simulator/replay with ref-locked double-submit guard; merges simulator.step SSE events. */
export function useReplay() {
  const { state } = useLive();
  const [runs, setRuns] = useState<RunRecord[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  const run = useCallback(
    async (clip: DemoClip, faults: ChaosFaultState, language: ReplayLang = "or") => {
      if (inFlightRef.current) return null;
      inFlightRef.current = true;
      setBusy(true);
      setError(null);
      const t0 = performance.now();
      try {
        const effectiveClipId = faults.airwayPitstop ? "B" : clip.clip_id;
        const tags = [
          `CLIP_${effectiveClipId}_${clip.scenario.toUpperCase()}`,
          faults.ctDown ? "SCB_CT_DOWN" : null,
          faults.cut4g ? "4G_CUT_2G_SMS" : null,
          faults.airwayPitstop ? "AIRWAY_PITSTOP_8MIN" : null,
        ]
          .filter(Boolean)
          .join("_");

        const payload: Record<string, unknown> = {
          scenario_id: tags,
          cadp_clip_id: effectiveClipId,
          clip_id: effectiveClipId,
          monte_carlo_iterations: 500,
          language_code: language,
        };
        if (faults.ctDown) {
          payload.chaos = { ct_down: [SCB_HFR] };
        }

        const raw = await apiPost<unknown>("/api/v1/simulator/replay", payload, false, 25_000);
        const summary = normalizeReplay(raw);
        const meta = extractExtraMeta(summary.raw);
        const rec: RunRecord = {
          summary,
          meta,
          clip: effectiveClipId,
          clipTitle: faults.airwayPitstop && clip.clip_id !== "B" ? "Two-wheeler impact with rider ejection" : clip.title,
          language,
          roundTripMs: performance.now() - t0,
          chaos: faults.ctDown || faults.cut4g || faults.airwayPitstop,
          faults: { ...faults },
          at: Date.now(),
        };
        setRuns((r) => [rec, ...r].slice(0, 8));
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

  const latest = runs[0] ?? null;
  const steps = useMemo(() => {
    const out: { legacy: TimelineStep[]; chakadola: TimelineStep[] } = { legacy: [], chakadola: [] };
    if (!latest) return out;
    const runId = latest.summary.replay_run_id;
    for (const ev of state.simSteps) {
      const p = ev.payload as Record<string, unknown>;
      if (p.replay_run_id !== runId && (!latest.summary.incident_id || ev.incident_id !== latest.summary.incident_id)) continue;
      const lane = String(p.lane ?? p.side ?? "").toLowerCase().startsWith("legacy") ? "legacy" : "chakadola";
      out[lane].push(...normalizeTimeline([p]));
    }
    return {
      legacy: mergeSteps(latest.summary.legacy.timeline, out.legacy),
      chakadola: mergeSteps(latest.summary.chakadola.timeline, out.chakadola),
    };
  }, [latest, state.simSteps]);

  return { run, runs, latest, steps, busy, error };
}
