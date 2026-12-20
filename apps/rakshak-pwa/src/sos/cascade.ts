/**
 * SOS cascade (MOBILE.md §5): Tier 1 HTTPS API-03 -> Tier 2 CHK1 160-char SMS to 112.
 * Tier 3: ALWAYS attempts `postMobileSos()` (even when `navigator.onLine === false`) so Workbox's
 * `sos-outbox` BackgroundSync intercepts the POST, AND persists an IndexedDB outbox replayed on
 * `window` `'online'` for browsers without SyncManager (unconscious rider P-05 dead-zone safety).
 */
import { createStore, get, set } from 'idb-keyval';
import { postMobileSos, type MobileSosInput, type MobileSosResponse } from '../api/client';
import { assertNoPii, toHex, type Keypair } from '../crypto/handshake';
import type { DetectionResult } from '../detector/detector';
import type { GeoFix } from './geo';
import { encodeSosSms, smsUri, SOS_FLAGS } from './smsCodec';

const OUTBOX_KEY = 'sos-outbox-v1';
const outboxStore = () => createStore('chakadola-rakshak', 'keys');

interface QueuedSosEntry {
  idempotencyKey: string;
  body: MobileSosInput;
  queuedAtMs: number;
}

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

export async function enqueueSosOutbox(body: MobileSosInput, idempotencyKey: string): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  try {
    const store = outboxStore();
    const existing = (await get<QueuedSosEntry[]>(OUTBOX_KEY, store)) ?? [];
    if (existing.some((e) => e.idempotencyKey === idempotencyKey)) return;
    const trimmed = existing.slice(-15);
    trimmed.push({ idempotencyKey, body, queuedAtMs: Date.now() });
    await set(OUTBOX_KEY, trimmed, store);
  } catch {
    /* ignore private-mode IndexedDB quota errors */
  }
}

export async function flushSosOutbox(onDelivered?: (incidentId: string) => void): Promise<number> {
  if (typeof indexedDB === 'undefined') return 0;
  try {
    const store = outboxStore();
    const pending = (await get<QueuedSosEntry[]>(OUTBOX_KEY, store)) ?? [];
    if (pending.length === 0) return 0;
    const remaining: QueuedSosEntry[] = [];
    let delivered = 0;
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    for (const item of pending) {
      if (item.queuedAtMs < cutoff) continue;
      try {
        const res = await postMobileSos(item.body, null, { idempotencyKey: item.idempotencyKey, timeoutMs: 4000 });
        delivered++;
        if (res.incident_id) onDelivered?.(res.incident_id);
      } catch {
        remaining.push(item);
      }
    }
    await set(OUTBOX_KEY, remaining, store);
    return delivered;
  } catch {
    return 0;
  }
}

export function buildMobileSosBody(c: SosContext): MobileSosInput {
  const crashProb = c.detection ? c.detection.pCrash : c.manual ? 1 : 0;
  const body: MobileSosInput = {
    transport_channel: 'HTTPS_PWA',
    lat: c.geo.lat,
    lon: c.geo.lon,
    peak_g: Number((c.detection?.features.peakG ?? 0).toFixed(2)),
    tcn_crash_confidence: Number(crashProb.toFixed(3)),
    cancel_window_15s_elapsed: c.cancelElapsed || c.manual,
    acoustic_crash_prob: Number((c.detection?.features.acousticCrashProb ?? 0).toFixed(3)),
    ...(c.kp ? { ephemeral_pubkey_hex: toHex(c.kp.publicKey) } : {}),
  };
  assertNoPii(body);
  return body;
}

export function flagsFor(c: SosContext, offline = false): number {
  let f = 0;
  if (c.cancelElapsed || c.manual) f |= SOS_FLAGS.CANCEL_WINDOW_ELAPSED;
  if ((c.detection?.features.acousticCrashProb ?? 0) >= 0.5) f |= SOS_FLAGS.ACOUSTIC_CONFIRMED;
  if (c.detection?.features.velocityCollapse) f |= SOS_FLAGS.ROLLOVER_OR_COLLAPSE;
  if (c.manual && !c.detection) f |= SOS_FLAGS.BYSTANDER;
  if (offline) f |= SOS_FLAGS.OFFLINE_QUEUED;
  if (c.manual) f |= SOS_FLAGS.MANUAL_TRIGGER;
  return f;
}

export function buildSms(c: SosContext, nowMs = Date.now(), offline = false): { smsBody: string; uri: string } {
  const rawConf = c.detection ? c.detection.pCrash : c.manual ? 1 : 0.85;
  const tcnPct = Math.round(Math.min(100, Math.max(0, rawConf * 100)));
  const smsBody = encodeSosSms({
    lat: c.geo.lat,
    lon: c.geo.lon,
    peakG: c.detection?.features.peakG ?? 0,
    tcnPct,
    flags: flagsFor(c, offline),
    unixTs: Math.floor(nowMs / 1000),
  });
  return { smsBody, uri: smsUri(smsBody) };
}

export async function runSosCascade(c: SosContext, online = navigator.onLine): Promise<SosOutcome> {
  const body = buildMobileSosBody(c);
  const idempotencyKey = crypto.randomUUID();
  try {
    const response = await postMobileSos(body, c.kp, {
      idempotencyKey,
      timeoutMs: online ? 2500 : 400,
    });
    return { channel: 'HTTPS_PWA', response, body };
  } catch (err) {
    await enqueueSosOutbox(body, idempotencyKey);
    const reason = online ? `HTTPS failed: ${(err as Error).message}` : 'device offline · BackgroundSync queued';
    return { channel: 'GSM_2G_SMS', ...buildSms(c, Date.now(), true), reason };
  }
}
