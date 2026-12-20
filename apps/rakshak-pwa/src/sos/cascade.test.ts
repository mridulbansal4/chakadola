import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CrashDetector, runTrace } from '../detector/detector';
import { syntheticTrace } from '../detector/synthetic';
import { buildMobileSosBody, buildSms, flagsFor, flushSosOutbox, runSosCascade } from './cascade';
import { decodeSosSms, SOS_FLAGS } from './smsCodec';

const GEO = { lat: 19.92143, lon: 85.39421, accuracyM: 12, fix: true, source: 'gps' as const };

describe('SOS cascade manual & 8-field SMS contract', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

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

  it('sets CANCEL_WINDOW_ELAPSED + MANUAL_TRIGGER + BYSTANDER on manual 2G SMS so Rust ingestor accepts immediately', () => {
    const ctx = {
      detection: null,
      manual: true,
      geo: GEO,
      kp: null,
      cancelElapsed: false,
    };
    const flags = flagsFor(ctx);
    expect(Boolean(flags & SOS_FLAGS.CANCEL_WINDOW_ELAPSED)).toBe(true);
    expect(Boolean(flags & SOS_FLAGS.MANUAL_TRIGGER)).toBe(true);
    expect(Boolean(flags & SOS_FLAGS.BYSTANDER)).toBe(true);
    const { smsBody } = buildSms(ctx, 1_797_606_000_000, true);
    const decoded = decodeSosSms(smsBody);
    expect(decoded.crcOk).toBe(true);
    expect(decoded.tcnPct).toBe(100);
    expect(decoded.flags).toBe(
      SOS_FLAGS.CANCEL_WINDOW_ELAPSED | SOS_FLAGS.BYSTANDER | SOS_FLAGS.OFFLINE_QUEUED | SOS_FLAGS.MANUAL_TRIGGER,
    );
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

  it('encodes pCrash = 0 (not 1 - pCrash) for non-crash pothole detections', async () => {
    const pothole = await runTrace(new CrashDetector(), syntheticTrace('pothole'));
    expect(pothole?.isCrash).toBe(false);
    const { smsBody } = buildSms({
      detection: pothole,
      manual: false,
      geo: GEO,
      kp: null,
      cancelElapsed: true,
    });
    expect(decodeSosSms(smsBody).tcnPct).toBe(0);
  });

  it('always attempts API-03 POST even when offline so BackgroundSync + IDB outbox queue and replay on reconnect', async () => {
    const fetchCalls: number[] = [];
    let fail = true;
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        fetchCalls.push(1);
        if (fail) throw new Error('net::ERR_INTERNET_DISCONNECTED');
        return new Response(
          JSON.stringify({
            incident_id: '0193d9c4-7a12-7b40-9e11-44a8b12c9055',
            trigger_sources: ['MOBILE_PWA_IMU'],
            initial_atls_opus_prompt_id: 'ATLS_START_SCENE_SAFETY',
            status: 'DETECTED',
          }),
          { status: 201, headers: { 'content-type': 'application/json' } },
        );
      }),
    );

    const out = await runSosCascade({ detection: null, manual: true, geo: GEO, kp: null, cancelElapsed: true }, false);
    expect(out.channel).toBe('GSM_2G_SMS');
    expect(fetchCalls.length).toBe(1);

    fail = false;
    const deliveredIds: string[] = [];
    const flushed = await flushSosOutbox((id) => deliveredIds.push(id));
    expect(flushed).toBe(1);
    expect(deliveredIds).toEqual(['0193d9c4-7a12-7b40-9e11-44a8b12c9055']);
  });
});
