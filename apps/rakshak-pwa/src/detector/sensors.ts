/**
 * Live sensor feed: DeviceMotion (accel incl. gravity + rotation rate) linearly resampled onto the
 * canonical 100 Hz (10 ms) ring grid, plus a mic RMS envelope.
 * Raw microphone PCM is read into a reused 1024-sample scratch buffer and immediately reduced to one
 * RMS float - it is never stored or transmitted (DPDP invariant, MOBILE.md §4).
 */
import { primeSirenAudio } from '../voice/siren';
import { SAMPLE_HZ, type Sample } from './ringBuffer';

const G = 9.80665;
const TARGET_DT_MS = 1000 / SAMPLE_HZ;

export interface SensorHandle {
  stop(): void;
  micActive: boolean;
}

/** Normalizes browser `DeviceMotionEvent.interval` (ms on Android Chromium, seconds on iOS WebKit) to ms. */
export function normalizeIntervalMs(interval: number | null | undefined, wallDeltaMs: number): number {
  if (Number.isFinite(wallDeltaMs) && wallDeltaMs >= 2 && wallDeltaMs <= 200) {
    return wallDeltaMs;
  }
  if (typeof interval === 'number' && Number.isFinite(interval) && interval > 0) {
    const ms = interval < 1 ? interval * 1000 : interval;
    return Math.min(200, Math.max(2, ms));
  }
  return TARGET_DT_MS;
}

function lerpSample(a: Sample, b: Sample, alpha: number): Sample {
  return [
    a[0] + (b[0] - a[0]) * alpha,
    a[1] + (b[1] - a[1]) * alpha,
    a[2] + (b[2] - a[2]) * alpha,
    a[3] + (b[3] - a[3]) * alpha,
    a[4] + (b[4] - a[4]) * alpha,
    a[5] + (b[5] - a[5]) * alpha,
    a[6] + (b[6] - a[6]) * alpha,
  ];
}

export async function startSensors(onSample: (s: Sample) => void, withMic: boolean): Promise<SensorHandle> {
  primeSirenAudio();
  const DME = window.DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> } | undefined;
  if (DME?.requestPermission) {
    const r = await DME.requestPermission();
    if (r !== 'granted') throw new Error('motion permission denied');
  }

  let rms = 0;
  let micStop = () => undefined as void;
  let micActive = false;
  if (withMic && navigator.mediaDevices?.getUserMedia) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false } });
      const ctx = new AudioContext();
      const an = ctx.createAnalyser();
      an.fftSize = 1024;
      ctx.createMediaStreamSource(stream).connect(an);
      const buf = new Float32Array(an.fftSize);
      const timer = setInterval(() => {
        an.getFloatTimeDomainData(buf);
        let s = 0;
        for (let i = 0; i < buf.length; i++) s += (buf[i] ?? 0) * (buf[i] ?? 0);
        rms = Math.sqrt(s / buf.length);
      }, 32);
      micActive = true;
      micStop = () => {
        clearInterval(timer);
        stream.getTracks().forEach((t) => t.stop());
        void ctx.close();
      };
    } catch {
      micActive = false;
    }
  }

  let prevSample: Sample | null = null;
  let prevTimeMs = 0;
  let accumMs = 0;

  const onMotion = (e: DeviceMotionEvent) => {
    const a = e.accelerationIncludingGravity;
    if (!a || (a.x === null && a.y === null && a.z === null)) return;
    const r = e.rotationRate;
    const curr: Sample = [
      (a.x ?? 0) / G,
      (a.y ?? 0) / G,
      (a.z ?? 0) / G,
      r?.alpha ?? 0,
      r?.beta ?? 0,
      r?.gamma ?? 0,
      rms,
    ];
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (!prevSample) {
      prevSample = curr;
      prevTimeMs = nowMs;
      onSample(curr);
      return;
    }
    const dtMs = normalizeIntervalMs(e.interval, nowMs - prevTimeMs);
    prevTimeMs = nowMs;
    const totalSpan = accumMs + dtMs;
    let cursor = TARGET_DT_MS - accumMs;
    while (cursor <= dtMs + 1e-6) {
      const alpha = Math.min(1, Math.max(0, cursor / dtMs));
      onSample(lerpSample(prevSample, curr, alpha));
      cursor += TARGET_DT_MS;
    }
    accumMs = totalSpan % TARGET_DT_MS;
    prevSample = curr;
  };
  window.addEventListener('devicemotion', onMotion);
  return {
    micActive,
    stop() {
      window.removeEventListener('devicemotion', onMotion);
      micStop();
    },
  };
}
