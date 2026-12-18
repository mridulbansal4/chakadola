"use client";
import { FileDown } from "lucide-react";
import type { CrashIncident, PMRahatPreAuthCase } from "@chakadola/shared-schemas";
import { Badge } from "@/components/ui/Badge";
import { Card, CardTitle, Divider } from "@/components/ui/Card";
import { PillLink } from "@/components/ui/Pill";
import { useApi } from "@/hooks/use-api";
import { rahatCountdown } from "@/lib/countdown";
import { apiUrl } from "@/lib/config";
import { formatInr, shortHash } from "@/lib/format";
import { ApproveForm } from "./ApproveForm";
import { CountdownRing } from "./CountdownRing";

type CaseX = PMRahatPreAuthCase & { trigger_sources?: string[]; merkle_root_hash?: string; created_at_utc?: string };

const MVAF: Record<string, string> = { INSURED: "Insured (VAHAN insurer)", HIT_AND_RUN: "Hit and run (MVAF)", UNINSURED: "Uninsured (MVAF)" };

export function CaseDetail({ c, now, onApproved }: { c: CaseX; now: number; onApproved: (n: PMRahatPreAuthCase) => void }) {
  const inc = useApi<CrashIncident>(`/api/v1/incidents/${encodeURIComponent(c.incident_id)}`);
  const triggers = c.trigger_sources ?? inc.data?.trigger_sources ?? null;
  const root = c.merkle_root_hash ?? inc.data?.merkle_root_hash ?? null;
  const verified = !!c.police_verified_at || c.case_status === "POLICE_VERIFIED_ACTIVE";
  const cd = rahatCountdown(c.deadline_24h_48h_utc, now || Date.now(), c.created_at_utc);
  return (
    <Card aria-labelledby="case-title">
      <CardTitle id="case-title" aside={<Badge tone={verified ? "sealed" : cd.tone === "ok" ? "neutral" : "urgent"}>{(c.case_status ?? "PROVISIONAL").replace(/_/g, " ").toLowerCase()}</Badge>}>
        Case <span className="font-mono text-sm">{shortHash(c.case_id, 8, 4)}</span>
      </CardTitle>
      <div className="flex flex-wrap items-center gap-6">
        <CountdownRing c={cd} verified={verified} />
        <dl className="grid flex-1 grid-cols-2 gap-3 text-sm">
          <div><dt className="text-xs text-ink-muted">Cashless cap</dt><dd className="font-mono tabular">{formatInr(c.cap_inr)}</dd></div>
          <div><dt className="text-xs text-ink-muted">MVAF bucket</dt><dd>{MVAF[c.mvaf_account_bucket] ?? c.mvaf_account_bucket}</dd></div>
          <div><dt className="text-xs text-ink-muted">TMS registration</dt><dd className="font-mono text-xs">{c.tms_patient_reg_id}</dd></div>
          <div><dt className="text-xs text-ink-muted">Police station</dt><dd className="font-mono text-xs">{c.jurisdiction_ps_code}</dd></div>
        </dl>
      </div>
      <Divider />
      <h3 className="text-sm font-semibold">Proof</h3>
      <dl className="mt-2 space-y-2 text-sm">
        <div>
          <dt className="text-xs text-ink-muted">Trigger sources</dt>
          <dd>
            {triggers?.length ? (
              <ul className="flex flex-wrap gap-1.5">{triggers.map((t) => <li key={t}><Badge tone="info">{t}</Badge></li>)}</ul>
            ) : inc.status === "loading" ? "Loading…" : "Not reported"}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-ink-muted">Merkle root (RFC 6962)</dt>
          <dd className="break-all font-mono text-xs tabular text-sealed">{root ?? "Not reported"}</dd>
        </div>
      </dl>
      <div className="mt-3 flex flex-wrap gap-2">
        <PillLink href={apiUrl(`/api/v1/incidents/${encodeURIComponent(c.incident_id)}/bsa63.pdf`)} external icon={<FileDown size={16} strokeWidth={1.75} aria-hidden />}>
          Download BSA Sec 63 PDF
        </PillLink>
        <PillLink href={`/audit?incident=${encodeURIComponent(c.incident_id)}`}>Verify audit chain</PillLink>
      </div>
      <Divider />
      {verified ? (
        <p className="text-sm text-sealed">Police verified{c.police_verified_at ? ` at ${c.police_verified_at}` : ""} · eDAR {c.edar_victim_id ?? ""}</p>
      ) : (
        <ApproveForm c={c} onApproved={onApproved} />
      )}
    </Card>
  );
}
