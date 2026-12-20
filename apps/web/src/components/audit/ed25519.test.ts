import { describe, expect, it } from "vitest";
import { hexToBytes } from "@/lib/merkle";
import {
  flipFirstHexNibble,
  generateEphemeralEd25519,
  verifyEd25519Hex,
} from "./ed25519";
import { decodeEdDsaSettlementJwt } from "./RahVeerLiveSimulator";

function base64UrlEncodeUtf8(str: string): string {
  return Buffer.from(str, "utf-8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function base64UrlEncodeBytes(bytes: Uint8Array): string {
  return Buffer.from(bytes)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

describe("Zero-PII Rah-Veer Ed25519 & RFC 8037 EdDSA settlement JWT", () => {
  it("locks sk_B as non-exportable in Web Crypto RAM and verifies RFC 8037 EdDSA settlement_jwt", async () => {
    const bystander = await generateEphemeralEd25519();
    expect(bystander.privateKeyExtractable).toBe(false);
    expect(bystander.publicKeyHex).toHaveLength(64);
    expect(bystander.publicKeyHashHex).toHaveLength(64);

    // Simulate node key signing an RFC 8037 EdDSA PFMS settlement JWT
    const node = await generateEphemeralEd25519();
    const headerSeg = base64UrlEncodeUtf8(
      JSON.stringify({ alg: "EdDSA", typ: "JWT", kid: node.publicKeyHex.slice(0, 16) }),
    );
    const payloadSeg = base64UrlEncodeUtf8(
      JSON.stringify({
        iss: "chakadola-node",
        aud: "pfms-dbt-rah-veer",
        sub: bystander.publicKeyHashHex,
        poa_token_id: "00000000-0000-4000-8000-000000000108",
        incident_id: "00000000-0000-4000-8000-000000000999",
        reward_amount_inr: 25000,
        scheme: "MoRTH Rah-Veer (Good Samaritan)",
        iat: 1766220000,
        exp: 1766220900,
        jti: "00000000-0000-4000-8000-000000000777",
      }),
    );
    const signingInput = `${headerSeg}.${payloadSeg}`;
    const sigHex = await node.signUtf8(signingInput);
    const jwt = `${signingInput}.${base64UrlEncodeBytes(hexToBytes(sigHex))}`;

    const decoded = decodeEdDsaSettlementJwt(jwt);
    expect(decoded).not.toBeNull();
    expect(decoded?.header.alg).toBe("EdDSA");
    expect(decoded?.claims.sub).toBe(bystander.publicKeyHashHex);
    expect(decoded?.claims.reward_amount_inr).toBe(25000);

    const status = await verifyEd25519Hex(
      node.publicKeyHex,
      decoded!.signingInput,
      decoded!.signatureHex,
    );
    expect(status).toBe("verified");

    // 1-nibble tamper must fail Ed25519 verification
    const tamperedStatus = await verifyEd25519Hex(
      node.publicKeyHex,
      decoded!.signingInput,
      flipFirstHexNibble(decoded!.signatureHex),
    );
    expect(tamperedStatus).toBe("failed");
  });
});
