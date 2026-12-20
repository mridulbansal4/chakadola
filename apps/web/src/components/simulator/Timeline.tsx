"use client";
import { Pause, Play, RotateCcw } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { formatTPlus } from "@/lib/format";
import type { TimelineStep } from "@/lib/replay";

const SPRING = { type: "spring", bounce: 0, duration: 0.34 } as const;
const ICON = { size: 16, strokeWidth: 1.5, "aria-hidden": true } as const;

const STEP_LABEL_MAP: Record<string, string> = {
  "vision analyze": "Vision kinematics analysed",
  "incident fused": "Multi-sensor incident fused",
  "crash verified": "Crash verified",
  "atls turn": "ATLS turn",
  "route decided": "Capacitated route decided",
  "er prealert brief": "ER pre-alert brief sent",
  "pm rahat dossier": "PM-RAHAT dossier drafted",
  "sho approved": "SHO eDAR approved",
  "chaos ct down": "Chaos fault: Level-1 CT scanner offline",
  "chaos cut 4g": "Chaos fault: 4G cut → CHK1 2G SMS fallback (R-07)",
  "chaos 4g cut 2g sms fallback": "Chaos fault: 4G cut → CHK1 2G SMS fallback (R-07)",
  "chaos airway compromised": "Chaos fault: airway obstruction → 8m CHC pit-stop",
  "chaos airway pitstop": "Chaos fault: airway obstruction → 8m CHC pit-stop",
  "veera dispatched": "CoERS VEERA rescue unit co-dispatched",
  "no incident hard negative": "Hard-negative control (no crash)",
};

/** Normalises snake_case/.title() SSE step names while preserving hospital names and acronyms. */
export function humanizeStepLabel(raw: string): string {
  const trimmed = raw.trim();
  const mapped = STEP_LABEL_MAP[trimmed.toLowerCase()];
  if (mapped) return mapped;
  return trimmed
    .replace(/\bAtls\b/g, "ATLS")
    .replace(/\bEr\b/g, "ER")
    .replace(/\bPm[- ]Rahat\b/gi, "PM-RAHAT")
    .replace(/\bSho\b/g, "SHO")
    .replace(/\bCt\b/g, "CT")
    .replace(/\bChc\b/g, "CHC")
    .replace(/\bAls\b/g, "ALS")
    .replace(/\bSms\b/g, "SMS")
    .replace(/\b4g\b/gi, "4G")
    .replace(/\b2g\b/gi, "2G")
    .replace(/\bChk1\b/gi, "CHK1")
    .replace(/\bVeera\b/gi, "VEERA")
    .replace(/\bAnpr\b/gi, "ANPR")
    .replace(/\bTbi\b/gi, "TBI");
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

export interface GoldenHourClockState {
  clock: number;
  horizon: number;
  playing: boolean;
  barRef: React.RefObject<HTMLDivElement | null>;
  togglePlay: () => void;
  reset: () => void;
  scrubTo: (minute: number) => void;
}

/**
 * Synchronized Golden-Hour playback controller (1 real second = 8 simulated minutes).
 * Mutates bar scaleX via ref at 60fps and commits discrete React ticks every 0.5 simulated minutes.
 */
export function useGoldenHourClock(runKey: string, maxStepMin: number): GoldenHourClockState {
  const reduce = useReducedMotion();
  const horizon = Math.max(60, Math.min(90, Math.ceil(Math.min(maxStepMin, 90) / 5) * 5 || 60));
  const [clock, setClock] = useState<number>(() => (reduce || runKey === "idle" ? horizon : 0));
  const [playing, setPlaying] = useState<boolean>(() => !reduce && runKey !== "idle");
  const barRef = useRef<HTMLDivElement | null>(null);
  const clockRef = useRef<number>(reduce || runKey === "idle" ? horizon : 0);

  const writeBar = useCallback(
    (minVal: number) => {
      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${clamp01(minVal / horizon)})`;
      }
    },
    [horizon],
  );

  useEffect(() => {
    if (reduce || runKey === "idle") {
      clockRef.current = horizon;
      setClock(Number.POSITIVE_INFINITY);
      setPlaying(false);
      writeBar(horizon);
      return;
    }
    clockRef.current = 0;
    setClock(0);
    setPlaying(true);
    writeBar(0);
  }, [runKey, horizon, reduce, writeBar]);

  useEffect(() => {
    if (!playing || reduce) return;
    let raf = 0;
    let lastTs = performance.now();
    let lastCommittedBucket = Math.floor(clockRef.current * 2);

    const stopOnHide = () => {
      if (document.hidden) {
        cancelAnimationFrame(raf);
      } else {
        lastTs = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };

    const tick = (now: number) => {
      if (document.hidden) return;
      const dtSec = Math.min(0.1, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      const next = Math.min(horizon, clockRef.current + dtSec * 8);
      clockRef.current = next;
      writeBar(next);

      const bucket = Math.floor(next * 2);
      if (bucket !== lastCommittedBucket || next >= horizon) {
        lastCommittedBucket = bucket;
        setClock(next >= horizon ? Number.POSITIVE_INFINITY : Math.round(next * 2) / 2);
      }

      if (next < horizon) {
        raf = requestAnimationFrame(tick);
      } else {
        setPlaying(false);
      }
    };

    document.addEventListener("visibilitychange", stopOnHide);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", stopOnHide);
    };
  }, [playing, horizon, reduce, writeBar]);

  const scrubTo = useCallback(
    (minute: number) => {
      const clamped = Math.max(0, Math.min(horizon, minute));
      setPlaying(false);
      clockRef.current = clamped;
      writeBar(clamped);
      setClock(clamped >= horizon ? Number.POSITIVE_INFINITY : clamped);
    },
    [horizon, writeBar],
  );

  const togglePlay = useCallback(() => {
    if (clockRef.current >= horizon || !Number.isFinite(clock)) {
      clockRef.current = 0;
      writeBar(0);
      setClock(0);
      setPlaying(true);
      return;
    }
    setPlaying((p) => !p);
  }, [clock, horizon, writeBar]);

  const reset = useCallback(() => {
    clockRef.current = 0;
    writeBar(0);
    setClock(0);
    setPlaying(!reduce);
  }, [reduce, writeBar]);

  return { clock, horizon, playing, barRef, togglePlay, reset, scrubTo };
}

/**
 * Sleek inline Golden-Hour scrubber embedded in Row 2 of the Simulator control bar
 * so the split-screen comparison stays well above the fold at 1440x900.
 */
export function GoldenHourScrubber({ controller }: { controller: GoldenHourClockState }) {
  const { clock, horizon, playing, barRef, togglePlay, reset, scrubTo } = controller;
  const displayMin = Number.isFinite(clock) ? Math.min(clock, horizon) : horizon;
  const ratio = clamp01(displayMin / horizon);

  return (
    <div
      role="group"
      aria-label="Synchronized Golden-Hour timeline scrubber"
      className="flex min-w-0 flex-wrap items-center gap-2.5"
    >
      <span className="font-mono text-xs font-medium tabular text-ink-2">
        {Number.isFinite(clock) ? formatTPlus(displayMin) : formatTPlus(horizon)}
      </span>

      <div className="flex w-36 items-center gap-2 sm:w-44">
        <div className="relative flex-1">
          <input
            type="range"
            min={0}
            max={horizon}
            step={0.5}
            value={displayMin}
            onChange={(e) => scrubTo(Number(e.target.value))}
            aria-label="Golden-hour replay clock in minutes"
            aria-valuetext={`${displayMin.toFixed(1)} minutes post-crash`}
            style={{ accentColor: "var(--ink-primary)" }}
            className="peer absolute -inset-y-5 inset-x-0 z-10 w-full cursor-pointer opacity-0 sm:-inset-y-2"
          />
          <div
            className="h-1.5 w-full overflow-clip rounded-pill bg-chip peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--ring-focus)]"
            aria-hidden="true"
          >
            <div
              ref={barRef}
              style={{ transform: `scaleX(${ratio})` }}
              className={`h-full w-full origin-left rounded-pill bg-ink ${playing ? "will-change-transform" : ""}`}
            />
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={togglePlay}
        title={playing ? "Pause timeline replay" : "Play timeline replay"}
        className="press inline-grid min-h-[44px] cursor-pointer items-center justify-items-center rounded-pill bg-chip px-3 text-xs font-medium text-ink transition-colors duration-150 hover:bg-surface-subtle hover:text-ink-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)] sm:h-8 sm:min-h-0"
      >
        <span className="col-start-1 row-start-1 invisible inline-flex items-center gap-1.5" aria-hidden="true">
          <Pause {...ICON} />
          Pause
        </span>
        <span className="col-start-1 row-start-1 invisible inline-flex items-center gap-1.5" aria-hidden="true">
          <Play {...ICON} />
          Play
        </span>
        <span className="col-start-1 row-start-1 inline-flex items-center gap-1.5">
          {playing ? <Pause {...ICON} className="text-ink-icon" /> : <Play {...ICON} className="text-ink-icon" />}
          {playing ? "Pause" : "Play"}
        </span>
      </button>

      <button
        type="button"
        onClick={reset}
        aria-label="Restart timeline from T+00:00"
        className="press inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-pill bg-chip text-ink-icon transition-colors duration-150 hover:bg-surface-subtle hover:text-ink-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)] sm:size-8 sm:min-h-0 sm:min-w-0"
      >
        <RotateCcw {...ICON} />
      </button>
    </div>
  );
}

/**
 * Chronological step list for one replay lane.
 * Keeps WCAG AA >= 5.4:1 contrast on both reached (`text-ink`) and pending (`text-ink-muted`) steps.
 */
export function Timeline({
  steps,
  runKey,
  tone,
  clock: externalClock,
}: {
  steps: TimelineStep[];
  runKey: string;
  tone: "legacy" | "chakadola";
  clock?: number;
}) {
  const reduce = useReducedMotion();
  const maxStep = steps.length ? Math.min(90, steps[steps.length - 1]!.t_min) : 60;
  const internal = useGoldenHourClock(externalClock === undefined ? runKey : "idle", maxStep);
  const activeClock = externalClock !== undefined ? externalClock : internal.clock;

  if (!steps.length) {
    return <p className="text-sm text-ink-muted">No timeline steps reported for this lane</p>;
  }

  const activeDot = tone === "legacy" ? "border-p1 bg-p1" : "border-p3 bg-p3";

  return (
    <ol
      className="relative space-y-2.5 border-l border-hairline pl-5"
      aria-label={tone === "legacy" ? "Legacy Euclidean 108 timeline" : "Chakadola solver timeline"}
    >
      {steps.map((s, i) => {
        const shown = !Number.isFinite(activeClock) || activeClock >= s.t_min;
        const hoursLabel = s.t_min >= 120 ? `${(s.t_min / 60).toFixed(1)} h` : null;

        return (
          <motion.li
            key={`${s.t_min}-${i}`}
            initial={false}
            animate={{ x: shown || reduce ? 0 : -2 }}
            transition={SPRING}
            className="relative flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm"
          >
            <span
              aria-hidden="true"
              className={`absolute -left-[25px] top-1.5 size-2 rounded-full border ${
                shown ? activeDot : "border-hairline bg-chip"
              }`}
            />
            <span className={`font-mono text-xs tabular ${shown ? "font-medium text-ink" : "text-ink-muted"}`}>
              {formatTPlus(s.t_min)}
            </span>
            <span className={shown ? "text-ink" : "text-ink-muted"}>{humanizeStepLabel(s.label)}</span>
            {hoursLabel ? (
              <span className="font-mono text-xs tabular text-p1">· {hoursLabel} timeout exposure</span>
            ) : null}
          </motion.li>
        );
      })}
    </ol>
  );
}
