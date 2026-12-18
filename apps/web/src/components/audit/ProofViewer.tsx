"use client";
import { useState } from "react";
import type { MerkleProofResponse } from "@chakadola/shared-schemas";
import { Card, CardTitle, Divider } from "@/components/ui/Card";
import { PillLink } from "@/components/ui/Pill";
import { LoadingState } from "@/components/ui/States";
import { apiUrl } from "@/lib/config";
import { shortHash } from "@/lib/format";
import { useVerification } from "./use-verification";
import { Verdict } from "./Verdict";

export function ProofViewer({ proof }: { proof: MerkleProofResponse }) {
  const v = useVerification(proof);
  const [sel, setSel] = useState<number | null>(null);
  const leaves = [...proof.leaves].sort((a, b) => a.leaf_index - b.leaf_index);
  const chosen = v.tree?.leaves.find((l) => l.leaf_index === (sel ?? leaves[leaves.length - 1]?.leaf_index));
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_420px]">
      <Card aria-labelledby="leaves-title">
        <CardTitle id="leaves-title" aside={v.tree ? <Verdict ok={v.tree.root_matches} label={v.tree.root_matches ? "Root VERIFIED" : "Root FAILED"} /> : null}>
          Merkle leaves <span className="font-mono tabular text-sm text-ink-muted">({proof.tree_size})</span>
        </CardTitle>
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div><dt className="text-xs text-ink-muted">Claimed root</dt><dd className="break-all font-mono text-xs">{proof.current_root_hash}</dd></div>
          <div><dt className="text-xs text-ink-muted">Root recomputed in browser</dt><dd className="break-all font-mono text-xs">{v.tree?.computed_root ?? "…"}</dd></div>
          {proof.node_ed25519_pubkey ? (
            <div className="sm:col-span-2"><dt className="text-xs text-ink-muted">Node Ed25519 public key</dt><dd className="break-all font-mono text-xs">{proof.node_ed25519_pubkey}</dd></div>
          ) : null}
        </dl>
        {v.status === "running" ? <LoadingState label="Verifying with Web Crypto SHA-256" /> : null}
        {v.error ? <p role="alert" className="mt-2 text-sm text-p1">{v.error}</p> : null}
        <Divider />
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Merkle leaves table (scrolls horizontally)">
          <table className="w-full min-w-[620px] text-left text-sm">
            <thead className="text-xs text-ink-muted">
              <tr className="border-b border-hairline">
                <th scope="col" className="py-2 pr-3 font-medium">#</th>
                <th scope="col" className="py-2 pr-3 font-medium">Event</th>
                <th scope="col" className="py-2 pr-3 font-medium">Payload SHA-256</th>
                <th scope="col" className="py-2 pr-3 font-medium">Inclusion</th>
                <th scope="col" className="py-2 pr-3 font-medium">Prefix root</th>
              </tr>
            </thead>
            <tbody>
              {leaves.map((l) => {
                const lv = v.tree?.leaves.find((x) => x.leaf_index === l.leaf_index);
                const server = v.serverPaths[l.leaf_index];
                return (
                  <tr key={l.leaf_index} className={`border-b border-hairline last:border-0 ${chosen?.leaf_index === l.leaf_index ? "bg-surface-subtle" : ""}`}>
                    <td className="py-2 pr-3 font-mono tabular">
                      <button type="button" className="press rounded-pill px-2 py-0.5 text-indigo underline-offset-2 hover:underline" onClick={() => setSel(l.leaf_index)} aria-label={`Show inclusion path for leaf ${l.leaf_index}`}>
                        {l.leaf_index}
                      </button>
                    </td>
                    <td className="py-2 pr-3">{l.event_type}</td>
                    <td className="py-2 pr-3 font-mono text-xs">{shortHash(l.payload_sha256, 10, 6)}</td>
                    <td className="py-2 pr-3">{lv ? <Verdict ok={lv.verified && server !== false} /> : "…"}</td>
                    <td className="py-2 pr-3 text-xs">{lv?.prefix_root_matches === null ? "not supplied" : lv?.prefix_root_matches ? "matches" : lv ? "mismatch" : "…"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="mt-3">
          <PillLink href={proof.bsa_sec63_pdf_url?.startsWith("http") ? proof.bsa_sec63_pdf_url : apiUrl(`/api/v1/incidents/${proof.incident_id}/bsa63.pdf`)} external>
            Download BSA Sec 63 certificate
          </PillLink>
        </div>
      </Card>
      <Card aria-labelledby="path-title">
        <CardTitle id="path-title">Inclusion proof</CardTitle>
        {chosen ? (
          <>
            <p className="text-sm text-ink-2">
              Leaf <span className="font-mono tabular">{chosen.leaf_index}</span> of <span className="font-mono tabular">{proof.tree_size}</span> ·{" "}
              <Verdict ok={chosen.verified} />
            </p>
            <p className="mt-2 text-xs text-ink-muted">Leaf hash H(0x00 ‖ payload_sha256)</p>
            <p className="break-all font-mono text-xs">{chosen.leaf_hash}</p>
            <ol className="mt-3 space-y-2" aria-label="Audit path, leaf to root">
              {chosen.path.map((h, i) => (
                <li key={`${i}-${h}`} className="text-xs">
                  <span className="text-ink-muted">Sibling {i + 1}</span>
                  <span className="block break-all font-mono">{h}</span>
                </li>
              ))}
              {chosen.path.length === 0 ? <li className="text-xs text-ink-muted">Single-leaf tree: leaf hash is the root.</li> : null}
            </ol>
            <p className="mt-3 text-xs text-ink-muted">Nodes combine as H(0x01 ‖ left ‖ right) per RFC 6962; recomputed root must equal the claimed root.</p>
          </>
        ) : (
          <p className="text-sm text-ink-muted">Select a leaf to inspect its path.</p>
        )}
      </Card>
    </div>
  );
}
