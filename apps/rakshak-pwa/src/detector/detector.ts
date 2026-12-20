/**
 * Single detector path used by BOTH live sensors and the judge test panel:
 *   push(sample) -> Stage A wake (resultant |a| >= 2.4 g) -> wait POST_SAMPLES (3.0 s) -> Stage B classify.
 * Stage B = 1D-TCN (P(crash) >= threshold AND physics ride + velocity/gyro collapse) when the model loaded,
 * otherwise the deterministic physics gate.
 */
import { extractFeatures, physicsDecision, WAKE_G, type DetectionLabel, type PhysicsFeatures } from './physicsGate';
import { RingBuffer, SAMPLE_HZ, type Sample } from './ringBuffer';
import type { Classifier } from './tcn';

/** 3.0 s post-wake window matching `crash_imu_tcn.io.json` (trigger_index=50 of 200 @ 50 Hz = 1 s pre + 3 s post). */
export const POST_SAMPLES = 3 * SAMPLE_HZ;
const COOLDOWN_SAMPLES = 2 * SAMPLE_HZ;

export interface DetectionResult {
  label: DetectionLabel;
  isCrash: boolean;
  /** Crash probability in [0, 1] (never inverted on non-crash verdicts; used directly for API-03 / CHK1 tcn_pct). */
  pCrash: number;
  /** Confidence in the chosen `label` in [0, 1]. */
  confidence: number;
  backend: string;
  reason: string;
  features: PhysicsFeatures;
  tcnProbs?: Record<string, number>;
}

export class CrashDetector {
  private readonly ring = new RingBuffer();
  private sinceWake = -1;
  private cooldown = 0;

  constructor(
    private classifier: Classifier | null = null,
    private readonly tcnThreshold = 0.82,
  ) {}

  setClassifier(c: Classifier | null): void {
    this.classifier = c;
  }

  get backend(): string {
    return this.classifier?.backend ?? 'physics-gate';
  }

  reset(): void {
    this.ring.reset();
    this.sinceWake = -1;
    this.cooldown = 0;
  }

  /** Returns a pending classification when a wake window completes, else null. */
  push(s: Sample): Promise<DetectionResult> | null {
    this.ring.push(s);
    if (this.cooldown > 0) {
      this.cooldown--;
      return null;
    }
    if (this.sinceWake < 0) {
      const resultantG = Math.hypot(s[0], s[1], s[2]);
      if (resultantG >= WAKE_G) this.sinceWake = 0;
      return null;
    }
    this.sinceWake++;
    if (this.sinceWake < POST_SAMPLES) return null;
    this.sinceWake = -1;
    this.cooldown = COOLDOWN_SAMPLES;
    return this.classify(this.ring.snapshot());
  }

  /** Flush: classify whatever is buffered if a wake is pending (used at end of finite traces). */
  flush(): Promise<DetectionResult> | null {
    if (this.sinceWake < 0) return null;
    this.sinceWake = -1;
    return this.classify(this.ring.snapshot());
  }

  async classify(rows: Float32Array[]): Promise<DetectionResult> {
    const features = extractFeatures(rows);
    const phys = physicsDecision(features);
    if (this.classifier) {
      try {
        const r = await this.classifier.classify(rows);
        const gatePassed =
          features.rideHarmonicsPre &&
          features.velocityCollapse &&
          features.gyroStillness &&
          features.deltaVKmh >= 8.0;
        const isCrash = r.pCrash >= this.tcnThreshold && gatePassed;
        const label: DetectionLabel = isCrash ? 'CRASH' : phys.label === 'CRASH' ? 'NORMAL' : phys.label;
        return {
          label,
          isCrash,
          pCrash: r.pCrash,
          confidence: isCrash ? r.pCrash : 1 - r.pCrash,
          backend: this.classifier.backend,
          reason: `TCN P(crash)=${r.pCrash.toFixed(2)}; ride=${features.rideHarmonicsPre ? 'yes' : 'no'}; collapse=${features.velocityCollapse && features.gyroStillness ? 'yes' : 'no'}`,
          features,
          tcnProbs: r.probs,
        };
      } catch (err) {
        console.warn('[detector] TCN failed, physics gate used', err);
      }
    }
    const isCrash = phys.label === 'CRASH';
    return {
      ...phys,
      isCrash,
      pCrash: isCrash ? phys.confidence : 0,
      backend: 'physics-gate',
      features,
    };
  }
}

/** Feeds a recorded/synthetic trace through the SAME push() path as live sensors. */
export async function runTrace(det: CrashDetector, trace: readonly Sample[]): Promise<DetectionResult | null> {
  det.reset();
  let pending: Promise<DetectionResult> | null = null;
  for (const s of trace) {
    const p = det.push(s);
    if (p && !pending) pending = p;
  }
  return pending ?? det.flush();
}
