"use client";
import { Check, Loader2, Play } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Card, PageHeading } from "@/components/ui/Card";
import { OfflineState } from "@/components/ui/States";
import type { LaneSummary } from "@/lib/replay";
import { DEMO_CLIPS, findClip } from "@/lib/seed";
import { ChaosToggle } from "./ChaosToggle";
import { ForensicKeyframesBar } from "./ForensicKeyframesBar";
import { LanePanel } from "./LanePanel";
import { RunHistory } from "./RunHistory";
import { GoldenHourScrubber, useGoldenHourClock } from "./Timeline";
import { type ChaosFaultState, DEFAULT_CHAOS_FAULTS, type ReplayLang, useReplay } from "./use-replay";

const ICON = { size: 16, strokeWidth: 1.5, "aria-hidden": true } as const;

const LANGUAGES: Array<{ code: ReplayLang; label: string }> = [
  { code: "or", label: "Odia" },
  { code: "ta", label: "Tamil" },
  { code: "hi", label: "Hindi" },
  { code: "en", label: "EN" },
];

const SHORT_CLIP_NAMES: Record<string, string> = {
  A: "Rear-end",
  B: "2W ejection",
  C: "Night glare",
  D: "Monsoon rollover",
  E: "Pothole",
  F: "Dense traffic",
};

/** Architectural reference baseline shown at T+00:00 before the first live gateway replay call. */
const PREVIEW_LEGACY: LaneSummary = {
  hospital: "Nearest corridor PHC / DHH (no CT or O-neg)",
  pitstop: null,
  time_to_definitive_min: 58.0,
  survival_prob: 0.42,
  pm_rahat_unlock_min: 1164.0,
  pm_rahat_status: "24h police timeout exposure",
  transfers: 1,
  timeline: [
    { t_min: 0, label: "Crash impact on NH-16 (T0)" },
    { t_min: 14, label: "108 ambulance arrives on scene" },
    { t_min: 27, label: "Dropped at nearest facility lacking CT / blood" },
    { t_min: 58, label: "Definitive trauma bay after secondary transfer" },
    { t_min: 1164, label: "Median police eDAR verification (19.4 h)" },
  ],
};

const PREVIEW_CHAKADOLA: LaneSummary = {
  hospital: "AIIMS Bhubaneswar / SCB Cuttack (Level-1 TPL)",
  pitstop: "Tangi CHC (when airway obstructed)",
  time_to_definitive_min: 24.0,
  survival_prob: 0.78,
  pm_rahat_unlock_min: 2.8,
  pm_rahat_status: "POLICE_VERIFIED_ACTIVE",
  transfers: 0,
  timeline: [
    { t_min: 0, label: "Crash impact + multi-sensor fusion (T0)" },
    { t_min: 1.5, label: "Vision MOI + deterministic Odia ATLS complete" },
    { t_min: 10, label: "8-min airway pit-stop or direct ALS corridor" },
    { t_min: 2.8, label: "PM-RAHAT ₹1,50,000 unlocked via 1-tap SHO eDAR" },
    { t_min: 24, label: "Pre-alerted CT + O-negative trauma bay arrival" },
  ],
};

export function SimulatorView() {
  const params = useSearchParams();
  const [clipId, setClipId] = useState(() => findClip(params.get("clip") ?? "")?.clip_id ?? "B");
  const [language, setLanguage] = useState<ReplayLang>("or");
  const [faults, setFaults] = useState<ChaosFaultState>(DEFAULT_CHAOS_FAULTS);
  const { run, runs, latest, steps, busy, error } = useReplay();
  const clip = findClip(clipId) ?? DEMO_CLIPS[0]!;
  const autoRan = useRef(false);

  useEffect(() => {
    const fromUrl = findClip(params.get("clip") ?? "");
    if (fromUrl && params.get("run") === "1" && !autoRan.current) {
      autoRan.current = true;
      setClipId(fromUrl.clip_id);
      void run(fromUrl, faults, language);
    }
  }, [params, run, faults, language]);

  const maxStepMin = useMemo(() => {
    const legMax = steps.legacy.filter((s) => s.t_min <= 90).reduce((m, s) => Math.max(m, s.t_min), 0);
    const chkMax = steps.chakadola.filter((s) => s.t_min <= 90).reduce((m, s) => Math.max(m, s.t_min), 0);
    return Math.max(60, legMax, chkMax);
  }, [steps.legacy, steps.chakadola]);

  const clockCtrl = useGoldenHourClock(latest ? `${latest.at}` : "idle", maxStepMin);

  const delta =
    latest &&
    latest.meta.isCrash &&
    latest.summary.chakadola.survival_prob !== null &&
    latest.summary.legacy.survival_prob !== null
      ? latest.summary.chakadola.survival_prob - latest.summary.legacy.survival_prob
      : null;

  const timeSavedMin =
    latest &&
    latest.meta.isCrash &&
    latest.summary.legacy.time_to_definitive_min !== null &&
    latest.summary.chakadola.time_to_definitive_min !== null
      ? latest.summary.legacy.time_to_definitive_min - latest.summary.chakadola.time_to_definitive_min
      : null;

  const handleSelectClip = (nextClipId: string) => {
    setClipId(nextClipId);
    if (faults.airwayPitstop && nextClipId !== "B") {
      setFaults((f) => ({ ...f, airwayPitstop: false }));
    }
  };

  const handleFaultFlip = (nextFaults: ChaosFaultState) => {
    const targetClip = nextFaults.airwayPitstop ? (findClip("B") ?? clip) : clip;
    if (nextFaults.airwayPitstop && clipId !== "B") {
      setClipId("B");
    }
    void run(targetClip, nextFaults, language);
  };

  const legacyLane = latest ? latest.summary.legacy : PREVIEW_LEGACY;
  const chakadolaLane = latest ? latest.summary.chakadola : PREVIEW_CHAKADOLA;
  const legacySteps = latest ? steps.legacy : PREVIEW_LEGACY.timeline;
  const chakadolaSteps = latest ? steps.chakadola : PREVIEW_CHAKADOLA.timeline;

  return (
    <div className="flex flex-col">
      <PageHeading
        title="Judge simulator"
        lede="Live NH-16 replay comparing Legacy Euclidean 108 against the Chakadola trauma solver"
      >
        <div
          role="radiogroup"
          aria-label="ATLS voice triage language"
          className="inline-flex items-center gap-0.5 rounded-pill bg-chip p-1"
        >
          {LANGUAGES.map((l) => {
            const activeLang = language === l.code;
            return (
              <button
                key={l.code}
                type="button"
                role="radio"
                aria-checked={activeLang}
                onClick={() => setLanguage(l.code)}
                className={`press h-8 cursor-pointer rounded-pill px-3 text-xs font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)] ${
                  activeLang ? "bg-surface text-ink shadow-xs" : "text-ink-2 hover:text-ink-black"
                }`}
              >
                {l.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => void run(clip, faults, language)}
          disabled={busy}
          aria-busy={busy}
          data-testid="run-live-replay"
          className="press inline-grid h-10 shrink-0 cursor-pointer items-center justify-items-center rounded-pill bg-sky px-5 text-sm font-medium text-on-sky transition-colors duration-150 hover:brightness-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)] disabled:cursor-default disabled:opacity-60"
        >
          <span className="col-start-1 row-start-1 invisible inline-flex items-center gap-2" aria-hidden="true">
            <Loader2 {...ICON} />
            Running replay…
          </span>
          <span className="col-start-1 row-start-1 invisible inline-flex items-center gap-2" aria-hidden="true">
            <Play {...ICON} />
            Run live replay
          </span>
          <span className="col-start-1 row-start-1 inline-flex items-center gap-2">
            {busy ? <Loader2 {...ICON} className="spin" /> : <Play {...ICON} />}
            {busy ? "Running replay…" : "Run live replay"}
          </span>
        </button>
      </PageHeading>

      {/* Single compact Control Bar (Scenario Row 1 + Chaos & Scrubber Row 2) keeping lanes above y < 370px */}
      <Card aria-label="Scenario, chaos fault injection, and timeline controls" className="mb-3 overflow-clip !px-4 !py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="radiogroup" aria-label="Curated NH-16 demo scenario clips" className="flex flex-wrap items-center gap-1.5">
            {DEMO_CLIPS.map((c) => {
              const selected = c.clip_id === (faults.airwayPitstop ? "B" : clipId);
              const shortLabel = SHORT_CLIP_NAMES[c.clip_id] ?? c.title;
              return (
                <button
                  key={c.clip_id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => handleSelectClip(c.clip_id)}
                  className={`press inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-pill px-3 text-xs font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)] ${
                    selected
                      ? "bg-action text-on-action"
                      : "bg-chip text-ink-2 hover:bg-surface-subtle hover:text-ink-black"
                  }`}
                >
                  {selected ? <Check {...ICON} /> : null}
                  <span className="font-mono font-semibold">{c.clip_id}</span>
                  <span>· {shortLabel}</span>
                </button>
              );
            })}
          </div>

          <span className="hidden font-mono text-xs text-ink-muted xl:inline">
            {clip.chainage_nh} · {clip.condition.replace(/_/g, " ").toLowerCase()}
            {!clip.is_crash ? " · hard-negative" : ""}
          </span>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-2.5">
          <ChaosToggle faults={faults} onChange={setFaults} onAfterFlip={handleFaultFlip} disabled={busy} />
          <GoldenHourScrubber controller={clockCtrl} />
        </div>
      </Card>

      {/* Collapsed-by-default (~40px) YOLO11n + DPDP Sec 7(f) keyframe strip */}
      <ForensicKeyframesBar clipId={faults.airwayPitstop ? "B" : clipId} />

      {error ? (
        <div className="mb-6">
          <OfflineState what="Simulator replay" detail={error} />
        </div>
      ) : null}

      {/* Above-the-fold 2-Column Split-Screen Comparison Stage */}
      <div data-testid="simulator-comparison-stage" className="grid gap-6 lg:grid-cols-2">
        <LanePanel
          tone="legacy"
          lane={legacyLane}
          steps={legacySteps}
          runKey={latest ? `${latest.at}` : "preview"}
          clock={clockCtrl.clock}
          isCrash={latest ? latest.meta.isCrash : true}
          isPreview={!latest}
          legacyTimeoutRate={latest ? latest.meta.legacyTimeoutRate : 0.193}
        />
        <LanePanel
          tone="chakadola"
          lane={chakadolaLane}
          steps={chakadolaSteps}
          runKey={latest ? `${latest.at}` : "preview"}
          clock={clockCtrl.clock}
          isCrash={latest ? latest.meta.isCrash : true}
          isPreview={!latest}
          survivalDelta={latest ? delta : 0.36}
          timeSavedMin={latest ? timeSavedMin : 34.0}
          solveMicros={latest ? latest.summary.solve_micros : null}
          bypassReasons={latest ? latest.meta.bypassReasons : []}
          pmRahatCapInr={latest ? latest.meta.pmRahatCapInr : 150000}
          mvafBucket={latest ? latest.meta.mvafBucket : null}
        />
      </div>

      {runs.length > 0 ? (
        <div className="mt-6">
          <RunHistory runs={runs} />
        </div>
      ) : null}

      <p className="mt-5 text-xs text-ink-muted">
        CoERS Rule 02 note: survival probabilities and timestamps are model outputs over seeded NH-16 corridor geometry,
        not prospective clinical outcomes.
      </p>
    </div>
  );
}
