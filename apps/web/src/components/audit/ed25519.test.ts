import { describe, expect, it } from "vitest";
import {
  flipFirstHexNibble,
  generateEphemeralEd25519,
  merkleNodeSigMessage,
  verifyEd25519Hex,
} from "./ed25519";

describe("Web Crypto Ed25519 & Zero-PII helpers", () => {
  it("generates a non-exportable 32-byte Ed25519 keypair, computes SHA-256(pk_B), verifies authentic signatures, and rejects tampering", async () => {
    const id = await generateEphemeralEd25519();
    expect(id.publicKeyHex).toHaveLength(64);
    expect(id.publicKeyHashHex).toHaveLength(64);
    expect(id.privateKeyExtractable).toBe(false);

    const msg = merkleNodeSigMessage(
      "00000000-0000-4000-8000-000000000001",
      0,
      "aa".repeat(32),
      "bb".repeat(32),
    );
    const sig = await id.signUtf8(msg);
    expect(sig).toHaveLength(128);

    expect(await verifyEd25519Hex(id.publicKeyHex, msg, sig)).toBe("verified");
    expect(await verifyEd25519Hex(id.publicKeyHex, `${msg}!`, sig)).toBe("failed");
    expect(await verifyEd25519Hex(id.publicKeyHex, msg, flipFirstHexNibble(sig))).toBe("failed");
  });
});
