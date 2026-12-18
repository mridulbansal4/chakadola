/**
 * RFC 6962 / RFC 9162 Merkle tree verification with Web Crypto SHA-256.
 * leaf = H(0x00 || d), node = H(0x01 || left || right).
 * Leaf data `d` is the 32 raw bytes of each leaf's `payload_sha256` (hex-decoded) — the same
 * convention the chakadola-crypto service must use for roots to match.
 */

export function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim().toLowerCase().replace(/^0x/, "");
  if (clean.length % 2 !== 0 || /[^0-9a-f]/.test(clean)) throw new Error(`Invalid hex: ${hex.slice(0, 16)}`);
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export function bytesToHex(b: Uint8Array): string {
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

async function sha256(parts: Uint8Array[]): Promise<Uint8Array> {
  const len = parts.reduce((n, p) => n + p.length, 0);
  const buf = new Uint8Array(len);
  let off = 0;
  for (const p of parts) {
    buf.set(p, off);
    off += p.length;
  }
  return new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256", buf));
}

const LEAF = new Uint8Array([0x00]);
const NODE = new Uint8Array([0x01]);

export const leafHash = (d: Uint8Array) => sha256([LEAF, d]);
export const nodeHash = (l: Uint8Array, r: Uint8Array) => sha256([NODE, l, r]);

/** Largest power of two strictly less than n (n > 1). */
export function splitPoint(n: number): number {
  let k = 1;
  while (k * 2 < n) k *= 2;
  return k;
}

/** MTH over already-hashed leaves. Empty tree = SHA-256(""). */
export async function rootFromLeafHashes(hashes: Uint8Array[]): Promise<Uint8Array> {
  if (hashes.length === 0) return sha256([]);
  if (hashes.length === 1) return hashes[0]!;
  const k = splitPoint(hashes.length);
  const [l, r] = await Promise.all([rootFromLeafHashes(hashes.slice(0, k)), rootFromLeafHashes(hashes.slice(k))]);
  return nodeHash(l, r);
}

/** RFC 6962 §2.1.1 PATH(m, D[n]) over hashed leaves. */
export async function auditPath(m: number, hashes: Uint8Array[]): Promise<Uint8Array[]> {
  const n = hashes.length;
  if (n <= 1) return [];
  const k = splitPoint(n);
  if (m < k) return [...(await auditPath(m, hashes.slice(0, k))), await rootFromLeafHashes(hashes.slice(k))];
  return [...(await auditPath(m - k, hashes.slice(k))), await rootFromLeafHashes(hashes.slice(0, k))];
}

/** RFC 9162 §2.1.3.2 inclusion proof verification. */
export async function verifyInclusion(
  leafIndex: number,
  treeSize: number,
  leaf: Uint8Array,
  path: Uint8Array[],
  root: Uint8Array,
): Promise<boolean> {
  if (leafIndex < 0 || leafIndex >= treeSize) return false;
  let fn = leafIndex;
  let sn = treeSize - 1;
  let r = leaf;
  for (const p of path) {
    if (sn === 0) return false;
    if (fn % 2 === 1 || fn === sn) {
      r = await nodeHash(p, r);
      if (fn % 2 === 0) {
        while (fn % 2 === 0 && fn !== 0) {
          fn >>= 1;
          sn >>= 1;
        }
      }
    } else {
      r = await nodeHash(r, p);
    }
    fn >>= 1;
    sn >>= 1;
  }
  return sn === 0 && bytesToHex(r) === bytesToHex(root);
}

export interface LeafInput {
  leaf_index: number;
  payload_sha256: string;
  new_root_hash?: string;
}

export interface LeafVerdict {
  leaf_index: number;
  leaf_hash: string;
  path: string[];
  verified: boolean;
  /** root of the prefix tree [0..leaf_index] vs the leaf's own new_root_hash (null when absent). */
  prefix_root_matches: boolean | null;
}

export interface TreeVerdict {
  computed_root: string;
  root_matches: boolean;
  leaves: LeafVerdict[];
}

/** Full client-side audit: recompute MTH, build + verify each inclusion path, check prefix roots. */
export async function auditTree(leaves: LeafInput[], claimedRoot: string): Promise<TreeVerdict> {
  const sorted = [...leaves].sort((a, b) => a.leaf_index - b.leaf_index);
  const hashes = await Promise.all(sorted.map((l) => leafHash(hexToBytes(l.payload_sha256))));
  const root = await rootFromLeafHashes(hashes);
  const claimed = claimedRoot ? hexToBytes(claimedRoot) : new Uint8Array();
  const verdicts: LeafVerdict[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const path = await auditPath(i, hashes);
    const verified = await verifyInclusion(i, hashes.length, hashes[i]!, path, claimed);
    const nr = sorted[i]!.new_root_hash;
    const prefix = nr ? bytesToHex(await rootFromLeafHashes(hashes.slice(0, i + 1))) === nr.toLowerCase() : null;
    verdicts.push({
      leaf_index: sorted[i]!.leaf_index,
      leaf_hash: bytesToHex(hashes[i]!),
      path: path.map(bytesToHex),
      verified,
      prefix_root_matches: prefix,
    });
  }
  return { computed_root: bytesToHex(root), root_matches: bytesToHex(root) === bytesToHex(claimed), leaves: verdicts };
}
