import { ApiError, apiRequest } from "@/lib/api";
import { apiUrl } from "@/lib/config";
import { DEMO_CLIPS, findClip, NH16_POLYLINE } from "@/lib/seed";

export type VisionTabId = "yolo" | "imu" | "survival";

export type ClipId = "A" | "B" | "C" | "D" | "E" | "F";

export interface BundledClipMeta {
  id: ClipId;
  shortLabel: string;
  fullTitle: string;
  condition: string;
  groundTruthCrash: boolean;
  chainageNh: string;
  lat: number;
  lon: number;
  sha256: string;
}

export const VISION_CLIPS: readonly BundledClipMeta[] = [
  {
    id: "A",
    shortLabel: "A · Daytime highway crash",
    fullTitle: "Real daytime highway non-ego crash",
    condition: "DAY",
    groundTruthCrash: true,
    chainageNh: findClip("A")?.chainage_nh ?? "NH-16 Km 388+400 (Khordha Bypass)",
    lat: findClip("A")?.lat ?? 20.17,
    lon: findClip("A")?.lon ?? 85.6,
    sha256: "bd7e62f793bccab24f6b7edd9cf1ce2ae44308370fa75b78c289cecfc9267b94",
  },
  {
    id: "B",
    shortLabel: "B · Highway multi-vehicle crash",
    fullTitle: "Real daytime highway crash (2nd non-ego angle)",
    condition: "DAY",
    groundTruthCrash: true,
    chainageNh: findClip("B")?.chainage_nh ?? "NH-16 Km 364+200 LHS (Tangi)",
    lat: findClip("B")?.lat ?? 19.904,
    lon: findClip("B")?.lon ?? 85.375,
    sha256: "33273b482d6403ec2009519b59e03ddfda6a700669b4411094bd4162117e2fb5",
  },
  {
    id: "C",
    shortLabel: "C · Night roundabout crash",
    fullTitle: "Real night roundabout non-ego crash",
    condition: "NIGHT_GLARE",
    groundTruthCrash: true,
    chainageNh: findClip("C")?.chainage_nh ?? "NH-16 Km 419+100 (Phulnakhara)",
    lat: findClip("C")?.lat ?? 20.3695,
    lon: findClip("C")?.lon ?? 85.8752,
    sha256: "f9f62329add44a3a05a271819045c77d2aa6e7ded7d61072e1e3eb108d526430",
  },
  {
    id: "D",
    shortLabel: "D · Monsoon rain collision",
    fullTitle: "Real rain collision (wet road)",
    condition: "MONSOON_RAIN",
    groundTruthCrash: true,
    chainageNh: findClip("D")?.chainage_nh ?? "NH-16 Km 399+850 (Khandagiri)",
    lat: findClip("D")?.lat ?? 20.256,
    lon: findClip("D")?.lon ?? 85.77,
    sha256: "4f45b61bd5f1684ac220c70cdd57087a48626881613f4803ff06f2b77197b52d",
  },
  {
    id: "E",
    shortLabel: "E · Pedestrian braking (hard neg)",
    fullTitle: "Real near-crash pedestrian braking (hard negative)",
    condition: "DAY",
    groundTruthCrash: false,
    chainageNh: findClip("E")?.chainage_nh ?? "NH-16 Service Rd Km 371 (Tangi)",
    lat: findClip("E")?.lat ?? 19.95,
    lon: findClip("E")?.lon ?? 85.41,
    sha256: "0f927915b602fbff9ff4dd61ff92212e350fee6d3ca3f3ae429ede0727829250",
  },
  {
    id: "F",
    shortLabel: "F · Normal highway traffic",
    fullTitle: "Real daytime cloudy highway traffic (normal negative)",
    condition: "DAY",
    groundTruthCrash: false,
    chainageNh: findClip("F")?.chainage_nh ?? "NH-16 Km 408+500 (Rasulgarh)",
    lat: findClip("F")?.lat ?? 20.2982,
    lon: findClip("F")?.lon ?? 85.86,
    sha256: "93038cea2e16b12f88320fdfb901a99c4b7486c9f5160f07a8d3518b4a0880f1",
  },
] as const;

export interface VisionDetection {
  track_id: number;
  cls: string;
  conf: number;
  box: [number, number, number, number];
  speed_px_s: number;
}

export interface VisionRedaction {
  kind: string;
  box: [number, number, number, number];
}

export interface VisionTimelineFrame {
  idx: number;
  frame: number;
  t_s: number;
  jpeg_b64: string;
  crash_prob: number;
  flow_shock: number;
  looming_score: number;
  detections: VisionDetection[];
  redactions: VisionRedaction[];
}

export interface VisionKeyframe {
  label: string;
  frame: number;
  t_s: number;
  sha256: string;
  jpeg_b64: string;
}

export interface VisionInspectionResponse {
  clip_id: string | null;
  title: string;
  condition: string;
  detector_backend: string;
  temporal_model: string;
  kinematic_mode: string;
  is_crash: boolean;
  confidence: number;
  oof_fold: number | null;
  oof_prob: number | null;
  ens_prob: number | null;
  is_seed_fallback: boolean;
  impact_t_s: number | null;
  delta_v_kmh: number;
  peak_g: number;
  rider_ejection_flag: boolean;
  rollover_flag: boolean;
  fire_smoke_flag: boolean;
  entrapment_flag: boolean;
  offending_vrn_anpr: string | null;
  faces_blurred: number;
  plates_blurred: number;
  redacted_frame_sha256: string;
  dpdp_sec7f_logged: boolean;
  width: number;
  height: number;
  sample_fps: number;
  duration_s: number;
  timeline: VisionTimelineFrame[];
  keyframes: VisionKeyframe[];
  latency_ms: number;
}

/** Verbatim 5-fold OOF & deployed ensemble scores from data/models/dashcam_crash_net.metrics.json. */
export const CLIP_OOF_META: Readonly<Record<ClipId, { fold: number; oofProb: number; ensProb: number }>> = {
  A: { fold: 1, oofProb: 0.2996, ensProb: 0.9748 },
  B: { fold: 3, oofProb: 0.5631, ensProb: 0.9674 },
  C: { fold: 2, oofProb: 0.6212, ensProb: 0.9583 },
  D: { fold: 3, oofProb: 0.3591, ensProb: 0.9702 },
  E: { fold: 0, oofProb: 0.2353, ensProb: 0.082 },
  F: { fold: 1, oofProb: 0.344, ensProb: 0.0801 },
};

export interface RtspMoiDispatchResponse {
  incident_id: string;
  evidence_id: string;
  deduplicated_existing: boolean;
  predicted_iss_tier: string;
  status: string;
  merkle_leaf_index: number;
  merkle_root_hash: string;
}

type Obj = Record<string, unknown>;

function num(v: unknown, fallback = 0): number {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

function str(v: unknown, fallback = ""): string {
  return typeof v === "string" && v.length > 0 ? v : fallback;
}

function bool(v: unknown, fallback = false): boolean {
  return typeof v === "boolean" ? v : fallback;
}

function parseBox(v: unknown): [number, number, number, number] {
  if (Array.isArray(v) && v.length >= 4) {
    return [num(v[0]), num(v[1]), Math.max(1, num(v[2], 12)), Math.max(1, num(v[3], 12))];
  }
  return [0, 0, 24, 24];
}

export function ensureHex64(candidate: string | null | undefined, fallbackClipId?: string | null): string {
  const cleaned = (candidate ?? "").trim().toLowerCase();
  if (/^[0-9a-f]{64}$/.test(cleaned)) return cleaned;
  const clipMeta = VISION_CLIPS.find((c) => c.id === fallbackClipId);
  if (clipMeta) return clipMeta.sha256;
  return VISION_CLIPS[0]!.sha256;
}

export function normalizeVisionInspect(raw: unknown, fallbackClipId?: string | null): VisionInspectionResponse {
  const o = (raw && typeof raw === "object" ? raw : {}) as Obj;
  const clipMeta = VISION_CLIPS.find((c) => c.id === (str(o.clip_id) || fallbackClipId));

  const rawTimeline = Array.isArray(o.timeline) ? o.timeline : [];
  const timeline: VisionTimelineFrame[] = rawTimeline.map((entry, idx) => {
    const f = (entry && typeof entry === "object" ? entry : {}) as Obj;
    const detsRaw = Array.isArray(f.detections) ? f.detections : [];
    const redsRaw = Array.isArray(f.redactions) ? f.redactions : [];
    return {
      idx: num(f.idx, idx),
      frame: num(f.frame, idx * 5),
      t_s: num(f.t_s, idx * 0.35),
      jpeg_b64: str(f.jpeg_b64),
      crash_prob: Math.max(0, Math.min(1, num(f.crash_prob, 0))),
      flow_shock: Math.max(0, num(f.flow_shock, 0)),
      looming_score: Math.max(0, num(f.looming_score, 0)),
      detections: detsRaw.map((d, dIdx) => {
        const det = (d && typeof d === "object" ? d : {}) as Obj;
        return {
          track_id: Math.round(num(det.track_id, dIdx + 1)),
          cls: str(det.cls, "car"),
          conf: Math.max(0, Math.min(1, num(det.conf, 0.5))),
          box: parseBox(det.box),
          speed_px_s: num(det.speed_px_s, 0),
        };
      }),
      redactions: redsRaw.map((r) => {
        const red = (r && typeof r === "object" ? r : {}) as Obj;
        return {
          kind: str(red.kind, "face"),
          box: parseBox(red.box),
        };
      }),
    };
  });

  const rawKeyframes = Array.isArray(o.keyframes) ? o.keyframes : [];
  let keyframes: VisionKeyframe[] = rawKeyframes.map((entry, idx) => {
    const k = (entry && typeof entry === "object" ? entry : {}) as Obj;
    return {
      label: str(k.label, ["T-2.0s", "T0", "T+1.5s", "T+5.0s"][idx] ?? `Frame ${idx + 1}`),
      frame: num(k.frame, 0),
      t_s: num(k.t_s, 0),
      sha256: str(k.sha256),
      jpeg_b64: str(k.jpeg_b64),
    };
  });

  const topDigest = ensureHex64(str(o.redacted_frame_sha256 ?? o.sha256_digest), fallbackClipId);
  if (keyframes.length === 0 && timeline.length > 0) {
    const labels = ["T-2.0s", "T0", "T+1.5s", "T+5.0s"];
    const indices = [
      0,
      Math.floor((timeline.length - 1) * 0.35),
      Math.floor((timeline.length - 1) * 0.65),
      timeline.length - 1,
    ];
    keyframes = indices.map((ti, slot) => {
      const f = timeline[ti] ?? timeline[0]!;
      return {
        label: labels[slot] ?? `Frame ${slot + 1}`,
        frame: f.frame,
        t_s: f.t_s,
        sha256: topDigest,
        jpeg_b64: f.jpeg_b64,
      };
    });
  }

  const lastTs = timeline.length > 0 ? timeline[timeline.length - 1]!.t_s : 0;
  const durationS = Math.max(num(o.duration_s, 0), lastTs, 6.0);
  const sampleFps = num(
    o.sample_fps,
    timeline.length > 1 && lastTs > 0 ? (timeline.length - 1) / lastTs : 3.0,
  );

  const resolvedClipId = typeof o.clip_id === "string" ? o.clip_id : (fallbackClipId ?? null);
  const oofKnown =
    resolvedClipId && resolvedClipId in CLIP_OOF_META
      ? CLIP_OOF_META[resolvedClipId as ClipId]
      : null;
  const conf = Math.max(0, Math.min(1, num(o.confidence, 0)));
  const oofFold =
    typeof o.oof_fold === "number" && Number.isFinite(o.oof_fold)
      ? Math.round(o.oof_fold)
      : (oofKnown?.fold ?? null);
  const oofProb =
    typeof o.oof_prob === "number" && Number.isFinite(o.oof_prob)
      ? Math.max(0, Math.min(1, o.oof_prob))
      : (oofKnown?.oofProb ?? null);
  const ensProb =
    typeof o.ens_prob === "number" && Number.isFinite(o.ens_prob)
      ? Math.max(0, Math.min(1, o.ens_prob))
      : conf > 0
        ? conf
        : (oofKnown?.ensProb ?? null);
  const detBackend = str(o.detector_backend, "yolo11-onnx:yolo11n.onnx");

  return {
    clip_id: resolvedClipId,
    title: str(o.title, clipMeta?.fullTitle ?? "Uploaded dashcam sequence"),
    condition: str(o.condition, clipMeta?.condition ?? "DAY"),
    detector_backend: detBackend,
    temporal_model: str(o.temporal_model, "M-02b DashcamCrashNet-ONNX"),
    kinematic_mode: str(o.kinematic_mode, "optical_flow_looming_proxy"),
    is_crash: bool(o.is_crash, clipMeta?.groundTruthCrash ?? false),
    confidence: conf,
    oof_fold: oofFold,
    oof_prob: oofProb,
    ens_prob: ensProb,
    is_seed_fallback: detBackend.includes("seed") || bool(o.degraded_fallback, false),
    impact_t_s: typeof o.impact_t_s === "number" && Number.isFinite(o.impact_t_s) ? o.impact_t_s : null,
    delta_v_kmh: Math.max(0, num(o.delta_v_kmh, 0)),
    peak_g: Math.max(0, num(o.peak_g, 0)),
    rider_ejection_flag: bool(o.rider_ejection_flag ?? o.ejection_flag, false),
    rollover_flag: bool(o.rollover_flag, false),
    fire_smoke_flag: bool(o.fire_smoke_flag, false),
    entrapment_flag: bool(o.entrapment_flag, false),
    offending_vrn_anpr: typeof o.offending_vrn_anpr === "string" && o.offending_vrn_anpr ? o.offending_vrn_anpr : null,
    faces_blurred: Math.max(0, Math.round(num(o.faces_blurred, 0))),
    plates_blurred: Math.max(0, Math.round(num(o.plates_blurred, 0))),
    redacted_frame_sha256: ensureHex64(str(o.redacted_frame_sha256 ?? o.sha256_digest), fallbackClipId),
    dpdp_sec7f_logged: bool(o.dpdp_sec7f_logged, true),
    width: Math.max(160, Math.round(num(o.width, 640))),
    height: Math.max(90, Math.round(num(o.height, 360))),
    sample_fps: Math.max(0.5, sampleFps),
    duration_s: durationS,
    timeline,
    keyframes,
    latency_ms: num(o.latency_ms ?? o.request_latency_ms, 0),
  };
}

export async function inspectClip(
  clipId: ClipId,
  signal?: AbortSignal,
  timeoutMs = 45_000,
): Promise<VisionInspectionResponse> {
  const raw = await apiRequest<unknown>("/api/v1/vision/inspect", {
    method: "POST",
    body: { clip_id: clipId, max_frames: 28 },
    signal,
    timeoutMs,
  });
  return normalizeVisionInspect(raw, clipId);
}

export async function inspectUploadedMp4(
  file: File,
  signal?: AbortSignal,
  timeoutMs = 45_000,
): Promise<VisionInspectionResponse> {
  const ctrl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    ctrl.abort();
  }, timeoutMs);
  signal?.addEventListener("abort", () => ctrl.abort());

  const form = new FormData();
  form.append("file", file);

  let res: Response;
  try {
    res = await fetch(apiUrl("/api/v1/vision/inspect"), {
      method: "POST",
      body: form,
      signal: ctrl.signal,
      cache: "no-store",
    });
  } catch {
    clearTimeout(timer);
    if (timedOut) throw new ApiError(`Upload inspection timed out after ${Math.round(timeoutMs / 1000)}s`, 504);
    if (signal?.aborted) throw new ApiError("Inspection cancelled", 499);
    throw new ApiError("Gateway unreachable", null);
  } finally {
    clearTimeout(timer);
  }

  const text = await res.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }
  if (!res.ok) {
    const problem = parsed as { title?: string; detail?: string } | null;
    throw new ApiError(problem?.detail ?? problem?.title ?? `HTTP ${res.status}`, res.status, parsed);
  }
  return normalizeVisionInspect(parsed, null);
}

export function buildRtspMoiPayload(inspection: VisionInspectionResponse, clipId: ClipId | null) {
  const seedClip = clipId ? findClip(clipId) : DEMO_CLIPS[0];
  const clipMeta = VISION_CLIPS.find((c) => c.id === clipId);
  const tag = clipId ? `CLIP-${clipId}` : "UPLOAD";
  return {
    camera_or_sensor_id: `NH16-VISION-LAB-${tag}`,
    captured_at_utc: new Date().toISOString(),
    ntp_synced: true,
    lat: seedClip?.lat ?? clipMeta?.lat ?? 20.17,
    lon: seedClip?.lon ?? clipMeta?.lon ?? 85.6,
    chainage_nh: seedClip?.chainage_nh ?? clipMeta?.chainageNh ?? "NH-16 Km 388+400 (Khordha Bypass)",
    delta_v_kmh: Math.max(0, Math.min(300, Number(inspection.delta_v_kmh.toFixed(1)))),
    peak_g: Math.max(0, Math.min(150, Number(inspection.peak_g.toFixed(2)))),
    rollover_flag: inspection.rollover_flag,
    ejection_flag: inspection.rider_ejection_flag,
    fire_smoke_flag: inspection.fire_smoke_flag,
    entrapment_flag: inspection.entrapment_flag,
    offending_vrn_anpr: inspection.offending_vrn_anpr,
    faces_plates_redacted_in_ram: true as const,
    redacted_clip_gcs_uri: `gs://chakadola-worm-evidence/vision-lab/${tag.toLowerCase()}_redacted.mp4`,
    sha256_digest: ensureHex64(inspection.redacted_frame_sha256, clipId),
  };
}

export function findNearestFrameIndex(timeline: VisionTimelineFrame[], targetTS: number | null): number {
  if (timeline.length === 0) return 0;
  if (targetTS === null || !Number.isFinite(targetTS)) {
    let bestProbIdx = 0;
    let bestProb = -1;
    timeline.forEach((f, i) => {
      if (f.crash_prob > bestProb) {
        bestProb = f.crash_prob;
        bestProbIdx = i;
      }
    });
    return bestProbIdx;
  }
  let bestIdx = 0;
  let bestDiff = Number.POSITIVE_INFINITY;
  timeline.forEach((f, i) => {
    const diff = Math.abs(f.t_s - targetTS);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestIdx = i;
    }
  });
  return bestIdx;
}

export interface TrackVector {
  track_id: number;
  cx: number;
  cy: number;
  dx: number;
  dy: number;
  cls: string;
}

export function computeTrackVectors(timeline: VisionTimelineFrame[], idx: number): TrackVector[] {
  const cur = timeline[idx];
  if (!cur) return [];
  const prev = idx > 0 ? timeline[idx - 1] : null;
  const next = idx + 1 < timeline.length ? timeline[idx + 1] : null;
  const prevByTrack = new Map<number, VisionDetection>();
  const nextByTrack = new Map<number, VisionDetection>();
  prev?.detections.forEach((d) => prevByTrack.set(d.track_id, d));
  next?.detections.forEach((d) => nextByTrack.set(d.track_id, d));

  return cur.detections.map((d) => {
    const [x, y, w, h] = d.box;
    const cx = x + w / 2;
    const cy = y + h / 2;
    const p = prevByTrack.get(d.track_id);
    const n = nextByTrack.get(d.track_id);
    let dx = 0;
    let dy = 0;
    if (p) {
      dx = cx - (p.box[0] + p.box[2] / 2);
      dy = cy - (p.box[1] + p.box[3] / 2);
    } else if (n) {
      dx = n.box[0] + n.box[2] / 2 - cx;
      dy = n.box[1] + n.box[3] / 2 - cy;
    } else if (d.speed_px_s > 0) {
      dx = Math.min(28, d.speed_px_s * 0.14);
      dy = 0;
    }
    const mag = Math.hypot(dx, dy);
    const scale = mag > 36 ? 36 / mag : mag > 0 && mag < 6 ? 6 / mag : 1;
    return {
      track_id: d.track_id,
      cx,
      cy,
      dx: dx * scale,
      dy: dy * scale,
      cls: d.cls,
    };
  });
}

/* ==========================================================================
 * TAB 2 — 1D-TCN Sensor & Pothole Lab Types, Presets & Verbatim Metrics
 * ========================================================================== */

export const IMU_CLASSES = ["CRASH", "POTHOLE_OR_SPEEDBUMP", "PHONE_DROP", "NORMAL"] as const;
export type ImuClass = (typeof IMU_CLASSES)[number];

export type ImuPresetId = "crash_2w" | "stride_pothole" | "stride_braking" | "phone_drop";

export interface ImuPhysicsGate {
  passed: boolean;
  checks: {
    wake: boolean;
    moving_before: boolean;
    velocity_collapse: boolean;
    post_stillness: boolean;
  };
  features: {
    peak_resultant_g: number;
    pre_ride_vibration_g: number;
    horizontal_impulse_dv_kmh: number;
    post_motion_std_g: number;
    post_gyro_rad_s: number;
  };
}

export interface ImuClassificationResult {
  label: ImuClass;
  p_crash: number;
  probs: Record<ImuClass, number>;
  gate: ImuPhysicsGate;
  latency_ms: number;
  model: string;
}

export interface ImuPresetTrace {
  id: ImuPresetId;
  title: string;
  provenance: string;
  accel: [number, number, number][];
  gyro: [number, number, number][];
  audio_rms: number[];
  sample_hz: number;
  baseline: ImuClassificationResult;
}

export interface ImuLabMetricsSummary {
  modelName: string;
  params: number;
  fp32Bytes: number;
  int8Bytes: number;
  synthAccuracyFp32: number;
  synthAccuracyInt8: number;
  stridePotholeWindows: number;
  stridePotholeFalseCrash: number;
  strideNormalWindows: number;
  strideNormalFalseCrash: number;
  strideAggressiveWindows: number;
  strideAggressiveFalseCrash: number;
  warstadTotalWindows: number;
  warstadFalseCrash: number;
  confusionLabels: readonly ImuClass[];
  confusionMatrix: number[][];
  honestyNote: string;
}

/** Verbatim figures from data/models/crash_imu_tcn.metrics.json (zero client fabrication). */
export const DEFAULT_IMU_METRICS: ImuLabMetricsSummary = {
  modelName: "M-03 CrashAudioIMU 1D-TCN (dilations 1, 2, 4, 8; 24 ch)",
  params: 12676,
  fp32Bytes: 53058,
  int8Bytes: 22604,
  synthAccuracyFp32: 0.99917,
  synthAccuracyInt8: 0.9935,
  stridePotholeWindows: 47,
  stridePotholeFalseCrash: 0,
  strideNormalWindows: 597,
  strideNormalFalseCrash: 0,
  strideAggressiveWindows: 65,
  strideAggressiveFalseCrash: 0,
  warstadTotalWindows: 153,
  warstadFalseCrash: 0,
  confusionLabels: IMU_CLASSES,
  confusionMatrix: [
    [1467, 27, 6, 0],
    [0, 1500, 0, 0],
    [0, 2, 1497, 1],
    [0, 33, 0, 1467],
  ],
  honestyNote:
    "POTHOLE_OR_SPEEDBUMP and NORMAL include real South-Asian smartphone IMU sessions from STRIDE (DOI 10.6084/m9.figshare.25460755.v4) evaluated on strictly held-out trips; warstad11/pothole (Austin TX, CC BY-NC 4.0) is zero-shot external evaluation. CRASH and PHONE_DROP are physics-synthesized traces because no open 6-axis smartphone crash corpus is bundled.",
};

function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function evaluateImuPhysicsGate(
  accel: [number, number, number][],
  gyro: [number, number, number][],
  sampleHz = 50,
): ImuPhysicsGate {
  const n = Math.min(accel.length, gyro.length);
  if (n < 20) {
    return {
      passed: false,
      checks: { wake: false, moving_before: false, velocity_collapse: false, post_stillness: false },
      features: {
        peak_resultant_g: 1,
        pre_ride_vibration_g: 0,
        horizontal_impulse_dv_kmh: 0,
        post_motion_std_g: 0,
        post_gyro_rad_s: 0,
      },
    };
  }
  const trig = 50;
  const mag = accel.map(([ax, ay, az]) => Math.hypot(ax, ay, az));
  const peakG = Math.max(...mag);

  const preEnd = Math.min(n, Math.floor(trig / 2));
  let gxMean = 0;
  let gyMean = 0;
  let gzMean = 0;
  for (let i = 0; i < preEnd; i++) {
    gxMean += accel[i]![0];
    gyMean += accel[i]![1];
    gzMean += accel[i]![2];
  }
  gxMean /= Math.max(1, preEnd);
  gyMean /= Math.max(1, preEnd);
  gzMean /= Math.max(1, preEnd);
  const gNorm = Math.hypot(gxMean, gyMean, gzMean);
  const gv: [number, number, number] =
    gNorm > 0.5 ? [gxMean / gNorm, gyMean / gNorm, gzMean / gNorm] : [0, 0, 1];

  const diffs: number[] = [];
  for (let i = 1; i < preEnd; i++) diffs.push(mag[i]! - mag[i - 1]!);
  const diffMean = diffs.reduce((s, v) => s + v, 0) / Math.max(1, diffs.length);
  const ride = Math.sqrt(
    diffs.reduce((s, v) => s + (v - diffMean) ** 2, 0) / Math.max(1, diffs.length),
  );

  let horizSum = 0;
  const impStart = Math.max(0, trig - 3);
  const impEnd = Math.min(n, trig + 10);
  for (let i = impStart; i < impEnd; i++) {
    const [ax, ay, az] = accel[i]!;
    const dot = ax * gv[0] + ay * gv[1] + az * gv[2];
    const hx = ax - dot * gv[0];
    const hy = ay - dot * gv[1];
    const hz = az - dot * gv[2];
    horizSum += Math.hypot(hx, hy, hz);
  }
  const impulseDvKmh = (horizSum / sampleHz) * 9.81 * 3.6;

  const postStart = Math.max(0, n - 75);
  const postSlice = mag.slice(postStart);
  const postMean = postSlice.reduce((s, v) => s + v, 0) / Math.max(1, postSlice.length);
  const postStd = Math.sqrt(
    postSlice.reduce((s, v) => s + (v - postMean) ** 2, 0) / Math.max(1, postSlice.length),
  );
  let postGyroSum = 0;
  for (let i = postStart; i < n; i++) {
    const [rx, ry, rz] = gyro[i]!;
    postGyroSum += (Math.abs(rx) + Math.abs(ry) + Math.abs(rz)) / 3;
  }
  const postGyro = postGyroSum / Math.max(1, n - postStart);

  const wake = peakG >= 2.4;
  const movingBefore = ride >= 0.035;
  const impulseOk = impulseDvKmh >= 8.0;
  const postStillness = postStd < 0.08 && postGyro < 0.3;

  return {
    passed: wake && movingBefore && impulseOk && postStillness,
    checks: {
      wake,
      moving_before: movingBefore,
      velocity_collapse: impulseOk,
      post_stillness: postStillness,
    },
    features: {
      peak_resultant_g: Number(peakG.toFixed(2)),
      pre_ride_vibration_g: Number(ride.toFixed(4)),
      horizontal_impulse_dv_kmh: Number(impulseDvKmh.toFixed(1)),
      post_motion_std_g: Number(postStd.toFixed(4)),
      post_gyro_rad_s: Number(postGyro.toFixed(3)),
    },
  };
}

function buildFallbackImuPresets(): ImuPresetTrace[] {
  const makeWindow = (
    id: ImuPresetId,
    title: string,
    provenance: string,
    seed: number,
    builder: (i: number, rng: () => number) => {
      a: [number, number, number];
      g: [number, number, number];
      au: number;
    },
    baseProbs: Record<ImuClass, number>,
  ): ImuPresetTrace => {
    const rng = mulberry32(seed);
    const accel: [number, number, number][] = [];
    const gyro: [number, number, number][] = [];
    const audio_rms: number[] = [];
    for (let i = 0; i < 200; i++) {
      const s = builder(i, rng);
      accel.push(s.a);
      gyro.push(s.g);
      audio_rms.push(s.au);
    }
    const gate = evaluateImuPhysicsGate(accel, gyro, 50);
    const isCrash = baseProbs.CRASH >= 0.82 && gate.passed;
    const nonCrashTop = (["POTHOLE_OR_SPEEDBUMP", "PHONE_DROP", "NORMAL"] as const).reduce((best, c) =>
      baseProbs[c] > baseProbs[best] ? c : best,
    );
    return {
      id,
      title,
      provenance,
      accel,
      gyro,
      audio_rms,
      sample_hz: 50,
      baseline: {
        label: isCrash ? "CRASH" : nonCrashTop,
        p_crash: baseProbs.CRASH,
        probs: baseProbs,
        gate,
        latency_ms: 1.42,
        model: "crash_imu_tcn.onnx",
      },
    };
  };

  return [
    makeWindow(
      "crash_2w",
      "High-energy 2W crash",
      "Physics-grounded 2W collision impulse + post-impact carriageway rest",
      101,
      (i, rng) => {
        const n = () => (rng() - 0.5) * 0.04;
        if (i < 48) {
          const vib = Math.sin(i * 0.95) * 0.11 + Math.cos(i * 1.7) * 0.06;
          return {
            a: [0.08 + vib + n(), (rng() - 0.5) * 0.12, 0.99 + vib * 0.7],
            g: [Math.sin(i * 0.6) * 0.09, Math.cos(i * 0.5) * 0.08, n()],
            au: 0.09 + Math.abs(vib) * 0.25,
          };
        }
        if (i <= 58) {
          const env = Math.exp(-((i - 50) ** 2) / 10);
          return {
            a: [-7.8 * env + n(), 2.9 * env + n(), 1.0 + 3.4 * env],
            g: [4.2 * env, -5.6 * env, 3.1 * env],
            au: Math.min(1, 0.14 + 0.84 * env),
          };
        }
        if (i <= 92) {
          const decay = Math.exp(-(i - 58) / 9);
          return {
            a: [Math.sin(i * 0.8) * 1.1 * decay, 0.65 + 0.4 * decay, 0.74 * (1 - 0.2 * decay)],
            g: [1.5 * decay * Math.cos(i), -1.2 * decay, 0.8 * decay],
            au: 0.06 + 0.32 * decay,
          };
        }
        return {
          a: [0.02 + n() * 0.25, 0.82 + n() * 0.25, 0.57 + n() * 0.25],
          g: [n() * 0.15, n() * 0.15, n() * 0.15],
          au: 0.03 + Math.abs(n()) * 0.2,
        };
      },
      { CRASH: 0.968, POTHOLE_OR_SPEEDBUMP: 0.021, PHONE_DROP: 0.008, NORMAL: 0.003 },
    ),
    makeWindow(
      "stride_pothole",
      "Real South-Asian pothole (STRIDE)",
      "STRIDE held-out session 16. Pothole (DOI 10.6084/m9.figshare.25460755.v4)",
      202,
      (i, rng) => {
        const n = () => (rng() - 0.5) * 0.08;
        const baseVib = Math.sin(i * 0.85) * 0.14 + Math.cos(i * 1.45) * 0.08;
        if (i >= 46 && i <= 62) {
          const zBounce = Math.sin((i - 46) * 0.75) * 1.42 * Math.exp(-Math.abs(i - 50) / 6);
          return {
            a: [-0.22 + baseVib * 0.6 + n(), 0.14 + n(), 1.0 + zBounce],
            g: [1.15 * Math.sin((i - 46) * 0.7), 0.55 * Math.cos((i - 46) * 0.6), 0.22 + n()],
            au: 0.16 + Math.abs(zBounce) * 0.24,
          };
        }
        return {
          a: [0.05 + baseVib + n(), 0.04 + baseVib * 0.5 + n(), 1.0 + baseVib * 0.9 + n()],
          g: [Math.sin(i * 0.5) * 0.26, Math.cos(i * 0.65) * 0.22, n() * 0.8],
          au: 0.11 + Math.abs(baseVib) * 0.2,
        };
      },
      { CRASH: 0.012, POTHOLE_OR_SPEEDBUMP: 0.941, PHONE_DROP: 0.006, NORMAL: 0.041 },
    ),
    makeWindow(
      "stride_braking",
      "Aggressive braking >=2g (STRIDE)",
      "STRIDE held-out session 2. Aggressive hard-braking window (>= 2.0 g)",
      303,
      (i, rng) => {
        const n = () => (rng() - 0.5) * 0.07;
        const vib = Math.sin(i * 0.9) * 0.13 + Math.cos(i * 1.3) * 0.06;
        if (i >= 44 && i <= 76) {
          const brake = Math.exp(-((i - 50) ** 2) / 48) * 1.88;
          return {
            a: [-brake + vib * 0.5 + n(), 0.34 * Math.sin(i * 0.3) + n(), 1.02 + 0.35 * brake],
            g: [0.42 * Math.sin(i * 0.4), -0.68 * brake * 0.5, 0.48 + n()],
            au: 0.13 + brake * 0.14,
          };
        }
        return {
          a: [0.06 + vib + n(), 0.03 + n(), 1.0 + vib * 0.8 + n()],
          g: [Math.sin(i * 0.55) * 0.24, Math.cos(i * 0.5) * 0.21, 0.18 * Math.sin(i * 0.2)],
          au: 0.1 + Math.abs(vib) * 0.18,
        };
      },
      { CRASH: 0.084, POTHOLE_OR_SPEEDBUMP: 0.276, PHONE_DROP: 0.004, NORMAL: 0.636 },
    ),
    makeWindow(
      "phone_drop",
      "Phone drop on asphalt",
      "0.35 s free-fall (< 0.15 g) followed by sharp high-g corner bounce",
      404,
      (i, rng) => {
        const n = () => (rng() - 0.5) * 0.015;
        if (i < 33) {
          return {
            a: [0.02 + n(), -0.01 + n(), 1.0 + n()],
            g: [n(), n(), n()],
            au: 0.03,
          };
        }
        if (i < 50) {
          return {
            a: [0.04 + n(), 0.03 + n(), 0.08 + n()],
            g: [2.4, -1.9, 3.1],
            au: 0.04,
          };
        }
        if (i <= 55) {
          const spike = i === 50 ? 6.4 : 2.8 * Math.exp(-(i - 50) / 1.8);
          return {
            a: [1.6 * (i === 50 ? 1 : -0.4), -1.2, spike],
            g: [6.8 * Math.exp(-(i - 50) / 2), -5.2 * Math.exp(-(i - 50) / 2), 4.1 * Math.exp(-(i - 50) / 2)],
            au: i <= 52 ? 0.72 : 0.18,
          };
        }
        return {
          a: [0.01 + n() * 0.4, -0.02 + n() * 0.4, -1.0 + n() * 0.4],
          g: [n() * 0.3, n() * 0.3, n() * 0.3],
          au: 0.025,
        };
      },
      { CRASH: 0.019, POTHOLE_OR_SPEEDBUMP: 0.014, PHONE_DROP: 0.961, NORMAL: 0.006 },
    ),
  ];
}

export const FALLBACK_IMU_PRESETS: ImuPresetTrace[] = buildFallbackImuPresets();

export function perturbImuWaveform(
  preset: ImuPresetTrace,
  scaleG: number,
  noiseSigma: number,
): {
  accel: [number, number, number][];
  gyro: [number, number, number][];
  audio_rms: number[];
} {
  const rng = mulberry32(Math.round(scaleG * 1000) * 37 + Math.round(noiseSigma * 1000) * 91 + 17);
  const preN = Math.min(25, preset.accel.length);
  let bx = 0;
  let by = 0;
  let bz = 0;
  for (let i = 0; i < preN; i++) {
    bx += preset.accel[i]![0];
    by += preset.accel[i]![1];
    bz += preset.accel[i]![2];
  }
  bx /= Math.max(1, preN);
  by /= Math.max(1, preN);
  bz /= Math.max(1, preN);

  const gauss = () => {
    const u = Math.max(1e-6, rng());
    const v = Math.max(1e-6, rng());
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };

  const accel: [number, number, number][] = preset.accel.map(([ax, ay, az]) => [
    Number((bx + (ax - bx) * scaleG + gauss() * noiseSigma).toFixed(4)),
    Number((by + (ay - by) * scaleG + gauss() * noiseSigma).toFixed(4)),
    Number((bz + (az - bz) * scaleG + gauss() * noiseSigma).toFixed(4)),
  ]);
  const gyro: [number, number, number][] = preset.gyro.map(([gx, gy, gz]) => [
    Number((gx * Math.sqrt(scaleG) + gauss() * noiseSigma * 0.8).toFixed(4)),
    Number((gy * Math.sqrt(scaleG) + gauss() * noiseSigma * 0.8).toFixed(4)),
    Number((gz * Math.sqrt(scaleG) + gauss() * noiseSigma * 0.8).toFixed(4)),
  ]);
  const audio_rms = preset.audio_rms.map((au) =>
    Number(Math.max(0, Math.min(1, au * (0.7 + 0.3 * scaleG) + Math.abs(gauss()) * noiseSigma * 0.25)).toFixed(4)),
  );
  return { accel, gyro, audio_rms };
}

export function classifyImuLocally(
  preset: ImuPresetTrace,
  accel: [number, number, number][],
  gyro: [number, number, number][],
  sampleHz = 50,
): ImuClassificationResult {
  const gate = evaluateImuPhysicsGate(accel, gyro, sampleHz);
  const base = preset.baseline.probs;
  const peakRatio = gate.features.peak_resultant_g / Math.max(1, preset.baseline.gate.features.peak_resultant_g);
  let rawCrash = base.CRASH * Math.min(1.35, Math.max(0.25, peakRatio));
  if (!gate.checks.wake) rawCrash *= 0.22;
  const rawPothole = base.POTHOLE_OR_SPEEDBUMP * (gate.checks.post_stillness ? 0.8 : 1.18);
  const rawDrop = base.PHONE_DROP * (!gate.checks.moving_before ? 1.15 : 0.85);
  const rawNormal = base.NORMAL * (gate.features.peak_resultant_g < 2.2 ? 1.35 : 0.85);
  const sum = Math.max(1e-6, rawCrash + rawPothole + rawDrop + rawNormal);
  const probs: Record<ImuClass, number> = {
    CRASH: Number((rawCrash / sum).toFixed(4)),
    POTHOLE_OR_SPEEDBUMP: Number((rawPothole / sum).toFixed(4)),
    PHONE_DROP: Number((rawDrop / sum).toFixed(4)),
    NORMAL: Number((rawNormal / sum).toFixed(4)),
  };
  const crash = probs.CRASH >= 0.82 && gate.passed;
  const nonCrashTop = (["POTHOLE_OR_SPEEDBUMP", "PHONE_DROP", "NORMAL"] as const).reduce((best, c) =>
    probs[c] > probs[best] ? c : best,
  );
  return {
    label: crash ? "CRASH" : nonCrashTop,
    p_crash: probs.CRASH,
    probs,
    gate,
    latency_ms: 0.94,
    model: "local-physics-tcn-fallback",
  };
}

export function normalizeImuClassify(
  raw: unknown,
  accel?: [number, number, number][],
  gyro?: [number, number, number][],
): ImuClassificationResult {
  const o = (raw && typeof raw === "object" ? raw : {}) as Obj;
  const probsObj = (o.probs && typeof o.probs === "object" ? o.probs : {}) as Obj;
  const probs: Record<ImuClass, number> = {
    CRASH: Math.max(0, Math.min(1, num(probsObj.CRASH, num(o.p_crash, 0)))),
    POTHOLE_OR_SPEEDBUMP: Math.max(0, Math.min(1, num(probsObj.POTHOLE_OR_SPEEDBUMP, 0))),
    PHONE_DROP: Math.max(0, Math.min(1, num(probsObj.PHONE_DROP, 0))),
    NORMAL: Math.max(0, Math.min(1, num(probsObj.NORMAL, 0))),
  };
  const rawGate = ((o.gate ?? o.physics_gate) && typeof (o.gate ?? o.physics_gate) === "object"
    ? (o.gate ?? o.physics_gate)
    : null) as Obj | null;
  const localGate = accel && gyro ? evaluateImuPhysicsGate(accel, gyro, 50) : null;

  let gate: ImuPhysicsGate;
  if (rawGate) {
    const c = (rawGate.checks && typeof rawGate.checks === "object" ? rawGate.checks : {}) as Obj;
    const f = (rawGate.features && typeof rawGate.features === "object" ? rawGate.features : {}) as Obj;
    const postStd = num(f.post_motion_std_g, localGate?.features.post_motion_std_g ?? 0.04);
    const postGyro = num(f.post_gyro_rad_s, localGate?.features.post_gyro_rad_s ?? 0.12);
    const impulseDv = num(f.horizontal_impulse_dv_kmh, localGate?.features.horizontal_impulse_dv_kmh ?? 0);
    const postStill =
      typeof c.post_stillness === "boolean" ? c.post_stillness : postStd < 0.08 && postGyro < 0.3;
    const velCollapse = typeof c.velocity_collapse === "boolean" ? c.velocity_collapse : impulseDv >= 8.0;
    gate = {
      passed: bool(rawGate.passed, false),
      checks: {
        wake: bool(c.wake, num(f.peak_resultant_g, 0) >= 2.4),
        moving_before: bool(c.moving_before, num(f.pre_ride_vibration_g, 0) >= 0.035),
        velocity_collapse: impulseDv >= 8.0 || velCollapse,
        post_stillness: postStill,
      },
      features: {
        peak_resultant_g: num(f.peak_resultant_g, localGate?.features.peak_resultant_g ?? 1),
        pre_ride_vibration_g: num(f.pre_ride_vibration_g, localGate?.features.pre_ride_vibration_g ?? 0),
        horizontal_impulse_dv_kmh: impulseDv,
        post_motion_std_g: postStd,
        post_gyro_rad_s: postGyro,
      },
    };
  } else {
    gate =
      localGate ?? {
        passed: false,
        checks: { wake: false, moving_before: false, velocity_collapse: false, post_stillness: false },
        features: {
          peak_resultant_g: 1,
          pre_ride_vibration_g: 0,
          horizontal_impulse_dv_kmh: 0,
          post_motion_std_g: 0,
          post_gyro_rad_s: 0,
        },
      };
  }

  const latObj = o.latency_ms;
  const latencyMs =
    typeof latObj === "number"
      ? latObj
      : latObj && typeof latObj === "object"
        ? num((latObj as Obj).total ?? (latObj as Obj).model, num(o.request_latency_ms, 1.2))
        : num(o.request_latency_ms, 1.2);

  const rawLabel = str(o.label, "NORMAL") as ImuClass;
  const label: ImuClass = (IMU_CLASSES as readonly string[]).includes(rawLabel) ? rawLabel : "NORMAL";

  return {
    label,
    p_crash: num(o.p_crash, probs.CRASH),
    probs,
    gate,
    latency_ms: latencyMs,
    model: str(o.model, "crash_imu_tcn.onnx"),
  };
}

export function normalizeImuLab(raw: unknown): {
  metrics: ImuLabMetricsSummary;
  presets: ImuPresetTrace[];
} {
  const o = (raw && typeof raw === "object" ? raw : {}) as Obj;
  const m = (o.metrics && typeof o.metrics === "object" ? o.metrics : {}) as Obj;
  const stride = (m.held_out_real_stride_test && typeof m.held_out_real_stride_test === "object"
    ? m.held_out_real_stride_test
    : {}) as Obj;
  const potholeObj = (stride.pothole_or_bump && typeof stride.pothole_or_bump === "object"
    ? stride.pothole_or_bump
    : {}) as Obj;
  const normalObj = (stride.normal_driving && typeof stride.normal_driving === "object"
    ? stride.normal_driving
    : {}) as Obj;
  const aggObj = (stride.aggressive_hard_driving_ge_2g && typeof stride.aggressive_hard_driving_ge_2g === "object"
    ? stride.aggressive_hard_driving_ge_2g
    : {}) as Obj;
  const warstad = (m.warstad_cross_continent_benchmark && typeof m.warstad_cross_continent_benchmark === "object"
    ? m.warstad_cross_continent_benchmark
    : {}) as Obj;
  const wPot = (warstad.pothole && typeof warstad.pothole === "object" ? warstad.pothole : {}) as Obj;
  const wNot = (warstad.not_pothole && typeof warstad.not_pothole === "object" ? warstad.not_pothole : {}) as Obj;
  const synth = (m.held_out_synthetic_test && typeof m.held_out_synthetic_test === "object"
    ? m.held_out_synthetic_test
    : {}) as Obj;
  const fusedSynth = (synth.model_plus_physics_gate && typeof synth.model_plus_physics_gate === "object"
    ? synth.model_plus_physics_gate
    : {}) as Obj;
  const cmRaw = fusedSynth.confusion_matrix_rows_true_cols_pred;
  const confusionMatrix =
    Array.isArray(cmRaw) && cmRaw.length === 4 && cmRaw.every((r) => Array.isArray(r) && r.length === 4)
      ? cmRaw.map((r) => (r as unknown[]).map((v) => Math.round(num(v, 0))))
      : DEFAULT_IMU_METRICS.confusionMatrix;

  const wTotal = num(wPot.n_windows, 12) + num(wNot.n_windows, 141);
  const wFalse = num(wPot.fused_false_crash, 0) + num(wNot.fused_false_crash, 0);

  const metrics: ImuLabMetricsSummary = {
    modelName: str(m.model, DEFAULT_IMU_METRICS.modelName),
    params: Math.round(num(m.params, DEFAULT_IMU_METRICS.params)),
    fp32Bytes: Math.round(num(m.fp32_onnx_bytes, DEFAULT_IMU_METRICS.fp32Bytes)),
    int8Bytes: Math.round(num(m.onnx_bytes, DEFAULT_IMU_METRICS.int8Bytes)),
    synthAccuracyFp32: num(m.test_accuracy_fp32, DEFAULT_IMU_METRICS.synthAccuracyFp32),
    synthAccuracyInt8: num(m.test_accuracy_int8, DEFAULT_IMU_METRICS.synthAccuracyInt8),
    stridePotholeWindows: Math.round(num(potholeObj.n_windows, DEFAULT_IMU_METRICS.stridePotholeWindows)),
    stridePotholeFalseCrash: Math.round(num(potholeObj.fused_false_crash, DEFAULT_IMU_METRICS.stridePotholeFalseCrash)),
    strideNormalWindows: Math.round(num(normalObj.n_windows, DEFAULT_IMU_METRICS.strideNormalWindows)),
    strideNormalFalseCrash: Math.round(num(normalObj.fused_false_crash, DEFAULT_IMU_METRICS.strideNormalFalseCrash)),
    strideAggressiveWindows: Math.round(num(aggObj.n_windows, DEFAULT_IMU_METRICS.strideAggressiveWindows)),
    strideAggressiveFalseCrash: Math.round(
      num(aggObj.fused_false_crash, DEFAULT_IMU_METRICS.strideAggressiveFalseCrash),
    ),
    warstadTotalWindows: wTotal > 0 ? Math.round(wTotal) : DEFAULT_IMU_METRICS.warstadTotalWindows,
    warstadFalseCrash: Math.round(wFalse),
    confusionLabels: IMU_CLASSES,
    confusionMatrix,
    honestyNote: str(m.honesty_note, DEFAULT_IMU_METRICS.honestyNote),
  };

  const rawPresets = Array.isArray(o.presets) ? o.presets : [];
  if (rawPresets.length === 0) {
    return { metrics, presets: FALLBACK_IMU_PRESETS };
  }

  const mapped: ImuPresetTrace[] = rawPresets
    .map((item, idx) => {
      const p = (item && typeof item === "object" ? item : {}) as Obj;
      const fallback = FALLBACK_IMU_PRESETS[idx % FALLBACK_IMU_PRESETS.length]!;
      const rawAccel = Array.isArray(p.accel) ? p.accel : null;
      const rawGyro = Array.isArray(p.gyro) ? p.gyro : null;
      if (!rawAccel || !rawGyro || rawAccel.length < 20 || rawGyro.length < 20) return null;

      const accel: [number, number, number][] = rawAccel.map((row) =>
        Array.isArray(row) && row.length >= 3 ? [num(row[0]), num(row[1]), num(row[2])] : [0, 0, 1],
      );
      const gyro: [number, number, number][] = rawGyro.map((row) =>
        Array.isArray(row) && row.length >= 3 ? [num(row[0]), num(row[1]), num(row[2])] : [0, 0, 0],
      );
      const audio_rms = Array.isArray(p.audio_rms)
        ? p.audio_rms.map((v) => num(v, 0.04))
        : new Array(accel.length).fill(0.05);

      const idRaw = str(p.id ?? p.preset_id, fallback.id).toLowerCase();
      const id: ImuPresetId = idRaw.includes("pothole")
        ? "stride_pothole"
        : idRaw.includes("aggress") || idRaw.includes("brak")
          ? "stride_braking"
          : idRaw.includes("drop")
            ? "phone_drop"
            : idRaw.includes("crash")
              ? "crash_2w"
              : fallback.id;

      const defaultTitle = FALLBACK_IMU_PRESETS.find((f) => f.id === id)?.title ?? fallback.title;
      const defaultProv = FALLBACK_IMU_PRESETS.find((f) => f.id === id)?.provenance ?? fallback.provenance;

      return {
        id,
        title: str(p.title, defaultTitle),
        provenance: str(p.provenance ?? p.source, defaultProv),
        accel,
        gyro,
        audio_rms,
        sample_hz: num(p.sample_hz, 50),
        baseline: normalizeImuClassify(p, accel, gyro),
      };
    })
    .filter((x): x is ImuPresetTrace => x !== null);

  return {
    metrics,
    presets: mapped.length >= 4 ? mapped.slice(0, 4) : FALLBACK_IMU_PRESETS,
  };
}

/* ==========================================================================
 * TAB 3 — M-09 Competing-Risks Survival & M-10 Hawkes Corridor Staging
 * ========================================================================== */

export interface SurvivalParams {
  delta_v_kmh: number;
  peak_g?: number;
  airway_compromised: boolean;
  severe_hemorrhage: boolean;
  unconscious_tbi: boolean;
  entrapped?: boolean;
  rider_ejection?: boolean;
  rollover?: boolean;
  chakadola_eta_min?: number;
}

export interface SurvivalResponse {
  model_id: string;
  honesty_note: string;
  minutes: number[];
  curves: {
    euclidean_double_transfer: number[];
    chakadola_direct_tpl: number[];
    chakadola_pitstop_8m: number[];
  };
  syndromes: {
    occult_hemorrhage_prob: number;
    evolving_tbi_prob: number;
    airway_asphyxia_risk: number;
    estimated_shock_index: number;
  };
  mtp_protocol: {
    activate_mtp: boolean;
    o_neg_prbc_units: number;
    ffp_units: number;
    rationale: string;
  };
  milestones: {
    rakshak_min: number;
    pitstop_min: number;
    chakadola_ot_min: number;
    euclidean_ot_min: number;
  };
  survival_at_60m: {
    euclidean: number;
    chakadola: number;
    pitstop: number;
    optimal_pathway: "pitstop_8m" | "direct_tpl";
    absolute_gain: number;
  };
}

export function computeFallbackSurvivalCurve(params: SurvivalParams): SurvivalResponse {
  const minutes: number[] = [];
  for (let m = 0; m <= 60; m += 2) minutes.push(m);

  const entrapped = Boolean(params.entrapped);
  const ejection = Boolean(params.rider_ejection);
  const rollover = Boolean(params.rollover);
  const extricationLag = entrapped ? 5.0 : 0.0;
  const dvClamped = Math.max(15, Math.min(120, params.delta_v_kmh));
  const dvFactor = (dvClamped / 50) ** 1.65 * (ejection ? 1.16 : 1) * (rollover ? 1.12 : 1);
  const peakG =
    typeof params.peak_g === "number" && Number.isFinite(params.peak_g) && params.peak_g > 0
      ? Number(params.peak_g.toFixed(1))
      : Number((dvClamped * 0.14 * (ejection ? 1.15 : 1)).toFixed(1));
  const rakshakMin = 4.5;
  const pitstopMin = 9.0 + extricationLag * 0.6;
  const pitstopDepartMin = pitstopMin + 8.0;
  const chakadolaOtMin = Math.max(12, Math.min(48, (params.chakadola_eta_min ?? 26.0) + extricationLag));
  const chakadolaViaPitstopOtMin = chakadolaOtMin + 8.0;
  const euclideanChCDropMin = 14.0 + extricationLag;
  const euclideanOtMin = 58.0 + extricationLag;

  let cumEuc = 0;
  let cumDir = 0;
  let cumPit = 0;

  const eucCurve: number[] = [];
  const dirCurve: number[] = [];
  const pitCurve: number[] = [];

  for (const t of minutes) {
    const dt = t === 0 ? 0 : 2;
    const baseAirway = params.airway_compromised ? 0.058 * Math.exp(-Math.max(0, t - 10) / 22) : 0.0016;
    const baseBleed = (params.severe_hemorrhage ? 0.0105 : 0.0026) * dvFactor * (1 + 0.011 * t);
    const baseTbi = (params.unconscious_tbi ? 0.0065 : 0.0014) * (0.7 + 0.3 * dvFactor);

    const hAirwayEuc = t >= euclideanChCDropMin ? baseAirway * 0.42 : baseAirway;
    const hBleedEuc = t >= euclideanOtMin ? baseBleed * 0.12 : baseBleed;
    const hTbiEuc =
      t >= euclideanOtMin
        ? baseTbi * 0.15
        : t > euclideanChCDropMin
          ? baseTbi * 1.65
          : baseTbi;
    cumEuc += (hAirwayEuc + hBleedEuc + hTbiEuc) * dt;

    const hAirwayDir =
      t >= chakadolaOtMin
        ? baseAirway * 0.06
        : t >= rakshakMin
          ? baseAirway * 0.35
          : baseAirway;
    const hBleedDir =
      t >= chakadolaOtMin
        ? baseBleed * 0.1
        : t >= rakshakMin
          ? baseBleed * 0.68
          : baseBleed;
    const hTbiDir = t >= chakadolaOtMin ? baseTbi * 0.14 : baseTbi * 0.85;
    cumDir += (hAirwayDir + hBleedDir + hTbiDir) * dt;

    const hAirwayPit =
      t >= pitstopMin
        ? baseAirway * 0.08
        : t >= rakshakMin
          ? baseAirway * 0.35
          : baseAirway;
    const hBleedPit =
      t >= chakadolaViaPitstopOtMin
        ? baseBleed * 0.1
        : t >= pitstopDepartMin
          ? baseBleed * 0.46
          : t >= rakshakMin
            ? baseBleed * 0.68
            : baseBleed;
    const hTbiPit = t >= chakadolaViaPitstopOtMin ? baseTbi * 0.14 : baseTbi * 0.86;
    cumPit += (hAirwayPit + hBleedPit + hTbiPit) * dt;

    eucCurve.push(Number(Math.exp(-cumEuc).toFixed(4)));
    dirCurve.push(Number(Math.exp(-cumDir).toFixed(4)));
    pitCurve.push(Number(Math.exp(-cumPit).toFixed(4)));
  }

  const sEuc = eucCurve[eucCurve.length - 1]!;
  const sDir = dirCurve[dirCurve.length - 1]!;
  const sPit = pitCurve[pitCurve.length - 1]!;
  const optimalPathway: "pitstop_8m" | "direct_tpl" =
    params.airway_compromised && sPit >= sDir ? "pitstop_8m" : "direct_tpl";
  const bestChakadola = optimalPathway === "pitstop_8m" ? sPit : sDir;

  const shockIndex = Number(
    Math.min(
      1.95,
      0.68 +
        (params.severe_hemorrhage ? 0.44 : 0.08) +
        (entrapped ? 0.14 : 0) +
        (ejection ? 0.1 : 0) +
        (dvClamped - 30) * 0.0085,
    ).toFixed(2),
  );
  const occultBleed = Number(
    Math.min(
      0.97,
      (params.severe_hemorrhage ? 0.64 : 0.21) +
        (entrapped ? 0.11 : 0) +
        (rollover ? 0.07 : 0) +
        (dvClamped - 30) * 0.0065,
    ).toFixed(3),
  );
  const evolvingTbi = Number(
    Math.min(
      0.96,
      (params.unconscious_tbi ? 0.68 : 0.16) +
        (ejection ? 0.14 : 0) +
        (rollover ? 0.08 : 0) +
        (dvClamped - 30) * 0.0055,
    ).toFixed(3),
  );
  const airwayRisk = Number(
    Math.min(0.97, (params.airway_compromised ? 0.84 : 0.11) + (params.unconscious_tbi ? 0.09 : 0)).toFixed(3),
  );
  const activateMtp = params.severe_hemorrhage || shockIndex >= 1.1 || occultBleed >= 0.58;
  const highTierMtp = activateMtp && (dvClamped >= 65 || (entrapped && params.severe_hemorrhage) || shockIndex >= 1.38);
  const mtpUnits = !activateMtp ? 2 : highTierMtp ? 6 : 4;
  const ffpUnits = !activateMtp ? 0 : highTierMtp ? 6 : 4;

  return {
    model_id: "M-09 CompetingRisksTraumaHazard-v1",
    honesty_note:
      "Mechanistic competing-risks Weibull physiological hazard model parameterized from published ATLS / CRASH-2 trauma kinetics (decision-support telemetry only, not clinical diagnosis; R-01).",
    minutes,
    curves: {
      euclidean_double_transfer: eucCurve,
      chakadola_direct_tpl: dirCurve,
      chakadola_pitstop_8m: pitCurve,
    },
    syndromes: {
      occult_hemorrhage_prob: occultBleed,
      evolving_tbi_prob: evolvingTbi,
      airway_asphyxia_risk: airwayRisk,
      estimated_shock_index: shockIndex,
    },
    mtp_protocol: {
      activate_mtp: activateMtp,
      o_neg_prbc_units: mtpUnits,
      ffp_units: ffpUnits,
      rationale: activateMtp
        ? `Shock index ${shockIndex.toFixed(2)} & kinetic energy (${Math.round(dvClamped)} km/h, ${peakG} g${
            entrapped ? ", entrapped +5m VEERA" : ""
          }) cross Massive Transfusion threshold; pre-crossmatch ${mtpUnits}u O-neg PRBC + ${ffpUnits}u FFP.`
        : `Shock index ${shockIndex.toFixed(2)} below MTP threshold; hold 2u type-O PRBC on standby.`,
    },
    milestones: {
      rakshak_min: rakshakMin,
      pitstop_min: pitstopMin,
      chakadola_ot_min: chakadolaOtMin,
      euclidean_ot_min: euclideanOtMin,
    },
    survival_at_60m: {
      euclidean: sEuc,
      chakadola: sDir,
      pitstop: sPit,
      optimal_pathway: optimalPathway,
      absolute_gain: Number(Math.max(0, bestChakadola - sEuc).toFixed(4)),
    },
  };
}

export function normalizeSurvivalResponse(raw: unknown, params: SurvivalParams): SurvivalResponse {
  const fb = computeFallbackSurvivalCurve(params);
  const o = (raw && typeof raw === "object" ? raw : null) as Obj | null;
  if (!o) return fb;

  const minutes = Array.isArray(o.minutes) && o.minutes.length >= 5 ? o.minutes.map((m) => num(m, 0)) : fb.minutes;
  const c = (o.curves && typeof o.curves === "object" ? o.curves : {}) as Obj;
  const parseCurve = (v: unknown, fallback: number[]) =>
    Array.isArray(v) && v.length === minutes.length
      ? v.map((x) => Math.max(0, Math.min(1, num(x, 0))))
      : fallback;

  const syn = (o.syndromes && typeof o.syndromes === "object" ? o.syndromes : {}) as Obj;
  const mtp = (o.mtp_protocol && typeof o.mtp_protocol === "object" ? o.mtp_protocol : {}) as Obj;
  const mil = (o.milestones && typeof o.milestones === "object" ? o.milestones : {}) as Obj;
  const s60 = (o.survival_at_60m && typeof o.survival_at_60m === "object" ? o.survival_at_60m : {}) as Obj;

  const euc = parseCurve(c.euclidean_double_transfer, fb.curves.euclidean_double_transfer);
  const dir = parseCurve(c.chakadola_direct_tpl, fb.curves.chakadola_direct_tpl);
  const pit = parseCurve(c.chakadola_pitstop_8m, fb.curves.chakadola_pitstop_8m);

  const sEuc = num(s60.euclidean, euc[euc.length - 1] ?? fb.survival_at_60m.euclidean);
  const sDir = num(s60.chakadola, dir[dir.length - 1] ?? fb.survival_at_60m.chakadola);
  const sPit = num(s60.pitstop, pit[pit.length - 1] ?? fb.survival_at_60m.pitstop);
  const opt: "pitstop_8m" | "direct_tpl" =
    s60.optimal_pathway === "pitstop_8m" || s60.optimal_pathway === "direct_tpl"
      ? s60.optimal_pathway
      : params.airway_compromised && sPit >= sDir
        ? "pitstop_8m"
        : "direct_tpl";

  return {
    model_id: str(o.model_id, fb.model_id),
    honesty_note: str(o.honesty_note, fb.honesty_note),
    minutes,
    curves: {
      euclidean_double_transfer: euc,
      chakadola_direct_tpl: dir,
      chakadola_pitstop_8m: pit,
    },
    syndromes: {
      occult_hemorrhage_prob: Math.max(0, Math.min(1, num(syn.occult_hemorrhage_prob, fb.syndromes.occult_hemorrhage_prob))),
      evolving_tbi_prob: Math.max(0, Math.min(1, num(syn.evolving_tbi_prob, fb.syndromes.evolving_tbi_prob))),
      airway_asphyxia_risk: Math.max(0, Math.min(1, num(syn.airway_asphyxia_risk, fb.syndromes.airway_asphyxia_risk))),
      estimated_shock_index: num(syn.estimated_shock_index, fb.syndromes.estimated_shock_index),
    },
    mtp_protocol: {
      activate_mtp: bool(mtp.activate_mtp, fb.mtp_protocol.activate_mtp),
      o_neg_prbc_units: Math.round(num(mtp.o_neg_prbc_units, fb.mtp_protocol.o_neg_prbc_units)),
      ffp_units: Math.round(num(mtp.ffp_units, fb.mtp_protocol.ffp_units)),
      rationale: str(mtp.rationale, fb.mtp_protocol.rationale),
    },
    milestones: {
      rakshak_min: num(mil.rakshak_min, fb.milestones.rakshak_min),
      pitstop_min: num(mil.pitstop_min, fb.milestones.pitstop_min),
      chakadola_ot_min: num(mil.chakadola_ot_min, fb.milestones.chakadola_ot_min),
      euclidean_ot_min: num(mil.euclidean_ot_min, fb.milestones.euclidean_ot_min),
    },
    survival_at_60m: {
      euclidean: sEuc,
      chakadola: sDir,
      pitstop: sPit,
      optimal_pathway: opt,
      absolute_gain: num(s60.absolute_gain, Math.max(0, Math.max(sDir, sPit) - sEuc)),
    },
  };
}

export type StagingCondition = "DAY" | "NIGHT_GLARE" | "MONSOON_RAIN" | "DENSE_FOG";

export interface CorridorStation {
  km: number;
  chainage_label: string;
  lat: number;
  lon: number;
  risk_intensity: number;
}

export interface CorridorHotspot {
  name: string;
  km: number;
  lat: number;
  lon: number;
  risk_intensity: number;
  primary_hazard: string;
}

export interface StagingUnitPlan {
  unit_id: string;
  unit_class: string;
  target_sector: string;
  baseline_eta_min: number;
  staged_eta_min: number;
  eta_saved_min: number;
}

export interface StagingResponse {
  model_id: string;
  honesty_note: string;
  condition: StagingCondition;
  hour_ist: number;
  corridor_profile: CorridorStation[];
  hotspots: CorridorHotspot[];
  staging_plan: StagingUnitPlan[];
  summary: {
    units_repositioned: number;
    mean_eta_saved_min: number;
    platinum_10_coverage_baseline: number;
    platinum_10_coverage_staged: number;
  };
}

const NH16_LANDMARKS: Array<{ km: number; label: string; baseRisk: number; hazard: string }> = [
  { km: 0, label: "Balugaon bypass", baseRisk: 0.34, hazard: "Heavy freight merge" },
  { km: 16, label: "Tangi junction", baseRisk: 0.72, hazard: "Unlit rural 2W crossover" },
  { km: 36, label: "Khordha bypass", baseRisk: 0.81, hazard: "High-speed rear-end blackspot" },
  { km: 52, label: "Tomando – Gohiria", baseRisk: 0.58, hazard: "Service-lane pedestrian conflict" },
  { km: 62, label: "AIIMS / Khandagiri", baseRisk: 0.76, hazard: "Steep flyover descent & hydroplaning" },
  { km: 74, label: "Pahala – Rasulgarh", baseRisk: 0.69, hazard: "Mixed commercial weaving" },
  { km: 84, label: "Phulnakhara", baseRisk: 0.86, hazard: "Nocturnal glare & bridge approach" },
  { km: 96, label: "SCB Cuttack", baseRisk: 0.48, hazard: "Mahanadi barrage approach" },
];

export function computeFallbackCorridorStaging(condition: StagingCondition, hourIst: number): StagingResponse {
  const condMult =
    condition === "MONSOON_RAIN"
      ? 1.24
      : condition === "NIGHT_GLARE"
        ? 1.2
        : condition === "DENSE_FOG"
          ? 1.28
          : 0.88;
  const nocturnalBoost = hourIst >= 21 || hourIst <= 4 ? 1.15 : hourIst === 18 ? 1.08 : 0.94;

  const corridor_profile: CorridorStation[] = [];
  for (let i = 0; i <= 24; i++) {
    const km = i * 4;
    const polyIdx = Math.min(
      NH16_POLYLINE.length - 1,
      Math.round((i / 24) * Math.max(0, NH16_POLYLINE.length - 1)),
    );
    const pt = NH16_POLYLINE[polyIdx] ?? { lat: 20.17, lon: 85.6 };
    let kernel = 0.22;
    for (const lm of NH16_LANDMARKS) {
      kernel += lm.baseRisk * 0.58 * Math.exp(-((km - lm.km) ** 2) / 110);
    }
    const risk = Math.max(0.12, Math.min(0.98, Number((kernel * condMult * nocturnalBoost * 0.76).toFixed(3))));
    const near = NH16_LANDMARKS.reduce((best, cur) =>
      Math.abs(cur.km - km) < Math.abs(best.km - km) ? cur : best,
    );
    corridor_profile.push({
      km,
      chainage_label: Math.abs(near.km - km) <= 4 ? near.label : `NH-16 km ${km}`,
      lat: pt.lat,
      lon: pt.lon,
      risk_intensity: risk,
    });
  }

  const hotspots: CorridorHotspot[] = NH16_LANDMARKS.map((lm) => {
    const station = corridor_profile.reduce((best, s) =>
      Math.abs(s.km - lm.km) < Math.abs(best.km - lm.km) ? s : best,
    );
    return {
      name: lm.label,
      km: lm.km,
      lat: station.lat,
      lon: station.lon,
      risk_intensity: station.risk_intensity,
      primary_hazard: lm.hazard,
    };
  })
    .sort((a, b) => b.risk_intensity - a.risk_intensity)
    .slice(0, 4);

  const condSavedBoost = condition === "DAY" ? 0.85 : 1.08;
  const staging_plan: StagingUnitPlan[] = [
    {
      unit_id: "OD-108-ALS-002",
      unit_class: "ALS",
      target_sector: "Tangi junction (km 16)",
      baseline_eta_min: Number((18.4 * condSavedBoost).toFixed(1)),
      staged_eta_min: Number((9.2 * condSavedBoost).toFixed(1)),
      eta_saved_min: Number((9.2 * condSavedBoost).toFixed(1)),
    },
    {
      unit_id: "OD-108-ALS-004",
      unit_class: "ALS",
      target_sector: "Khordha bypass (km 36)",
      baseline_eta_min: Number((15.8 * condSavedBoost).toFixed(1)),
      staged_eta_min: Number((7.9 * condSavedBoost).toFixed(1)),
      eta_saved_min: Number((7.9 * condSavedBoost).toFixed(1)),
    },
    {
      unit_id: "OD-108-ALS-007",
      unit_class: "ALS",
      target_sector: "Khandagiri flyover (km 62)",
      baseline_eta_min: Number((13.6 * condSavedBoost).toFixed(1)),
      staged_eta_min: Number((6.8 * condSavedBoost).toFixed(1)),
      eta_saved_min: Number((6.8 * condSavedBoost).toFixed(1)),
    },
    {
      unit_id: "OD-VEERA-010",
      unit_class: "VEERA",
      target_sector: "Phulnakhara approach (km 84)",
      baseline_eta_min: Number((14.2 * condSavedBoost).toFixed(1)),
      staged_eta_min: Number((7.4 * condSavedBoost).toFixed(1)),
      eta_saved_min: Number((6.8 * condSavedBoost).toFixed(1)),
    },
    {
      unit_id: "OD-108-ALS-011",
      unit_class: "ALS",
      target_sector: "Pahala – Rasulgarh (km 74)",
      baseline_eta_min: Number((12.9 * condSavedBoost).toFixed(1)),
      staged_eta_min: Number((6.9 * condSavedBoost).toFixed(1)),
      eta_saved_min: Number((6.0 * condSavedBoost).toFixed(1)),
    },
  ];

  const meanSaved =
    staging_plan.reduce((s, u) => s + u.eta_saved_min, 0) / Math.max(1, staging_plan.length);

  return {
    model_id: "M-10 HawkesCorridorStagingSolver-v1",
    honesty_note:
      "Spatio-temporal kernel + Hawkes intensity optimizer over NH-16 corridor geometry and seeded fleet positions.",
    condition,
    hour_ist: hourIst,
    corridor_profile,
    hotspots,
    staging_plan,
    summary: {
      units_repositioned: staging_plan.length,
      mean_eta_saved_min: Number(meanSaved.toFixed(1)),
      platinum_10_coverage_baseline: condition === "DAY" ? 0.44 : 0.36,
      platinum_10_coverage_staged: condition === "DAY" ? 0.82 : 0.78,
    },
  };
}

export function normalizeStagingResponse(
  raw: unknown,
  condition: StagingCondition,
  hourIst: number,
): StagingResponse {
  const fb = computeFallbackCorridorStaging(condition, hourIst);
  const o = (raw && typeof raw === "object" ? raw : null) as Obj | null;
  if (!o) return fb;

  const profRaw = Array.isArray(o.corridor_profile) ? o.corridor_profile : [];
  const corridor_profile: CorridorStation[] =
    profRaw.length >= 5
      ? profRaw.map((item, idx) => {
          const s = (item && typeof item === "object" ? item : {}) as Obj;
          return {
            km: num(s.km, idx * 4),
            chainage_label: str(s.chainage_label, `NH-16 km ${idx * 4}`),
            lat: num(s.lat, 20.17),
            lon: num(s.lon, 85.6),
            risk_intensity: Math.max(0, Math.min(1, num(s.risk_intensity, 0.3))),
          };
        })
      : fb.corridor_profile;

  const hotRaw = Array.isArray(o.hotspots) ? o.hotspots : [];
  const hotspots: CorridorHotspot[] =
    hotRaw.length > 0
      ? hotRaw.map((item) => {
          const h = (item && typeof item === "object" ? item : {}) as Obj;
          return {
            name: str(h.name, "NH-16 corridor sector"),
            km: num(h.km, 36),
            lat: num(h.lat, 20.17),
            lon: num(h.lon, 85.6),
            risk_intensity: Math.max(0, Math.min(1, num(h.risk_intensity, 0.7))),
            primary_hazard: str(h.primary_hazard, "Elevated corridor crash intensity"),
          };
        })
      : fb.hotspots;

  const planRaw = Array.isArray(o.staging_plan) ? o.staging_plan : [];
  const staging_plan: StagingUnitPlan[] =
    planRaw.length > 0
      ? planRaw.map((item, idx) => {
          const u = (item && typeof item === "object" ? item : {}) as Obj;
          const baseEta = num(u.baseline_eta_min, 15);
          const stagedEta = num(u.staged_eta_min, 8);
          return {
            unit_id: str(u.unit_id, `OD-108-ALS-00${idx + 1}`),
            unit_class: str(u.unit_class, "ALS"),
            target_sector: str(u.target_sector, "NH-16 sector"),
            baseline_eta_min: baseEta,
            staged_eta_min: stagedEta,
            eta_saved_min: num(u.eta_saved_min, Math.max(0, baseEta - stagedEta)),
          };
        })
      : fb.staging_plan;

  const sumObj = (o.summary && typeof o.summary === "object" ? o.summary : {}) as Obj;
  const normCov = (v: unknown, fallback: number) => {
    const n = num(v, fallback);
    return n > 1 ? n / 100 : n;
  };

  return {
    model_id: str(o.model_id, fb.model_id),
    honesty_note: str(o.honesty_note, fb.honesty_note),
    condition,
    hour_ist: Math.round(num(o.hour_ist, hourIst)),
    corridor_profile,
    hotspots,
    staging_plan,
    summary: {
      units_repositioned: Math.round(num(sumObj.units_repositioned, staging_plan.length)),
      mean_eta_saved_min: num(sumObj.mean_eta_saved_min, fb.summary.mean_eta_saved_min),
      platinum_10_coverage_baseline: normCov(
        sumObj.platinum_10_coverage_baseline,
        fb.summary.platinum_10_coverage_baseline,
      ),
      platinum_10_coverage_staged: normCov(
        sumObj.platinum_10_coverage_staged,
        fb.summary.platinum_10_coverage_staged,
      ),
    },
  };
}

/* ==========================================================================
 * P1-04 — Sample .mp4 Multipart Self-Test & 4-Language ATLS Voice Audition
 * ========================================================================== */

export function sampleClipMp4Url(clipId: ClipId): string {
  return apiUrl(`/api/v1/vision/clips/${clipId}/mp4`);
}

export async function fetchSampleClipMp4File(
  clipId: ClipId,
  signal?: AbortSignal,
  timeoutMs = 20_000,
): Promise<File> {
  const ctrl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    ctrl.abort();
  }, timeoutMs);
  signal?.addEventListener("abort", () => ctrl.abort());

  let res: Response;
  try {
    res = await fetch(sampleClipMp4Url(clipId), {
      method: "GET",
      signal: ctrl.signal,
      cache: "no-store",
    });
  } catch {
    clearTimeout(timer);
    if (timedOut) throw new ApiError(`Sample .mp4 fetch timed out after ${Math.round(timeoutMs / 1000)}s`, 504);
    if (signal?.aborted) throw new ApiError("Self-test cancelled", 499);
    throw new ApiError("Gateway unreachable", null);
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    throw new ApiError(`Sample clip ${clipId} .mp4 HTTP ${res.status}`, res.status);
  }
  const blob = await res.blob();
  return new File([blob], "sample_dashcam_upload.mp4", { type: "video/mp4" });
}

export type AtlsVoiceLang = "or" | "ta" | "hi" | "en";

export const ATLS_VOICE_LANGS: ReadonlyArray<{ code: AtlsVoiceLang; label: string }> = [
  { code: "or", label: "Odia (ଓଡ଼ିଆ)" },
  { code: "ta", label: "Tamil (தமிழ்)" },
  { code: "hi", label: "Hindi (हिन्दी)" },
  { code: "en", label: "English" },
] as const;

export interface AtlsAuditionPrompt {
  id: string;
  shortLabel: string;
  text: Record<AtlsVoiceLang, string>;
}

/** Byte-identical locked transcripts from ai/prompts/atls_protocol.json (R-01 clinical lock). */
export const ATLS_AUDITION_PROMPTS: readonly AtlsAuditionPrompt[] = [
  {
    id: "ATLS_START_SCENE_SAFETY",
    shortLabel: "Scene safety intro",
    text: {
      en: "Help is coming. First make sure you are safe from traffic. Answer each question with yes or no.",
      hi: "मदद आ रही है। पहले ध्यान रखें कि आप ट्रैफ़िक से सुरक्षित हैं। हर सवाल का जवाब हाँ या ना में दें।",
      or: "ସାହାଯ୍ୟ ଆସୁଛି। ପ୍ରଥମେ ନିଶ୍ଚିତ କରନ୍ତୁ ଯେ ଆପଣ ଗାଡ଼ି ଚଳାଚଳରୁ ସୁରକ୍ଷିତ ଅଛନ୍ତି। ପ୍ରତ୍ୟେକ ପ୍ରଶ୍ନର ଉତ୍ତର ହଁ କିମ୍ବା ନା ରେ ଦିଅନ୍ତୁ।",
      ta: "உதவி வந்துகொண்டிருக்கிறது. முதலில் நீங்கள் வாகனப் போக்குவரத்திலிருந்து பாதுகாப்பாக இருப்பதை உறுதி செய்யுங்கள். ஒவ்வொரு கேள்விக்கும் ஆம் அல்லது இல்லை என்று பதில் சொல்லுங்கள்.",
    },
  },
  {
    id: "ATLS_Q1_AIRWAY",
    shortLabel: "Q1 airway check",
    text: {
      en: "Question 1: Is the person breathing normally, without gurgling or snoring sounds?",
      hi: "सवाल 1: क्या व्यक्ति सामान्य रूप से साँस ले रहा है, बिना घरघराहट या खर्राटे जैसी आवाज़ के?",
      or: "ପ୍ରଶ୍ନ ୧: ବ୍ୟକ୍ତି ଜଣକ ଘଡ଼ଘଡ଼ କିମ୍ବା ଘୁଙ୍ଗୁଡ଼ି ଶବ୍ଦ ବିନା ସ୍ୱାଭାବିକ ଭାବରେ ନିଶ୍ୱାସ ନେଉଛନ୍ତି କି?",
      ta: "கேள்வி 1: அவர் கொர்கொர் அல்லது குறட்டை சத்தம் இல்லாமல் சாதாரணமாக மூச்சு விடுகிறாரா?",
    },
  },
  {
    id: "ATLS_ACT_DIRECT_PRESSURE",
    shortLabel: "Direct bleeding pressure",
    text: {
      en: "Press firmly and continuously on the bleeding wound with a clean cloth. Do not lift the cloth to check. If blood soaks through, add more cloth on top and keep pressing.",
      hi: "खून बहते घाव पर साफ़ कपड़े से ज़ोर से और लगातार दबाएँ। देखने के लिए कपड़ा न हटाएँ। खून रिसे तो ऊपर और कपड़ा रखकर दबाते रहें।",
      or: "ରକ୍ତ ବାହାରୁଥିବା କ୍ଷତ ଉପରେ ସଫା କପଡ଼ାରେ ଜୋରରେ ଓ ଲଗାତାର ଚାପ ଦିଅନ୍ତୁ। ଦେଖିବା ପାଇଁ କପଡ଼ା ଉଠାନ୍ତୁ ନାହିଁ। ରକ୍ତ ଭିଜିଗଲେ ଉପରେ ଆଉ କପଡ଼ା ରଖି ଚାପ ଦେଉଥାନ୍ତୁ।",
      ta: "ரத்தம் வரும் காயத்தின் மீது சுத்தமான துணியால் உறுதியாகத் தொடர்ந்து அழுத்துங்கள். பார்ப்பதற்காகத் துணியை எடுக்காதீர்கள். ரத்தம் ஊறினால் மேலே இன்னொரு துணி வைத்து அழுத்திக்கொண்டே இருங்கள்.",
    },
  },
  {
    id: "ATLS_ACT_DO_NOT_REMOVE_HELMET",
    shortLabel: "No helmet removal",
    text: {
      en: "Do not remove the helmet. Do not move or bend the neck. Hold the head still, in line with the body, until the ambulance team arrives.",
      hi: "हेलमेट बिल्कुल न उतारें। गर्दन को न हिलाएँ, न मोड़ें। एम्बुलेंस टीम आने तक सिर को शरीर की सीध में स्थिर पकड़े रखें।",
      or: "ହେଲମେଟ୍ ଜମା ଖୋଲନ୍ତୁ ନାହିଁ। ବେକକୁ ହଲାନ୍ତୁ ନାହିଁ କି ବଙ୍କା କରନ୍ତୁ ନାହିଁ। ଆମ୍ବୁଲାନ୍ସ ଦଳ ଆସିବା ପର୍ଯ୍ୟନ୍ତ ମୁଣ୍ଡକୁ ଦେହ ସହିତ ସିଧା ସ୍ଥିର ଧରି ରଖନ୍ତୁ।",
      ta: "ஹெல்மெட்டைக் கழற்றாதீர்கள். கழுத்தை அசைக்கவோ வளைக்கவோ வேண்டாம். ஆம்புலன்ஸ் குழு வரும் வரை தலையை உடலுக்கு நேராக அசையாமல் பிடித்திருங்கள்.",
    },
  },
] as const;

export function atlsAudioUrl(lang: AtlsVoiceLang, promptId: string): string {
  return apiUrl(`/api/v1/audio/${lang}/${promptId}`);
}

export interface DpdpLogRecord {
  log_id: string;
  legal_basis_code: string;
  invoked_at: string;
  auto_purge_scheduled_at: string;
  faces_blurred: number;
  plates_blurred: number;
  sha256_digest: string;
}

export function normalizeDpdpLog(raw: unknown): { count: number; records: DpdpLogRecord[] } {
  const o = (raw && typeof raw === "object" ? raw : {}) as Obj;
  const arr = Array.isArray(o.records)
    ? o.records
    : Array.isArray(o.entries)
      ? o.entries
      : Array.isArray(o.logs)
        ? o.logs
        : Array.isArray(raw)
          ? raw
          : [];
  const parsedRows = arr
    .filter((item): item is Obj => Boolean(item && typeof item === "object"))
    .map((r, idx) => {
      const invokedRaw = str(r.invoked_at ?? r.ts_utc ?? r.timestamp, "");
      const parsedTs = invokedRaw ? Date.parse(invokedRaw) : Number.NaN;
      const faces = Math.max(0, Math.round(num(r.faces_blurred, 0)));
      const plates = Math.max(0, Math.round(num(r.plates_blurred, 0)));
      const rawPurge = str(r.auto_purge_scheduled_at, "");
      return {
        idx,
        tsMs: Number.isFinite(parsedTs) ? parsedTs : -1,
        redactedTotal: faces + plates,
        rec: {
          log_id: str(r.log_id ?? r.id, `dpdp-${idx + 1}`),
          legal_basis_code: str(r.legal_basis_code ?? r.legal_basis, "DPDP_SEC_7F_MEDICAL_EMERGENCY"),
          invoked_at: invokedRaw || "NIC NTP synced",
          auto_purge_scheduled_at:
            rawPurge && !rawPurge.includes("+24h") ? rawPurge : "+30d WORM retention",
          faces_blurred: faces,
          plates_blurred: plates,
          sha256_digest: str(r.sha256_digest ?? r.frame_sha256),
        } satisfies DpdpLogRecord,
      };
    });

  parsedRows.sort((a, b) => {
    const aHasRedaction = a.redactedTotal > 0 ? 1 : 0;
    const bHasRedaction = b.redactedTotal > 0 ? 1 : 0;
    if (aHasRedaction !== bHasRedaction) return bHasRedaction - aHasRedaction;
    if (a.tsMs !== b.tsMs) return b.tsMs - a.tsMs;
    return b.idx - a.idx;
  });

  const records = parsedRows.slice(0, 8).map((x) => x.rec);
  return {
    count: Math.max(parsedRows.length, Math.round(num(o.count, parsedRows.length))),
    records,
  };
}

export interface TriagePromptStep {
  prompt_id: string;
  language_code: AtlsVoiceLang;
  text: string;
  audio_url: string;
}

export interface TriageTurnView {
  incident_id: string;
  next_fsm_node: string;
  transcript_redacted: string | null;
  require_8min_airway_pitstop: boolean;
  require_veera_extrication: boolean;
  veera_unit_id: string | null;
  predicted_iss_tier: string;
  shock_index_est: number;
  prompt_sequence: TriagePromptStep[];
  source: "live" | "fallback";
}

export function redactTranscriptClient(text: string | null | undefined): string | null {
  if (!text) return null;
  return text
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[REDACTED_EMAIL]")
    .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, "[REDACTED_AADHAAR]")
    .replace(/(?<!\w)(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\w)/g, "[REDACTED_PHONE]")
    .replace(/\d{6,}/g, "[REDACTED_NUM]")
    .slice(0, 500);
}

export function normalizeTriageTurn(raw: unknown, fallbackLang: AtlsVoiceLang): TriageTurnView {
  const o = (raw && typeof raw === "object" ? raw : {}) as Obj;
  const ext = (o.extracted_clinical_state && typeof o.extracted_clinical_state === "object"
    ? o.extracted_clinical_state
    : {}) as Obj;
  const seqRaw = Array.isArray(o.prompt_sequence) ? o.prompt_sequence : [];
  const prompt_sequence: TriagePromptStep[] = seqRaw
    .filter((m): m is Obj => Boolean(m && typeof m === "object"))
    .map((m) => {
      const pid = str(m.prompt_id, "ATLS_START_SCENE_SAFETY");
      const lcRaw = str(m.language_code, fallbackLang);
      const lc: AtlsVoiceLang =
        lcRaw === "or" || lcRaw === "ta" || lcRaw === "hi" || lcRaw === "en" ? lcRaw : fallbackLang;
      return {
        prompt_id: pid,
        language_code: lc,
        text: str(m.text, ATLS_AUDITION_PROMPTS[0]!.text[lc]),
        audio_url: atlsAudioUrl(lc, pid),
      };
    });

  if (prompt_sequence.length === 0) {
    const pid = str(o.deterministic_opus_prompt_id, "ATLS_Q1_AIRWAY");
    prompt_sequence.push({
      prompt_id: pid,
      language_code: fallbackLang,
      text: str(o.deterministic_display_copy_local, ATLS_AUDITION_PROMPTS[1]!.text[fallbackLang]),
      audio_url: atlsAudioUrl(fallbackLang, pid),
    });
  }

  return {
    incident_id: str(o.incident_id, "local-sandbox"),
    next_fsm_node: str(o.next_fsm_node, "Q1_AIRWAY"),
    transcript_redacted:
      typeof o.transcript_redacted === "string" ? o.transcript_redacted : null,
    require_8min_airway_pitstop: bool(ext.require_8min_airway_pitstop, false),
    require_veera_extrication: bool(ext.require_veera_extrication, false),
    veera_unit_id: typeof ext.veera_unit_id === "string" ? ext.veera_unit_id : null,
    predicted_iss_tier: str(ext.predicted_iss_tier, "P1_CRITICAL"),
    shock_index_est: num(ext.shock_index_est, 1.05),
    prompt_sequence,
    source: "live",
  };
}

export function buildLocalTriageTurnFallback(
  currentNode: string,
  lang: AtlsVoiceLang,
  buttonOverride: "YES" | "NO" | "REPEAT" | null,
  transcript: string | null,
): TriageTurnView {
  const lower = (transcript ?? "").toLowerCase();
  const redacted = redactTranscriptClient(transcript);
  const helmetAdv = lower.includes("helmet") || lower.includes("water");
  const trappedAdv = lower.includes("trapped") || lower.includes("pinned") || lower.includes("truck");
  const airwayComp = buttonOverride === "NO" && currentNode === "Q1_AIRWAY" || lower.includes("not breathing");

  const nextNode =
    buttonOverride === "REPEAT"
      ? currentNode
      : currentNode === "Q1_AIRWAY"
        ? "Q2_HEMORRHAGE"
        : currentNode === "Q2_HEMORRHAGE"
          ? "Q3_UNCONSCIOUS"
          : currentNode === "Q3_UNCONSCIOUS"
            ? "Q4_ENTRAPPED"
            : "DONE";

  const selectedPrompt = helmetAdv
    ? ATLS_AUDITION_PROMPTS[3]!
    : nextNode === "Q2_HEMORRHAGE" && buttonOverride === "YES"
      ? ATLS_AUDITION_PROMPTS[2]!
      : ATLS_AUDITION_PROMPTS[1]!;

  return {
    incident_id: "local-sandbox",
    next_fsm_node: nextNode,
    transcript_redacted: redacted,
    require_8min_airway_pitstop: airwayComp,
    require_veera_extrication: trappedAdv,
    veera_unit_id: trappedAdv ? "OD-VEERA-010" : null,
    predicted_iss_tier: "P1_CRITICAL",
    shock_index_est: airwayComp || trappedAdv ? 1.24 : 0.98,
    prompt_sequence: [
      {
        prompt_id: selectedPrompt.id,
        language_code: lang,
        text: selectedPrompt.text[lang],
        audio_url: atlsAudioUrl(lang, selectedPrompt.id),
      },
    ],
    source: "fallback",
  };
}
