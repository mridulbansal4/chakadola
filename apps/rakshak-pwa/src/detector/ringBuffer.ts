/** Pre-allocated circular buffer: 100 Hz x 5 s x 7 channels, zero allocation per sample. */
export const SAMPLE_HZ = 100;
export const WINDOW_S = 5;
export const WINDOW_LEN = SAMPLE_HZ * WINDOW_S;
/** ax, ay, az (g, incl. gravity) · gx, gy, gz (deg/s) · audio_rms (0..1 mic envelope) */
export const CHANNELS = ['ax', 'ay', 'az', 'gx', 'gy', 'gz', 'audio_rms'] as const;
export type Channel = (typeof CHANNELS)[number];
export const N_CH = CHANNELS.length;

export type Sample = readonly [number, number, number, number, number, number, number];

export class RingBuffer {
  private readonly data: Float32Array;
  private head = 0;
  private filled = 0;

  constructor(readonly length: number = WINDOW_LEN) {
    this.data = new Float32Array(length * N_CH);
  }

  push(s: Sample): void {
    const o = this.head * N_CH;
    for (let c = 0; c < N_CH; c++) this.data[o + c] = s[c] ?? 0;
    this.head = (this.head + 1) % this.length;
    if (this.filled < this.length) this.filled++;
  }

  get size(): number {
    return this.filled;
  }

  reset(): void {
    this.head = 0;
    this.filled = 0;
    this.data.fill(0);
  }

  /** Chronological copy (oldest first) as row-major [T][C]. */
  snapshot(): Float32Array[] {
    const out: Float32Array[] = [];
    const start = (this.head - this.filled + this.length) % this.length;
    for (let i = 0; i < this.filled; i++) {
      const o = ((start + i) % this.length) * N_CH;
      out.push(this.data.slice(o, o + N_CH));
    }
    return out;
  }
}
