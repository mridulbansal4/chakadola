"use client";
import { Check, Loader2, Play } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { KeyboardEvent } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Card, PageHeading } from "@/components/ui/Card";
import { OfflineState } from "@/components/ui/States";
import { shortHash } from "@/lib/format";
import type { LaneSummary } from "@/lib/replay";
import { DEMO_CLIPS, findClip } from "@/lib/seed";
import { ChaosToggle, primaryLevel1HfrForClip } from "./ChaosToggle";
import { ForensicKeyframesBar } from "./ForensicKeyframesBar";
import { LanePanel } from "./LanePanel";
import { RunHistory } from "./RunHistory";
import { GoldenHourScrubber, useGoldenHourClock } from "./Timeline";
import {
  type ChaosFaultState,
  DEFAULT_CHAOS_FAULTS,
  type ReplayLang,
  sameChaosFaults,
  useReplay,
} from "./use-replay";

const ICON = { size: 16, strokeWidth: 1.5, "aria-hidden": true } as const;

const LANGUAGES: Array<{ code: ReplayLang; label: string }> = [
  { code: "or", label: "Odia" },
  { code: "ta", label: "Tamil" },
  { code: "hi", label: "Hindi" },
  { code: "en", label: "English" },
];

const SHORT_CLIP_NAMES: Record<string, string> = {
  A: "Rear-end",
  B: "2W ejection",
  C: "Night glare",
  D: "Monsoon rollover",
  E: "Pothole",
  F: "Dense traffic",
};

export interface ClipPreviewBaseline {
  isCrash: boolean;
  legacy: LaneSummary;
  chakadola: LaneSummary;
}

/**
 * Per-clip seeded NH-16 corridor reference baselines synced to live vision-moi + M-08 nominal outputs
 * with strictly ascending t_min steps so preview -> live replay never exhibits a metric cliff or backwards clock.
 */
export const PREVIEW_BY_CLIP: Record<string, ClipPreviewBaseline> = {
  A: {
    isCrash: true,
    legacy: {
      hospital: "District Headquarters Hospital, Khordha (CT offline)",
      pitstop: null,
      time_to_definitive_min: 98.6,
      survival_prob: 0.726,
      pm_rahat_unlock_min: 1164.0,
      pm_rahat_status: "24h police timeout exposure",
      transfers: 1,
      timeline: [
        { t_min: 0, label: "Crash impact on NH-16 Khordha (T0)" },
        { t_min: 11.0, label: "108 ambulance arrives on scene" },
        { t_min: 26.0, label: "Arrive nearest: Khordha DHH (CT offline → transfer)" },
        { t_min: 98.6, label: "Definitive trauma bay after secondary transfer" },
        { t_min: 1164.0, label: "Median police eDAR verification (19.4 h)" },
      ],
    },
    chakadola: {
      hospital: "AIIMS Bhubaneswar (Level-1 TPL)",
      pitstop: null,
      time_to_definitive_min: 59.2,
      survival_prob: 0.866,
      pm_rahat_unlock_min: 2.8,
      pm_rahat_status: "POLICE_VERIFIED_ACTIVE",
      transfers: 0,
      timeline: [
        { t_min: 0, label: "Crash impact + multi-sensor fusion (T0)" },
        { t_min: 1.5, label: "Vision MOI + deterministic ATLS triage complete" },
        { t_min: 2.8, label: "PM-RAHAT ₹1,50,000 unlocked via 1-tap SHO eDAR" },
        { t_min: 11.0, label: "ALS ambulance arrives on scene" },
        { t_min: 59.2, label: "Pre-alerted CT + O-negative trauma bay: AIIMS Bhubaneswar" },
      ],
    },
  },
  B: {
    isCrash: true,
    legacy: {
      hospital: "Community Health Centre, Tangi (no CT or O-neg)",
      pitstop: null,
      time_to_definitive_min: 150.5,
      survival_prob: 0.03,
      pm_rahat_unlock_min: 1164.0,
      pm_rahat_status: "24h police timeout exposure",
      transfers: 1,
      timeline: [
        { t_min: 0, label: "Crash impact on NH-16 Tangi Km 364+200 (T0)" },
        { t_min: 14.0, label: "108 ambulance arrives on scene" },
        { t_min: 27.0, label: "Dropped at Tangi CHC lacking CT / O-negative blood" },
        { t_min: 150.5, label: "Definitive trauma bay after secondary transfer" },
        { t_min: 1164.0, label: "Median police eDAR verification (19.4 h)" },
      ],
    },
    chakadola: {
      hospital: "AIIMS Bhubaneswar (Level-1 TPL)",
      pitstop: "Tangi CHC",
      time_to_definitive_min: 120.5,
      survival_prob: 0.07,
      pm_rahat_unlock_min: 2.8,
      pm_rahat_status: "POLICE_VERIFIED_ACTIVE",
      transfers: 0,
      timeline: [
        { t_min: 0, label: "Crash impact + multi-sensor fusion (T0)" },
        { t_min: 1.5, label: "Vision MOI + deterministic Odia ATLS complete" },
        { t_min: 2.8, label: "PM-RAHAT ₹1,50,000 unlocked via 1-tap SHO eDAR" },
        { t_min: 27.0, label: "8-min airway pit-stop: Community Health Centre, Tangi" },
        { t_min: 120.5, label: "Pre-alerted CT + O-negative trauma bay: AIIMS Bhubaneswar" },
      ],
    },
  },
  C: {
    isCrash: true,
    legacy: {
      hospital: "Community Health Centre, Phulnakhara (CHC tier)",
      pitstop: null,
      time_to_definitive_min: 67.3,
      survival_prob: 0.762,
      pm_rahat_unlock_min: 1164.0,
      pm_rahat_status: "24h police timeout exposure",
      transfers: 1,
      timeline: [
        { t_min: 0, label: "Night-glare crash on NH-16 Phulnakhara (T0)" },
        { t_min: 8.5, label: "108 ambulance arrives on scene" },
        { t_min: 16.5, label: "Dropped at Phulnakhara CHC → secondary transfer" },
        { t_min: 67.3, label: "Definitive trauma care after secondary transfer" },
        { t_min: 1164.0, label: "Median police eDAR verification (19.4 h)" },
      ],
    },
    chakadola: {
      hospital: "KIMS Trauma Centre, Bhubaneswar (Level-1 TPL)",
      pitstop: null,
      time_to_definitive_min: 26.3,
      survival_prob: 0.887,
      pm_rahat_unlock_min: 2.8,
      pm_rahat_status: "POLICE_VERIFIED_ACTIVE",
      transfers: 0,
      timeline: [
        { t_min: 0, label: "Crash impact + AIS-140 / vision fusion (T0)" },
        { t_min: 1.5, label: "Vision MOI + deterministic ATLS triage complete" },
        { t_min: 2.8, label: "PM-RAHAT ₹1,50,000 unlocked via 1-tap SHO eDAR" },
        { t_min: 8.5, label: "ALS ambulance arrives on scene" },
        { t_min: 26.3, label: "Pre-alerted CT + neurosurgeon bay: KIMS Bhubaneswar" },
      ],
    },
  },
  D: {
    isCrash: true,
    legacy: {
      hospital: "AMRI Hospitals, Bhubaneswar (Level-2 → transfer)",
      pitstop: null,
      time_to_definitive_min: 54.7,
      survival_prob: 0.187,
      pm_rahat_unlock_min: 1164.0,
      pm_rahat_status: "24h police timeout exposure",
      transfers: 1,
      timeline: [
        { t_min: 0, label: "Monsoon rollover impact (T0)" },
        { t_min: 8.0, label: "108 ambulance arrives on scene" },
        { t_min: 21.8, label: "Arrive nearest Level-2 facility → secondary transfer" },
        { t_min: 54.7, label: "Definitive Level-1 trauma bay after secondary transfer" },
        { t_min: 1164.0, label: "Median police eDAR verification (19.4 h)" },
      ],
    },
    chakadola: {
      hospital: "AIIMS Bhubaneswar (Level-1 TPL + VEERA)",
      pitstop: null,
      time_to_definitive_min: 36.4,
      survival_prob: 0.482,
      pm_rahat_unlock_min: 2.8,
      pm_rahat_status: "POLICE_VERIFIED_ACTIVE",
      transfers: 0,
      timeline: [
        { t_min: 0, label: "Crash impact + multi-sensor fusion (T0)" },
        { t_min: 1.5, label: "Vision MOI + entrapment detected → VEERA co-dispatched" },
        { t_min: 2.8, label: "PM-RAHAT ₹1,50,000 unlocked via 1-tap SHO eDAR" },
        { t_min: 8.0, label: "ALS + CoERS VEERA extrication unit on scene" },
        { t_min: 36.4, label: "Pre-alerted Level-1 trauma bay arrival: AIIMS Bhubaneswar" },
      ],
    },
  },
  E: {
    isCrash: false,
    legacy: {
      hospital: null,
      pitstop: null,
      time_to_definitive_min: null,
      survival_prob: null,
      pm_rahat_unlock_min: null,
      pm_rahat_status: null,
      transfers: 0,
      timeline: [{ t_min: 0, label: "Hard-negative pothole control (no dispatch)" }],
    },
    chakadola: {
      hospital: null,
      pitstop: null,
      time_to_definitive_min: null,
      survival_prob: null,
      pm_rahat_unlock_min: null,
      pm_rahat_status: null,
      transfers: 0,
      timeline: [{ t_min: 0, label: "Hard-negative pothole rejected by vision & 1D-TCN gate" }],
    },
  },
  F: {
    isCrash: false,
    legacy: {
      hospital: null,
      pitstop: null,
      time_to_definitive_min: null,
      survival_prob: null,
      pm_rahat_unlock_min: null,
      pm_rahat_status: null,
      transfers: 0,
      timeline: [{ t_min: 0, label: "Hard-negative dense traffic control (no dispatch)" }],
    },
    chakadola: {
      hospital: null,
      pitstop: null,
      time_to_definitive_min: null,
      survival_prob: null,
      pm_rahat_unlock_min: null,
      pm_rahat_status: null,
      transfers: 0,
      timeline: [{ t_min: 0, label: "Hard-negative dense traffic rejected (0 false dispatches)" }],
    },
  },
};

export function SimulatorView() {
  const params = useSearchParams();
  const [clipId, setClipId] = useState(() => findClip(params.get("clip") ?? "")?.clip_id ?? "B");
  const [language, setLanguage] = useState<ReplayLang>("or");
  const [faults, setFaults] = useState<ChaosFaultState>(DEFAULT_CHAOS_FAULTS);
  const { run, runs, stepsFor, busy, error } = useReplay();
  const clip = findClip(clipId) ?? DEMO_CLIPS[0]!;
  const lastAutoRunKey = useRef<string | null>(null);
  const langBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const clipBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    const fromUrl = findClip(params.get("clip") ?? "");
    const runFlag = params.get("run");
    if (fromUrl) {
      setClipId(fromUrl.clip_id);
      const runKey = `${fromUrl.clip_id}:${runFlag ?? ""}`;
      if (runFlag === "1" && lastAutoRunKey.current !== runKey) {
        lastAutoRunKey.current = runKey;
        void run(fromUrl, faults, language);
      }
    }
  }, [params, run, faults, language]);

  const activeRun = useMemo(
    () =>
      runs.find(
        (r) => r.clip === clipId && r.language === language && sameChaosFaults(r.faults, faults),
      ) ?? null,
    [runs, clipId, language, faults],
  );
  const activeSteps = useMemo(() => stepsFor(activeRun), [activeRun, stepsFor]);
  const preview = PREVIEW_BY_CLIP[clipId] ?? PREVIEW_BY_CLIP.B!;

  const legacySteps = activeRun ? activeSteps.legacy : preview.legacy.timeline;
  const chakadolaSteps = activeRun ? activeSteps.chakadola : preview.chakadola.timeline;

  const maxStepMin = useMemo(() => {
    const legMax = legacySteps.filter((s) => s.t_min <= 160).reduce((m, s) => Math.max(m, s.t_min), 0);
    const chkMax = chakadolaSteps.filter((s) => s.t_min <= 160).reduce((m, s) => Math.max(m, s.t_min), 0);
    return Math.max(60, Math.min(90, Math.max(legMax, chkMax)));
  }, [legacySteps, chakadolaSteps]);

  const clockCtrl = useGoldenHourClock(activeRun ? `${activeRun.at}` : "idle", maxStepMin);

  const delta =
    activeRun &&
    activeRun.meta.isCrash &&
    activeRun.summary.chakadola.survival_prob !== null &&
    activeRun.summary.legacy.survival_prob !== null
      ? activeRun.summary.chakadola.survival_prob - activeRun.summary.legacy.survival_prob
      : null;

  const timeSavedMin =
    activeRun &&
    activeRun.meta.isCrash &&
    activeRun.summary.legacy.time_to_definitive_min !== null &&
    activeRun.summary.chakadola.time_to_definitive_min !== null
      ? activeRun.summary.legacy.time_to_definitive_min - activeRun.summary.chakadola.time_to_definitive_min
      : null;

  const handleFaultFlip = (nextFaults: ChaosFaultState) => {
    void run(clip, nextFaults, language);
  };

  const handleLangKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const idx = LANGUAGES.findIndex((l) => l.code === language);
    if (idx < 0) return;
    let nextIdx = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") nextIdx = (idx + 1) % LANGUAGES.length;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") nextIdx = (idx - 1 + LANGUAGES.length) % LANGUAGES.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = LANGUAGES.length - 1;
    if (nextIdx >= 0) {
      e.preventDefault();
      const target = LANGUAGES[nextIdx]!;
      setLanguage(target.code);
      langBtnRefs.current[nextIdx]?.focus();
    }
  };

  const handleClipKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const idx = DEMO_CLIPS.findIndex((c) => c.clip_id === clipId);
    if (idx < 0) return;
    let nextIdx = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") nextIdx = (idx + 1) % DEMO_CLIPS.length;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") nextIdx = (idx - 1 + DEMO_CLIPS.length) % DEMO_CLIPS.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = DEMO_CLIPS.length - 1;
    if (nextIdx >= 0) {
      e.preventDefault();
      const target = DEMO_CLIPS[nextIdx]!;
      setClipId(target.clip_id);
      clipBtnRefs.current[nextIdx]?.focus();
    }
  };

  const legacyLane = activeRun ? activeRun.summary.legacy : preview.legacy;
  const chakadolaLane = activeRun ? activeRun.summary.chakadola : preview.chakadola;
  const isCrash = activeRun ? activeRun.meta.isCrash : preview.isCrash;

  const moiFlags = activeRun
    ? [
        activeRun.meta.ejection ? "rider ejection" : null,
        activeRun.meta.rollover ? "rollover" : null,
        activeRun.meta.entrapment ? "entrapped" : null,
        activeRun.meta.fireSmoke ? "fire/smoke" : null,
      ].filter(Boolean)
    : [];

  const armedChaosLabels = [
    faults.cut4g ? "Cut 4G" : null,
    faults.ctDown ? primaryLevel1HfrForClip(clipId).shortLabel : null,
    faults.airwayPitstop ? "Airway pit-stop" : null,
  ].filter(Boolean);

  return (
    <div className="flex flex-col">
      <PageHeading
        title="Judge simulator"
        lede="Live NH-16 replay comparing Legacy Euclidean 108 against the Chakadola trauma solver"
      >
        <div
          role="radiogroup"
          aria-label="ATLS voice triage language"
          onKeyDown={handleLangKeyDown}
          className="inline-flex items-center gap-0.5 rounded-pill bg-chip p-1"
        >
          {LANGUAGES.map((l, idx) => {
            const activeLang = language === l.code;
            return (
              <button
                key={l.code}
                ref={(el) => {
                  langBtnRefs.current[idx] = el;
                }}
                type="button"
                role="radio"
                aria-checked={activeLang}
                tabIndex={activeLang ? 0 : -1}
                onClick={() => setLanguage(l.code)}
                className={`press min-h-[44px] cursor-pointer rounded-pill px-3 text-xs font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)] sm:h-8 sm:min-h-0 ${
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
          className="press inline-grid min-h-[44px] shrink-0 cursor-pointer items-center justify-items-center rounded-pill bg-sky px-5 text-sm font-medium text-on-sky transition-colors duration-150 hover:brightness-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)] disabled:cursor-default disabled:opacity-60 sm:h-10 sm:min-h-0"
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
          <div
            role="radiogroup"
            aria-label="Curated NH-16 demo scenario clips"
            onKeyDown={handleClipKeyDown}
            className="flex flex-wrap items-center gap-1.5"
          >
            {DEMO_CLIPS.map((c, idx) => {
              const selected = c.clip_id === clipId;
              const shortLabel = SHORT_CLIP_NAMES[c.clip_id] ?? c.title;
              return (
                <button
                  key={c.clip_id}
                  ref={(el) => {
                    clipBtnRefs.current[idx] = el;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setClipId(c.clip_id)}
                  className={`press inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-pill px-3 text-xs font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)] sm:h-8 sm:min-h-0 ${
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
            {!activeRun && armedChaosLabels.length > 0 ? ` · armed: ${armedChaosLabels.join(" + ")}` : ""}
          </span>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-2.5">
          <ChaosToggle clipId={clipId} faults={faults} onChange={setFaults} onAfterFlip={handleFaultFlip} disabled={busy} />
          <GoldenHourScrubber controller={clockCtrl} />
        </div>
      </Card>

      {/* Collapsed-by-default (~40px) YOLO11n + DPDP Sec 7(f) keyframe strip */}
      <ForensicKeyframesBar clipId={clipId} />

      {/* Post-replay live MOI kinematics (Δv, peak_g, ANPR VRN, VEERA) & 1-click crash workstation handoffs */}
      {activeRun ? (
        <div
          data-testid="simulator-live-handoff"
          className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-card border border-hairline bg-surface px-4 py-2.5 text-xs"
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono tabular text-ink-2">
            <span className="inline-flex items-center gap-1.5 font-medium text-ink">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-p3" />
              <span>Live run · {shortHash(activeRun.summary.replay_run_id, 10, 4)}</span>
            </span>

            {activeRun.meta.isCrash ? (
              <>
                <span>
                  Δv {activeRun.meta.deltaVKmh !== null ? `${activeRun.meta.deltaVKmh.toFixed(1)} km/h` : "-"}
                </span>
                <span>Peak {activeRun.meta.peakG !== null ? `${activeRun.meta.peakG.toFixed(1)} g` : "-"}</span>
                <span>ANPR {activeRun.meta.anprVrn ?? "glare / hit-and-run"}</span>
                {moiFlags.length > 0 ? <span className="font-sans text-ink-muted">{moiFlags.join(" · ")}</span> : null}
                {activeRun.meta.veeraDispatched ? (
                  <span className="font-medium text-p3">
                    VEERA {activeRun.meta.veeraUnitId ?? "dispatched"}
                    {activeRun.meta.veeraEtaMin !== null ? ` (${activeRun.meta.veeraEtaMin.toFixed(1)}m)` : ""}
                  </span>
                ) : null}
                {activeRun.faults.cut4g ? <span className="text-ink">CHK1 2G SMS fallback</span> : null}
                <span className="text-ink-muted">
                  ATLS {activeRun.meta.triageTurnsCount} turns ({activeRun.language})
                </span>
              </>
            ) : (
              <span className="text-ink-muted">Hard-negative verified · 0 false dispatches</span>
            )}
          </div>

          {activeRun.meta.isCrash ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <Link
                href={
                  activeRun.summary.incident_id
                    ? `/audit?incident=${encodeURIComponent(activeRun.summary.incident_id)}`
                    : "/audit"
                }
                className="press inline-flex min-h-[44px] items-center rounded-pill bg-chip px-3 font-medium text-ink transition-colors duration-150 hover:bg-surface-subtle hover:text-ink-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)] sm:h-7 sm:min-h-0"
              >
                Merkle &amp; BSA Sec 63 →
              </Link>
              <Link
                href={
                  activeRun.meta.selectedOptimalHfr
                    ? `/er?hfr=${encodeURIComponent(activeRun.meta.selectedOptimalHfr)}`
                    : "/er"
                }
                className="press inline-flex min-h-[44px] items-center rounded-pill bg-chip px-3 font-medium text-ink transition-colors duration-150 hover:bg-surface-subtle hover:text-ink-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)] sm:h-7 sm:min-h-0"
              >
                ER bay →
              </Link>
              <Link
                href={
                  activeRun.meta.pmRahatCaseId
                    ? `/sho?case=${encodeURIComponent(activeRun.meta.pmRahatCaseId)}`
                    : "/sho"
                }
                className="press inline-flex min-h-[44px] items-center rounded-pill bg-chip px-3 font-medium text-ink transition-colors duration-150 hover:bg-surface-subtle hover:text-ink-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)] sm:h-7 sm:min-h-0"
              >
                SHO eDAR →
              </Link>
              <Link
                href={
                  activeRun.summary.incident_id
                    ? `/console?incident=${encodeURIComponent(activeRun.summary.incident_id)}`
                    : "/console"
                }
                className="press inline-flex min-h-[44px] items-center rounded-pill bg-chip px-3 font-medium text-ink transition-colors duration-150 hover:bg-surface-subtle hover:text-ink-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)] sm:h-7 sm:min-h-0"
              >
                Live mesh →
              </Link>
            </div>
          ) : null}
        </div>
      ) : null}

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
          runKey={activeRun ? `${activeRun.at}` : `preview-${clipId}`}
          clock={clockCtrl.clock}
          isCrash={isCrash}
          isPreview={!activeRun}
          legacyTimeoutRate={activeRun ? activeRun.meta.legacyTimeoutRate : 0.193}
        />
        <LanePanel
          tone="chakadola"
          lane={chakadolaLane}
          steps={chakadolaSteps}
          runKey={activeRun ? `${activeRun.at}` : `preview-${clipId}`}
          clock={clockCtrl.clock}
          isCrash={isCrash}
          isPreview={!activeRun}
          survivalDelta={activeRun ? delta : null}
          timeSavedMin={activeRun ? timeSavedMin : null}
          solveMicros={activeRun ? activeRun.summary.solve_micros : null}
          bypassReasons={activeRun ? activeRun.meta.bypassReasons : []}
          pmRahatCapInr={activeRun ? activeRun.meta.pmRahatCapInr : 150000}
          mvafBucket={activeRun ? activeRun.meta.mvafBucket : null}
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
