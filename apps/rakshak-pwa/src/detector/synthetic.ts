/**
 * Deterministic synthetic IMU + mic-envelope traces for the judge test panel and unit tests.
 * Generated in code (seeded PRNG) - NOT recorded real-world data. 5 s @ 100 Hz.
 */
import { SAMPLE_HZ, WINDOW_LEN, type Sample } from './ringBuffer';

export type TraceKind = 'crash' | 'pothole' | 'phone_drop' | 'ride';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const IMPACT_T = 2.5;
const halfSine = (t: number, t0: number, dur: number, peak: number): number =>
  t >= t0 && t < t0 + dur ? peak * Math.sin((Math.PI * (t - t0)) / dur) : 0;

export function syntheticTrace(kind: TraceKind, seed = 108): Sample[] {
  const rnd = mulberry32(seed + kind.length * 7919);
  const n = (s: number) => (rnd() - 0.5) * 2 * s;
  const out: Sample[] = [];
  for (let i = 0; i < WINDOW_LEN; i++) {
    const t = i / SAMPLE_HZ;
    const riding = kind !== 'phone_drop';
    // 22 Hz engine + 13 Hz road harmonics while riding
    const ride = riding ? 0.14 * Math.sin(2 * Math.PI * 22 * t) + 0.06 * Math.sin(2 * Math.PI * 13 * t + 1) : 0;
    let ax = (riding ? 0.08 * Math.sin(2 * Math.PI * 17 * t) : 0) + n(0.01);
    let ay = (riding ? 0.05 * Math.sin(2 * Math.PI * 29 * t + 0.4) : 0) + n(0.01);
    let az = 1 + ride + n(0.01);
    let gx = riding ? n(6) : n(0.5);
    let gy = riding ? n(6) : n(0.5);
    let gz = riding ? n(4) : n(0.5);
    let audio = riding ? 0.05 + n(0.01) : 0.01 + n(0.003);

    if (kind === 'crash') {
      if (t >= IMPACT_T) {
        // frontal impact: 9.6 g horizontal deceleration pulse (80 ms) + 3 g vertical
        ax += halfSine(t, IMPACT_T, 0.08, -9.6);
        ay += halfSine(t, IMPACT_T, 0.08, 2.1);
        az += halfSine(t, IMPACT_T, 0.06, 3.0);
        if (t < IMPACT_T + 0.7) {
          // tumble: decaying chaotic accel + high rotation
          const k = Math.exp(-(t - IMPACT_T) * 4);
          ax += n(2.0 * k);
          ay += n(2.0 * k);
          gx = n(400 * k);
          gy = n(400 * k);
          gz = n(300 * k);
          audio = 0.05 + 0.9 * Math.exp(-(t - IMPACT_T) * 6) + n(0.02);
        } else {
          // bike lay-down: phone on its side, stationary (velocity collapse)
          ax = 0.98 + n(0.006);
          ay = 0.12 + n(0.006);
          az = 0.15 + n(0.006);
          gx = n(0.4);
          gy = n(0.4);
          gz = n(0.4);
          audio = 0.03 + n(0.01);
        }
      }
    } else if (kind === 'pothole') {
      az += halfSine(t, IMPACT_T, 0.04, 7.4);
      ax += halfSine(t, IMPACT_T + 0.01, 0.04, -1.3);
      if (t >= IMPACT_T && t < IMPACT_T + 0.1) audio = 0.3 + n(0.02);
    } else if (kind === 'phone_drop') {
      if (t >= IMPACT_T && t < IMPACT_T + 0.3) {
        az = 0.02 + n(0.02); // free-fall
      }
      az += halfSine(t, IMPACT_T + 0.3, 0.02, 8.0);
      ax += halfSine(t, IMPACT_T + 0.3, 0.02, 3.0);
    }
    out.push([ax, ay, az, gx, gy, gz, Math.max(0, audio)]);
  }
  return out;
}
