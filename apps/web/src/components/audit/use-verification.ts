"use client";
import { useCallback, useEffect, useState } from "react";
import type { MerkleProofResponse } from "@chakadola/shared-schemas";
import { auditTree, hexToBytes, verifyInclusion, type TreeVerdict } from "@/lib/merkle";
import {
  flipFirstHexNibble,
  merkleNodeSigMessage,
  verifyEd25519Hex,
  type Ed25519Status,
} from "./ed25519";

export interface Verification {
  status: "idle" | "running" | "done" | "error";
  tree: TreeVerdict | null;
  /** Verdicts for any server-supplied per-leaf audit paths (leaf_index -> ok). */
  serverPaths: Record<number, boolean>;
  /** Per-leaf Web Crypto Ed25519 node signature verdicts (leaf_index -> status). */
  ed25519Leaves: Record<number, Ed25519Status>;
  allEd25519Ok: boolean | null;
  verifyMs: number | null;
  tamperedLeafIndex: number | null;
  error: string | null;
  rerun: () => void;
}

type LeafX = {
  leaf_index: number;
  incident_id?: string;
  payload_sha256: string;
  new_root_hash?: string;
  ed25519_node_sig?: string;
  leaf_hash?: string;
  audit_path?: unknown;
  inclusion_proof?: unknown;
};

function extractAuditPath(raw: unknown): string[] | null {
  if (Array.isArray(raw)) {
    return raw.filter((x): x is string => typeof x === "string");
  }
  if (raw && typeof raw === "object" && Array.isArray((raw as { audit_path?: unknown }).audit_path)) {
    return ((raw as { audit_path: unknown[] }).audit_path).filter((x): x is string => typeof x === "string");
  }
  return null;
}

/**
 * Runs independent client-side RFC 6962 SHA-256 Merkle tree + RFC 8032 Ed25519 verification
 * in the browser (Web Crypto) whenever `proof` or `tamperLeafIndex` changes.
 */
export function useVerification(
  proof: MerkleProofResponse | null,
  tamperLeafIndex: number | null = null,
): Verification {
  const [nonce, setNonce] = useState(0);
  const [state, setState] = useState<Omit<Verification, "rerun">>({
    status: "idle",
    tree: null,
    serverPaths: {},
    ed25519Leaves: {},
    allEd25519Ok: null,
    verifyMs: null,
    tamperedLeafIndex: null,
    error: null,
  });

  const rerun = useCallback(() => setNonce((n) => n + 1), []);

  useEffect(() => {
    if (!proof) return;
    let cancelled = false;
    setState((prev) => ({
      ...prev,
      status: "running",
      error: null,
    }));

    void (async () => {
      const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
      try {
        const workingLeaves = (proof.leaves as LeafX[]).map((l) =>
          tamperLeafIndex !== null && l.leaf_index === tamperLeafIndex
            ? { ...l, payload_sha256: flipFirstHexNibble(l.payload_sha256) }
            : l,
        );

        const tree = await auditTree(workingLeaves, proof.current_root_hash);
        const serverPaths: Record<number, boolean> = {};
        const ed25519Leaves: Record<number, Ed25519Status> = {};
        const size = proof.tree_size || workingLeaves.length;

        for (const leaf of workingLeaves) {
          const path = extractAuditPath(leaf.audit_path ?? leaf.inclusion_proof);
          const mine = tree.leaves.find((l) => l.leaf_index === leaf.leaf_index);
          if (path && mine) {
            const leafHashHex =
              tamperLeafIndex === leaf.leaf_index ? mine.leaf_hash : (leaf.leaf_hash ?? mine.leaf_hash);
            serverPaths[leaf.leaf_index] = await verifyInclusion(
              leaf.leaf_index,
              size,
              hexToBytes(leafHashHex),
              path.map(hexToBytes),
              hexToBytes(proof.current_root_hash),
            );
          }

          if (proof.node_ed25519_pubkey && leaf.ed25519_node_sig && leaf.new_root_hash) {
            const msg = merkleNodeSigMessage(
              leaf.incident_id ?? proof.incident_id,
              leaf.leaf_index,
              leaf.payload_sha256,
              leaf.new_root_hash,
            );
            ed25519Leaves[leaf.leaf_index] = await verifyEd25519Hex(
              proof.node_ed25519_pubkey,
              msg,
              leaf.ed25519_node_sig,
            );
          }
        }

        const sigValues = Object.values(ed25519Leaves);
        const allEd25519Ok =
          sigValues.length === 0 || sigValues.every((s) => s === "unsupported")
            ? null
            : sigValues.every((s) => s === "verified");

        const elapsed = (typeof performance !== "undefined" ? performance.now() : Date.now()) - t0;
        if (!cancelled) {
          setState({
            status: "done",
            tree,
            serverPaths,
            ed25519Leaves,
            allEd25519Ok,
            verifyMs: Math.max(0.05, elapsed),
            tamperedLeafIndex: tamperLeafIndex,
            error: null,
          });
        }
      } catch (err) {
        if (!cancelled) {
          setState({
            status: "error",
            tree: null,
            serverPaths: {},
            ed25519Leaves: {},
            allEd25519Ok: null,
            verifyMs: null,
            tamperedLeafIndex: tamperLeafIndex,
            error: err instanceof Error ? err.message : "Browser verification failed",
          });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [proof, tamperLeafIndex, nonce]);

  return { ...state, rerun };
}
