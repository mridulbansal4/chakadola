"use client";
import { useCallback, useMemo, useState } from "react";
import { apiPost, describeError } from "@/lib/api";
import { mergeSteps, normalizeReplay, normalizeTimeline, type ReplaySummary, type TimelineStep } from "@/lib/replay";
import type { DemoClip } from "@/lib/seed";
import { useLive } from "@/components/live/LiveProvider";

export interface RunRecord {
  summary: ReplaySummary;
  clip: string;
  roundTripMs: number;
  chaos: boolean;
  at: number;
}

/** POST /api/v1/simulator/replay; merges simulator.step SSE events for the active run. */
export function useReplay() {
  const { state } = useLive();
  const [runs, setRuns] = useState<RunRecord[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(async (clip: DemoClip, chaos: boolean) => {
    setBusy(true);
    setError(null);
    const t0 = performance.now();
    try {
      const raw = await apiPost<unknown>("/api/v1/simulator/replay", {
        scenario_id: `CLIP_${clip.clip_id}_${clip.scenario.toUpperCase()}`,
        cadp_clip_id: clip.clip_id,
        monte_carlo_iterations: 500,
      });
      const rec: RunRecord = { summary: normalizeReplay(raw), clip: clip.clip_id, roundTripMs: performance.now() - t0, chaos, at: Date.now() };
      setRuns((r) => [rec, ...r].slice(0, 6));
      return rec;
    } catch (err) {
      setError(describeError(err));
      return null;
    } finally {
      setBusy(false);
    }
  }, []);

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
