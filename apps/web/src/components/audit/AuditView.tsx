"use client";
import { Search } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { CrashIncident, MerkleProofResponse } from "@chakadola/shared-schemas";
import { PageHeading } from "@/components/ui/Card";
import { Pill } from "@/components/ui/Pill";
import { EmptyState, LoadingState, OfflineState } from "@/components/ui/States";
import { useApi } from "@/hooks/use-api";
import { asArray } from "@/lib/api";
import { ProofViewer } from "./ProofViewer";
import { RahVeerPanel } from "./RahVeerPanel";

export function AuditView() {
  const params = useSearchParams();
  const router = useRouter();
  const incidentId = params.get("incident");
  const [draft, setDraft] = useState(incidentId ?? "");
  const incidents = useApi<unknown>("/api/v1/incidents");
  const proof = useApi<MerkleProofResponse>(incidentId ? `/api/v1/incidents/${encodeURIComponent(incidentId)}/merkle-proof` : null);
  const list = asArray<CrashIncident>(incidents.data, "incidents").filter((i) => i?.incident_id);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (draft.trim()) router.replace(`/audit?incident=${encodeURIComponent(draft.trim())}`);
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeading title="Audit explorer" lede="RFC 6962 Merkle evidence chain per incident, re-verified in your browser with Web Crypto SHA-256 — the server's claim is not trusted." />
      <form onSubmit={submit} className="flex flex-wrap items-end gap-2" aria-label="Choose incident">
        <label className="text-sm text-ink-2">
          Incident ID
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            list="incident-ids"
            placeholder="uuid"
            className="mt-1 block h-11 w-[min(420px,80vw)] rounded-pill border border-hairline bg-surface px-4 font-mono text-sm"
          />
        </label>
        <datalist id="incident-ids">
          {list.map((i) => <option key={i.incident_id} value={i.incident_id}>{i.chainage_nh}</option>)}
        </datalist>
        <Pill type="submit" tone="primary" icon={<Search size={16} strokeWidth={1.75} aria-hidden />}>Load proof</Pill>
      </form>
      {incidents.status === "error" && !incidentId ? <OfflineState what="Incident index" detail={incidents.error} /> : null}
      {!incidentId ? (
        <EmptyState title="No incident selected">Enter an incident ID or pick one from the suggestions ({list.length} known).</EmptyState>
      ) : proof.status === "loading" && !proof.data ? (
        <LoadingState label="Fetching merkle proof" />
      ) : proof.status === "error" ? (
        <OfflineState what="Merkle proof" detail={proof.error} />
      ) : proof.data && Array.isArray(proof.data.leaves) ? (
        <ProofViewer proof={proof.data} />
      ) : (
        <EmptyState title="Proof response had no leaves" />
      )}
      <RahVeerPanel incidentId={incidentId} />
    </div>
  );
}
