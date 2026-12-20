import { describe, expect, it } from 'vitest';
import { buildMobileSosBody, buildSms, flagsFor } from './cascade';
import { decodeSosSms, SOS_FLAGS } from './smsCodec';

const GEO = { lat: 19.92143, lon: 85.39421, accuracyM: 12, fix: true, source: 'gps' as const };

describe('SOS cascade manual & 8-field SMS contract', () => {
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

  it('keeps SMS MANUAL_TRIGGER distinct from CANCEL_WINDOW_ELAPSED and emits 8-field CHK1', () => {
    const ctx = {
      detection: null,
      manual: true,
      geo: GEO,
      kp: null,
      cancelElapsed: false,
    };
    const flags = flagsFor(ctx);
    expect(Boolean(flags & SOS_FLAGS.MANUAL_TRIGGER)).toBe(true);
    expect(Boolean(flags & SOS_FLAGS.CANCEL_WINDOW_ELAPSED)).toBe(false);
    const { smsBody } = buildSms(ctx, 1_797_606_000_000);
    const decoded = decodeSosSms(smsBody);
    expect(decoded.crcOk).toBe(true);
    expect(decoded.tcnPct).toBe(100);
    expect(decoded.flags).toBe(SOS_FLAGS.MANUAL_TRIGGER);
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
