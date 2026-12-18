"use client";
import { useEffect, useState } from "react";
import type { MerkleProofResponse } from "@chakadola/shared-schemas";
import { auditTree, hexToBytes, verifyInclusion, type TreeVerdict } from "@/lib/merkle";

export interface Verification {
  status: "idle" | "running" | "done" | "error";
  tree: TreeVerdict | null;
  /** Verdicts for any server-supplied per-leaf audit paths (leaf_index → ok). */
  serverPaths: Record<number, boolean>;
  error: string | null;
}

type LeafX = { leaf_index: number; leaf_hash?: string; audit_path?: unknown; inclusion_proof?: unknown };

/** Runs RFC 6962 verification in the browser (Web Crypto) whenever the proof payload changes. */
export function useVerification(proof: MerkleProofResponse | null): Verification {
  const [v, setV] = useState<Verification>({ status: "idle", tree: null, serverPaths: {}, error: null });
  useEffect(() => {
    if (!proof) return;
    let cancelled = false;
    setV({ status: "running", tree: null, serverPaths: {}, error: null });
    void (async () => {
      try {
        const tree = await auditTree(proof.leaves, proof.current_root_hash);
        const serverPaths: Record<number, boolean> = {};
        const size = proof.tree_size || proof.leaves.length;
        for (const leaf of proof.leaves as LeafX[]) {
          const raw = leaf.audit_path ?? leaf.inclusion_proof;
          const path = Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : null;
          const mine = tree.leaves.find((l) => l.leaf_index === leaf.leaf_index);
          if (!path || !mine) continue;
          serverPaths[leaf.leaf_index] = await verifyInclusion(
            leaf.leaf_index, size, hexToBytes(leaf.leaf_hash ?? mine.leaf_hash), path.map(hexToBytes), hexToBytes(proof.current_root_hash),
          );
        }
        if (!cancelled) setV({ status: "done", tree, serverPaths, error: null });
      } catch (err) {
        if (!cancelled) setV({ status: "error", tree: null, serverPaths: {}, error: err instanceof Error ? err.message : "Verification failed" });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [proof]);
  return v;
}
