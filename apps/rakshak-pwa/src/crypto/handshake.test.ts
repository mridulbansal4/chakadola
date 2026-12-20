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
  buildClaimBodyAsync,
  buildPoaQr,
  claimMessage,
  findPiiKeys,
  fromHex,
  generateKeypair,
  generateSubtleKeypair,
  parsePoaToken,
  poaMessage,
  sha256Hex,
  toHex,
  verifyHex,
} from './handshake';
import {
  getOrCreateIdentity,
  getOrCreateKeypair,
  keyIdFor,
  loadIdentity,
  loadKeypair,
  migrateIdentity,
  wipeIdentity,
  wipeKeypair,
} from './keystore';

describe('Ed25519 Rah-Veer handshake & SEC-08 per-incident key rotation', () => {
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

  it('generates non-exportable WebCrypto Ed25519 private keys when supported and signs interoperably', async () => {
    const kp = await generateSubtleKeypair();
    if (kp.privateCryptoKey) {
      expect(kp.privateCryptoKey.extractable).toBe(false);
      expect(kp.secretKey).toBeUndefined();
    }
    const qr = await buildPoaQr(kp, '0193d9c4-7a12-7b40-9e11-44a8b12c9002', 'ef01');
    expect(verifyHex(poaMessage(qr.incident_id, qr.nonce), qr.sig_b, qr.pk_b)).toBe(true);
    const tokenId = '0193d9c4-7a12-7b40-9e11-44a8b12c9002';
    const claim = await buildClaimBodyAsync(kp, tokenId, 'pfms-subtle-nonce');
    expect(verifyHex(claimMessage(tokenId, 'pfms-subtle-nonce'), claim.challenge_ed25519_sig, claim.bystander_ephemeral_pubkey_hex)).toBe(true);
    // Cross-protocol replay resistance: QR signature must NEVER verify as a PFMS claim signature
    expect(verifyHex(claimMessage(tokenId, poaMessage(qr.incident_id, qr.nonce)), qr.sig_b, qr.pk_b)).toBe(false);
  });

  it('SHA-256 is the standard digest (known vector)', async () => {
    expect(await sha256Hex(decodeUTF8('abc'))).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('API-13 claim body: 64-hex pk, 128-hex sig verifying over domain-separated CHK-RAHVEER-CLAIM-v1; tamper fails', () => {
    const kp = generateKeypair();
    const tokenId = '0193d9c4-7a12-7b40-9e11-44a8b12c9001';
    const b = buildClaimBody(kp, tokenId, 'pfms-nonce-42');
    expect(b.bystander_ephemeral_pubkey_hex).toHaveLength(64);
    expect(b.challenge_ed25519_sig).toHaveLength(128);
    expect(
      nacl.sign.detached.verify(
        decodeUTF8(claimMessage(tokenId, 'pfms-nonce-42')),
        fromHex(b.challenge_ed25519_sig),
        kp.publicKey,
      ),
    ).toBe(true);
    expect(verifyHex(claimMessage(tokenId, 'pfms-nonce-43'), b.challenge_ed25519_sig, b.bystander_ephemeral_pubkey_hex)).toBe(false);
    expect(
      verifyHex(
        claimMessage('0193d9c4-7a12-7b40-9e11-44a8b12c9999', 'pfms-nonce-42'),
        b.challenge_ed25519_sig,
        b.bystander_ephemeral_pubkey_hex,
      ),
    ).toBe(false);
    expect(verifyHex(claimMessage(tokenId, 'pfms-nonce-42'), b.challenge_ed25519_sig, toHex(generateKeypair().publicKey))).toBe(false);
  });

  it('keystore persists default identity in IndexedDB and can wipe it', async () => {
    await wipeKeypair();
    expect(keyIdFor()).toBe('rahveer-ed25519-v1:default');
    const a = await getOrCreateKeypair();
    const b = await getOrCreateKeypair();
    expect(a.created).toBe(true);
    expect(b.created).toBe(false);
    expect(toHex(b.kp.publicKey)).toBe(toHex(a.kp.publicKey));
    await wipeKeypair();
    expect(await loadKeypair()).toBeNull();
  });

  it('rotates unlinkable Ed25519 keys per incidentId (SEC-08)', async () => {
    const inc1 = '0193d9c4-7a12-7b40-9e11-000000000001';
    const inc2 = '0193d9c4-7a12-7b40-9e11-000000000002';
    await wipeIdentity(inc1);
    await wipeIdentity(inc2);
    expect(keyIdFor(inc1)).toBe(`rahveer-ed25519-v1:${inc1}`);
    const k1 = await getOrCreateIdentity(inc1);
    const k1Again = await getOrCreateIdentity(inc1);
    const k2 = await getOrCreateIdentity(inc2);
    expect(k1.created).toBe(true);
    expect(k1Again.created).toBe(false);
    expect(k2.created).toBe(true);
    expect(toHex(k1.kp.publicKey)).toBe(toHex(k1Again.kp.publicKey));
    expect(toHex(k1.kp.publicKey)).not.toBe(toHex(k2.kp.publicKey));
    expect(await sha256Hex(k1.kp.publicKey)).not.toBe(await sha256Hex(k2.kp.publicKey));
    await wipeIdentity(inc1);
    expect(await loadIdentity(inc1)).toBeNull();
    expect(await loadIdentity(inc2)).not.toBeNull();
    const migrated = await migrateIdentity(inc2, '0193d9c4-7a12-7b40-9e11-000000000099');
    expect(migrated && toHex(migrated.publicKey)).toBe(toHex(k2.kp.publicKey));
    await wipeIdentity(inc2);
    await wipeIdentity('0193d9c4-7a12-7b40-9e11-000000000099');
  });

  it('parses EMT tokens from raw UUID or GoodSamaritanPoAToken JSON', () => {
    const id = '0193d9c4-7a12-7b40-9e11-44a8b12c9001';
    expect(parsePoaToken(id)).toBe(id);
    expect(parsePoaToken(JSON.stringify({ poa_token_id: id, emt_unit_id: 'OD-108-ALS-07' }))).toBe(id);
    expect(parsePoaToken('garbage')).toBeNull();
  });
});

describe('zero-PII request bodies', () => {
  it('guard catches snake_case and camelCase PII keys at any depth', () => {
    expect(findPiiKeys({ a: { phone_number: 1 } })).toEqual(['.a.phone_number']);
    expect(findPiiKeys({ bystanderName: 'x', aadhaarNo: '1234' })).toEqual(['.bystanderName', '.aadhaarNo']);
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
