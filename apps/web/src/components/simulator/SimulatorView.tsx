"use client";
import { Play, Zap } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Card, CardTitle, PageHeading } from "@/components/ui/Card";
import { Pill } from "@/components/ui/Pill";
import { EmptyState, OfflineState } from "@/components/ui/States";
import { formatLatency, formatPct } from "@/lib/format";
import { DEMO_CLIPS, findClip } from "@/lib/seed";
import { ChaosToggle } from "./ChaosToggle";
import { LanePanel } from "./LanePanel";
import { RunHistory } from "./RunHistory";
import { useReplay } from "./use-replay";

const ICON = { size: 16, strokeWidth: 1.75, "aria-hidden": true } as const;

export function SimulatorView() {
  const params = useSearchParams();
  const [clipId, setClipId] = useState(() => findClip(params.get("clip") ?? "")?.clip_id ?? "B");
  const [chaos, setChaos] = useState(false);
  const { run, runs, latest, steps, busy, error } = useReplay();
  const clip = findClip(clipId) ?? DEMO_CLIPS[0]!;
  const autoRan = useRef(false);

  useEffect(() => {
    const fromUrl = findClip(params.get("clip") ?? "");
    if (fromUrl && params.get("run") === "1" && !autoRan.current) {
      autoRan.current = true;
      setClipId(fromUrl.clip_id);
      void run(fromUrl, chaos);
    }
  }, [params, run, chaos]);

  const delta =
    latest && latest.summary.chakadola.survival_prob !== null && latest.summary.legacy.survival_prob !== null
      ? latest.summary.chakadola.survival_prob - latest.summary.legacy.survival_prob
      : null;

  return (
    <div className="flex flex-col gap-5">
      <PageHeading
        title="Judge simulator"
        lede="Replays a curated clip through the real gateway: legacy Euclidean dispatch against the Chakadola solver. Every number below comes from the response or the simulator.step stream."
      />
      <Card aria-labelledby="clip-title">
        <CardTitle id="clip-title">Scenario</CardTitle>
        <div role="radiogroup" aria-label="Demo clip" className="flex flex-wrap gap-2">
          {DEMO_CLIPS.map((c) => (
            <button
              key={c.clip_id}
              type="button"
              role="radio"
              aria-checked={c.clip_id === clipId}
              onClick={() => setClipId(c.clip_id)}
              className={`press h-11 rounded-pill border px-4 text-sm font-medium ${
                c.clip_id === clipId ? "border-indigo bg-surface text-indigo" : "border-hairline bg-surface text-ink-2"
              }`}
            >
              <span className="font-mono">{c.clip_id}</span> · {c.title}
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm text-ink-2">
          {clip.chainage_nh} · condition {clip.condition.replace(/_/g, " ").toLowerCase()} · {clip.is_crash ? "crash" : "non-crash control"} clip
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Pill tone="sky" onClick={() => void run(clip, chaos)} disabled={busy} icon={<Play {...ICON} />}>
            {busy ? "Running replay…" : "Run live comparison"}
          </Pill>
          <ChaosToggle chaos={chaos} onChange={setChaos} onAfterFlip={(down) => void run(clip, down)} disabled={busy} />
        </div>
      </Card>

      {error ? <OfflineState what="Simulator replay" detail={error} /> : null}

      {latest ? (
        <>
          <Card aria-labelledby="delta-title" className="flex flex-wrap items-center gap-x-8 gap-y-2">
            <h2 id="delta-title" className="font-display text-[32px] leading-tight tracking-[-0.02em]">
              {delta !== null ? `${delta >= 0 ? "+" : ""}${formatPct(delta)} modelled survival` : "Survival delta not reported"}
            </h2>
            <p className="text-sm text-ink-2">
              Solver latency <span className="font-mono tabular text-ink">{formatLatency(latest.summary.solve_micros)}</span> ·
              round trip <span className="font-mono tabular text-ink">{latest.roundTripMs.toFixed(0)} ms</span> · run{" "}
              <span className="font-mono">{latest.summary.replay_run_id}</span>
              {latest.chaos ? " · SCB CT down" : ""}
            </p>
          </Card>
          <div className="grid gap-4 lg:grid-cols-2">
            <LanePanel tone="legacy" lane={latest.summary.legacy} steps={steps.legacy} runKey={`${latest.at}`} />
            <LanePanel tone="chakadola" lane={latest.summary.chakadola} steps={steps.chakadola} runKey={`${latest.at}`} />
          </div>
          <RunHistory runs={runs} />
        </>
      ) : !error ? (
        <EmptyState title="Ready at T+00:00">
          Pick a clip and press <span className="font-medium">Run live comparison</span>. Use the chaos toggle to flip the SCB CT
          scanner down and measure the re-route.
          <Zap {...ICON} className="ml-1 inline text-p2" />
        </EmptyState>
      ) : null}
      <p className="text-xs text-ink-muted">
        Survival probabilities are model outputs on synthetic corridor data, not clinical outcomes.
      </p>
    </div>
  );
}
