import { bytesToHex, hexToBytes } from "@/lib/merkle";

export type Ed25519Status = "verified" | "failed" | "unsupported";

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  return copy.buffer;
}

/** Canonical UTF-8 message signed by `chakadola-crypto` for each Merkle leaf (`ledger.rs`). */
export function merkleNodeSigMessage(
  incidentId: string,
  leafIndex: number,
  payloadSha256: string,
  newRootHash: string,
): string {
  return `CHAKADOLA-MERKLE-v1|${incidentId}|${leafIndex}|${payloadSha256}|${newRootHash}`;
}

/** Canonical UTF-8 bystander QR message (`rah_veer.rs`). */
export function rahVeerQrMessage(
  incidentId: string,
  pkBHex: string,
  geohash7: string,
  tsUtc: string,
): string {
  return `CHK-RAHVEER-QR-v1|${incidentId}|${pkBHex.toLowerCase()}|${geohash7}|${tsUtc}`;
}

/** Canonical UTF-8 108 EMT countersign message (`rah_veer.rs`). */
export function rahVeerEmtMessage(
  incidentId: string,
  pkBHashHex: string,
  emtUnitId: string,
  geohash7: string,
  tsUtc: string,
): string {
  return `CHK-RAHVEER-POA-v1|${incidentId}|${pkBHashHex}|${emtUnitId}|${geohash7}|${tsUtc}`;
}

/** Domain-separated UTF-8 PFMS DBT claim message (`rah_veer.rs::claim_message`). */
export function rahVeerClaimMessage(poaTokenId: string, nonce: string): string {
  return `CHK-RAHVEER-CLAIM-v1|${poaTokenId}|${nonce}`;
}

/**
 * Verifies an RFC 8032 Ed25519 hex signature (`128` hex chars) against a raw hex public key (`64` hex chars)
 * over a UTF-8 message in the browser using native Web Crypto.
 */
export async function verifyEd25519Hex(
  pubkeyHex: string,
  messageUtf8: string,
  sigHex: string,
): Promise<Ed25519Status> {
  if (!globalThis.crypto?.subtle) return "unsupported";
  let pubBytes: Uint8Array;
  let sigBytes: Uint8Array;
  try {
    pubBytes = hexToBytes(pubkeyHex);
    sigBytes = hexToBytes(sigHex);
  } catch {
    return "failed";
  }
  if (pubBytes.length !== 32 || sigBytes.length !== 64) return "failed";

  let cryptoKey: CryptoKey;
  try {
    cryptoKey = await globalThis.crypto.subtle.importKey(
      "raw",
      toArrayBuffer(pubBytes),
      { name: "Ed25519" },
      false,
      ["verify"],
    );
  } catch {
    return "unsupported";
  }

  try {
    const msgBytes = new TextEncoder().encode(messageUtf8);
    const ok = await globalThis.crypto.subtle.verify(
      { name: "Ed25519" },
      cryptoKey,
      toArrayBuffer(sigBytes),
      toArrayBuffer(msgBytes),
    );
    return ok ? "verified" : "failed";
  } catch {
    return "failed";
  }
}

export interface EphemeralEd25519Identity {
  publicKeyHex: string;
  /** `SHA-256(pk_B)` over the 32 raw public-key bytes — the ONLY identifier sent to `eDAR`. */
  publicKeyHashHex: string;
  /** Confirms `sk_B` is locked non-exportable (`extractable === false`) in Web Crypto RAM (`SEC-08`). */
  privateKeyExtractable: boolean;
  signUtf8: (message: string) => Promise<string>;
}

/**
 * Generates an ephemeral Zero-PII Ed25519 keypair in Web Crypto RAM (`sk_B` is non-exportable and never leaves the browser)
 * for verifying the Rah-Veer Proof-of-Assistance handshake (`API-12` & `API-13`).
 */
export async function generateEphemeralEd25519(): Promise<EphemeralEd25519Identity> {
  const kp = await globalThis.crypto.subtle.generateKey(
    { name: "Ed25519" },
    false,
    ["sign", "verify"],
  );
  if (!("publicKey" in kp) || !("privateKey" in kp)) {
    throw new Error("Web Crypto did not return an Ed25519 keypair");
  }
  const rawPub = new Uint8Array(await globalThis.crypto.subtle.exportKey("raw", kp.publicKey));
  const hashBuf = new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256", toArrayBuffer(rawPub)));

  return {
    publicKeyHex: bytesToHex(rawPub),
    publicKeyHashHex: bytesToHex(hashBuf),
    privateKeyExtractable: kp.privateKey.extractable,
    signUtf8: async (message: string) => {
      const msgBytes = new TextEncoder().encode(message);
      const sigBuf = new Uint8Array(
        await globalThis.crypto.subtle.sign({ name: "Ed25519" }, kp.privateKey, toArrayBuffer(msgBytes)),
      );
      return bytesToHex(sigBuf);
    },
  };
}

/** Deterministic 1-nibble flip used ONLY for client-side tamper red-team demonstration in memory. */
export function flipFirstHexNibble(hex: string): string {
  if (!hex) return hex;
  const first = hex[0]?.toLowerCase() ?? "0";
  const flipped = first === "0" ? "f" : "0";
  return `${flipped}${hex.slice(1)}`;
}
