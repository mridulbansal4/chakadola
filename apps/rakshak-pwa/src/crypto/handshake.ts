/**
 * Zero-PII Rah-Veer (F-08, SEC-08) Ed25519 handshake.
 * The bystander is identified ONLY by a per-incident ephemeral Ed25519 key generated on-device;
 * police eDAR only ever receives SHA-256(pk_B). This app has no name / phone / address / Aadhaar fields anywhere.
 */
import nacl from 'tweetnacl';
import { decodeUTF8 } from 'tweetnacl-util';

export interface Keypair {
  publicKey: Uint8Array;
  /** Raw 64-byte tweetnacl secret key (present on sync/fallback runtimes). */
  secretKey?: Uint8Array;
  /** Non-exportable WebCrypto Ed25519 private key when supported by the runtime (SEC-08). */
  privateCryptoKey?: CryptoKey;
  createdAt: number;
}

export const POA_DOMAIN = 'CHAKADOLA-RAHVEER-POA|v1';
export const CLAIM_DOMAIN = 'CHK-RAHVEER-CLAIM-v1';

export const toHex = (b: Uint8Array): string => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');

export function fromHex(h: string): Uint8Array {
  const clean = h.trim().toLowerCase();
  if (!/^([0-9a-f]{2})*$/.test(clean)) throw new Error('invalid hex');
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export async function sha256Hex(data: Uint8Array): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', data as unknown as ArrayBuffer);
  return toHex(new Uint8Array(d));
}

export function generateKeypair(): Keypair {
  const kp = nacl.sign.keyPair(); // tweetnacl uses crypto.getRandomValues CSPRNG
  return { publicKey: kp.publicKey, secretKey: kp.secretKey, createdAt: Date.now() };
}

/** Prefer non-exportable WebCrypto Ed25519 private key (`extractable = false`), with tweetnacl fallback. */
export async function generateSubtleKeypair(): Promise<Keypair> {
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.subtle.generateKey === 'function') {
    try {
      const pair = (await crypto.subtle.generateKey({ name: 'Ed25519' }, false, ['sign', 'verify'])) as CryptoKeyPair;
      const rawPk = await crypto.subtle.exportKey('raw', pair.publicKey);
      return {
        publicKey: new Uint8Array(rawPk),
        privateCryptoKey: pair.privateKey,
        createdAt: Date.now(),
      };
    } catch {
      /* fallback for older WebViews lacking Ed25519 in WebCrypto */
    }
  }
  return generateKeypair();
}

export function randomNonceHex(bytes = 16): string {
  return toHex(nacl.randomBytes(bytes));
}

export function signHex(message: string, sk: Uint8Array): string {
  return toHex(nacl.sign.detached(decodeUTF8(message), sk));
}

export async function signMessageHex(kp: Keypair, message: string): Promise<string> {
  if (kp.privateCryptoKey) {
    const bytes = decodeUTF8(message);
    const sig = await crypto.subtle.sign({ name: 'Ed25519' }, kp.privateCryptoKey, bytes as unknown as BufferSource);
    return toHex(new Uint8Array(sig));
  }
  if (kp.secretKey) return signHex(message, kp.secretKey);
  throw new Error('keypair has no private signing material');
}

export function verifyHex(message: string, sigHex: string, pkHex: string): boolean {
  try {
    return nacl.sign.detached.verify(decodeUTF8(message), fromHex(sigHex), fromHex(pkHex));
  } catch {
    return false;
  }
}

export interface PoaQrPayload {
  v: 1;
  incident_id: string;
  pk_b_sha256: string;
  pk_b: string;
  nonce: string;
  /** Ed25519(sk_B, POA_DOMAIN|incident_id|nonce) — lets the 108 EMT fill API-12 bystander_ed25519_sig */
  sig_b: string;
}

export function poaMessage(incidentId: string, nonce: string): string {
  return `${POA_DOMAIN}|${incidentId}|${nonce}`;
}

export async function buildPoaQr(kp: Keypair, incidentId: string, nonce = randomNonceHex()): Promise<PoaQrPayload> {
  return {
    v: 1,
    incident_id: incidentId,
    pk_b_sha256: await sha256Hex(kp.publicKey),
    pk_b: toHex(kp.publicKey),
    nonce,
    sig_b: await signMessageHex(kp, poaMessage(incidentId, nonce)),
  };
}

/** API-13 request body (openapi: poa_token_id, bystander_ephemeral_pubkey_hex, pfms_challenge_nonce, challenge_ed25519_sig). */
export interface VerifyClaimBody {
  poa_token_id: string;
  bystander_ephemeral_pubkey_hex: string;
  pfms_challenge_nonce: string;
  challenge_ed25519_sig: string;
}

/** Domain-separated API-13 claim message matching `crates/chakadola-crypto/src/rah_veer.rs::claim_message`. */
export function claimMessage(poaTokenId: string, challengeNonce: string): string {
  return `${CLAIM_DOMAIN}|${poaTokenId}|${challengeNonce}`;
}

/** Synchronous claim helper when raw secretKey is available (unit tests / fallback keypairs). */
export function buildClaimBody(kp: Keypair, poaTokenId: string, challengeNonce: string): VerifyClaimBody {
  if (!kp.secretKey) throw new Error('use buildClaimBodyAsync for non-exportable CryptoKey keypairs');
  return {
    poa_token_id: poaTokenId,
    bystander_ephemeral_pubkey_hex: toHex(kp.publicKey),
    pfms_challenge_nonce: challengeNonce,
    challenge_ed25519_sig: signHex(claimMessage(poaTokenId, challengeNonce), kp.secretKey),
  };
}

/** Async claim helper supporting both non-exportable WebCrypto CryptoKey and fallback secretKey. */
export async function buildClaimBodyAsync(kp: Keypair, poaTokenId: string, challengeNonce: string): Promise<VerifyClaimBody> {
  return {
    poa_token_id: poaTokenId,
    bystander_ephemeral_pubkey_hex: toHex(kp.publicKey),
    pfms_challenge_nonce: challengeNonce,
    challenge_ed25519_sig: await signMessageHex(kp, claimMessage(poaTokenId, challengeNonce)),
  };
}

/** Extract a poa_token_id from a pasted EMT token: raw UUID or GoodSamaritanPoAToken JSON. */
export function parsePoaToken(input: string): string | null {
  const t = input.trim();
  const uuid = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
  try {
    const j = JSON.parse(t) as { poa_token_id?: unknown };
    if (typeof j.poa_token_id === 'string' && uuid.test(j.poa_token_id)) return j.poa_token_id;
  } catch {
    /* not JSON */
  }
  return uuid.exec(t)?.[0] ?? null;
}

// ---------------- zero-PII guard ----------------
const PII_KEY = /(^|_)(name|first_?name|last_?name|full_?name|phone|mobile|msisdn|email|address|addr|aadhaa?r|pan|dob|birth|age|gender|ssn|passport|voter|vehicle_owner)($|_)/i;

function normalizeIdent(key: string): string {
  return key.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();
}

export function findPiiKeys(value: unknown, path = ''): string[] {
  if (Array.isArray(value)) return value.flatMap((v, i) => findPiiKeys(v, `${path}[${i}]`));
  if (value && typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>).flatMap(([k, v]) => [
      ...(PII_KEY.test(normalizeIdent(k)) ? [`${path}.${k}`] : []),
      ...findPiiKeys(v, `${path}.${k}`),
    ]);
  }
  return [];
}

export function assertNoPii(body: unknown): void {
  const hits = findPiiKeys(body);
  if (hits.length) throw new Error(`zero-PII invariant violated: ${hits.join(', ')}`);
}
