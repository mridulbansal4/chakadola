import { describe, expect, it } from 'vitest';
import { buildMobileSosBody, flagsFor } from './cascade';
import { SOS_FLAGS } from './smsCodec';

const GEO = { lat: 19.92143, lon: 85.39421, accuracyM: 12, fix: true, source: 'gps' as const };

describe('SOS cascade manual trigger contract', () => {
  it('marks manual Report crash now as immediately dispatchable on API-03', () => {
    const body = buildMobileSosBody({
      detection: null,
      manual: true,
      geo: GEO,
      kp: null,
      cancelElapsed: false,
    });
    expect(body.cancel_window_15s_elapsed).toBe(true);
    expect(body.tcn_crash_confidence).toBe(1);
    expect(body.transport_channel).toBe('HTTPS_PWA');
  });

  it('keeps SMS MANUAL_TRIGGER distinct from CANCEL_WINDOW_ELAPSED', () => {
    const flags = flagsFor({
      detection: null,
      manual: true,
      geo: GEO,
      kp: null,
      cancelElapsed: false,
    });
    expect(Boolean(flags & SOS_FLAGS.MANUAL_TRIGGER)).toBe(true);
    expect(Boolean(flags & SOS_FLAGS.CANCEL_WINDOW_ELAPSED)).toBe(false);
  });

  it('keeps automatic triggers gated while cancel window is still open', () => {
    const body = buildMobileSosBody({
      detection: null,
      manual: false,
      geo: GEO,
      kp: null,
      cancelElapsed: false,
    });
    expect(body.cancel_window_15s_elapsed).toBe(false);
    expect(body.tcn_crash_confidence).toBe(0);
  });
});
