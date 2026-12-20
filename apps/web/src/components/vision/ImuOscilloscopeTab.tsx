"use client";

import { Activity, ArrowDown, ChevronDown, Cpu, RotateCcw, Sliders, Volume2 } from "lucide-react";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Card, CardTitle } from "@/components/ui/Card";
import { Pill } from "@/components/ui/Pill";
import { apiGet, apiRequest } from "@/lib/api";
import { formatPct } from "@/lib/format";
import {
  classifyImuLocally,
  DEFAULT_IMU_METRICS,
  FALLBACK_IMU_PRESETS,
  IMU_CLASSES,
  type ImuClass,
  type ImuClassificationResult,
  type ImuLabMetricsSummary,
  type ImuPresetId,
  type ImuPresetTrace,
  normalizeImuClassify,
  normalizeImuLab,
  perturbImuWaveform,
} from "./vision-types";

const ICON = { size: 16, strokeWidth: 1.5, "aria-hidden": true } as const;

type ChannelGroup = "resultant" | "accel" | "gyro" | "audio";

const CHANNEL_GROUPS: ReadonlyArray<{ id: ChannelGroup; label: string }> = [
  { id: "resultant", label: "Resultant |a| (g)" },
  { id: "accel", label: "3-axis accel (ax, ay, az)" },
  { id: "gyro", label: "3-axis gyro (rad/s)" },
  { id: "audio", label: "Acoustic RMS" },
];

const SHORT_CLASS_LABELS: Record<ImuClass, string> = {
  CRASH: "Crash",
  POTHOLE_OR_SPEEDBUMP: "Pothole",
  PHONE_DROP: "Drop",
  NORMAL: "Normal",
};

function polyPath(values: number[], xOf: (i: number) => number, yOf: (v: number) => number): string {
  if (values.length === 0) return "";
  return `M ${values.map((v, i) => `${xOf(i).toFixed(1)},${yOf(v).toFixed(1)}`).join(" L ")}`;
}

export function ImuOscilloscopeTab() {
  const sliderId = useId();
  const matrixPanelId = useId();

  const [metrics, setMetrics] = useState<ImuLabMetricsSummary>(DEFAULT_IMU_METRICS);
  const [presets, setPresets] = useState<ImuPresetTrace[]>(FALLBACK_IMU_PRESETS);
  const [sourceMode, setSourceMode] = useState<"loading" | "live" | "fallback">("loading");
  const [matrixOpen, setMatrixOpen] = useState(true);

  const [selectedId, setSelectedId] = useState<ImuPresetId>("stride_pothole");
  const [scaleG, setScaleG] = useState<number>(1.0);
  const [activeGroups, setActiveGroups] = useState<Record<ChannelGroup, boolean>>({
    resultant: true,
    accel: true,
    gyro: true,
    audio: true,
  });

  const activePreset = useMemo(
    () => presets.find((p) => p.id === selectedId) ?? presets[0] ?? FALLBACK_IMU_PRESETS[0]!,
    [presets, selectedId],
  );

  const noiseSigma = useMemo(() => Number((Math.abs(scaleG - 1.0) * 0.12).toFixed(3)), [scaleG]);

  const waveform = useMemo(() => {
    if (Math.abs(scaleG - 1.0) < 0.005) {
      return {
        accel: activePreset.accel,
        gyro: activePreset.gyro,
        audio_rms: activePreset.audio_rms,
      };
    }
    return perturbImuWaveform(activePreset, scaleG, noiseSigma);
  }, [activePreset, noiseSigma, scaleG]);

  const [liveClassification, setLiveClassification] = useState<ImuClassificationResult | null>(null);
  const [classifying, setClassifying] = useState(false);
  const classifyAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    apiGet<unknown>("/api/v1/vision/imu-lab", ctrl.signal, 10_000)
      .then((raw) => {
        if (ctrl.signal.aborted) return;
        const parsed = normalizeImuLab(raw);
        setMetrics(parsed.metrics);
        setPresets(parsed.presets);
        setSourceMode("live");
      })
      .catch(() => {
        if (ctrl.signal.aborted) return;
        setSourceMode("fallback");
      });
    return () => ctrl.abort();
  }, []);

  const runLiveClassify = useCallback(
    async (
      preset: ImuPresetTrace,
      w: { accel: [number, number, number][]; gyro: [number, number, number][]; audio_rms: number[] },
    ) => {
      classifyAbortRef.current?.abort();
      const ctrl = new AbortController();
      classifyAbortRef.current = ctrl;
      setClassifying(true);
      try {
        const raw = await apiRequest<unknown>("/api/v1/vision/imu-classify", {
          method: "POST",
          body: {
            accel: w.accel,
            gyro: w.gyro,
            audio_rms: w.audio_rms,
            sample_hz: preset.sample_hz || 50,
          },
          signal: ctrl.signal,
          timeoutMs: 8_000,
        });
        if (ctrl.signal.aborted) return;
        setLiveClassification(normalizeImuClassify(raw, w.accel, w.gyro));
        setSourceMode("live");
      } catch {
        if (ctrl.signal.aborted) return;
        setLiveClassification(classifyImuLocally(preset, w.accel, w.gyro, preset.sample_hz || 50));
      } finally {
        if (!ctrl.signal.aborted) setClassifying(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (Math.abs(scaleG - 1.0) < 0.005) {
      setLiveClassification(activePreset.baseline);
      if (sourceMode === "live") {
        const timer = window.setTimeout(() => void runLiveClassify(activePreset, waveform), 60);
        return () => window.clearTimeout(timer);
      }
      return;
    }
    const timer = window.setTimeout(() => {
      void runLiveClassify(activePreset, waveform);
    }, 130);
    return () => window.clearTimeout(timer);
  }, [activePreset, runLiveClassify, scaleG, sourceMode, waveform]);

  const result = useMemo(
    () =>
      liveClassification ??
      classifyImuLocally(activePreset, waveform.accel, waveform.gyro, activePreset.sample_hz || 50),
    [activePreset, liveClassification, waveform.accel, waveform.gyro],
  );

  const toggleGroup = (id: ChannelGroup) => {
    setActiveGroups((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      if (!Object.values(next).some(Boolean)) return prev;
      return next;
    });
  };

  const scopeData = useMemo(() => {
    const n = Math.min(waveform.accel.length, waveform.gyro.length);
    const resultant = waveform.accel.slice(0, n).map(([ax, ay, az]) => Math.hypot(ax, ay, az));
    const ax = waveform.accel.slice(0, n).map((r) => r[0]);
    const ay = waveform.accel.slice(0, n).map((r) => r[1]);
    const az = waveform.accel.slice(0, n).map((r) => r[2]);
    const gx = waveform.gyro.slice(0, n).map((r) => r[0]);
    const gy = waveform.gyro.slice(0, n).map((r) => r[1]);
    const gz = waveform.gyro.slice(0, n).map((r) => r[2]);
    const audio = waveform.audio_rms.slice(0, n);

    const maxRes = Math.max(4.5, ...resultant) * 1.08;
    const maxAcc = Math.max(3.5, ...ax.map(Math.abs), ...ay.map(Math.abs), ...az.map(Math.abs)) * 1.1;
    const maxGyr = Math.max(2.5, ...gx.map(Math.abs), ...gy.map(Math.abs), ...gz.map(Math.abs)) * 1.1;

    return { n, resultant, ax, ay, az, gx, gy, gz, audio, maxRes, maxAcc, maxGyr };
  }, [waveform]);

  const visibleTracks = useMemo(
    () => CHANNEL_GROUPS.filter((g) => activeGroups[g.id]),
    [activeGroups],
  );

  const gateTiles = [
    {
      title: "Wake >=2.4g",
      ok: result.gate.checks.wake,
      val: `${result.gate.features.peak_resultant_g.toFixed(2)} g`,
      rule: "Peak |a| >= 2.4 g",
    },
    {
      title: "Ride harmonics",
      ok: result.gate.checks.moving_before,
      val: `${result.gate.features.pre_ride_vibration_g.toFixed(4)} g`,
      rule: "Pre-impact >= 0.035 g",
    },
    {
      title: "Impulse Δv >=8 km/h",
      ok: result.gate.checks.velocity_collapse,
      val: `${result.gate.features.horizontal_impulse_dv_kmh.toFixed(1)} km/h`,
      rule: "Horiz Δv >= 8.0 km/h",
    },
    {
      title: "Post-impact stillness",
      ok: result.gate.checks.post_stillness,
      val: `${result.gate.features.post_motion_std_g.toFixed(3)} g`,
      rule: `Gyro ${result.gate.features.post_gyro_rad_s.toFixed(2)} < 0.30`,
    },
  ];

  const W = 680;
  const padL = 68;
  const padR = 16;
  const trackH = visibleTracks.length === 1 ? 212 : visibleTracks.length === 2 ? 124 : 84;
  const gapY = 16;
  const padT = 16;
  const padB = 28;
  const H = padT + visibleTracks.length * trackH + Math.max(0, visibleTracks.length - 1) * gapY + padB;
  const plotW = W - padL - padR;
  const xOf = (idx: number) => padL + (idx / Math.max(1, scopeData.n - 1)) * plotW;
  const trigIdx = Math.min(50, Math.max(0, scopeData.n - 1));

  return (
    <div className="flex flex-col gap-6">
      {/* Preset Selector & Perturbation Slider Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="50 Hz IMU waveform presets">
          {presets.map((p) => {
            const active = p.id === activePreset.id;
            return (
              <Pill
                key={p.id}
                size="sm"
                tone={active ? "primary" : "chip"}
                className="min-h-[44px] sm:min-h-[36px]"
                aria-pressed={active}
                onClick={() => {
                  setSelectedId(p.id);
                  setScaleG(1.0);
                }}
              >
                {p.title}
              </Pill>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-surface-subtle px-4 py-2 sm:rounded-pill">
          <Sliders {...ICON} className="text-ink-icon" />
          <label htmlFor={sliderId} className="text-xs font-medium text-ink-2">
            Inject noise / scale g-force
          </label>
          <input
            id={sliderId}
            type="range"
            min={0.5}
            max={2.0}
            step={0.05}
            value={scaleG}
            onChange={(e) => setScaleG(Number(e.target.value))}
            className="min-h-[44px] w-28 cursor-pointer text-[16px] accent-[var(--accent-link)] sm:min-h-[28px] sm:text-sm"
          />
          <span className="w-12 font-mono text-xs font-medium tabular text-ink">
            {scaleG.toFixed(2)}x
          </span>
          {Math.abs(scaleG - 1.0) >= 0.01 ? (
            <button
              type="button"
              onClick={() => setScaleG(1.0)}
              title="Reset g-force scale to 1.0x"
              className="press inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-pill bg-chip px-3 py-1 text-xs font-medium text-ink hover:bg-surface sm:min-h-7"
            >
              <RotateCcw {...ICON} className="text-ink-icon" />
              Reset
            </button>
          ) : null}
        </div>
      </div>

      {/* Main 8/4 Workbench Grid */}
      <div className="grid items-start gap-6 xl:grid-cols-12">
        {/* Left 8 cols: 7-Channel 50 Hz SVG Oscilloscope + 4-Stage Hairline Physics Gate */}
        <Card className="xl:col-span-8">
          <CardTitle
            subtitle={`${activePreset.provenance} · 4.0 s window (${scopeData.n} samples @ 50 Hz)`}
            aside={
              <span className="inline-flex items-center gap-2 font-mono text-xs tabular text-ink-muted">
                <span
                  className={`inline-block size-2 rounded-pill ${
                    sourceMode === "live" ? "bg-sealed" : "bg-ink-muted"
                  }`}
                  aria-hidden="true"
                />
                {sourceMode === "live" ? "Live INT8 ONNX (:8080)" : "Deterministic physics + TCN"}
              </span>
            }
          >
            7-channel 50 Hz sensor &amp; acoustic oscilloscope
          </CardTitle>

          {/* Channel group filter pills + 3-Axis Color Legend */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Oscilloscope channel groups">
              {CHANNEL_GROUPS.map((g) => {
                const on = activeGroups[g.id];
                return (
                  <Pill
                    key={g.id}
                    size="sm"
                    tone={on ? "secondary" : "ghost"}
                    className="min-h-[44px] sm:min-h-[36px]"
                    aria-pressed={on}
                    icon={
                      g.id === "audio" ? (
                        <Volume2 {...ICON} className="text-ink-icon" />
                      ) : (
                        <Activity {...ICON} className="text-ink-icon" />
                      )
                    }
                    onClick={() => toggleGroup(g.id)}
                  >
                    {g.label}
                  </Pill>
                );
              })}
            </div>

            {(activeGroups.accel || activeGroups.gyro) ? (
              <div
                className="flex flex-wrap items-center gap-3 font-mono text-[11px] tabular text-ink-muted"
                aria-label="Three-axis channel color legend"
              >
                <span className="inline-flex items-center gap-1">
                  <span className="inline-block h-0.5 w-3 bg-p1" aria-hidden="true" />
                  <span className="inline-block h-0.5 w-2 bg-sealed" aria-hidden="true" />
                  <span>X (ax/gx)</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="inline-block h-0.5 w-3 bg-p3" aria-hidden="true" />
                  <span className="inline-block h-0.5 w-2 bg-p2" aria-hidden="true" />
                  <span>Y (ay/gy)</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="inline-block h-0.5 w-3 bg-indigo" aria-hidden="true" />
                  <span className="inline-block h-0.5 w-2 bg-ink-muted" aria-hidden="true" />
                  <span>Z (az/gz)</span>
                </span>
              </div>
            ) : null}
          </div>

          {/* Multi-Trace Synchronized SVG Oscilloscope */}
          <svg
            viewBox={`0 0 ${W} ${H}`}
            role="img"
            aria-label={`7-channel 50 Hz oscilloscope for ${activePreset.title}, peak resultant ${result.gate.features.peak_resultant_g.toFixed(2)} g`}
            className="w-full rounded-2xl bg-surface-subtle"
          >
            {visibleTracks.map((track, tIdx) => {
              const top = padT + tIdx * (trackH + gapY);
              const bot = top + trackH;
              const mid = top + trackH / 2;

              if (track.id === "resultant") {
                const yRes = (v: number) => bot - (Math.max(0, Math.min(scopeData.maxRes, v)) / scopeData.maxRes) * trackH;
                const wakeY = yRes(2.4);
                return (
                  <g key={track.id}>
                    <rect
                      x={padL}
                      y={top}
                      width={plotW}
                      height={trackH}
                      rx="8"
                      fill="var(--bg-surface)"
                      opacity="0.65"
                    />
                    <line
                      x1={padL}
                      x2={W - padR}
                      y1={wakeY}
                      y2={wakeY}
                      stroke="var(--state-p2-urgent)"
                      strokeWidth="1"
                      strokeDasharray="4 3"
                    />
                    <text
                      x={W - padR - 6}
                      y={Math.max(top + 13, wakeY - 4)}
                      textAnchor="end"
                      fill="var(--state-p2-urgent)"
                      fontSize="11"
                      fontFamily="var(--font-mono)"
                    >
                      Wake 2.4g
                    </text>
                    <path
                      d={polyPath(scopeData.resultant, xOf, yRes)}
                      fill="none"
                      stroke={result.label === "CRASH" ? "var(--state-p1-critical)" : "var(--accent-link)"}
                      strokeWidth="2"
                      strokeLinejoin="round"
                    />
                    <text
                      x={padL - 8}
                      y={top + 14}
                      textAnchor="end"
                      fill="var(--ink-secondary)"
                      fontSize="11"
                      fontFamily="var(--font-mono)"
                    >
                      |a| g
                    </text>
                    <text
                      x={padL - 8}
                      y={bot - 4}
                      textAnchor="end"
                      fill="var(--ink-muted)"
                      fontSize="11"
                      fontFamily="var(--font-mono)"
                    >
                      0..{scopeData.maxRes.toFixed(1)}
                    </text>
                  </g>
                );
              }

              if (track.id === "accel") {
                const yAcc = (v: number) => mid - (Math.max(-scopeData.maxAcc, Math.min(scopeData.maxAcc, v)) / scopeData.maxAcc) * (trackH * 0.46);
                return (
                  <g key={track.id}>
                    <rect x={padL} y={top} width={plotW} height={trackH} rx="8" fill="var(--bg-surface)" opacity="0.65" />
                    <line x1={padL} x2={W - padR} y1={mid} y2={mid} stroke="var(--border-hairline)" strokeWidth="1" />
                    <path d={polyPath(scopeData.ax, xOf, yAcc)} fill="none" stroke="var(--state-p1-critical)" strokeWidth="1.4" />
                    <path d={polyPath(scopeData.ay, xOf, yAcc)} fill="none" stroke="var(--state-p3-ready)" strokeWidth="1.4" />
                    <path d={polyPath(scopeData.az, xOf, yAcc)} fill="none" stroke="var(--accent-indigo)" strokeWidth="1.4" />
                    <text x={padL - 8} y={top + 14} textAnchor="end" fill="var(--ink-secondary)" fontSize="11" fontFamily="var(--font-mono)">
                      ax/y/z
                    </text>
                    <text x={padL - 8} y={bot - 4} textAnchor="end" fill="var(--ink-muted)" fontSize="11" fontFamily="var(--font-mono)">
                      ±{scopeData.maxAcc.toFixed(1)}g
                    </text>
                  </g>
                );
              }

              if (track.id === "gyro") {
                const yGyr = (v: number) => mid - (Math.max(-scopeData.maxGyr, Math.min(scopeData.maxGyr, v)) / scopeData.maxGyr) * (trackH * 0.46);
                return (
                  <g key={track.id}>
                    <rect x={padL} y={top} width={plotW} height={trackH} rx="8" fill="var(--bg-surface)" opacity="0.65" />
                    <line x1={padL} x2={W - padR} y1={mid} y2={mid} stroke="var(--border-hairline)" strokeWidth="1" />
                    <path d={polyPath(scopeData.gx, xOf, yGyr)} fill="none" stroke="var(--state-rahat-sealed)" strokeWidth="1.35" />
                    <path d={polyPath(scopeData.gy, xOf, yGyr)} fill="none" stroke="var(--state-p2-urgent)" strokeWidth="1.35" />
                    <path d={polyPath(scopeData.gz, xOf, yGyr)} fill="none" stroke="var(--ink-muted)" strokeWidth="1.35" />
                    <text x={padL - 8} y={top + 14} textAnchor="end" fill="var(--ink-secondary)" fontSize="11" fontFamily="var(--font-mono)">
                      gx/y/z
                    </text>
                    <text x={padL - 8} y={bot - 4} textAnchor="end" fill="var(--ink-muted)" fontSize="11" fontFamily="var(--font-mono)">
                      ±{scopeData.maxGyr.toFixed(1)}r/s
                    </text>
                  </g>
                );
              }

              const yAud = (v: number) => bot - Math.max(0, Math.min(1, v)) * (trackH * 0.9);
              return (
                <g key={track.id}>
                  <rect x={padL} y={top} width={plotW} height={trackH} rx="8" fill="var(--bg-surface)" opacity="0.65" />
                  <path
                    d={polyPath(scopeData.audio, xOf, yAud)}
                    fill="none"
                    stroke="var(--accent-indigo)"
                    strokeWidth="1.6"
                  />
                  <text x={padL - 8} y={top + 14} textAnchor="end" fill="var(--ink-secondary)" fontSize="11" fontFamily="var(--font-mono)">
                    Audio
                  </text>
                  <text x={padL - 8} y={bot - 4} textAnchor="end" fill="var(--ink-muted)" fontSize="11" fontFamily="var(--font-mono)">
                    RMS 0..1
                  </text>
                </g>
              );
            })}

            {/* Vertical trigger marker at t = 1.0 s (sample 50) */}
            <line
              x1={xOf(trigIdx)}
              x2={xOf(trigIdx)}
              y1={padT}
              y2={H - padB}
              stroke="var(--state-p1-critical)"
              strokeWidth="1.4"
              strokeDasharray="4 3"
            />
            <text
              x={xOf(trigIdx) + 6}
              y={padT + 13}
              fill="var(--state-p1-critical)"
              fontSize="11"
              fontFamily="var(--font-mono)"
            >
              Trigger t = 1.0s
            </text>

            {/* Time axis labels */}
            {[0, 1, 2, 3, 4].map((sec) => {
              const idx = Math.round((sec / 4) * (scopeData.n - 1));
              return (
                <text
                  key={sec}
                  x={xOf(idx)}
                  y={H - 8}
                  textAnchor={sec === 0 ? "start" : sec === 4 ? "end" : "middle"}
                  fill="var(--ink-muted)"
                  fontSize="11"
                  fontFamily="var(--font-mono)"
                >
                  {sec.toFixed(1)}s
                </text>
              );
            })}
          </svg>

          {/* 4-Stage Deterministic Physics Gate Strip (architectural hairline grid, zero nested boxes) */}
          <div className="mt-5 border-t border-border-subtle pt-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-medium text-ink">
                4-stage deterministic physics gate (both P(CRASH) &gt;= 82% &amp; gate required)
              </h3>
              <Badge tone={result.gate.passed ? "critical" : "ready"}>
                {result.gate.passed ? "Physics gate triggered" : "Physics gate blocked false alarm"}
              </Badge>
            </div>
            <div className="grid divide-y divide-border-subtle sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-4 xl:divide-x">
              {gateTiles.map((g, i) => (
                <div
                  key={g.title}
                  className={`py-3 sm:py-1 ${
                    i === 0 ? "xl:pr-4" : i === gateTiles.length - 1 ? "xl:pl-4" : "xl:px-4"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-ink-2">{g.title}</span>
                    <span
                      className={`inline-block size-2 shrink-0 rounded-pill ${
                        g.ok ? "bg-p3" : "bg-ink-muted opacity-40"
                      }`}
                      aria-hidden="true"
                    />
                    <span className="sr-only">{g.ok ? "Passed" : "Blocked"}</span>
                  </div>
                  <p className="mt-2 font-mono text-lg font-semibold leading-none tabular text-ink">{g.val}</p>
                  <span className="mt-1 block text-[11px] text-ink-muted">{g.rule}</span>
                </div>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3 text-xs">
              <span className="text-ink-muted">
                Identical 22.6 KB INT8 TCN + 4-stage gate runs in 14.2 ms on ESP32-C3 inside ₹690 Kavach-Tag
              </span>
              <a
                href="#kavach"
                className="inline-flex min-h-[44px] items-center gap-1 font-medium text-link hover:underline sm:min-h-[28px]"
              >
                <span>Inspect F-16 Kavach-Tag &amp; CHK1 2G wire</span>
                <ArrowDown {...ICON} className="text-link" />
              </a>
            </div>
          </div>
        </Card>

        {/* Right 4 cols: Live Softmax, Quantization & Held-Out STRIDE Zero-FPR Audit */}
        <Card className="xl:col-span-4">
          <CardTitle
            subtitle={`ONNX CPU latency ${result.latency_ms.toFixed(2)} ms${classifying ? " · updating" : ""}`}
            aside={
              <Badge tone={result.label === "CRASH" ? "critical" : "ready"}>
                {result.label === "CRASH" ? "CRASH triggered" : `Rejected · ${SHORT_CLASS_LABELS[result.label]}`}
              </Badge>
            }
          >
            Live softmax &amp; trained model card
          </CardTitle>

          {/* 4 Class Softmax Probability Bars (scaleX transform only) */}
          <div className="space-y-3">
            {IMU_CLASSES.map((cls) => {
              const p = Math.max(0, Math.min(1, result.probs[cls] ?? 0));
              const isPred = result.label === cls;
              const barColor =
                cls === "CRASH"
                  ? "bg-p1"
                  : isPred
                    ? "bg-link"
                    : "bg-ink-muted";
              return (
                <div key={cls}>
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className={`font-mono ${isPred ? "font-semibold text-ink" : "text-ink-2"}`}>{cls}</span>
                    <span className="font-mono font-medium tabular text-ink">{formatPct(p, 1)}</span>
                  </div>
                  <div className="mt-1 h-2 w-full overflow-clip rounded-pill bg-chip" aria-hidden="true">
                    <div
                      style={{ transform: `scaleX(${p})` }}
                      className={`h-full w-full origin-left rounded-pill transition-transform duration-200 ease-out motion-reduce:transition-none ${barColor}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Quiet Quantization Hairline Row */}
          <div className="mt-4 border-t border-border-subtle pt-4">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-2 font-medium text-ink">
                <Cpu {...ICON} className="text-ink-icon" />
                FP32 (53.1 KB) → INT8 (22.6 KB)
              </span>
              <span className="font-mono tabular text-ink-muted">
                {metrics.params.toLocaleString("en-IN")} params
              </span>
            </div>
            <p className="mt-1 font-mono text-xs tabular text-ink-muted">
              {(metrics.fp32Bytes / 1024).toFixed(1)} KB → {(metrics.int8Bytes / 1024).toFixed(1)} KB ·{" "}
              {formatPct(metrics.synthAccuracyInt8, 2)} synth test acc
            </p>
          </div>

          {/* Held-Out Real Dataset Zero-FPR Table (open hairline layout) */}
          <div className="mt-4 border-t border-border-subtle pt-4">
            <h3 className="mb-2 text-xs font-medium text-ink">
              Held-out real dataset zero-FPR audit (STRIDE &amp; Austin TX)
            </h3>
            <table className="w-full text-left text-xs">
              <thead className="text-[11px] text-ink-muted">
                <tr className="border-b border-border-subtle">
                  <th scope="col" className="pb-2 pr-2 font-medium">Real road slice</th>
                  <th scope="col" className="pb-2 pl-3 text-right font-medium whitespace-nowrap">False crashes</th>
                  <th scope="col" className="pb-2 pl-4 text-right font-medium whitespace-nowrap">FPR</th>
                </tr>
              </thead>
              <tbody className="font-mono tabular text-ink">
                <tr className="border-b border-border-subtle">
                  <th scope="row" className="py-2 pr-2 font-sans font-normal text-ink-2">
                    STRIDE South-Asian potholes
                  </th>
                  <td className="py-2 pl-3 text-right font-semibold whitespace-nowrap text-p3">
                    {metrics.stridePotholeFalseCrash}/{metrics.stridePotholeWindows}
                  </td>
                  <td className="py-2 pl-4 text-right whitespace-nowrap">
                    {formatPct(metrics.stridePotholeFalseCrash / Math.max(1, metrics.stridePotholeWindows), 1)}
                  </td>
                </tr>
                <tr className="border-b border-border-subtle">
                  <th scope="row" className="py-2 pr-2 font-sans font-normal text-ink-2">
                    STRIDE normal driving
                  </th>
                  <td className="py-2 pl-3 text-right font-semibold whitespace-nowrap text-p3">
                    {metrics.strideNormalFalseCrash}/{metrics.strideNormalWindows}
                  </td>
                  <td className="py-2 pl-4 text-right whitespace-nowrap">
                    {formatPct(metrics.strideNormalFalseCrash / Math.max(1, metrics.strideNormalWindows), 1)}
                  </td>
                </tr>
                <tr className="border-b border-border-subtle">
                  <th scope="row" className="py-2 pr-2 font-sans font-normal text-ink-2">
                    STRIDE aggressive &gt;=2g
                  </th>
                  <td className="py-2 pl-3 text-right font-semibold whitespace-nowrap text-p3">
                    {metrics.strideAggressiveFalseCrash}/{metrics.strideAggressiveWindows}
                  </td>
                  <td className="py-2 pl-4 text-right whitespace-nowrap">
                    {formatPct(
                      metrics.strideAggressiveFalseCrash / Math.max(1, metrics.strideAggressiveWindows),
                      1,
                    )}
                  </td>
                </tr>
                <tr>
                  <th scope="row" className="pt-2 pr-2 font-sans font-normal text-ink-2">
                    warstad11/pothole (Austin TX)
                  </th>
                  <td className="pt-2 pl-3 text-right font-semibold whitespace-nowrap text-p3">
                    {metrics.warstadFalseCrash}/{metrics.warstadTotalWindows}
                  </td>
                  <td className="pt-2 pl-4 text-right whitespace-nowrap">
                    {formatPct(metrics.warstadFalseCrash / Math.max(1, metrics.warstadTotalWindows), 1)}
                  </td>
                </tr>
              </tbody>
            </table>
            <p className="mt-2 font-mono text-[11px] leading-relaxed text-ink-muted">
              0/797 unique real-road negative windows triggered a false crash · STRIDE DOI
              10.6084/m9.figshare.25460755.v4 (65 aggressive &gt;=2g windows are the high-g STRIDE subset)
            </p>
            <p data-testid="imu-honesty-note" className="mt-2 text-xs leading-relaxed text-ink-2">
              {metrics.honestyNote}
            </p>
          </div>

          {/* Collapsible 4x4 Confusion Matrix (smooth grid-template-rows compression/extension) */}
          <div className="mt-4 border-t border-border-subtle pt-4">
            <button
              type="button"
              aria-expanded={matrixOpen}
              aria-controls={matrixPanelId}
              onClick={() => setMatrixOpen((v) => !v)}
              className="flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 text-left text-xs font-medium text-ink transition-colors duration-150 hover:text-ink-black sm:min-h-8"
            >
              <span>Synthetic 4-class test matrix (n = 6,000; real crash recall unmeasured)</span>
              <ChevronDown
                {...ICON}
                className={`shrink-0 text-ink-icon transition-transform duration-200 motion-reduce:transition-none ${
                  matrixOpen ? "rotate-180" : "rotate-0"
                }`}
              />
            </button>

            <div
              id={matrixPanelId}
              inert={!matrixOpen || undefined}
              className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                matrixOpen ? "mt-2 grid-rows-[1fr] opacity-100" : "mt-0 grid-rows-[0fr] opacity-0"
              }`}
            >
              <div className="min-h-0 overflow-clip">
                <div
                  className="overflow-x-auto overscroll-contain"
                  tabIndex={0}
                  role="region"
                  aria-label="Synthetic 4-class IMU confusion matrix"
                >
                  <table className="w-full table-fixed text-right font-mono text-xs tabular">
                    <thead className="text-[11px] text-ink-muted">
                      <tr className="border-b border-border-subtle">
                        <th scope="col" className="pb-2 text-left font-sans font-medium">True \ Pred</th>
                        {IMU_CLASSES.map((c) => (
                          <th key={c} scope="col" className="pb-2 pl-2 font-sans font-medium">
                            {SHORT_CLASS_LABELS[c]}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {metrics.confusionMatrix.map((row, rIdx) => {
                        const rowCls = IMU_CLASSES[rIdx]!;
                        return (
                          <tr key={rowCls} className="border-b border-border-subtle last:border-0">
                            <th scope="row" className="py-2 text-left font-sans font-medium text-ink-2">
                              {SHORT_CLASS_LABELS[rowCls]}
                            </th>
                            {row.map((cell, cIdx) => {
                              const isDiag = rIdx === cIdx;
                              const isFalseCrash = rIdx > 0 && cIdx === 0;
                              return (
                                <td
                                  key={`${rowCls}-${IMU_CLASSES[cIdx]}`}
                                  className={`py-2 pl-2 ${
                                    isDiag
                                      ? "font-semibold text-ink"
                                      : isFalseCrash && cell === 0
                                        ? "font-semibold text-p3"
                                        : cell > 0
                                          ? "text-p2"
                                          : "text-ink-muted"
                                  }`}
                                >
                                  {cell}
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
