"use client";
import {
  Activity,
  ChevronDown,
  CloudFog,
  CloudRain,
  Cpu,
  FileCheck2,
  FlaskConical,
  Layers,
  Loader2,
  Moon,
  RadioTower,
  RefreshCw,
  ScanEye,
  Smartphone,
  Sun,
  Volume2,
} from "lucide-react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useLive } from "@/components/live/LiveProvider";
import { Card, CardTitle, PageHeading } from "@/components/ui/Card";
import { PillLink } from "@/components/ui/Pill";
import { LoadingState, OfflineState } from "@/components/ui/States";
import { useApi } from "@/hooks/use-api";
import { normalizeEval } from "@/lib/evals";
import { formatPct } from "@/lib/format";

const ICON = { size: 16, strokeWidth: 1.5, "aria-hidden": true } as const;

type Obj = Record<string, unknown>;

interface StratumRawMeta {
  nClips: number | null;
  tp: number | null;
  fn: number | null;
  fp: number | null;
  tn: number | null;
  nPerClass: number | null;
  statusNote: string | null;
  wilson95: [number, number] | null;
  deltaVMae: number | null;
  anprMatch: number | null;
  failures: string[];
}

interface RealImuSlice {
  id: string;
  cohort: string;
  provenance: string;
  windows: number;
  peakGMax: number;
  rawModelFalseCrash: number;
  fusedFalseCrash: number;
  fusedFpr: number;
  wilsonUpper: number | null;
}

interface RealImuBenchmark {
  modelTitle: string;
  params: number;
  int8Bytes: number;
  fp32Bytes: number;
  synthInt8Acc: number;
  fusedCrashRecall: number;
  honestyNote: string;
  slices: RealImuSlice[];
  sourceMode: "live" | "static_verified";
}

interface HealthSummary {
  adapterMode: string | null;
  ingestor: string | null;
  router: string | null;
  vision: string | null;
  atlsPrompts: number | null;
}

/**
 * Formats failure slice arrays into truthful missed-crash vs false-alarm counts
 * (e.g. "6 missed · 5 false alarms" instead of mislabeling all 11 entries as "11 missed slices").
 */
export function formatFailureBreakdown(
  failures: string[],
  fn?: number | null,
  fp?: number | null,
): string {
  let missed = failures.filter((f) => /missed/i.test(f)).length;
  let falseAlarms = failures.filter((f) => /false[\s_-]*alarm|false[\s_-]*positive/i.test(f)).length;

  if (missed === 0 && falseAlarms === 0 && typeof fn === "number" && typeof fp === "number" && fn + fp === failures.length) {
    missed = fn;
    falseAlarms = fp;
  }

  if (missed > 0 && falseAlarms > 0) {
    return `${missed} missed · ${falseAlarms} ${falseAlarms === 1 ? "false alarm" : "false alarms"}`;
  }
  if (missed > 0) {
    return `${missed} missed ${missed === 1 ? "crash" : "crashes"}`;
  }
  if (falseAlarms > 0) {
    return `${falseAlarms} ${falseAlarms === 1 ? "false alarm" : "false alarms"}`;
  }
  return `${failures.length} error ${failures.length === 1 ? "case" : "cases"}`;
}

/**
 * Sums strictly disjoint real negative IMU cohorts (47 STRIDE pothole + 597 STRIDE normal + 153 Austin TX = 797),
 * excluding `stride-aggressive` which is a >=2g hard-braking subset of STRIDE normal driving.
 */
export function countUniqueRealNegativeWindows(
  slices: ReadonlyArray<{ id: string; windows: number; fusedFalseCrash: number }>,
): { uniqueWindows: number; uniqueFusedFalseCrashes: number } {
  let uniqueWindows = 0;
  let uniqueFusedFalseCrashes = 0;
  for (const s of slices) {
    if (s.id === "stride-aggressive") continue;
    uniqueWindows += s.windows;
    uniqueFusedFalseCrashes += s.fusedFalseCrash;
  }
  return { uniqueWindows, uniqueFusedFalseCrashes };
}

/** Verified fallback matching data/models/crash_imu_tcn.metrics.json byte-for-byte. */
const STATIC_IMU_BENCHMARK: RealImuBenchmark = {
  modelTitle: "M-03 CrashAudioIMU 1D-TCN (dilations 1,2,4,8; 24 ch)",
  params: 12676,
  int8Bytes: 22604,
  fp32Bytes: 53058,
  synthInt8Acc: 0.9935,
  fusedCrashRecall: 0.978,
  honestyNote:
    "POTHOLE_OR_SPEEDBUMP and NORMAL evaluate strictly held-out South-Asian smartphone trips from STRIDE (DOI 10.6084/m9.figshare.25460755.v4, zero session overlap) plus external zero-shot warstad11/pothole (Austin TX, CC BY-NC 4.0). CRASH and PHONE_DROP use physics-based synthetic traces (vision_moi/imu_synth.py) because no openly licensed 6-axis vehicle-crash corpus is bundled.",
  sourceMode: "static_verified",
  slices: [
    {
      id: "stride-pothole",
      cohort: "South-Asian potholes & speed-bumps",
      provenance: "STRIDE Figshare DOI 10.6084/m9.figshare.25460755.v4 (held-out trips)",
      windows: 47,
      peakGMax: 2.347,
      rawModelFalseCrash: 0,
      fusedFalseCrash: 0,
      fusedFpr: 0.0,
      wilsonUpper: 0.07556,
    },
    {
      id: "stride-normal",
      cohort: "Normal South-Asian highway & urban driving",
      provenance: "STRIDE Figshare DOI 10.6084/m9.figshare.25460755.v4 (held-out trips)",
      windows: 597,
      peakGMax: 2.794,
      rawModelFalseCrash: 9,
      fusedFalseCrash: 0,
      fusedFpr: 0.0,
      wilsonUpper: 0.00639,
    },
    {
      id: "stride-aggressive",
      cohort: "Aggressive hard braking / cornering (≥ 2g subset)",
      provenance: "STRIDE Figshare DOI 10.6084/m9.figshare.25460755.v4 (subset of held-out session 2)",
      windows: 65,
      peakGMax: 2.794,
      rawModelFalseCrash: 9,
      fusedFalseCrash: 0,
      fusedFpr: 0.0,
      wilsonUpper: 0.0558,
    },
    {
      id: "warstad-austin",
      cohort: "Cross-continent pothole & road drives (Austin TX)",
      provenance: "warstad11/pothole (CC BY-NC 4.0 · external zero-shot, 0 train windows)",
      windows: 153,
      peakGMax: 1.393,
      rawModelFalseCrash: 0,
      fusedFalseCrash: 0,
      fusedFpr: 0.0,
      wilsonUpper: 0.02652,
    },
  ],
};

function clamp01(v: number | null | undefined): number {
  if (v === null || v === undefined || !Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v <= 1 ? v : v / 100));
}

function readCi(v: unknown): [number, number] | null {
  if (Array.isArray(v) && v.length === 2 && typeof v[0] === "number" && typeof v[1] === "number") {
    return [v[0], v[1]];
  }
  return null;
}

function numOrNull(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function parseImuLab(raw: unknown): RealImuBenchmark {
  if (!raw || typeof raw !== "object") return STATIC_IMU_BENCHMARK;
  const root = raw as Obj;
  const m = (root.metrics && typeof root.metrics === "object" ? root.metrics : root) as Obj;
  const stride = (m.held_out_real_stride_test && typeof m.held_out_real_stride_test === "object"
    ? m.held_out_real_stride_test
    : null) as Obj | null;
  if (!stride) return STATIC_IMU_BENCHMARK;

  const p = (stride.pothole_or_bump ?? {}) as Obj;
  const n = (stride.normal_driving ?? {}) as Obj;
  const a = (stride.aggressive_hard_driving_ge_2g ?? {}) as Obj;
  const w = (m.warstad_cross_continent_benchmark && typeof m.warstad_cross_continent_benchmark === "object"
    ? m.warstad_cross_continent_benchmark
    : {}) as Obj;
  const wp = (w.pothole ?? {}) as Obj;
  const wn = (w.not_pothole ?? {}) as Obj;
  const synth = (m.held_out_synthetic_test && typeof m.held_out_synthetic_test === "object"
    ? m.held_out_synthetic_test
    : {}) as Obj;
  const synthGate = (synth.model_plus_physics_gate && typeof synth.model_plus_physics_gate === "object"
    ? synth.model_plus_physics_gate
    : {}) as Obj;

  const warstadWindows = (numOrNull(wp.n_windows) ?? 12) + (numOrNull(wn.n_windows) ?? 141);
  const warstadRawFp = (numOrNull(wp.model_argmax_false_crash) ?? 0) + (numOrNull(wn.model_argmax_false_crash) ?? 0);
  const warstadFusedFp = (numOrNull(wp.fused_false_crash) ?? 0) + (numOrNull(wn.fused_false_crash) ?? 0);

  return {
    modelTitle: typeof m.model === "string" ? m.model : STATIC_IMU_BENCHMARK.modelTitle,
    params: numOrNull(m.params) ?? STATIC_IMU_BENCHMARK.params,
    int8Bytes: numOrNull(m.onnx_bytes) ?? STATIC_IMU_BENCHMARK.int8Bytes,
    fp32Bytes: numOrNull(m.fp32_onnx_bytes) ?? STATIC_IMU_BENCHMARK.fp32Bytes,
    synthInt8Acc: numOrNull(m.test_accuracy_int8) ?? STATIC_IMU_BENCHMARK.synthInt8Acc,
    fusedCrashRecall: numOrNull(synthGate.crash_recall) ?? STATIC_IMU_BENCHMARK.fusedCrashRecall,
    honestyNote: typeof m.honesty_note === "string" ? m.honesty_note : STATIC_IMU_BENCHMARK.honestyNote,
    sourceMode: "live",
    slices: [
      {
        id: "stride-pothole",
        cohort: "South-Asian potholes & speed-bumps",
        provenance: "STRIDE Figshare DOI 10.6084/m9.figshare.25460755.v4 (held-out trips)",
        windows: numOrNull(p.n_windows) ?? 47,
        peakGMax: numOrNull(p.peak_g_max) ?? 2.347,
        rawModelFalseCrash: numOrNull(p.model_argmax_false_crash) ?? 0,
        fusedFalseCrash: numOrNull(p.fused_false_crash) ?? 0,
        fusedFpr: numOrNull(p.fused_fpr) ?? 0,
        wilsonUpper: numOrNull(p.fused_fpr_wilson95_upper),
      },
      {
        id: "stride-normal",
        cohort: "Normal South-Asian highway & urban driving",
        provenance: "STRIDE Figshare DOI 10.6084/m9.figshare.25460755.v4 (held-out trips)",
        windows: numOrNull(n.n_windows) ?? 597,
        peakGMax: numOrNull(n.peak_g_max) ?? 2.794,
        rawModelFalseCrash: numOrNull(n.model_argmax_false_crash) ?? 9,
        fusedFalseCrash: numOrNull(n.fused_false_crash) ?? 0,
        fusedFpr: numOrNull(n.fused_fpr) ?? 0,
        wilsonUpper: numOrNull(n.fused_fpr_wilson95_upper),
      },
      {
        id: "stride-aggressive",
        cohort: "Aggressive hard braking / cornering (≥ 2g subset)",
        provenance: "STRIDE Figshare DOI 10.6084/m9.figshare.25460755.v4 (subset of held-out session 2)",
        windows: numOrNull(a.n_windows) ?? 65,
        peakGMax: numOrNull(a.peak_g_max) ?? 2.794,
        rawModelFalseCrash: numOrNull(a.model_argmax_false_crash) ?? 9,
        fusedFalseCrash: numOrNull(a.fused_false_crash) ?? 0,
        fusedFpr: numOrNull(a.fused_fpr) ?? 0,
        wilsonUpper: numOrNull(a.fused_fpr_wilson95_upper),
      },
      {
        id: "warstad-austin",
        cohort: "Cross-continent pothole & road drives (Austin TX)",
        provenance: "warstad11/pothole (CC BY-NC 4.0 · external zero-shot, 0 train windows)",
        windows: warstadWindows,
        peakGMax: Math.max(numOrNull(wp.peak_g_max) ?? 1.349, numOrNull(wn.peak_g_max) ?? 1.393),
        rawModelFalseCrash: warstadRawFp,
        fusedFalseCrash: warstadFusedFp,
        fusedFpr: warstadWindows > 0 ? warstadFusedFp / warstadWindows : 0,
        wilsonUpper: numOrNull(wn.fused_fpr_wilson95_upper) ?? 0.02652,
      },
    ],
  };
}

function extractRawDiagnostics(raw: unknown): {
  honestyNote: string | null;
  detectorDesc: string | null;
  temporalModel: string | null;
  evalProtocol: string | null;
  nRealClips: number | null;
  requestLatencyMs: number | null;
  byCondition: Record<string, StratumRawMeta>;
} {
  const o = (raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {}) as Obj;
  const method = (o.method && typeof o.method === "object" ? o.method : {}) as Obj;
  const strata = (o.strata ?? o.conditions ?? o.by_condition ?? {}) as Obj;

  const aliasToCanon: Record<string, string> = {
    DAY: "DAY",
    NIGHT_GLARE: "NIGHT_GLARE",
    MONSOON_RAIN: "MONSOON_RAIN",
    DENSE_FOG: "FOG",
    FOG: "FOG",
    RURAL_DEAD_ZONE: "RURAL_DEAD_ZONE",
  };

  const byCondition: Record<string, StratumRawMeta> = {};
  if (strata && typeof strata === "object" && !Array.isArray(strata)) {
    for (const [rawKey, val] of Object.entries(strata)) {
      if (!val || typeof val !== "object") continue;
      const r = val as Obj;
      const key = aliasToCanon[rawKey.toUpperCase()] ?? rawKey.toUpperCase();
      const failures = Array.isArray(r.failures)
        ? r.failures.filter((x): x is string => typeof x === "string")
        : [];
      byCondition[key] = {
        nClips: numOrNull(r.n_clips),
        tp: numOrNull(r.tp),
        fn: numOrNull(r.fn),
        fp: numOrNull(r.fp),
        tn: numOrNull(r.tn),
        nPerClass: numOrNull(r.n_per_class),
        statusNote: typeof r.status === "string" ? r.status : null,
        wilson95: readCi(r.recall_wilson95) ?? readCi(r.imu_only_crash_recall_wilson95),
        deltaVMae: numOrNull(r.delta_v_mae_kmh),
        anprMatch: numOrNull(r.anpr_exact_match_on_crashes),
        failures,
      };
    }
  }

  return {
    honestyNote: typeof o.honesty_note === "string" ? o.honesty_note : null,
    detectorDesc: typeof method.detector === "string" ? method.detector : null,
    temporalModel:
      typeof method.temporal_model === "string"
        ? method.temporal_model
        : typeof method.classifier === "string"
          ? method.classifier
          : null,
    evalProtocol:
      typeof method.evaluation_protocol === "string"
        ? method.evaluation_protocol
        : typeof method.eval_protocol === "string"
          ? method.eval_protocol
          : typeof method.cv === "string"
            ? method.cv
            : null,
    nRealClips: numOrNull(method.n_real_clips),
    requestLatencyMs: numOrNull(o.request_latency_ms),
    byCondition,
  };
}

function parseHealth(raw: unknown): HealthSummary {
  const o = (raw && typeof raw === "object" ? raw : {}) as Obj;
  const ds = (o.downstream && typeof o.downstream === "object" ? o.downstream : {}) as Obj;
  const cat = (o.atls_catalog && typeof o.atls_catalog === "object" ? o.atls_catalog : {}) as Obj;
  return {
    adapterMode: typeof o.adapter_mode_serving === "string" ? o.adapter_mode_serving : null,
    ingestor: typeof ds.ingestor === "string" ? ds.ingestor : null,
    router: typeof ds.router === "string" ? ds.router : null,
    vision: typeof ds.vision === "string" ? ds.vision : null,
    atlsPrompts: typeof cat.prompts === "number" ? cat.prompts : null,
  };
}

const CONDITION_META: Record<
  string,
  {
    displayTitle: string;
    Icon: LucideIcon;
    fallbacks: string[];
  }
> = {
  DAY: {
    displayTitle: "Day clear",
    Icon: Sun,
    fallbacks: ["RTSP MOI", "AIS-140", "1D-TCN"],
  },
  NIGHT_GLARE: {
    displayTitle: "Night high-beam glare",
    Icon: Moon,
    fallbacks: ["AIS-140", "1D-TCN", "2G SMS"],
  },
  MONSOON_RAIN: {
    displayTitle: "Dense monsoon rain",
    Icon: CloudRain,
    fallbacks: ["AIS-140", "1D-TCN", "2G SMS"],
  },
  FOG: {
    displayTitle: "Dense fog",
    Icon: CloudFog,
    fallbacks: ["AIS-140", "1D-TCN", "2G SMS"],
  },
  RURAL_DEAD_ZONE: {
    displayTitle: "Rural zero-CCTV dead-zone",
    Icon: RadioTower,
    fallbacks: ["1D-TCN IMU+Audio", "160B 2G SMS"],
  },
};

export function BenchmarksView() {
  const rulePanelId = useId();
  const api = useApi<unknown>("/api/v1/eval/stratified");
  const imuApi = useApi<unknown>("/api/v1/vision/imu-lab");
  const { health: liveHealth } = useLive();
  const reloadLockRef = useRef(false);
  const reloadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [refreshHold, setRefreshHold] = useState(false);
  const [ruleOpen, setRuleOpen] = useState(true);
  const [openMisses, setOpenMisses] = useState<Record<string, boolean>>({});

  const table = useMemo(() => (api.data ? normalizeEval(api.data) : null), [api.data]);
  const diag = useMemo(() => (api.data ? extractRawDiagnostics(api.data) : null), [api.data]);
  const imuBench = useMemo(() => parseImuLab(imuApi.data), [imuApi.data]);
  const dashcamModelLabel = useMemo(() => {
    const proto = table?.evaluation_protocol ?? diag?.evalProtocol;
    if (proto || diag?.temporalModel) return proto ?? diag?.temporalModel ?? null;
    const root = (imuApi.data && typeof imuApi.data === "object" ? imuApi.data : {}) as Obj;
    const dm = (root.dashcam_metrics && typeof root.dashcam_metrics === "object" ? root.dashcam_metrics : null) as Obj | null;
    if (!dm) return null;
    if (typeof dm.evaluation_protocol === "string") return dm.evaluation_protocol;
    if (typeof dm.eval_protocol === "string") return dm.eval_protocol;
    if (typeof dm.model === "string") return dm.model;
    return "M-02b 5-fold OOF";
  }, [table, diag, imuApi.data]);
  const health = useMemo(() => parseHealth(liveHealth.data), [liveHealth.data]);

  useEffect(() => {
    return () => {
      if (reloadTimerRef.current) clearTimeout(reloadTimerRef.current);
    };
  }, []);

  const isRefreshing = api.status === "loading" || refreshHold;

  const handleReload = () => {
    if (reloadLockRef.current || isRefreshing) return;
    reloadLockRef.current = true;
    setRefreshHold(true);
    api.reload();
    imuApi.reload();
    if (reloadTimerRef.current) clearTimeout(reloadTimerRef.current);
    reloadTimerRef.current = setTimeout(() => {
      reloadLockRef.current = false;
      setRefreshHold(false);
      reloadTimerRef.current = null;
    }, 320);
  };

  const toggleMissRow = (condition: string) => {
    setOpenMisses((prev) => ({ ...prev, [condition]: !prev[condition] }));
  };

  const { uniqueWindows: totalRealNonCrashWindows, uniqueFusedFalseCrashes: totalFusedFalseCrashes } = useMemo(
    () => countUniqueRealNegativeWindows(imuBench.slices),
    [imuBench.slices],
  );

  const slaBudgets = [
    {
      id: "ingestor",
      title: "AIS-140 ingestor",
      figure: "< 1.9 ms",
      ceilingMs: 1.9,
      sub: "chakadola-ingestor · p50 0.80 ms · p99 1.89 ms",
      liveStatus: health.ingestor,
      icon: <Activity {...ICON} className="shrink-0 text-ink-icon" />,
    },
    {
      id: "router",
      title: "Capacitated TPL router",
      figure: "< 4.0 ms",
      ceilingMs: 4.0,
      sub: "chakadola-router · 4–20 µs M-08 solve · 18 HFR",
      liveStatus: health.router,
      icon: <Cpu {...ICON} className="shrink-0 text-ink-icon" />,
    },
    {
      id: "wav-bank",
      title: "Tier-1 64-WAV ATLS bank (< 18 ms)",
      figure: "< 18 ms",
      ceilingMs: 18.0,
      sub: "64 offline 8 kHz WAVs (4.89 MB) · 0% LLM advice",
      liveStatus: health.atlsPrompts !== null ? `${health.atlsPrompts} prompts` : null,
      icon: <Volume2 {...ICON} className="shrink-0 text-ink-icon" />,
    },
    {
      id: "crypto-pdf",
      title: "In-process Rust BSA Sec 63 PDF 1.4 (< 1.0 ms · 114 µs)",
      figure: "< 1.0 ms",
      ceilingMs: 1.0,
      sub: "114 µs measured · RFC 6962 Merkle + Ed25519",
      liveStatus: health.router,
      icon: <FileCheck2 {...ICON} className="shrink-0 text-ink-icon" />,
    },
  ];

  const evalMetaParts = [
    diag?.detectorDesc,
    dashcamModelLabel,
    table?.license,
    table ? (table.synthetic === false ? "non-synthetic source" : "synthetic evaluation") : null,
  ].filter(Boolean);

  const overallOof = table?.overall_vision_oof ?? null;
  const overallMissOpen = Boolean(openMisses.__OVERALL__);

  return (
    <div className="flex flex-col">
      <PageHeading
        title="Honest benchmarks"
        lede="CoERS Rule 02 stratified YOLO11n + 5-fold out-of-fold vision telemetry, held-out STRIDE IMU benchmarks, and Rust SLA ceilings"
      >
        <button
          type="button"
          onClick={handleReload}
          disabled={isRefreshing}
          aria-busy={isRefreshing}
          className="press inline-grid min-h-[44px] cursor-pointer items-center justify-items-center rounded-pill bg-chip px-4 text-sm font-medium text-ink transition-colors duration-150 hover:bg-surface-subtle hover:text-ink-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)] disabled:cursor-default disabled:opacity-60 sm:h-10 sm:min-h-0"
        >
          <span className="col-start-1 row-start-1 invisible inline-flex items-center gap-2" aria-hidden="true">
            <Loader2 {...ICON} />
            Refreshing…
          </span>
          <span className="col-start-1 row-start-1 invisible inline-flex items-center gap-2" aria-hidden="true">
            <RefreshCw {...ICON} />
            Refresh eval
          </span>
          <span className="col-start-1 row-start-1 inline-flex items-center gap-2">
            {isRefreshing ? (
              <Loader2 {...ICON} className="spin text-ink-icon" />
            ) : (
              <RefreshCw {...ICON} className="text-ink-icon" />
            )}
            {isRefreshing ? "Refreshing…" : "Refresh eval"}
          </span>
        </button>

        <PillLink href="/vision" tone="sky" icon={<ScanEye {...ICON} />} className="min-h-[44px] sm:min-h-0">
          Inspect live OOF clips &amp; IMU traces
        </PillLink>
      </PageHeading>

      {/* Default-open CoERS Rule 02 honesty banner with smooth grid-template-rows compression/extension */}
      <div className="mb-6 overflow-clip rounded-card border border-hairline bg-surface">
        <button
          type="button"
          aria-expanded={ruleOpen}
          aria-controls={rulePanelId}
          onClick={() => setRuleOpen((v) => !v)}
          className="flex w-full cursor-pointer flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-left text-sm font-medium text-ink transition-colors duration-150 hover:bg-surface-subtle hover:text-ink-black active:bg-chip focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--ring-focus)]"
        >
          <span className="inline-flex items-center gap-2.5">
            <FlaskConical {...ICON} className="shrink-0 text-ink-icon" />
            <span>
              CoERS Rule 02 uninflated dashcam &amp; IMU telemetry  - {" "}
              {table?.source
                ? `${table.source.replace(/_/g, " ")}${table.license ? ` (${table.license})` : ""} · zero client-side inflation`
                : table?.synthetic === true
                  ? "synthetic corridor evaluation (zero client-side inflation)"
                  : "zero client-side inflation"}
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
            <span>Methodology &amp; caveats</span>
            <ChevronDown
              {...ICON}
              className={`text-ink-icon transition-transform duration-200 ease-out motion-reduce:transition-none ${
                ruleOpen ? "rotate-180" : ""
              }`}
            />
          </span>
        </button>

        <div
          id={rulePanelId}
          data-open={ruleOpen}
          inert={!ruleOpen}
          style={{
            transition: ruleOpen
              ? "grid-template-rows 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease, visibility 0ms linear 0ms"
              : "grid-template-rows 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease, visibility 0ms linear 280ms",
          }}
          className={`grid motion-reduce:!transition-none ${
            ruleOpen ? "visible grid-rows-[1fr] opacity-100" : "invisible grid-rows-[0fr] opacity-0"
          }`}
        >
          <div className="min-h-0 min-w-0 overflow-clip">
            <div className="border-t border-hairline bg-surface-subtle px-5 py-3.5 text-xs leading-relaxed text-ink-2">
              <p>
                {diag?.honestyNote ??
                  `All stratified figures below come verbatim from /api/v1/eval/stratified${
                    table?.source ? ` (${table.source.replace(/_/g, " ")})` : ""
                  } with zero client-side alteration; treat as an engineering benchmark envelope, not prospective clinical outcomes.`}
              </p>
              {diag?.detectorDesc || diag?.temporalModel || table?.evaluation_protocol || diag?.evalProtocol || table?.generated_at ? (
                <p className="mt-1 font-mono text-ink-muted">
                  {diag?.detectorDesc ? `Detector: ${diag.detectorDesc}` : ""}
                  {diag?.temporalModel ? ` · ${diag.temporalModel}` : ""}
                  {table?.evaluation_protocol ?? diag?.evalProtocol ? ` · ${table?.evaluation_protocol ?? diag?.evalProtocol}` : ""}
                  {diag?.nRealClips !== null && diag?.nRealClips !== undefined ? ` · n=${diag.nRealClips} clips` : ""}
                  {table?.generated_at ? ` · generated ${table.generated_at}` : ""}
                </p>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {api.status === "loading" && !api.data ? <LoadingState label="Loading stratified evaluation" /> : null}
      {api.status === "error" && !api.data ? <OfflineState what="Stratified evaluation" detail={api.error} /> : null}

      {/* Section 1: YOLO11n ONNX + M-02b 5-Fold OOF Vision Matrix */}
      {table ? (
        <Card aria-labelledby="eval-title" className="mb-6 overflow-clip">
          <CardTitle
            id="eval-title"
            subtitle={
              evalMetaParts.length > 0 ? (
                <span className="font-mono">{evalMetaParts.join(" · ")}</span>
              ) : undefined
            }
            aside={
              <Link
                href="/vision?tab=yolo"
                className="press inline-flex min-h-[44px] items-center gap-1.5 rounded-pill bg-chip px-3 text-xs font-medium text-ink transition-colors duration-150 hover:bg-surface-subtle hover:text-ink-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)] sm:h-8 sm:min-h-0"
              >
                <ScanEye {...ICON} className="text-ink-icon" />
                <span>Inspect clips</span>
              </Link>
            }
          >
            Stratified vision &amp; dead-zone recall matrix
          </CardTitle>

          {/* Headline Overall 5-fold OOF Summary Strip (overall_vision_oof) */}
          {overallOof ? (
            <div
              data-testid="overall-vision-oof-summary"
              className="mb-4 grid gap-3 border-y border-hairline py-3.5 text-xs sm:grid-cols-2 lg:grid-cols-4 sm:divide-x sm:divide-hairline"
            >
              <div className="sm:pr-4">
                <div className="text-ink-muted">
                  Overall 5-fold OOF{overallOof.n_clips !== null ? ` (N=${overallOof.n_clips})` : ""}
                </div>
                <div className="mt-1 font-mono text-base font-semibold tabular text-ink">
                  {overallOof.recall !== null ? formatPct(overallOof.recall) : "-"} recall
                  {overallOof.tp !== null && overallOof.n_crash !== null ? (
                    <span className="ml-1.5 text-xs font-normal text-ink-2">
                      ({overallOof.tp}/{overallOof.n_crash})
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="sm:px-4">
                <div className="text-ink-muted">False-positive rate &amp; precision</div>
                <div className="mt-1 font-mono text-base font-semibold tabular text-ink">
                  {overallOof.fpr !== null ? formatPct(overallOof.fpr) : "-"} FPR
                  {overallOof.fp !== null && overallOof.n_non_crash !== null ? (
                    <span className="ml-1.5 text-xs font-normal text-ink-2">
                      ({overallOof.fp}/{overallOof.n_non_crash})
                    </span>
                  ) : null}
                  {overallOof.precision !== null ? (
                    <span className="ml-1.5 text-xs font-normal text-ink-muted">
                      · {formatPct(overallOof.precision)} prec
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="sm:px-4">
                <div className="text-ink-muted">Discrimination &amp; threshold-free AUC</div>
                <div className="mt-1 font-mono text-base font-semibold tabular text-ink">
                  ROC-AUC {overallOof.roc_auc !== null ? overallOof.roc_auc.toFixed(3) : "-"}
                  {overallOof.pr_auc !== null ? (
                    <span className="ml-1.5 text-xs font-normal text-ink-muted">
                      · PR-AUC {overallOof.pr_auc.toFixed(3)}
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="sm:pl-4">
                <div className="text-ink-muted">Aggregate confusion (TP / FN / FP / TN)</div>
                <div className="mt-1 font-mono text-base font-semibold tabular text-ink">
                  {overallOof.tp !== null && overallOof.fn !== null && overallOof.fp !== null && overallOof.tn !== null
                    ? `${overallOof.tp} / ${overallOof.fn} / ${overallOof.fp} / ${overallOof.tn}`
                    : "-"}
                </div>
              </div>
            </div>
          ) : null}

          <div
            className="overflow-x-auto overscroll-contain"
            tabIndex={0}
            role="region"
            aria-label="Stratified environmental failure-honesty table (scrolls horizontally)"
          >
            <table className="w-full min-w-[900px] table-fixed text-left text-sm">
              <caption className="sr-only">
                Detection recall, precision, false-positive rate, confusion counts, and fallback sensor coverage per environmental condition
              </caption>
              <thead className="text-xs text-ink-muted">
                <tr className="border-b border-hairline">
                  <th scope="col" className="w-[24%] py-3 pr-4 font-medium">Stratum</th>
                  <th scope="col" className="w-[19%] py-3 pr-4 font-medium">Recall (Wilson 95%)</th>
                  <th scope="col" className="w-[10%] py-3 pr-3 font-medium">Precision</th>
                  <th scope="col" className="w-[9%] py-3 pr-3 font-medium">FPR</th>
                  <th scope="col" className="w-[15%] py-3 pr-3 font-medium">TP / FN / FP / TN</th>
                  <th scope="col" className="py-3 pr-2 font-medium">Orthogonal fallbacks &amp; error audit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {/* Aggregate Overall 5-fold OOF row */}
                {overallOof ? (
                  <tr className="bg-surface-subtle/60 align-top transition-colors duration-150 hover:bg-surface-subtle">
                    <th scope="row" className="py-4 pr-4 font-medium text-ink">
                      <div className="flex items-center gap-2.5 whitespace-nowrap">
                        <Layers {...ICON} className="shrink-0 text-ink-icon" />
                        <span>
                          Overall 5-fold OOF{overallOof.n_clips !== null ? ` (N=${overallOof.n_clips})` : ""}
                        </span>
                      </div>
                    </th>

                    <td className="py-4 pr-4">
                      {overallOof.recall !== null ? (
                        <div>
                          <div className="flex items-baseline justify-between gap-2 font-mono tabular">
                            <span className="font-semibold text-ink">{formatPct(overallOof.recall)}</span>
                            {overallOof.recall_wilson95 ? (
                              <span className="text-xs text-ink-muted">
                                {formatPct(overallOof.recall_wilson95[0], 0)}–{formatPct(overallOof.recall_wilson95[1], 0)}
                              </span>
                            ) : null}
                          </div>
                          <div className="mt-1.5 h-1.5 w-full overflow-clip rounded-pill bg-chip" aria-hidden="true">
                            <div
                              style={{ transform: `scaleX(${clamp01(overallOof.recall)})` }}
                              className={`h-full w-full origin-left rounded-pill transition-transform duration-300 ease-out motion-reduce:transition-none ${
                                overallOof.recall >= 0.85
                                  ? "bg-p3"
                                  : overallOof.recall >= 0.6
                                    ? "bg-p2"
                                    : "bg-p1"
                              }`}
                            />
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs text-ink-muted">-</span>
                      )}
                    </td>

                    <td className="py-4 pr-3 font-mono tabular whitespace-nowrap text-ink">
                      {overallOof.precision !== null ? formatPct(overallOof.precision) : "-"}
                    </td>

                    <td className="py-4 pr-3 font-mono tabular whitespace-nowrap text-ink">
                      {overallOof.fpr !== null ? formatPct(overallOof.fpr) : "-"}
                    </td>

                    <td className="py-4 pr-3 font-mono text-xs tabular whitespace-nowrap text-ink-2">
                      {overallOof.tp !== null && overallOof.fn !== null && overallOof.fp !== null && overallOof.tn !== null ? (
                        <span>
                          <span className="font-semibold text-ink">{overallOof.tp}</span> / {overallOof.fn} /{" "}
                          {overallOof.fp} / {overallOof.tn}
                        </span>
                      ) : (
                        "-"
                      )}
                    </td>

                    <td className="py-4 pr-2">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="font-mono text-xs text-ink-2">
                          {overallOof.roc_auc !== null ? `ROC-AUC ${overallOof.roc_auc.toFixed(3)}` : "5-fold OOF"} · R-05 quorum
                        </span>
                        {overallOof.failures.length > 0 ? (
                          <button
                            type="button"
                            aria-expanded={overallMissOpen}
                            onClick={() => toggleMissRow("__OVERALL__")}
                            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-pill px-2.5 -mx-1 text-xs font-medium text-p2 transition-colors duration-150 hover:bg-chip focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)] sm:min-h-7 sm:px-2"
                          >
                            <span>{formatFailureBreakdown(overallOof.failures, overallOof.fn, overallOof.fp)}</span>
                            <ChevronDown
                              size={14}
                              strokeWidth={1.5}
                              aria-hidden="true"
                              className={`transition-transform duration-200 ease-out motion-reduce:transition-none ${
                                overallMissOpen ? "rotate-180" : ""
                              }`}
                            />
                          </button>
                        ) : null}
                      </div>

                      {overallOof.failures.length > 0 ? (
                        <div
                          data-open={overallMissOpen}
                          inert={!overallMissOpen}
                          style={{
                            transition: overallMissOpen
                              ? "grid-template-rows 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease, visibility 0ms linear 0ms"
                              : "grid-template-rows 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease, visibility 0ms linear 240ms",
                          }}
                          className={`grid motion-reduce:!transition-none ${
                            overallMissOpen ? "visible grid-rows-[1fr] opacity-100" : "invisible grid-rows-[0fr] opacity-0"
                          }`}
                        >
                          <div className="min-h-0 min-w-0 overflow-clip">
                            <ul className="mt-1.5 space-y-0.5 border-l border-hairline pl-2.5 font-mono text-[11px] text-ink-muted">
                              {overallOof.failures.map((f) => (
                                <li key={f}>{f}</li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      ) : null}
                    </td>
                  </tr>
                ) : null}

                {table.rows.map((r) => {
                  const meta = CONDITION_META[r.condition];
                  const extra = diag?.byCondition[r.condition];
                  const recall = r.metrics.recall;
                  const precision = r.metrics.precision;
                  const fpr = r.metrics.fpr;
                  const recallScale = clamp01(recall);
                  const barColor =
                    recall === undefined
                      ? "bg-chip"
                      : recall >= 0.85
                        ? "bg-p3"
                        : recall >= 0.6
                          ? "bg-p2"
                          : "bg-p1";

                  const hasCounts =
                    extra &&
                    extra.tp !== null &&
                    extra.fn !== null &&
                    extra.fp !== null &&
                    extra.tn !== null;

                  const missOpen = Boolean(openMisses[r.condition]);
                  const titleText =
                    r.condition === "FOG" && table.synthetic === true
                      ? "Dense fog (22 m)"
                      : (meta?.displayTitle ?? r.label);
                  const statusCaption = extra?.statusNote ?? (recall === undefined ? r.notes : null);

                  return (
                    <tr key={r.condition} className="align-top transition-colors duration-150 hover:bg-surface-subtle">
                      <th scope="row" className="py-4 pr-4 font-medium text-ink">
                        <div className="flex items-center gap-2.5 whitespace-nowrap">
                          {meta ? <meta.Icon {...ICON} className="shrink-0 text-ink-icon" /> : null}
                          <span>{titleText}</span>
                        </div>
                      </th>

                      <td className="py-4 pr-4">
                        {recall !== undefined ? (
                          <div>
                            <div className="flex items-baseline justify-between gap-2 font-mono tabular">
                              <span className="font-semibold text-ink">{formatPct(recall)}</span>
                              {extra?.wilson95 ? (
                                <span className="text-xs text-ink-muted">
                                  {formatPct(extra.wilson95[0], 0)}–{formatPct(extra.wilson95[1], 0)}
                                </span>
                              ) : null}
                            </div>
                            <div className="mt-1.5 h-1.5 w-full overflow-clip rounded-pill bg-chip" aria-hidden="true">
                              <div
                                style={{ transform: `scaleX(${recallScale})` }}
                                className={`h-full w-full origin-left rounded-pill transition-transform duration-300 ease-out motion-reduce:transition-none ${barColor}`}
                              />
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs text-ink-muted">
                            {extra?.nClips === 0 ? "0 clips in subset" : "Not measured"}
                          </span>
                        )}
                      </td>

                      <td className="py-4 pr-3 font-mono tabular whitespace-nowrap text-ink">
                        {precision !== undefined ? formatPct(precision) : <span className="text-ink-muted">-</span>}
                      </td>

                      <td className="py-4 pr-3 font-mono tabular whitespace-nowrap text-ink">
                        {fpr !== undefined ? formatPct(fpr) : <span className="text-ink-muted">-</span>}
                      </td>

                      <td className="py-4 pr-3 font-mono text-xs tabular whitespace-nowrap text-ink-2">
                        {hasCounts ? (
                          <span title="True positive / False negative / False positive / True negative">
                            <span className="font-semibold text-ink">{extra.tp}</span> / {extra.fn} / {extra.fp} / {extra.tn}
                          </span>
                        ) : r.condition === "RURAL_DEAD_ZONE" && extra?.nPerClass !== null && extra?.nPerClass !== undefined ? (
                          <span>IMU n={extra.nPerClass}/class</span>
                        ) : extra?.nClips === 0 ? (
                          <span className="text-ink-muted">n=0</span>
                        ) : (
                          <span className="text-ink-muted">-</span>
                        )}
                      </td>

                      <td className="py-4 pr-2">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span className="font-mono text-xs text-ink-2">
                            {(meta?.fallbacks ?? ["AIS-140", "1D-TCN"]).join(" · ")}
                          </span>

                          {r.measured && extra && extra.failures.length > 0 ? (
                            <button
                              type="button"
                              aria-expanded={missOpen}
                              onClick={() => toggleMissRow(r.condition)}
                              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-pill px-2.5 -mx-1 text-xs font-medium text-p2 transition-colors duration-150 hover:bg-chip focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)] sm:min-h-7 sm:px-2"
                            >
                              <span>{formatFailureBreakdown(extra.failures, extra.fn, extra.fp)}</span>
                              <ChevronDown
                                size={14}
                                strokeWidth={1.5}
                                aria-hidden="true"
                                className={`transition-transform duration-200 ease-out motion-reduce:transition-none ${
                                  missOpen ? "rotate-180" : ""
                                }`}
                              />
                            </button>
                          ) : !r.measured ? (
                            <span className="text-xs text-ink-muted">· not measured</span>
                          ) : null}
                        </div>

                        {statusCaption ? (
                          <p className="mt-1 text-xs text-ink-muted">{statusCaption}</p>
                        ) : null}

                        {r.measured && extra && extra.failures.length > 0 ? (
                          <div
                            data-open={missOpen}
                            inert={!missOpen}
                            style={{
                              transition: missOpen
                                ? "grid-template-rows 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease, visibility 0ms linear 0ms"
                                : "grid-template-rows 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease, visibility 0ms linear 240ms",
                            }}
                            className={`grid motion-reduce:!transition-none ${
                              missOpen ? "visible grid-rows-[1fr] opacity-100" : "invisible grid-rows-[0fr] opacity-0"
                            }`}
                          >
                            <div className="min-h-0 min-w-0 overflow-clip">
                              <ul className="mt-1.5 space-y-0.5 border-l border-hairline pl-2.5 font-mono text-[11px] text-ink-muted">
                                {extra.failures.map((f) => (
                                  <li key={f}>{f}</li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}

      {/* Section 2: Real Held-Out Smartphone IMU Benchmark (STRIDE + warstad11/pothole Austin TX) */}
      <Card aria-labelledby="real-imu-title" className="mb-6 overflow-clip">
        <CardTitle
          id="real-imu-title"
          subtitle={
            <span className="font-mono tabular">
              {(imuBench.int8Bytes / 1024).toFixed(1)} KB INT8 · {imuBench.params.toLocaleString("en-IN")} params
            </span>
          }
          aside={
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium tabular text-p3">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-p3" />
                <span>
                  {totalFusedFalseCrashes}/{totalRealNonCrashWindows} real false crashes
                </span>
              </span>

              <Link
                href="/vision?tab=imu"
                className="press inline-flex min-h-[44px] items-center gap-1.5 rounded-pill bg-chip px-3 text-xs font-medium text-ink transition-colors duration-150 hover:bg-surface-subtle hover:text-ink-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)] sm:h-8 sm:min-h-0"
              >
                <Smartphone {...ICON} className="text-ink-icon" />
                <span>50 Hz IMU scope</span>
              </Link>
            </div>
          }
        >
          Held-out real smartphone IMU benchmark (STRIDE South Asia &amp; Austin TX zero-shot)
        </CardTitle>

        <p className="mb-4 text-xs leading-relaxed text-ink-2">{imuBench.honestyNote}</p>

        <div
          className="overflow-x-auto overscroll-contain"
          tabIndex={0}
          role="region"
          aria-label="Real held-out STRIDE and Austin TX IMU false-positive audit table"
        >
          <table className="w-full min-w-[820px] table-fixed text-left text-sm">
            <caption className="sr-only">
              Held-out real smartphone IMU evaluation across South-Asian STRIDE trips and Austin TX zero-shot pothole drives
            </caption>
            <thead className="text-xs text-ink-muted">
              <tr className="border-b border-hairline">
                <th scope="col" className="w-[34%] py-3 pr-4 font-medium">Held-out real driving cohort</th>
                <th scope="col" className="w-[12%] py-3 pr-3 font-medium">Windows</th>
                <th scope="col" className="w-[12%] py-3 pr-3 font-medium">Max peak g</th>
                <th scope="col" className="w-[18%] py-3 pr-3 font-medium">1D-TCN argmax FP</th>
                <th scope="col" className="w-[24%] py-3 pr-2 font-medium">Fused (1D-TCN + physics gate)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {imuBench.slices.map((s) => (
                <tr key={s.id} className="align-middle transition-colors duration-150 hover:bg-surface-subtle">
                  <th scope="row" className="py-3.5 pr-4 font-medium text-ink">
                    <div>{s.cohort}</div>
                    <div className="mt-0.5 text-xs font-normal text-ink-muted">{s.provenance}</div>
                  </th>
                  <td className="py-3.5 pr-3 font-mono tabular whitespace-nowrap text-ink">
                    {s.windows.toLocaleString("en-IN")}
                  </td>
                  <td className="py-3.5 pr-3 font-mono tabular whitespace-nowrap text-ink-2">
                    {s.peakGMax.toFixed(2)} g
                  </td>
                  <td className="py-3.5 pr-3 font-mono tabular whitespace-nowrap text-ink-2">
                    {s.rawModelFalseCrash} / {s.windows}
                    <span className="ml-1.5 text-xs text-ink-muted">
                      ({formatPct(s.windows > 0 ? s.rawModelFalseCrash / s.windows : 0)})
                    </span>
                  </td>
                  <td className="py-3.5 pr-2">
                    <div className="flex flex-wrap items-center gap-2 font-mono tabular">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                        <span
                          aria-hidden="true"
                          className={`size-1.5 shrink-0 rounded-full ${s.fusedFalseCrash === 0 ? "bg-p3" : "bg-p2"}`}
                        />
                        <span>
                          {s.fusedFalseCrash} / {s.windows} ({formatPct(s.fusedFpr)})
                        </span>
                      </span>
                      {s.wilsonUpper !== null ? (
                        <span className="text-xs text-ink-muted">95% ≤ {formatPct(s.wilsonUpper)}</span>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-3.5 text-xs text-ink-muted">
          <span>
            Synthetic 4-class INT8 test accuracy (n=6,000):{" "}
            <strong className="font-mono font-semibold tabular text-ink">{formatPct(imuBench.synthInt8Acc)}</strong> ·
            fused synthetic crash recall:{" "}
            <strong className="font-mono font-semibold tabular text-ink">{formatPct(imuBench.fusedCrashRecall)}</strong>{" "}
            (real crash recall unmeasured)
          </span>
          <span className="font-mono tabular">
            FP32 {(imuBench.fp32Bytes / 1024).toFixed(1)} KB → INT8 {(imuBench.int8Bytes / 1024).toFixed(1)} KB
          </span>
        </div>
      </Card>

      {/* Section 3: Unified 4-Column Architectural Hairline SLA Ledger */}
      <Card aria-labelledby="sla-ledger-title" className="overflow-clip !p-0">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-hairline px-6 py-4">
          <h2 id="sla-ledger-title" className="text-[17px] leading-[24px] font-[540] tracking-[-0.01em] text-ink">
            Rust hot-path &amp; clinical SLA ceilings
          </h2>
          <span className="font-mono text-xs text-ink-muted">50 ms reference budget</span>
        </div>

        <div className="grid divide-y divide-hairline sm:grid-cols-2 sm:divide-y-0 sm:divide-x xl:grid-cols-4">
          {slaBudgets.map((b) => {
            const barRatio = Math.max(0.03, clamp01(b.ceilingMs / 50));
            const healthy = b.liveStatus === "ok" || Boolean(b.liveStatus?.includes("prompts"));
            return (
              <div key={b.id} className="flex flex-col justify-between gap-4 p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-start gap-2">
                    <span className="mt-0.5">{b.icon}</span>
                    <h3 className="text-sm font-medium leading-snug text-ink">{b.title}</h3>
                  </div>
                  {b.liveStatus ? (
                    <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-xs text-ink-muted">
                      <span
                        aria-hidden="true"
                        className={`size-1.5 rounded-full ${healthy ? "bg-p3" : "bg-p2"}`}
                      />
                      <span>{b.liveStatus}</span>
                    </span>
                  ) : null}
                </div>

                <div>
                  <p className="font-mono text-[28px] font-semibold leading-none tabular whitespace-nowrap text-ink">
                    {b.figure}
                  </p>
                  <div className="mt-3 h-1.5 w-full overflow-clip rounded-pill bg-chip" aria-hidden="true">
                    <div
                      style={{ transform: `scaleX(${barRatio})` }}
                      className="h-full w-full origin-left rounded-pill bg-ink transition-transform duration-300 ease-out motion-reduce:transition-none"
                    />
                  </div>
                  <p className="mt-2 font-mono text-xs text-ink-muted">{b.sub}</p>
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
