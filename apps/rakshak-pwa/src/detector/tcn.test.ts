import { describe, expect, it } from 'vitest';
import io from '../../public/models/crash_imu_tcn.io.json';
import { buildTensor, channelSource, parseIoSpec, reflectIndex } from './tcn';
import { syntheticTrace } from './synthetic';

describe('TCN io spec (data/models/crash_imu_tcn.io.json)', () => {
  const spec = parseIoSpec(io as Record<string, unknown>);

  it('parses the real spec: 7x200 NCT @50 Hz, peak at 50, 4 labels, CRASH threshold 0.82', () => {
    expect(spec.inputName).toBe('imu');
    expect(spec.layout).toBe('NCT');
    expect(spec.timesteps).toBe(200);
    expect(spec.sampleHz).toBe(50);
    expect(spec.triggerIndex).toBe(50);
    expect(spec.labels).toEqual(['CRASH', 'POTHOLE_OR_SPEEDBUMP', 'PHONE_DROP', 'NORMAL']);
    expect(spec.threshold).toBe(0.82);
  });

  it('maps every spec channel onto a ring channel and converts gyro deg/s -> rad/s', () => {
    for (const c of spec.channels) expect(channelSource(c).index).toBeGreaterThanOrEqual(0);
    expect(channelSource('gx_rad_s').scale).toBeCloseTo(Math.PI / 180);
    expect(channelSource('ax_g').scale).toBe(1);
  });

  it('centres the impact peak at trigger_index and never feeds an all-zero tensor', () => {
    const data = buildTensor(syntheticTrace('crash').map((s) => Float32Array.from(s)), spec);
    const T = spec.timesteps;
    const res = (t: number) => Math.hypot(data[t] ?? 0, data[T + t] ?? 0, data[2 * T + t] ?? 0);
    let peak = 0;
    for (let t = 0; t < T; t++) if (res(t) > res(peak)) peak = t;
    expect(peak).toBe(50);
    expect(data.some((v) => v !== 0)).toBe(true);
  });

  it('reflection-pads out-of-bounds indices symmetrically so short buffers preserve ride harmonics', () => {
    expect(reflectIndex(-1, 5)).toBe(1);
    expect(reflectIndex(-2, 5)).toBe(2);
    expect(reflectIndex(5, 5)).toBe(3);
    expect(reflectIndex(-4, 1)).toBe(0);
  });
});
