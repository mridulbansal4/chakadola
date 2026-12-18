/**
 * Device-only key storage (IndexedDB via idb-keyval). The secret key never leaves the device and the
 * UI offers no export. Keys can be wiped ("forget me") which makes the old claim unprovable by design.
 */
import { createStore, del, get, set } from 'idb-keyval';
import { generateKeypair, type Keypair } from './handshake';

const store = () => createStore('chakadola-rakshak', 'keys');
const KEY = 'rahveer-ed25519-v1';

interface Stored {
  pk: Uint8Array;
  sk: Uint8Array;
  createdAt: number;
}

export async function loadKeypair(): Promise<Keypair | null> {
  const s = await get<Stored>(KEY, store());
  return s ? { publicKey: new Uint8Array(s.pk), secretKey: new Uint8Array(s.sk), createdAt: s.createdAt } : null;
}

export async function getOrCreateKeypair(): Promise<{ kp: Keypair; created: boolean }> {
  const existing = await loadKeypair();
  if (existing) return { kp: existing, created: false };
  const kp = generateKeypair();
  await set(KEY, { pk: kp.publicKey, sk: kp.secretKey, createdAt: kp.createdAt } satisfies Stored, store());
  return { kp, created: true };
}

export async function wipeKeypair(): Promise<void> {
  await del(KEY, store());
}
