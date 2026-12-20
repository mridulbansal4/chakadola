/** Loud two-tone WebAudio siren + full-15s haptic pulse pattern for the R-08 crash cancel window. */
let ctx: AudioContext | null = null;
let stopFn: (() => void) | null = null;
/** 19 × 600ms pulses + 18 × 200ms gaps = 15,000ms continuous field haptic alert (cancelled on stopSiren). */
const FULL_WINDOW_VIBRATE_MS = Array.from({ length: 37 }, (_, i) => (i % 2 === 0 ? 600 : 200));

/** Primes/unlocks the WebAudio context inside a user gesture (e.g., Start live sensing) for pocket crash alerts. */
export function primeSirenAudio(): void {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    /* WebAudio unavailable */
  }
}

export function startSiren(): void {
  stopSiren();
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    const t0 = ctx.currentTime;
    for (let i = 0; i < 40; i++) {
      osc.frequency.setValueAtTime(i % 2 ? 960 : 1400, t0 + i * 0.4);
    }
    gain.gain.setValueAtTime(0.6, t0);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    stopFn = () => {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        /* already stopped */
      }
    };
  } catch {
    /* audio blocked until user gesture */
  }
  if ('vibrate' in navigator) navigator.vibrate(FULL_WINDOW_VIBRATE_MS);
}

export function stopSiren(): void {
  stopFn?.();
  stopFn = null;
  if ('vibrate' in navigator) navigator.vibrate(0);
}

export function tapFeedback(): void {
  if ('vibrate' in navigator) navigator.vibrate(90);
}
