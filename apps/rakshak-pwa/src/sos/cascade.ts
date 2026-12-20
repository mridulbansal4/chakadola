/**
 * SOS cascade (MOBILE.md §5): Tier 1 HTTPS API-03 (2.5 s timeout) -> Tier 2 CHK1 160-char SMS to 112.
 * (Tier 3: failed HTTPS POSTs are also queued by the Workbox BackgroundSync outbox in the service worker.)
 */
import { postMobileSos, type MobileSosInput, type MobileSosResponse } from '../api/client';
import { assertNoPii, toHex, type Keypair } from '../crypto/handshake';
import type { DetectionResult } from '../detector/detector';
import { encodeSosSms, smsUri, SOS_FLAGS } from './smsCodec';
import type { GeoFix } from './geo';

export interface SosContext {
  detection: DetectionResult | null;
  manual: boolean;
  geo: GeoFix;
  kp: Keypair | null;
  cancelElapsed: boolean;
}

export type SosOutcome =
  | { channel: 'HTTPS_PWA'; response: MobileSosResponse; body: MobileSosInput }
  | { channel: 'GSM_2G_SMS'; smsBody: string; uri: string; reason: string };

export function buildMobileSosBody(c: SosContext): MobileSosInput {
  const body: MobileSosInput = {
    transport_channel: 'HTTPS_PWA',
    lat: c.geo.lat,
    lon: c.geo.lon,
    peak_g: Number((c.detection?.features.peakG ?? 0).toFixed(2)),
    tcn_crash_confidence: Number((c.detection?.confidence ?? (c.manual ? 1 : 0)).toFixed(3)),
    cancel_window_15s_elapsed: c.cancelElapsed || c.manual,
    acoustic_crash_prob: Number((c.detection?.features.acousticCrashProb ?? 0).toFixed(3)),
    ...(c.kp ? { ephemeral_pubkey_hex: toHex(c.kp.publicKey) } : {}),
  };
  assertNoPii(body);
  return body;
}

export function flagsFor(c: SosContext): number {
  let f = 0;
  if (c.cancelElapsed) f |= SOS_FLAGS.CANCEL_WINDOW_ELAPSED;
  if (c.detection && c.detection.backend !== 'physics-gate') f |= SOS_FLAGS.TCN_MODEL;
  if (c.detection?.features.velocityCollapse) f |= SOS_FLAGS.VELOCITY_COLLAPSE;
  if ((c.detection?.features.acousticCrashProb ?? 0) >= 0.5) f |= SOS_FLAGS.ACOUSTIC_CONFIRMED;
  if (!c.geo.fix) f |= SOS_FLAGS.NO_GPS_FIX;
  if (c.manual) f |= SOS_FLAGS.MANUAL_TRIGGER;
  return f;
}

export function buildSms(c: SosContext, nowMs = Date.now()): { smsBody: string; uri: string } {
  const rawConf = c.detection ? c.detection.confidence : c.manual ? 1 : 0.85;
  const tcnPct = Math.round(Math.min(100, Math.max(0, rawConf * 100)));
  const smsBody = encodeSosSms({
    lat: c.geo.lat,
    lon: c.geo.lon,
    peakG: c.detection?.features.peakG ?? 0,
    tcnPct,
    flags: flagsFor(c),
    unixTs: Math.floor(nowMs / 1000),
  });
  return { smsBody, uri: smsUri(smsBody) };
}

export async function runSosCascade(c: SosContext, online = navigator.onLine): Promise<SosOutcome> {
  if (online) {
    const body = buildMobileSosBody(c);
    try {
      const response = await postMobileSos(body, c.kp);
      return { channel: 'HTTPS_PWA', response, body };
    } catch (err) {
      return { channel: 'GSM_2G_SMS', ...buildSms(c), reason: `HTTPS failed: ${(err as Error).message}` };
    }
  }
  return { channel: 'GSM_2G_SMS', ...buildSms(c), reason: 'device offline' };
}
