import { describe, expect, it } from 'vitest';
import { CrashDetector, POST_SAMPLES, runTrace } from './detector';
import { normalizeIntervalMs } from './sensors';
import { syntheticTrace } from './synthetic';
import type { Classifier } from './tcn';
import { buildTensor, parseIoSpec, softmax } from './tcn';

describe('crash detector (physics gate, same path as live sensors)', () => {
  it('flags the synthetic crash trace as CRASH', async () => {
    const r = await runTrace(new CrashDetector(), syntheticTrace('crash'));
    expect(r).not.toBeNull();
    expect(r?.label).toBe('CRASH');
    expect(r?.isCrash).toBe(true);
    expect(r?.features.peakHorizontalG).toBeGreaterThanOrEqual(6.5);
    expect(r?.features.velocityCollapse).toBe(true);
    expect(r?.backend).toBe('physics-gate');
  });

  it('rejects the synthetic pothole trace (vertical spike, ride continues) with pCrash = 0', async () => {
    const r = await runTrace(new CrashDetector(), syntheticTrace('pothole'));
    expect(r?.label).toBe('POTHOLE_OR_SPEEDBUMP');
    expect(r?.isCrash).toBe(false);
    expect(r?.pCrash).toBe(0);
    expect(r?.features.velocityCollapse).toBe(false);
    expect(r?.features.peakVerticalG).toBeGreaterThan(r?.features.peakHorizontalG ?? 0);
  });

  it('rejects a stationary phone drop and ignores plain riding', async () => {
    const drop = await runTrace(new CrashDetector(), syntheticTrace('phone_drop'));
    expect(drop?.isCrash).toBe(false);
    expect(await runTrace(new CrashDetector(), syntheticTrace('ride'))).toBeNull();
  });

  it('is deterministic across runs and seeds the same trace', async () => {
    expect(syntheticTrace('crash')).toEqual(syntheticTrace('crash'));
    const a = await runTrace(new CrashDetector(), syntheticTrace('crash'));
    const b = await runTrace(new CrashDetector(), syntheticTrace('crash'));
    expect(a?.features.peakG).toBe(b?.features.peakG);
  });

  it('with a TCN, requires P(crash) >= 0.82 AND pre-impact ride harmonics + velocity/gyro collapse', async () => {
    const fake = (p: number): Classifier => ({
      backend: 'fake-tcn',
      classify: async () => ({ pCrash: p, probs: { CRASH: p } }),
    });
    expect((await runTrace(new CrashDetector(fake(0.95)), syntheticTrace('crash')))?.isCrash).toBe(true);
    expect((await runTrace(new CrashDetector(fake(0.5)), syntheticTrace('crash')))?.isCrash).toBe(false);
    // pothole keeps riding -> no collapse -> never a crash even if the model is over-confident
    expect((await runTrace(new CrashDetector(fake(0.99)), syntheticTrace('pothole')))?.isCrash).toBe(false);
    // stationary phone drop has no pre-impact ride harmonics -> rejected even with over-confident TCN
    const dropTcn = await runTrace(new CrashDetector(fake(0.99)), syntheticTrace('phone_drop'));
    expect(dropTcn?.isCrash).toBe(false);
    expect(dropTcn?.label).toBe('PHONE_DROP');
  });
});

describe('TCN io spec adapter', () => {
  it('parses NCT/NTC shapes and builds a padded tensor', () => {
    const spec = parseIoSpec({ inputs: [{ name: 'imu', shape: [1, 500, 7] }], outputs: [{ name: 'logits', labels: ['NORMAL', 'CRASH'] }] });
    expect(spec.layout).toBe('NTC');
    expect(spec.timesteps).toBe(500);
    const t = buildTensor([new Float32Array([1, 2, 3, 4, 5, 6, 7])], spec);
    expect(t.length).toBe(500 * 7);
    expect(t[499 * 7 + 6]).toBe(7);
    const s = softmax([0, 0]);
    expect(s[0]).toBeCloseTo(0.5);
  });

  it('normalizes 50/60 Hz DeviceMotion intervals across Android (ms) and iOS (seconds) and uses 3.0s post-wake window', () => {
    expect(POST_SAMPLES).toBe(300);
    expect(normalizeIntervalMs(20, 0)).toBe(20);
    expect(normalizeIntervalMs(0.0166667, 0)).toBeCloseTo(16.6667, 2);
    expect(normalizeIntervalMs(null, 18.5)).toBe(18.5);
  });
});
