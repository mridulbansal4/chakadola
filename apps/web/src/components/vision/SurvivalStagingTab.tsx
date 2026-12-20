"use client";

import { CloudFog, CloudRain, Droplets, HeartPulse, Moon, Navigation, ShieldCheck, Sun } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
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
  { hour: 9, label: "09:00 IST" },
  { hour: 18, label: "18:00 IST" },
  { hour: 22, label: "22:00 IST" },
] as const;

export function SurvivalStagingTab() {
  /* ---------------- M-09 Survival State ---------------- */
  const [params, setParams] = useState<SurvivalParams>({
    delta_v_kmh: 50,
    airway_compromised: true,
    severe_hemorrhage: true,
    unconscious_tbi: true,
  });
  const [survivalData, setSurvivalData] = useState<SurvivalResponse>(() =>
    computeFallbackSurvivalCurve({
      delta_v_kmh: 50,
      airway_compromised: true,
      severe_hemorrhage: true,
      unconscious_tbi: true,
    }),
  );
  const [survivalSource, setSurvivalSource] = useState<"live" | "fallback">("fallback");
  const survivalAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    survivalAbortRef.current?.abort();
    const ctrl = new AbortController();
    survivalAbortRef.current = ctrl;

    setSurvivalData(computeFallbackSurvivalCurve(params));

    apiRequest<unknown>("/api/v1/ml/survival-curve", {
      method: "POST",
      body: {
        delta_v_kmh: params.delta_v_kmh,
        peak_g: Number((params.delta_v_kmh * 0.14).toFixed(1)),
        airway_compromised: params.airway_compromised,
        severe_hemorrhage: params.severe_hemorrhage,
        unconscious_tbi: params.unconscious_tbi,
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

    return () => ctrl.abort();
  }, [params]);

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
    const H = 264;
    const padL = 44;
    const padR = 20;
    const padT = 18;
    const padB = 30;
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

    const cliffIdx = mins.findIndex((m) => m >= 14);
    const cliffMin = cliffIdx >= 0 ? mins[cliffIdx]! : 14;
    const cliffY =
      cliffIdx >= 0
        ? survivalData.curves.euclidean_double_transfer[cliffIdx] ?? 0.65
        : 0.65;

    return { W, H, padL, padR, padT, padB, plotW, plotH, maxMin, xOf, yOf, eucPath, dirPath, pitPath, optArea, cliffMin, cliffY };
  }, [survivalData]);

  /* ---------------- M-10 SVG Geometry ---------------- */
  const stageSvg = useMemo(() => {
    const W = 640;
    const H = 224;
    const padL = 42;
    const padR = 18;
    const padT = 22;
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
              <span className="inline-flex items-center gap-1.5 font-mono text-xs text-ink-muted">
                <span
                  className={`inline-block size-1.5 rounded-pill ${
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

          {/* Interactive Parameter Pills */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Impact delta-v selector">
              <span className="mr-1 text-xs font-medium text-ink-muted">Δv</span>
              {DELTA_V_OPTIONS.map((dv) => {
                const active = params.delta_v_kmh === dv;
                return (
                  <Pill
                    key={dv}
                    size="sm"
                    tone={active ? "primary" : "chip"}
                    aria-pressed={active}
                    onClick={() => setParams((p) => ({ ...p, delta_v_kmh: dv }))}
                  >
                    {dv} km/h
                  </Pill>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Physiological syndrome flags">
              <Pill
                size="sm"
                tone={params.airway_compromised ? "critical" : "chip"}
                aria-pressed={params.airway_compromised}
                onClick={() => setParams((p) => ({ ...p, airway_compromised: !p.airway_compromised }))}
              >
                Airway obstructed
              </Pill>
              <Pill
                size="sm"
                tone={params.severe_hemorrhage ? "critical" : "chip"}
                aria-pressed={params.severe_hemorrhage}
                onClick={() => setParams((p) => ({ ...p, severe_hemorrhage: !p.severe_hemorrhage }))}
              >
                Severe hemorrhage
              </Pill>
              <Pill
                size="sm"
                tone={params.unconscious_tbi ? "critical" : "chip"}
                aria-pressed={params.unconscious_tbi}
                onClick={() => setParams((p) => ({ ...p, unconscious_tbi: !p.unconscious_tbi }))}
              >
                Unconscious TBI
              </Pill>
            </div>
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
              y={survSvg.padT + 12}
              textAnchor="middle"
              fill="var(--accent-link)"
              fontSize="9"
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
                    x={survSvg.padL - 7}
                    y={y + 3.5}
                    textAnchor="end"
                    fill="var(--ink-muted)"
                    fontSize="9.5"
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

            {/* Secondary-transfer mortality cliff marker */}
            <g>
              <line
                x1={survSvg.xOf(survSvg.cliffMin)}
                x2={survSvg.xOf(survSvg.cliffMin)}
                y1={survSvg.yOf(survSvg.cliffY)}
                y2={survSvg.H - survSvg.padB}
                stroke="var(--state-p1-critical)"
                strokeWidth="1.1"
                strokeDasharray="2 2"
              />
              <circle
                cx={survSvg.xOf(survSvg.cliffMin)}
                cy={survSvg.yOf(survSvg.cliffY)}
                r="3.8"
                fill="var(--state-p1-critical)"
              />
              <text
                x={survSvg.xOf(survSvg.cliffMin) + 6}
                y={Math.min(survSvg.H - survSvg.padB - 10, survSvg.yOf(survSvg.cliffY) + 14)}
                fill="var(--state-p1-critical)"
                fontSize="9.5"
                fontFamily="var(--font-mono)"
              >
                Non-CT CHC drop → secondary transfer cliff (1.65x TBI hazard)
              </text>
            </g>

            {/* Chakadola OT arrival marker */}
            <g>
              <line
                x1={survSvg.xOf(survivalData.milestones.chakadola_ot_min)}
                x2={survSvg.xOf(survivalData.milestones.chakadola_ot_min)}
                y1={survSvg.padT}
                y2={survSvg.H - survSvg.padB}
                stroke="var(--accent-indigo)"
                strokeWidth="1"
                strokeDasharray="3 3"
                opacity="0.65"
              />
              <text
                x={survSvg.xOf(survivalData.milestones.chakadola_ot_min) + 4}
                y={survSvg.padT + 24}
                fill="var(--accent-indigo)"
                fontSize="9"
                fontFamily="var(--font-mono)"
              >
                TPL CT+OT ({survivalData.milestones.chakadola_ot_min.toFixed(0)}m)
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
                fontSize="9.5"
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
              <p className="mt-1.5 font-mono text-xl font-semibold tabular text-ink">
                {formatPct(survivalData.survival_at_60m.chakadola, 1)}
              </p>
              <span className="text-[11px] text-ink-muted">60-min survival</span>
            </div>

            <div className="py-2 sm:px-4 sm:py-0">
              <div className="flex items-center gap-2 text-xs text-ink-2">
                <span className="inline-block h-0.5 w-4 bg-sealed" aria-hidden="true" />
                8-min CHC airway pit-stop
              </div>
              <p className="mt-1.5 font-mono text-xl font-semibold tabular text-ink">
                {formatPct(survivalData.survival_at_60m.pitstop, 1)}
              </p>
              <span className="text-[11px] text-ink-muted">Stabilize-and-roll (R-02)</span>
            </div>

            <div className="py-2 sm:py-0 sm:pl-4">
              <div className="flex items-center gap-2 text-xs text-ink-2">
                <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-p1" aria-hidden="true" />
                Legacy Euclidean 108
              </div>
              <p className="mt-1.5 font-mono text-xl font-semibold tabular text-p1">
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
            <p className="mt-1.5 font-mono text-xs tabular text-ink-muted">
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
                <div className="mt-1 h-1.5 w-full overflow-clip rounded-pill bg-chip" aria-hidden="true">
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
            <p className="mt-1.5 font-mono text-base font-semibold tabular text-ink">
              {survivalData.mtp_protocol.o_neg_prbc_units}u O-neg PRBC + {survivalData.mtp_protocol.ffp_units}u FFP
            </p>
            <p className="mt-1 text-xs leading-relaxed text-ink-2">{survivalData.mtp_protocol.rationale}</p>
          </div>

          <p className="mt-3 flex items-start gap-2 text-[11.5px] leading-relaxed text-ink-muted">
            <ShieldCheck {...ICON} className="mt-0.5 shrink-0 text-ink-icon" />
            <span>
              R-01 clinical lock: mechanistic physiological hazard telemetry only — zero free-form LLM treatment advice
            </span>
          </p>
        </Card>
      </div>

      {/* ====================================================================
       * BOTTOM SECTION: M-10 Spatio-Temporal Hawkes NH-16 Ambulance Staging
       * ==================================================================== */}
      <Card className="mt-6">
        <CardTitle
          subtitle="Self-exciting spatio-temporal crash intensity λ(s) & minimax 108 ALS fleet pre-positioning across 96 km NH-16"
          aside={
            <div className="flex flex-wrap items-center gap-3">
              <Badge tone="ready">
                -{stagingData.summary.mean_eta_saved_min.toFixed(1)} min mean ETA
              </Badge>
              <span className="inline-flex items-center gap-1.5 font-mono text-xs tabular text-ink-muted">
                <span
                  className={`inline-block size-1.5 rounded-pill ${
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
                  aria-pressed={active}
                  icon={c.icon}
                  onClick={() => setCondition(c.id)}
                >
                  {c.label}
                </Pill>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Corridor hour in IST">
            {STAGING_HOURS.map((h) => {
              const active = hourIst === h.hour;
              return (
                <Pill
                  key={h.hour}
                  size="sm"
                  tone={active ? "sky" : "chip"}
                  aria-pressed={active}
                  onClick={() => setHourIst(h.hour)}
                >
                  {h.label}
                </Pill>
              );
            })}
          </div>
        </div>

        {/* 7/5 Split: 96 km Risk Profile SVG + Repositioned 108 ALS Table */}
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
                      x={stageSvg.padL - 6}
                      y={y + 3.5}
                      textAnchor="end"
                      fill="var(--ink-muted)"
                      fontSize="9.5"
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

              {/* Top Hotspot Callouts */}
              {stagingData.hotspots.slice(0, 4).map((hs, idx) => {
                const x = stageSvg.xOf(hs.km);
                const y = stageSvg.yOf(hs.risk_intensity);
                const labelY = idx % 2 === 0 ? Math.max(stageSvg.padT + 10, y - 9) : Math.min(stageSvg.H - stageSvg.padB - 8, y + 15);
                return (
                  <g key={`${hs.name}-${hs.km}`}>
                    <line
                      x1={x}
                      x2={x}
                      y1={y}
                      y2={stageSvg.H - stageSvg.padB}
                      stroke="var(--state-p2-urgent)"
                      strokeWidth="1"
                      strokeDasharray="3 2"
                    />
                    <circle cx={x} cy={y} r="4" fill="var(--state-p1-critical)" stroke="var(--bg-surface)" strokeWidth="1.5" />
                    <text
                      x={Math.max(stageSvg.padL + 24, Math.min(stageSvg.W - stageSvg.padR - 28, x))}
                      y={labelY}
                      textAnchor="middle"
                      fill="var(--ink-primary)"
                      fontSize="9.5"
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
                  fontSize="9.5"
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
                  className={`flex items-center justify-between gap-2 py-2.5 text-xs ${
                    i % 2 === 0 ? "sm:pr-4" : "sm:pl-4"
                  } ${i >= 2 ? "sm:border-t sm:border-border-subtle" : ""}`}
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">
                      {hs.name} <span className="font-mono text-ink-muted">· km {hs.km.toFixed(0)}</span>
                    </p>
                    <p className="truncate text-[11px] text-ink-muted">{hs.primary_hazard}</p>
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
            <div className="mb-2.5 flex items-center justify-between gap-2">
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
              aria-label="108 ALS pre-positioning staging table"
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
                  {stagingData.staging_plan.slice(0, 6).map((u) => (
                    <tr key={u.unit_id} className="border-b border-border-subtle last:border-0">
                      <th scope="row" className="py-2.5 pr-2 font-normal">
                        <div className="font-mono font-medium text-ink">{u.unit_id}</div>
                        <div className="text-[11px] text-ink-muted">{u.target_sector}</div>
                      </th>
                      <td className="py-2.5 pl-3 pr-2 text-right font-mono tabular whitespace-nowrap text-ink-2">
                        {u.baseline_eta_min.toFixed(1)}m →{" "}
                        <span className="font-semibold text-ink">{u.staged_eta_min.toFixed(1)}m</span>
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono font-semibold tabular whitespace-nowrap text-p3">
                        -{u.eta_saved_min.toFixed(1)}m
                      </td>
                    </tr>
                  ))}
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
          </div>
        </div>
      </Card>
    </div>
  );
}
