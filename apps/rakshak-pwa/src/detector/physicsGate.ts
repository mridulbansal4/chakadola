/**
 * Deterministic physics gate (M-03 fallback when the 1D-TCN ONNX model is absent).
 * Crash  = >= 6.5 g horizontal impulse + post-impact velocity collapse (ride harmonics die out).
 * Pothole/speed-breaker = vertical-dominant spike with ride harmonics continuing afterwards -> reject.
 * Phone drop = spike without pre-impact ride harmonics -> reject.
 */
import { SAMPLE_HZ } from './ringBuffer';

export const WAKE_G = 2.4;
export const CRASH_HORIZONTAL_G = 6.5;
export const RIDE_MIN_STD_G = 0.03;
/** Post-impact angular stillness ceiling: 0.3 rad/s (~17.2 deg/s in DeviceMotion rotationRate units). */
export const POST_GYRO_MAX_DEG_S = 17.2;
export const MIN_IMPULSE_DV_KMH = 8.0;

export type DetectionLabel = 'CRASH' | 'POTHOLE_OR_SPEEDBUMP' | 'PHONE_DROP' | 'NORMAL';

export interface PhysicsFeatures {
  peakIdx: number;
  peakResultantG: number;
  peakG: number;
  peakHorizontalG: number;
  peakVerticalG: number;
  deltaVKmh: number;
  preRideStdG: number;
  postRideStdG: number;
  postGyroDegS: number;
  gyroStillness: boolean;
  velocityCollapse: boolean;
  rideHarmonicsPre: boolean;
  acousticCrestDb: number;
  acousticCrashProb: number;
}

const mag = (r: Float32Array): number => Math.hypot(r[0] ?? 0, r[1] ?? 0, r[2] ?? 0);

function std(xs: number[]): number {
  if (xs.length < 2) return 0;
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) * (b - m), 0) / xs.length);
}

function median(xs: number[]): number {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)] ?? 0;
}

/** Index of maximum resultant |a| (matching `services/vision-moi/src/vision_moi/imu.py:59`). */
export function findPeak(rows: Float32Array[]): number {
  let best = -1;
  let idx = 0;
  rows.forEach((r, i) => {
    const m = mag(r);
    if (m > best) {
      best = m;
      idx = i;
    }
  });
  return idx;
}

export function extractFeatures(rows: Float32Array[]): PhysicsFeatures {
  const peakIdx = findPeak(rows);
  // Measure pre-impact ride harmonics strictly > 0.5 s before peak so a 0.3-0.45 s 0 g free-fall never looks like vibration
  const pre = rows.slice(Math.max(0, peakIdx - 2 * SAMPLE_HZ - 50), Math.max(0, peakIdx - 50));
  const post = rows.slice(Math.min(rows.length, peakIdx + SAMPLE_HZ));
  const preBase = pre.length ? pre : rows.slice(0, 1);

  const g = [0, 1, 2].map((c) => preBase.reduce((a, r) => a + (r[c] ?? 0), 0) / preBase.length);
  const gNorm = Math.hypot(g[0] ?? 0, g[1] ?? 0, g[2] ?? 0) || 1;
  const gHat = g.map((v) => v / gNorm);

  let peakResultantG = 0;
  let peakG = 0;
  let peakH = 0;
  let peakV = 0;
  let hIntegral = 0;
  const lo = Math.max(0, peakIdx - 30);
  const hi = Math.min(rows.length, peakIdx + 30);
  for (let i = lo; i < hi; i++) {
    const r = rows[i] as Float32Array;
    peakResultantG = Math.max(peakResultantG, mag(r));
    const dyn = [0, 1, 2].map((c) => (r[c] ?? 0) - (g[c] ?? 0));
    const v = dyn.reduce((a, d, c) => a + d * (gHat[c] ?? 0), 0);
    const h = Math.hypot(...dyn.map((d, c) => d - v * (gHat[c] ?? 0)));
    peakG = Math.max(peakG, Math.hypot(...dyn));
    peakH = Math.max(peakH, h);
    peakV = Math.max(peakV, Math.abs(v));
    hIntegral += h / SAMPLE_HZ;
  }

  const preRideStdG = std(pre.map(mag));
  const postRideStdG = std(post.map(mag));
  const postGyroDegS =
    post.length > 0
      ? post.reduce((acc, r) => acc + (Math.abs(r[3] ?? 0) + Math.abs(r[4] ?? 0) + Math.abs(r[5] ?? 0)) / 3, 0) / post.length
      : 0;
  const gyroStillness = post.length >= SAMPLE_HZ && postGyroDegS < POST_GYRO_MAX_DEG_S;
  const rideHarmonicsPre = preRideStdG >= RIDE_MIN_STD_G;
  const velocityCollapse = post.length >= SAMPLE_HZ && postRideStdG < Math.max(0.02, 0.35 * preRideStdG) && gyroStillness;

  const preAudio = median(pre.map((r) => r[6] ?? 0));
  let peakAudio = 0;
  for (let i = Math.max(0, peakIdx - 20); i < Math.min(rows.length, peakIdx + 20); i++) {
    peakAudio = Math.max(peakAudio, rows[i]?.[6] ?? 0);
  }
  const acousticCrestDb = 20 * Math.log10((peakAudio + 1e-4) / (preAudio + 1e-4));
  const acousticCrashProb = 1 / (1 + Math.exp(-(acousticCrestDb - 18) / 3));

  return {
    peakIdx,
    peakResultantG,
    peakG,
    peakHorizontalG: peakH,
    peakVerticalG: peakV,
    deltaVKmh: hIntegral * 9.81 * 3.6,
    preRideStdG,
    postRideStdG,
    postGyroDegS,
    gyroStillness,
    velocityCollapse,
    rideHarmonicsPre,
    acousticCrestDb,
    acousticCrashProb,
  };
}

export interface GateDecision {
  label: DetectionLabel;
  confidence: number;
  reason: string;
}

export function physicsDecision(f: PhysicsFeatures): GateDecision {
  if (f.peakResultantG < WAKE_G) {
    return { label: 'NORMAL', confidence: 0.99, reason: `resultant ${f.peakResultantG.toFixed(1)} g below ${WAKE_G} g wake` };
  }
  if (!f.rideHarmonicsPre)
    return { label: 'PHONE_DROP', confidence: 0.9, reason: 'no pre-impact ride harmonics (stationary drop)' };
  if (f.peakVerticalG > f.peakHorizontalG && !f.velocityCollapse)
    return { label: 'POTHOLE_OR_SPEEDBUMP', confidence: 0.95, reason: 'vertical spike, ride harmonics continue' };
  if (f.peakHorizontalG >= CRASH_HORIZONTAL_G && f.velocityCollapse) {
    const margin = Math.min(1, (f.peakHorizontalG - CRASH_HORIZONTAL_G) / CRASH_HORIZONTAL_G + 0.6);
    return {
      label: 'CRASH',
      confidence: Math.min(0.99, 0.5 * margin + 0.3 + 0.2 * f.acousticCrashProb),
      reason: `${f.peakHorizontalG.toFixed(1)} g horizontal impulse + velocity collapse`,
    };
  }
  if (!f.velocityCollapse)
    return { label: 'POTHOLE_OR_SPEEDBUMP', confidence: 0.8, reason: 'ride continues after transient' };
  return { label: 'NORMAL', confidence: 0.7, reason: 'sub-threshold horizontal impulse' };
}
