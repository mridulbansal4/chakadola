import { describe, expect, it } from "vitest";
import { auditPath, auditTree, bytesToHex, hexToBytes, leafHash, nodeHash, rootFromLeafHashes, verifyInclusion } from "./merkle";

async function sha256Hex(s: string): Promise<string> {
  return bytesToHex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))));
}

describe("RFC 6962 merkle", () => {
  it("empty tree root is SHA-256 of empty string", async () => {
    expect(bytesToHex(await rootFromLeafHashes([]))).toBe(
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    );
  });

  it("leaf hash of empty data matches RFC 6962 test vector", async () => {
    expect(bytesToHex(await leafHash(new Uint8Array()))).toBe(
      "6e340b9cffb37a989ca544e6bb780a2c78901d3fb33738768511a30617afa01d",
    );
  });

  it("verifies every inclusion path for trees of size 1..9 and rejects tampering", async () => {
    for (let n = 1; n <= 9; n++) {
      const leaves = await Promise.all(Array.from({ length: n }, (_, i) => sha256Hex(`leaf-${i}`)));
      const hashes = await Promise.all(leaves.map((l) => leafHash(hexToBytes(l))));
      const root = await rootFromLeafHashes(hashes);
      for (let m = 0; m < n; m++) {
        const path = await auditPath(m, hashes);
        expect(await verifyInclusion(m, n, hashes[m]!, path, root)).toBe(true);
        if (n > 1) expect(await verifyInclusion(m, n, hashes[(m + 1) % n]!, path, root)).toBe(false);
      }
    }
  });

  it("three-leaf root is H(1|H(1|a|b)|c)", async () => {
    const [a, b, c] = await Promise.all(["a", "b", "c"].map((s) => leafHash(new TextEncoder().encode(s))));
    const expected = await nodeHash(await nodeHash(a!, b!), c!);
    expect(bytesToHex(await rootFromLeafHashes([a!, b!, c!]))).toBe(bytesToHex(expected));
  });

  it("auditTree flags a forged root as FAILED and matches prefix roots", async () => {
    const payloads = await Promise.all(["x", "y", "z"].map(sha256Hex));
    const hashes = await Promise.all(payloads.map((p) => leafHash(hexToBytes(p))));
    const prefix = await Promise.all([1, 2, 3].map((k) => rootFromLeafHashes(hashes.slice(0, k))));
    const leaves = payloads.map((p, i) => ({ leaf_index: i, payload_sha256: p, new_root_hash: bytesToHex(prefix[i]!) }));
    const good = await auditTree(leaves, bytesToHex(prefix[2]!));
    expect(good.root_matches).toBe(true);
    expect(good.leaves.every((l) => l.verified && l.prefix_root_matches)).toBe(true);
    const bad = await auditTree(leaves, "00".repeat(32));
    expect(bad.root_matches).toBe(false);
    expect(bad.leaves.some((l) => l.verified)).toBe(false);
  });
});
