/**
 * Live sensor feed: DeviceMotion (accel incl. gravity + rotation rate) and a mic RMS envelope.
 * Raw microphone PCM is read into a reused 1024-sample scratch buffer and immediately reduced to one
 * RMS float — it is never stored or transmitted (DPDP invariant, MOBILE.md §4).
 */
import type { Sample } from './ringBuffer';

const G = 9.80665;

export interface SensorHandle {
  stop(): void;
  micActive: boolean;
}

export async function startSensors(onSample: (s: Sample) => void, withMic: boolean): Promise<SensorHandle> {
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

  const onMotion = (e: DeviceMotionEvent) => {
    const a = e.accelerationIncludingGravity;
    const r = e.rotationRate;
    if (!a) return;
    onSample([(a.x ?? 0) / G, (a.y ?? 0) / G, (a.z ?? 0) / G, r?.alpha ?? 0, r?.beta ?? 0, r?.gamma ?? 0, rms]);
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
