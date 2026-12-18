import 'fake-indexeddb/auto';
import nacl from 'tweetnacl';
import { decodeUTF8 } from 'tweetnacl-util';
import { describe, expect, it } from 'vitest';
import type { VoiceTurnRequest } from '../api/client';
import { CrashDetector, runTrace } from '../detector/detector';
import { syntheticTrace } from '../detector/synthetic';
import { buildMobileSosBody } from '../sos/cascade';
import {
  assertNoPii,
  buildClaimBody,
  buildPoaQr,
  findPiiKeys,
  fromHex,
  generateKeypair,
  parsePoaToken,
  poaMessage,
  sha256Hex,
  toHex,
  verifyHex,
} from './handshake';
import { getOrCreateKeypair, loadKeypair, wipeKeypair } from './keystore';

describe('Ed25519 Rah-Veer handshake', () => {
  it('QR payload carries pk_B, SHA-256(pk_B), nonce and a valid sig_b', async () => {
    const kp = generateKeypair();
    const qr = await buildPoaQr(kp, '0193d9c4-7a12-7b40-9e11-44a8b12c9001', 'abcd');
    expect(qr.v).toBe(1);
    expect(qr.pk_b).toHaveLength(64);
    expect(qr.pk_b_sha256).toBe(await sha256Hex(kp.publicKey));
    expect(qr.pk_b_sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(verifyHex(poaMessage(qr.incident_id, qr.nonce), qr.sig_b, qr.pk_b)).toBe(true);
    expect(Object.keys(qr).sort()).toEqual(['incident_id', 'nonce', 'pk_b', 'pk_b_sha256', 'sig_b', 'v']);
  });

  it('SHA-256 is the standard digest (known vector)', async () => {
    expect(await sha256Hex(decodeUTF8('abc'))).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('API-13 claim body: 64-hex pk, 128-hex sig verifying over the nonce; tamper fails', () => {
    const kp = generateKeypair();
    const b = buildClaimBody(kp, '0193d9c4-7a12-7b40-9e11-44a8b12c9001', 'pfms-nonce-42');
    expect(b.bystander_ephemeral_pubkey_hex).toHaveLength(64);
    expect(b.challenge_ed25519_sig).toHaveLength(128);
    expect(nacl.sign.detached.verify(decodeUTF8('pfms-nonce-42'), fromHex(b.challenge_ed25519_sig), kp.publicKey)).toBe(true);
    expect(verifyHex('pfms-nonce-43', b.challenge_ed25519_sig, b.bystander_ephemeral_pubkey_hex)).toBe(false);
    expect(verifyHex('pfms-nonce-42', b.challenge_ed25519_sig, toHex(generateKeypair().publicKey))).toBe(false);
  });

  it('keystore persists one device keypair in IndexedDB and can wipe it', async () => {
    await wipeKeypair();
    const a = await getOrCreateKeypair();
    const b = await getOrCreateKeypair();
    expect(a.created).toBe(true);
    expect(b.created).toBe(false);
    expect(toHex(b.kp.publicKey)).toBe(toHex(a.kp.publicKey));
    await wipeKeypair();
    expect(await loadKeypair()).toBeNull();
  });

  it('parses EMT tokens from raw UUID or GoodSamaritanPoAToken JSON', () => {
    const id = '0193d9c4-7a12-7b40-9e11-44a8b12c9001';
    expect(parsePoaToken(id)).toBe(id);
    expect(parsePoaToken(JSON.stringify({ poa_token_id: id, emt_unit_id: 'OD-108-ALS-07' }))).toBe(id);
    expect(parsePoaToken('garbage')).toBeNull();
  });
});

describe('zero-PII request bodies', () => {
  it('guard catches PII keys at any depth', () => {
    expect(findPiiKeys({ a: { phone_number: 1 } })).toEqual(['.a.phone_number']);
    expect(findPiiKeys([{ full_name: 'x' }, { address: 'y' }])).toHaveLength(2);
    expect(() => assertNoPii({ aadhaar: '1' })).toThrow(/zero-PII/);
  });

  it('every body the app sends (API-03, API-04, API-13, QR) has no PII keys', async () => {
    const kp = generateKeypair();
    const detection = await runTrace(new CrashDetector(), syntheticTrace('crash'));
    const sos = buildMobileSosBody({
      detection,
      manual: false,
      geo: { lat: 19.92, lon: 85.39, accuracyM: 10, fix: true, source: 'gps' },
      kp,
      cancelElapsed: true,
    });
    const turn: VoiceTurnRequest = { current_fsm_node: 'Q1_AIRWAY', language_code: 'or', button_override: 'YES', audio_opus_base64: null };
    const claim = buildClaimBody(kp, '0193d9c4-7a12-7b40-9e11-44a8b12c9001', 'n');
    const qr = await buildPoaQr(kp, 'local-1');
    for (const body of [sos, turn, claim, qr]) {
      expect(findPiiKeys(body)).toEqual([]);
      const s = JSON.stringify(body).toLowerCase();
      for (const bad of ['name', 'phone', 'mobile', 'address', 'aadhaar', 'email']) expect(s).not.toContain(`"${bad}`);
    }
    expect(Object.keys(sos).sort()).toEqual(
      ['acoustic_crash_prob', 'cancel_window_15s_elapsed', 'ephemeral_pubkey_hex', 'lat', 'lon', 'peak_g', 'tcn_crash_confidence', 'transport_channel'].sort(),
    );
  });
});
