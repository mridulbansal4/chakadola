"use client";

import {
  CloudFog,
  CloudRain,
  Droplets,
  HeartPulse,
  Moon,
  Navigation,
  RefreshCw,
  ShieldCheck,
  Sliders,
  Sun,
} from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Card, CardTitle } from "@/components/ui/Card";
import { Pill } from "@/components/ui/Pill";
import { apiRequest } from "@/lib/api";
import { formatPct } from "@/lib/format";
import {
  computeFallbackCorridorStaging,
  computeFallbackSurvivalCurve,
  normalizeStagingResponse,
  normalizeSurvivalResponse,
  type StagingCondition,
  type StagingResponse,
  type SurvivalParams,
  type SurvivalResponse,
  type VisionInspectionResponse,
} from "./vision-types";

const ICON = { size: 16, strokeWidth: 1.5, "aria-hidden": true } as const;

const DELTA_V_OPTIONS: readonly (30 | 50 | 70)[] = [30, 50, 70];

const STAGING_CONDITIONS: ReadonlyArray<{ id: StagingCondition; label: string; icon: ReactNode }> = [
  { id: "DAY", label: "Day clear", icon: <Sun {...ICON} className="text-ink-icon" /> },
  { id: "NIGHT_GLARE", label: "Night glare", icon: <Moon {...ICON} className="text-ink-icon" /> },
  { id: "MONSOON_RAIN", label: "Monsoon rain", icon: <CloudRain {...ICON} className="text-ink-icon" /> },
  { id: "DENSE_FOG", label: "Dense fog", icon: <CloudFog {...ICON} className="text-ink-icon" /> },
];

const STAGING_HOURS = [
  { hour: 2, label: "02:00 IST" },
  { hour: 4, label: "04:00 IST" },
  { hour: 9, label: "09:00 IST" },
  { hour: 18, label: "18:00 IST" },
  { hour: 22, label: "22:00 IST" },
] as const;

export interface SurvivalStagingTabProps {
  inspectedMoi?: VisionInspectionResponse | null;
}

export function SurvivalStagingTab({ inspectedMoi = null }: SurvivalStagingTabProps = {}) {
  const dvSliderId = useId();
  const etaSliderId = useId();

  /* ---------------- M-09 Survival State ---------------- */
  const [params, setParams] = useState<SurvivalParams>({
    delta_v_kmh: 50,
    airway_compromised: true,
    severe_hemorrhage: true,
    unconscious_tbi: true,
    entrapped: false,
    rider_ejection: false,
    rollover: false,
    chakadola_eta_min: 26,
  });
  const [survivalData, setSurvivalData] = useState<SurvivalResponse>(() =>
    computeFallbackSurvivalCurve({
      delta_v_kmh: 50,
      airway_compromised: true,
      severe_hemorrhage: true,
      unconscious_tbi: true,
      entrapped: false,
      rider_ejection: false,
      rollover: false,
      chakadola_eta_min: 26,
    }),
  );
  const [survivalSource, setSurvivalSource] = useState<"live" | "fallback">("fallback");
  const survivalAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    survivalAbortRef.current?.abort();
    const ctrl = new AbortController();
    survivalAbortRef.current = ctrl;

    setSurvivalData(computeFallbackSurvivalCurve(params));

    const eject = Boolean(params.rider_ejection);
    const effectivePeakG =
      typeof params.peak_g === "number" && Number.isFinite(params.peak_g) && params.peak_g > 0
        ? Number(params.peak_g.toFixed(1))
        : Number((params.delta_v_kmh * 0.14 * (eject ? 1.15 : 1)).toFixed(1));
    const timer = window.setTimeout(() => {
      apiRequest<unknown>("/api/v1/ml/survival-curve", {
        method: "POST",
        body: {
          delta_v_kmh: params.delta_v_kmh,
          peak_g: effectivePeakG,
          airway_compromised: params.airway_compromised,
          severe_hemorrhage: params.severe_hemorrhage,
          unconscious_tbi: params.unconscious_tbi,
          entrapped: Boolean(params.entrapped),
          rider_ejection: eject,
          rollover: Boolean(params.rollover),
          chakadola_eta_min: params.chakadola_eta_min ?? 26,
        },
        signal: ctrl.signal,
        timeoutMs: 8_000,
      })
        .then((raw) => {
          if (ctrl.signal.aborted) return;
          setSurvivalData(normalizeSurvivalResponse(raw, params));
          setSurvivalSource("live");
        })
        .catch(() => {
          if (ctrl.signal.aborted) return;
          setSurvivalSource("fallback");
        });
    }, 180);

    return () => {
      window.clearTimeout(timer);
      ctrl.abort();
    };
  }, [params]);

  const syncDisabled = Boolean(inspectedMoi && !inspectedMoi.is_crash);

  const handleSyncMoiFromClip = () => {
    if (inspectedMoi) {
      if (!inspectedMoi.is_crash) return;
      const clampedDv = Math.round(Math.min(110, Math.max(20, inspectedMoi.delta_v_kmh)));
      setParams((prev) => ({
        ...prev,
        delta_v_kmh: clampedDv,
        peak_g: inspectedMoi.peak_g > 0 ? Number(inspectedMoi.peak_g.toFixed(1)) : undefined,
        entrapped: inspectedMoi.entrapment_flag,
        rider_ejection: inspectedMoi.rider_ejection_flag,
        rollover: inspectedMoi.rollover_flag,
      }));
      return;
    }
    setParams((prev) => ({
      ...prev,
      delta_v_kmh: 62,
      peak_g: 21.0,
      entrapped: true,
      rider_ejection: false,
      rollover: true,
    }));
  };

  /* ---------------- M-10 Hawkes Staging State ---------------- */
  const [condition, setCondition] = useState<StagingCondition>("MONSOON_RAIN");
  const [hourIst, setHourIst] = useState<number>(22);
  const [stagingData, setStagingData] = useState<StagingResponse>(() =>
    computeFallbackCorridorStaging("MONSOON_RAIN", 22),
  );
  const [stagingSource, setStagingSource] = useState<"live" | "fallback">("fallback");
  const stagingAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    stagingAbortRef.current?.abort();
    const ctrl = new AbortController();
    stagingAbortRef.current = ctrl;

    setStagingData(computeFallbackCorridorStaging(condition, hourIst));

    apiRequest<unknown>("/api/v1/ml/corridor-staging", {
      method: "POST",
      body: { condition, hour_ist: hourIst },
      signal: ctrl.signal,
      timeoutMs: 8_000,
    })
      .then((raw) => {
        if (ctrl.signal.aborted) return;
        setStagingData(normalizeStagingResponse(raw, condition, hourIst));
        setStagingSource("live");
      })
      .catch(() => {
        if (ctrl.signal.aborted) return;
        setStagingSource("fallback");
      });

    return () => ctrl.abort();
  }, [condition, hourIst]);

  /* ---------------- M-09 SVG Geometry ---------------- */
  const survSvg = useMemo(() => {
    const W = 680;
    const H = 276;
    const padL = 48;
    const padR = 20;
    const padT = 22;
    const padB = 32;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const mins = survivalData.minutes;
    const maxMin = Math.max(60, ...(mins.length > 0 ? mins : [60]));

    const xOf = (m: number) => padL + (Math.max(0, Math.min(maxMin, m)) / maxMin) * plotW;
    const yOf = (s: number) => padT + (1 - Math.max(0, Math.min(1, s))) * plotH;

    const lineFor = (vals: number[]) =>
      vals.length > 0
        ? `M ${vals.map((v, i) => `${xOf(mins[i] ?? i * 2).toFixed(1)},${yOf(v).toFixed(1)}`).join(" L ")}`
        : "";

    const eucPath = lineFor(survivalData.curves.euclidean_double_transfer);
    const dirPath = lineFor(survivalData.curves.chakadola_direct_tpl);
    const pitPath = lineFor(survivalData.curves.chakadola_pitstop_8m);

    const optCurve =
      survivalData.survival_at_60m.optimal_pathway === "pitstop_8m"
        ? survivalData.curves.chakadola_pitstop_8m
        : survivalData.curves.chakadola_direct_tpl;
    const optArea =
      optCurve.length > 0
        ? `${lineFor(optCurve)} L ${xOf(mins[mins.length - 1] ?? 60).toFixed(1)},${yOf(0).toFixed(1)} L ${xOf(
            mins[0] ?? 0,
          ).toFixed(1)},${yOf(0).toFixed(1)} Z`
        : "";

    const targetCliffMin = 14 + (params.entrapped ? 5 : 0);
    const cliffIdx = mins.findIndex((m) => m >= targetCliffMin);
    const cliffMin = cliffIdx >= 0 ? mins[cliffIdx]! : targetCliffMin;
    const cliffY =
      cliffIdx >= 0
        ? survivalData.curves.euclidean_double_transfer[cliffIdx] ?? 0.65
        : 0.65;

    return {
      W,
      H,
      padL,
      padR,
      padT,
      padB,
      plotW,
      plotH,
      maxMin,
      xOf,
      yOf,
      eucPath,
      dirPath,
      pitPath,
      optArea,
      cliffMin,
      cliffY,
    };
  }, [params.entrapped, survivalData]);

  /* ---------------- M-10 SVG Geometry ---------------- */
  const stageSvg = useMemo(() => {
    const W = 640;
    const H = 256;
    const padL = 46;
    const padR = 20;
    const padT = 20;
    const padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const prof = stagingData.corridor_profile;
    const maxKm = Math.max(96, ...prof.map((p) => p.km));

    const xOf = (km: number) => padL + (Math.max(0, Math.min(maxKm, km)) / maxKm) * plotW;
    const yOf = (r: number) => padT + (1 - Math.max(0, Math.min(1, r))) * plotH;

    const pts = prof.map((p) => `${xOf(p.km).toFixed(1)},${yOf(p.risk_intensity).toFixed(1)}`);
    const linePath = pts.length > 0 ? `M ${pts.join(" L ")}` : "";
    const areaPath =
      pts.length > 0
        ? `${linePath} L ${xOf(prof[prof.length - 1]!.km).toFixed(1)},${yOf(0).toFixed(1)} L ${xOf(
            prof[0]!.km,
          ).toFixed(1)},${yOf(0).toFixed(1)} Z`
        : "";

    return { W, H, padL, padR, padT, padB, plotW, plotH, maxKm, xOf, yOf, linePath, areaPath };
  }, [stagingData.corridor_profile]);

  const bestChakadola60 =
    survivalData.survival_at_60m.optimal_pathway === "pitstop_8m"
      ? survivalData.survival_at_60m.pitstop
      : survivalData.survival_at_60m.chakadola;

  const otMin = survivalData.milestones.chakadola_ot_min;
  const otAnchorEnd = otMin > 38;

  return (
    <div className="flex flex-col">
      {/* ====================================================================
       * TOP SECTION: M-09 Competing-Risks Golden-Hour Survival Engine
       * ==================================================================== */}
      <div className="grid items-start gap-6 xl:grid-cols-12">
        {/* Left 8 cols: 0..60 min Survival Curve S(t) */}
        <Card className="xl:col-span-8">
          <CardTitle
            subtitle="Weibull competing-risks airway, exsanguination & secondary-transfer TBI hazard integration"
            aside={
              <span className="inline-flex items-center gap-2 font-mono text-xs text-ink-muted">
                <span
                  className={`inline-block size-2 rounded-pill ${
                    survivalSource === "live" ? "bg-sealed" : "bg-ink-muted"
                  }`}
                  aria-hidden="true"
                />
                {survivalData.model_id}
              </span>
            }
          >
            M-09 Golden-Hour survival trajectory S(t)
          </CardTitle>

          {/* Row 1: Preset Δv Pills + 1-Click MOI Sync from Inspected Clip */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Impact delta-v presets">
              <span className="text-xs font-medium text-ink-muted">Δv</span>
              {DELTA_V_OPTIONS.map((dv) => {
                const active = params.delta_v_kmh === dv;
                return (
                  <Pill
                    key={dv}
                    size="sm"
                    tone={active ? "primary" : "chip"}
                    className="min-h-[44px] sm:min-h-[36px]"
                    aria-pressed={active}
                    onClick={() => setParams((p) => ({ ...p, delta_v_kmh: dv, peak_g: undefined }))}
                  >
                    {dv} km/h
                  </Pill>
                );
              })}
            </div>

            <Pill
              size="sm"
              tone="ghost"
              className="min-h-[44px] sm:min-h-[36px]"
              data-testid="survival-sync-moi"
              disabled={syncDisabled}
              icon={<RefreshCw {...ICON} className="text-ink-icon" />}
              onClick={handleSyncMoiFromClip}
            >
              {syncDisabled
                ? "Sync MOI disabled (non-crash clip)"
                : inspectedMoi
                  ? `Sync MOI from inspected clip (${inspectedMoi.clip_id ? `Clip ${inspectedMoi.clip_id}` : "upload"})`
                  : "Sync MOI from inspected clip"}
            </Pill>
          </div>

          {/* Row 2: Continuous Δv & TPL ETA Sliders */}
          <div className="mb-3 flex flex-wrap items-center gap-4 rounded-2xl bg-surface-subtle px-4 py-2 sm:rounded-pill">
            <div className="flex flex-wrap items-center gap-2">
              <Sliders {...ICON} className="text-ink-icon" />
              <label htmlFor={dvSliderId} className="text-xs font-medium text-ink-2">
                Δv
              </label>
              <input
                id={dvSliderId}
                type="range"
                min={20}
                max={110}
                step={2}
                value={params.delta_v_kmh}
                onChange={(e) => setParams((p) => ({ ...p, delta_v_kmh: Number(e.target.value), peak_g: undefined }))}
                className="min-h-[44px] w-24 cursor-pointer text-[16px] accent-[var(--accent-link)] sm:min-h-[28px] sm:text-sm"
              />
              <span className="w-16 font-mono text-xs font-medium tabular text-ink">
                {params.delta_v_kmh} km/h
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:border-l sm:border-border-subtle sm:pl-4">
              <label htmlFor={etaSliderId} className="text-xs font-medium text-ink-2">
                TPL ETA
              </label>
              <input
                id={etaSliderId}
                type="range"
                min={12}
                max={45}
                step={1}
                value={params.chakadola_eta_min ?? 26}
                onChange={(e) => setParams((p) => ({ ...p, chakadola_eta_min: Number(e.target.value) }))}
                className="min-h-[44px] w-24 cursor-pointer text-[16px] accent-[var(--accent-link)] sm:min-h-[28px] sm:text-sm"
              />
              <span className="w-12 font-mono text-xs font-medium tabular text-ink">
                {params.chakadola_eta_min ?? 26}m
              </span>
            </div>
          </div>

          {/* Row 3: Physiological Syndrome & Kinematic MOI Flags */}
          <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="Physiological and kinematic MOI flags">
            <Pill
              size="sm"
              tone={params.airway_compromised ? "critical" : "chip"}
              className="min-h-[44px] sm:min-h-[36px]"
              aria-pressed={params.airway_compromised}
              onClick={() => setParams((p) => ({ ...p, airway_compromised: !p.airway_compromised }))}
            >
              Airway obstructed
            </Pill>
            <Pill
              size="sm"
              tone={params.severe_hemorrhage ? "critical" : "chip"}
              className="min-h-[44px] sm:min-h-[36px]"
              aria-pressed={params.severe_hemorrhage}
              onClick={() => setParams((p) => ({ ...p, severe_hemorrhage: !p.severe_hemorrhage }))}
            >
              Severe hemorrhage
            </Pill>
            <Pill
              size="sm"
              tone={params.unconscious_tbi ? "critical" : "chip"}
              className="min-h-[44px] sm:min-h-[36px]"
              aria-pressed={params.unconscious_tbi}
              onClick={() => setParams((p) => ({ ...p, unconscious_tbi: !p.unconscious_tbi }))}
            >
              Unconscious TBI
            </Pill>
            <Pill
              size="sm"
              tone={params.entrapped ? "critical" : "chip"}
              className="min-h-[44px] sm:min-h-[36px]"
              aria-pressed={Boolean(params.entrapped)}
              onClick={() => setParams((p) => ({ ...p, entrapped: !p.entrapped }))}
            >
              Entrapped (+5m VEERA)
            </Pill>
            <Pill
              size="sm"
              tone={params.rider_ejection ? "critical" : "chip"}
              className="min-h-[44px] sm:min-h-[36px]"
              aria-pressed={Boolean(params.rider_ejection)}
              onClick={() => setParams((p) => ({ ...p, rider_ejection: !p.rider_ejection }))}
            >
              Ejection
            </Pill>
            <Pill
              size="sm"
              tone={params.rollover ? "critical" : "chip"}
              className="min-h-[44px] sm:min-h-[36px]"
              aria-pressed={Boolean(params.rollover)}
              onClick={() => setParams((p) => ({ ...p, rollover: !p.rollover }))}
            >
              Rollover
            </Pill>
          </div>

          {/* 0..60 min SVG Survival Chart */}
          <svg
            viewBox={`0 0 ${survSvg.W} ${survSvg.H}`}
            role="img"
            aria-label={`Golden-Hour survival curve S(t): Chakadola optimal ${formatPct(
              bestChakadola60,
              1,
            )} vs Legacy Euclidean ${formatPct(survivalData.survival_at_60m.euclidean, 1)} at 60 minutes`}
            className="w-full rounded-2xl bg-surface-subtle"
          >
            {/* Platinum 10 Minutes highlight band */}
            <rect
              x={survSvg.xOf(0)}
              y={survSvg.padT}
              width={survSvg.xOf(10) - survSvg.xOf(0)}
              height={survSvg.plotH}
              fill="var(--accent-gemini-sky)"
              opacity="0.12"
            />
            <text
              x={survSvg.xOf(5)}
              y={survSvg.padT + 14}
              textAnchor="middle"
              fill="var(--accent-link)"
              fontSize="11"
              fontFamily="var(--font-mono)"
            >
              Platinum 10m
            </text>

            {/* Horizontal survival grid lines */}
            {[0, 0.25, 0.5, 0.75, 1].map((s) => {
              const y = survSvg.yOf(s);
              return (
                <g key={s}>
                  <line
                    x1={survSvg.padL}
                    x2={survSvg.W - survSvg.padR}
                    y1={y}
                    y2={y}
                    stroke="var(--border-hairline)"
                    strokeWidth="1"
                  />
                  <text
                    x={survSvg.padL - 8}
                    y={y + 4}
                    textAnchor="end"
                    fill="var(--ink-muted)"
                    fontSize="11"
                    fontFamily="var(--font-mono)"
                  >
                    {Math.round(s * 100)}%
                  </text>
                </g>
              );
            })}

            {/* Optimal pathway soft fill */}
            {survSvg.optArea ? (
              <path d={survSvg.optArea} fill="var(--state-p3-ready)" opacity="0.09" />
            ) : null}

            {/* Legacy Euclidean double-transfer curve (dashed) */}
            <path
              d={survSvg.eucPath}
              fill="none"
              stroke="var(--state-p1-critical)"
              strokeWidth="2"
              strokeDasharray="5 4"
            />

            {/* 8-min CHC airway pit-stop curve */}
            <path
              d={survSvg.pitPath}
              fill="none"
              stroke="var(--state-rahat-sealed)"
              strokeWidth={survivalData.survival_at_60m.optimal_pathway === "pitstop_8m" ? "2.6" : "1.8"}
            />

            {/* Chakadola direct Level-1 TPL curve */}
            <path
              d={survSvg.dirPath}
              fill="none"
              stroke="var(--accent-indigo)"
              strokeWidth={survivalData.survival_at_60m.optimal_pathway === "direct_tpl" ? "2.6" : "1.8"}
            />

            {/* Secondary-transfer mortality cliff marker (anchored cleanly along bottom band) */}
            <g>
              <line
                x1={survSvg.xOf(survSvg.cliffMin)}
                x2={survSvg.xOf(survSvg.cliffMin)}
                y1={survSvg.yOf(survSvg.cliffY)}
                y2={survSvg.H - survSvg.padB}
                stroke="var(--state-p1-critical)"
                strokeWidth="1.2"
                strokeDasharray="2 2"
              />
              <circle
                cx={survSvg.xOf(survSvg.cliffMin)}
                cy={survSvg.yOf(survSvg.cliffY)}
                r="4"
                fill="var(--state-p1-critical)"
              />
              <text
                x={survSvg.xOf(survSvg.cliffMin) + 6}
                y={survSvg.H - survSvg.padB - 10}
                fill="var(--state-p1-critical)"
                fontSize="11"
                fontFamily="var(--font-mono)"
              >
                Non-CT CHC drop ({survSvg.cliffMin}m · 1.65x TBI hazard)
              </text>
            </g>

            {/* Chakadola OT arrival marker (anchored cleanly along top band) */}
            <g>
              <line
                x1={survSvg.xOf(otMin)}
                x2={survSvg.xOf(otMin)}
                y1={survSvg.padT}
                y2={survSvg.H - survSvg.padB}
                stroke="var(--accent-indigo)"
                strokeWidth="1"
                strokeDasharray="3 3"
                opacity="0.7"
              />
              <text
                x={survSvg.xOf(otMin) + (otAnchorEnd ? -6 : 6)}
                y={survSvg.padT + 14}
                textAnchor={otAnchorEnd ? "end" : "start"}
                fill="var(--accent-indigo)"
                fontSize="11"
                fontFamily="var(--font-mono)"
              >
                TPL CT+OT ({otMin.toFixed(0)}m)
              </text>
            </g>

            {/* Time axis ticks */}
            {[0, 10, 20, 30, 40, 50, 60].map((m) => (
              <text
                key={m}
                x={survSvg.xOf(m)}
                y={survSvg.H - 8}
                textAnchor={m === 0 ? "start" : m === 60 ? "end" : "middle"}
                fill="var(--ink-muted)"
                fontSize="11"
                fontFamily="var(--font-mono)"
              >
                {m}m
              </text>
            ))}
          </svg>

          {/* 3-Pathway Architectural Hairline Strip (zero nested bordered boxes) */}
          <div className="mt-5 grid divide-y divide-border-subtle border-t border-border-subtle pt-4 sm:grid-cols-3 sm:divide-y-0 sm:divide-x">
            <div className="py-2 sm:py-0 sm:pr-4">
              <div className="flex items-center gap-2 text-xs text-ink-2">
                <span className="inline-block h-0.5 w-4 bg-indigo" aria-hidden="true" />
                Chakadola direct TPL
              </div>
              <p className="mt-2 font-mono text-xl font-semibold tabular text-ink">
                {formatPct(survivalData.survival_at_60m.chakadola, 1)}
              </p>
              <span className="text-[11px] text-ink-muted">60-min survival</span>
            </div>

            <div className="py-2 sm:px-4 sm:py-0">
              <div className="flex items-center gap-2 text-xs text-ink-2">
                <span className="inline-block h-0.5 w-4 bg-sealed" aria-hidden="true" />
                8-min CHC airway pit-stop
              </div>
              <p className="mt-2 font-mono text-xl font-semibold tabular text-ink">
                {formatPct(survivalData.survival_at_60m.pitstop, 1)}
              </p>
              <span className="text-[11px] text-ink-muted">Stabilize-and-roll (R-02)</span>
            </div>

            <div className="py-2 sm:py-0 sm:pl-4">
              <div className="flex items-center gap-2 text-xs text-ink-2">
                <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-p1" aria-hidden="true" />
                Legacy Euclidean 108
              </div>
              <p className="mt-2 font-mono text-xl font-semibold tabular text-p1">
                {formatPct(survivalData.survival_at_60m.euclidean, 1)}
              </p>
              <span className="text-[11px] text-ink-muted">Double-transfer cliff</span>
            </div>
          </div>
        </Card>

        {/* Right 4 cols: Syndrome Posteriors + MTP Blood Lock + Survival Gain */}
        <Card className="xl:col-span-4">
          <CardTitle
            subtitle="Physiological risk telemetry & e-RaktKosh blood soft-lock"
            aside={
              <Badge tone="ready">
                {survivalData.survival_at_60m.optimal_pathway === "pitstop_8m"
                  ? "Optimal: 8m CHC pit-stop"
                  : "Optimal: Direct TPL"}
              </Badge>
            }
          >
            Syndrome posteriors &amp; MTP lock
          </CardTitle>

          {/* 60-Min Survival Gain Hero (clean hairline block) */}
          <div className="border-b border-border-subtle pb-4">
            <span className="text-xs text-ink-muted">60-minute absolute survival gain vs Euclidean</span>
            <p className="mt-1 font-mono text-3xl font-semibold leading-none tabular text-p3">
              +{formatPct(survivalData.survival_at_60m.absolute_gain, 1)}
            </p>
            <p className="mt-2 font-mono text-xs tabular text-ink-muted">
              Rakshak jaw-thrust {survivalData.milestones.rakshak_min.toFixed(1)}m ·{" "}
              {survivalData.survival_at_60m.optimal_pathway === "pitstop_8m"
                ? `CHC airway lock ${survivalData.milestones.pitstop_min.toFixed(0)}m`
                : `Definitive TPL OT ${survivalData.milestones.chakadola_ot_min.toFixed(0)}m`}
            </p>
          </div>

          {/* Syndrome Posterior Bars */}
          <div className="mt-4 space-y-3 border-b border-border-subtle pb-4">
            {[
              {
                label: "Occult internal hemorrhage",
                val: survivalData.syndromes.occult_hemorrhage_prob,
                bar: survivalData.syndromes.occult_hemorrhage_prob >= 0.55 ? "bg-p1" : "bg-ink-muted",
                text: formatPct(survivalData.syndromes.occult_hemorrhage_prob, 0),
              },
              {
                label: "Evolving neurosurgical TBI",
                val: survivalData.syndromes.evolving_tbi_prob,
                bar: "bg-link",
                text: formatPct(survivalData.syndromes.evolving_tbi_prob, 0),
              },
              {
                label: "Airway asphyxia risk",
                val: survivalData.syndromes.airway_asphyxia_risk,
                bar: survivalData.syndromes.airway_asphyxia_risk >= 0.5 ? "bg-p2" : "bg-ink-muted",
                text: formatPct(survivalData.syndromes.airway_asphyxia_risk, 0),
              },
              {
                label: "Estimated shock index (HR/SBP)",
                val: Math.min(1, survivalData.syndromes.estimated_shock_index / 1.8),
                bar: survivalData.syndromes.estimated_shock_index >= 1.0 ? "bg-p1" : "bg-sealed",
                text: survivalData.syndromes.estimated_shock_index.toFixed(2),
              },
            ].map((item) => (
              <div key={item.label}>
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="text-ink-2">{item.label}</span>
                  <span className="font-mono font-semibold tabular text-ink">{item.text}</span>
                </div>
                <div className="mt-1 h-2 w-full overflow-clip rounded-pill bg-chip" aria-hidden="true">
                  <div
                    style={{ transform: `scaleX(${Math.max(0, Math.min(1, item.val))})` }}
                    className={`h-full w-full origin-left rounded-pill transition-transform duration-200 ease-out motion-reduce:transition-none ${item.bar}`}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Massive Transfusion Protocol (MTP) Blood Lock Section */}
          <div className="border-b border-border-subtle py-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-medium text-ink">
                <Droplets {...ICON} className="text-ink-icon" />
                e-RaktKosh MTP pre-crossmatch
              </span>
              <Badge tone={survivalData.mtp_protocol.activate_mtp ? "critical" : "neutral"}>
                {survivalData.mtp_protocol.activate_mtp ? "MTP active" : "Standby"}
              </Badge>
            </div>
            <p className="mt-2 font-mono text-base font-semibold tabular text-ink">
              {survivalData.mtp_protocol.o_neg_prbc_units}u O-neg PRBC + {survivalData.mtp_protocol.ffp_units}u FFP
            </p>
            <p className="mt-1 text-xs leading-relaxed text-ink-2">{survivalData.mtp_protocol.rationale}</p>
          </div>

          <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-ink-2">
            <ShieldCheck {...ICON} className="mt-0.5 shrink-0 text-ink-icon" />
            <span data-testid="m09-honesty-note">{survivalData.honesty_note}</span>
          </p>
        </Card>
      </div>

      {/* ====================================================================
       * BOTTOM SECTION: M-10 Spatio-Temporal Hawkes NH-16 Ambulance Staging
       * ==================================================================== */}
      <Card className="mt-6">
        <CardTitle
          subtitle="Self-exciting spatio-temporal crash intensity λ(s) & minimax 108 ALS + VEERA fleet pre-positioning across 96 km NH-16"
          aside={
            <div className="flex flex-wrap items-center gap-3">
              <Badge tone="ready">
                -{stagingData.summary.mean_eta_saved_min.toFixed(1)} min mean ETA
              </Badge>
              <span className="inline-flex items-center gap-2 font-mono text-xs tabular text-ink-muted">
                <span
                  className={`inline-block size-2 rounded-pill ${
                    stagingSource === "live" ? "bg-sealed" : "bg-ink-muted"
                  }`}
                  aria-hidden="true"
                />
                Platinum-10: {formatPct(stagingData.summary.platinum_10_coverage_baseline, 0)} →{" "}
                {formatPct(stagingData.summary.platinum_10_coverage_staged, 0)}
              </span>
            </div>
          }
        >
          M-10 Hawkes NH-16 ambulance pre-positioning optimizer
        </CardTitle>

        {/* Condition + IST Hour Selector Bar */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Corridor weather and visibility">
            {STAGING_CONDITIONS.map((c) => {
              const active = condition === c.id;
              return (
                <Pill
                  key={c.id}
                  size="sm"
                  tone={active ? "primary" : "chip"}
                  className="min-h-[44px] sm:min-h-[36px]"
                  aria-pressed={active}
                  icon={c.icon}
                  onClick={() => setCondition(c.id)}
                >
                  {c.label}
                </Pill>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Corridor hour in IST">
            {STAGING_HOURS.map((h) => {
              const active = hourIst === h.hour;
              return (
                <Pill
                  key={h.hour}
                  size="sm"
                  tone={active ? "sky" : "chip"}
                  className="min-h-[44px] sm:min-h-[36px]"
                  aria-pressed={active}
                  onClick={() => setHourIst(h.hour)}
                >
                  {h.label}
                </Pill>
              );
            })}
          </div>
        </div>

        {/* 7/5 Split: 96 km Risk Profile SVG + Repositioned 108 ALS & VEERA Table */}
        <div className="grid items-start gap-6 xl:grid-cols-12">
          {/* Left 7 cols: 96 km NH-16 Risk Intensity Profile */}
          <div className="xl:col-span-7">
            <svg
              viewBox={`0 0 ${stageSvg.W} ${stageSvg.H}`}
              role="img"
              aria-label={`96 km NH-16 crash risk intensity profile from Balugaon km 0 to SCB Cuttack km 96 under ${condition}`}
              className="w-full rounded-2xl bg-surface-subtle"
            >
              {[0, 0.5, 1].map((r) => {
                const y = stageSvg.yOf(r);
                return (
                  <g key={r}>
                    <line
                      x1={stageSvg.padL}
                      x2={stageSvg.W - stageSvg.padR}
                      y1={y}
                      y2={y}
                      stroke="var(--border-hairline)"
                      strokeWidth="1"
                    />
                    <text
                      x={stageSvg.padL - 8}
                      y={y + 4}
                      textAnchor="end"
                      fill="var(--ink-muted)"
                      fontSize="11"
                      fontFamily="var(--font-mono)"
                    >
                      {r.toFixed(1)}
                    </text>
                  </g>
                );
              })}

              {stageSvg.areaPath ? (
                <path d={stageSvg.areaPath} fill="var(--state-p1-critical)" opacity="0.12" />
              ) : null}

              {stageSvg.linePath ? (
                <path
                  d={stageSvg.linePath}
                  fill="none"
                  stroke="var(--state-p1-critical)"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
              ) : null}

              {/* Top Hotspot Callouts (sorted along chainage on 4 disjoint Y bands - zero label collision) */}
              {[...stagingData.hotspots.slice(0, 4)]
                .sort((a, b) => a.km - b.km)
                .map((hs, idx) => {
                  const x = stageSvg.xOf(hs.km);
                  const y = stageSvg.yOf(hs.risk_intensity);
                  const tierBands = [
                    stageSvg.padT + 12,
                    stageSvg.padT + 30,
                    stageSvg.padT + 48,
                    stageSvg.H - stageSvg.padB - 10,
                  ] as const;
                  const labelY = tierBands[idx % tierBands.length]!;
                  const anchor = hs.km < 20 ? "start" : hs.km > 76 ? "end" : "middle";
                  const textX =
                    anchor === "start"
                      ? Math.max(stageSvg.padL + 4, x + 5)
                      : anchor === "end"
                        ? Math.min(stageSvg.W - stageSvg.padR - 4, x - 5)
                        : Math.max(stageSvg.padL + 36, Math.min(stageSvg.W - stageSvg.padR - 36, x));
                  return (
                    <g key={`${hs.name}-${hs.km}`}>
                      <line
                        x1={x}
                        x2={x}
                        y1={Math.min(y, labelY)}
                        y2={stageSvg.H - stageSvg.padB}
                        stroke="var(--state-p2-urgent)"
                        strokeWidth="1"
                        strokeDasharray="3 2"
                      />
                      <circle
                        cx={x}
                        cy={y}
                        r="4"
                        fill="var(--state-p1-critical)"
                        stroke="var(--bg-surface)"
                        strokeWidth="1.5"
                      />
                      <text
                        x={textX}
                        y={labelY}
                        textAnchor={anchor}
                        fill="var(--ink-primary)"
                        fontSize="11"
                        fontWeight="500"
                      >
                        {hs.name}
                      </text>
                    </g>
                  );
                })}

              {/* Chainage Axis Labels */}
              {[
                { km: 0, label: "Balugaon km 0" },
                { km: 24, label: "km 24" },
                { km: 48, label: "Bhubaneswar km 48" },
                { km: 72, label: "km 72" },
                { km: 96, label: "SCB Cuttack km 96" },
              ].map((tick, i, arr) => (
                <text
                  key={tick.km}
                  x={stageSvg.xOf(tick.km)}
                  y={stageSvg.H - 9}
                  textAnchor={i === 0 ? "start" : i === arr.length - 1 ? "end" : "middle"}
                  fill="var(--ink-muted)"
                  fontSize="11"
                  fontFamily="var(--font-mono)"
                >
                  {tick.label}
                </text>
              ))}
            </svg>

            {/* Hotspot Hazard Hairline Grid (zero nested rounded-rectangle boxes) */}
            <div className="mt-4 grid divide-y divide-border-subtle border-t border-border-subtle sm:grid-cols-2 sm:divide-y-0 sm:divide-x">
              {stagingData.hotspots.slice(0, 4).map((hs, i) => (
                <div
                  key={`${hs.name}-${hs.km}-row`}
                  className={`flex items-center justify-between gap-2 py-3 text-xs ${
                    i % 2 === 0 ? "sm:pr-4" : "sm:pl-4"
                  } ${i >= 2 ? "sm:border-t sm:border-border-subtle" : ""}`}
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">
                      {hs.name} <span className="font-mono text-ink-muted">· km {hs.km.toFixed(0)}</span>
                    </p>
                    <p className="text-[11px] leading-snug text-ink-muted">{hs.primary_hazard}</p>
                  </div>
                  <span
                    className={`shrink-0 font-mono text-xs font-medium tabular ${
                      hs.risk_intensity >= 0.75 ? "text-p1" : "text-p2"
                    }`}
                  >
                    λ {hs.risk_intensity.toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Right 5 cols: Repositioned 108 ALS & VEERA Staging Table */}
          <div className="xl:col-span-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="inline-flex items-center gap-2 text-xs font-medium text-ink">
                <Navigation {...ICON} className="text-ink-icon" />
                Repositioned 108 ALS &amp; VEERA staging plan
              </h3>
              <span className="font-mono text-xs tabular text-ink-muted">
                {stagingData.summary.units_repositioned} units staged
              </span>
            </div>

            <div
              className="overflow-x-auto overscroll-contain border-t border-border-subtle pt-2"
              tabIndex={0}
              role="region"
              aria-label="108 ALS and VEERA pre-positioning staging table"
            >
              <table className="w-full min-w-[380px] text-left text-xs">
                <thead className="text-[11px] text-ink-muted">
                  <tr className="border-b border-border-subtle">
                    <th scope="col" className="pb-2 pr-2 font-medium">Unit &amp; sector</th>
                    <th scope="col" className="pb-2 pl-3 pr-2 text-right font-medium whitespace-nowrap">Baseline → Staged</th>
                    <th scope="col" className="pb-2 pl-3 text-right font-medium whitespace-nowrap">Saved</th>
                  </tr>
                </thead>
                <tbody>
                  {stagingData.staging_plan.slice(0, 6).map((u) => {
                    const isVeera = u.unit_class.toUpperCase().includes("VEERA");
                    return (
                      <tr key={u.unit_id} className="border-b border-border-subtle last:border-0">
                        <th scope="row" className="py-2 pr-2 font-normal">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-medium text-ink">{u.unit_id}</span>
                            <Badge tone={isVeera ? "urgent" : "info"}>
                              {isVeera ? "VEERA extrication" : u.unit_class}
                            </Badge>
                          </div>
                          <div className="mt-0.5 text-[11px] text-ink-muted">{u.target_sector}</div>
                        </th>
                        <td className="py-2 pl-3 pr-2 text-right font-mono tabular whitespace-nowrap text-ink-2">
                          {u.baseline_eta_min.toFixed(1)}m →{" "}
                          <span className="font-semibold text-ink">{u.staged_eta_min.toFixed(1)}m</span>
                        </td>
                        <td className="py-2 pl-3 text-right font-mono font-semibold tabular whitespace-nowrap text-p3">
                          -{u.eta_saved_min.toFixed(1)}m
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="mt-3 flex items-center justify-between gap-2 border-t border-border-subtle pt-3 text-xs">
              <span className="inline-flex items-center gap-2 text-ink-2">
                <HeartPulse {...ICON} className="text-ink-icon" />
                Corridor Platinum-10 reach
              </span>
              <span className="font-mono font-semibold tabular text-p3">
                {formatPct(stagingData.summary.platinum_10_coverage_baseline, 0)} →{" "}
                {formatPct(stagingData.summary.platinum_10_coverage_staged, 0)}
              </span>
            </div>

            <p data-testid="m10-honesty-note" className="mt-3 text-xs leading-relaxed text-ink-muted">
              {stagingData.honesty_note}
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}
