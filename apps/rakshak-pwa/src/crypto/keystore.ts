/**
 * Per-incident device-only key storage (SEC-08, IndexedDB via idb-keyval).
 * Keys are isolated per incident (`rahveer-ed25519-v1:<incidentId>`) so assisting at multiple crashes
 * produces cryptographically unlinkable eDAR digests and avoids UNIQUE pubkey-hash collisions.
 * Prefers non-exportable WebCrypto Ed25519 CryptoKey (`extractable = false`) when supported by both
 * WebCrypto and IndexedDB structured clone, with tweetnacl fallback for older WebViews / test shims.
 */
import { createStore, del, get, set } from 'idb-keyval';
import { generateKeypair, generateSubtleKeypair, type Keypair } from './handshake';

const store = () => createStore('chakadola-rakshak', 'keys');
export const KEY_PREFIX = 'rahveer-ed25519-v1:';
export const POA_STATE_PREFIX = 'rahveer-poa-v1:';

export function keyIdFor(incidentId?: string): string {
  const clean = incidentId?.trim();
  return `${KEY_PREFIX}${clean && clean.length > 0 ? clean : 'default'}`;
}

export function poaStateIdFor(incidentId?: string): string {
  const clean = incidentId?.trim();
  return `${POA_STATE_PREFIX}${clean && clean.length > 0 ? clean : 'default'}`;
}

export interface PersistedPoaState {
  poaTokenId: string;
  nonce: string;
}

interface Stored {
  pk: Uint8Array;
  sk?: Uint8Array;
  cryptoSk?: CryptoKey;
  createdAt: number;
}

export async function loadIdentity(incidentId?: string): Promise<Keypair | null> {
  const s = await get<Stored>(keyIdFor(incidentId), store());
  if (!s) return null;
  if (s.cryptoSk) {
    return { publicKey: new Uint8Array(s.pk), privateCryptoKey: s.cryptoSk, createdAt: s.createdAt };
  }
  if (s.sk) {
    return { publicKey: new Uint8Array(s.pk), secretKey: new Uint8Array(s.sk), createdAt: s.createdAt };
  }
  return null;
}

export async function getOrCreateIdentity(incidentId?: string): Promise<{ kp: Keypair; created: boolean }> {
  const existing = await loadIdentity(incidentId);
  if (existing) return { kp: existing, created: false };

  const keyName = keyIdFor(incidentId);
  const candidate = await generateSubtleKeypair();
  if (candidate.privateCryptoKey) {
    try {
      await set(
        keyName,
        { pk: candidate.publicKey, cryptoSk: candidate.privateCryptoKey, createdAt: candidate.createdAt } satisfies Stored,
        store(),
      );
      return { kp: candidate, created: true };
    } catch {
      /* IndexedDB shim (e.g. fake-indexeddb in Node) cannot clone non-exportable CryptoKey -> fallback below */
    }
  }

  const kp = candidate.secretKey ? candidate : generateKeypair();
  await set(keyName, { pk: kp.publicKey, sk: kp.secretKey, createdAt: kp.createdAt } satisfies Stored, store());
  return { kp, created: true };
}

export async function wipeIdentity(incidentId?: string): Promise<void> {
  await del(keyIdFor(incidentId), store());
  await del(poaStateIdFor(incidentId), store());
}

/**
 * Carries an offline-minted device identity from a local placeholder UUID over to the
 * authoritative server `incident_id` once 4G/2G SOS binds the incident, without exposing `sk`.
 */
export async function migrateIdentity(fromIncidentId: string, toIncidentId: string): Promise<Keypair | null> {
  if (!fromIncidentId || !toIncidentId || fromIncidentId === toIncidentId) {
    return loadIdentity(toIncidentId);
  }
  const existingTarget = await loadIdentity(toIncidentId);
  if (existingTarget) return existingTarget;
  const raw = await get<Stored>(keyIdFor(fromIncidentId), store());
  if (!raw) return null;
  await set(keyIdFor(toIncidentId), raw, store());
  const poa = await get<PersistedPoaState>(poaStateIdFor(fromIncidentId), store());
  if (poa) await set(poaStateIdFor(toIncidentId), poa, store());
  return loadIdentity(toIncidentId);
}

export async function savePoaState(incidentId: string, state: PersistedPoaState): Promise<void> {
  if (!incidentId) return;
  await set(poaStateIdFor(incidentId), state, store());
}

export async function loadPoaState(incidentId: string): Promise<PersistedPoaState | null> {
  if (!incidentId) return null;
  return (await get<PersistedPoaState>(poaStateIdFor(incidentId), store())) ?? null;
}

export const loadKeypair = loadIdentity;
export const getOrCreateKeypair = getOrCreateIdentity;
export const wipeKeypair = wipeIdentity;
