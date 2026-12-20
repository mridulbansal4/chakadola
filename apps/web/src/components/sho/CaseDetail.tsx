"use client";
import {
  ArrowUpRight,
  CheckCircle2,
  EyeOff,
  FileDown,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import type { PMRahatPreAuthCase } from "@chakadola/shared-schemas";
import { Badge } from "@/components/ui/Badge";
import { Card, CardTitle } from "@/components/ui/Card";
import { PillLink } from "@/components/ui/Pill";
import { useApi } from "@/hooks/use-api";
import { apiUrl } from "@/lib/config";
import { rahatCountdown } from "@/lib/countdown";
import { formatInr, shortHash } from "@/lib/format";
import { ApproveForm } from "./ApproveForm";
import { CountdownRing } from "./CountdownRing";
import {
  buildEntropyChecklist,
  deriveJurisdictionDefaults,
  describeMvafBucket,
} from "./sho-helpers";

type Obj = Record<string, unknown>;
type CaseX = PMRahatPreAuthCase & {
  trigger_sources?: string[];
  merkle_root_hash?: string;
  created_at_utc?: string;
  crash_detected_at_utc?: string;
  chainage_nh?: string;
  receiving_hfr_id?: string;
  orthogonal_sources?: string[];
  quorum_met?: boolean;
  dc_escalation_due_utc?: string;
  clauses_applied?: string[];
  approved_by_sho?: string;
};

const ICON = { size: 16, strokeWidth: 1.5, "aria-hidden": true } as const;

export function CaseDetail({
  c,
  now,
  onApproved,
}: {
  c: CaseX;
  now: number;
  onApproved: (n: PMRahatPreAuthCase) => void;
}) {
  const inc = useApi<Obj>(`/api/v1/incidents/${encodeURIComponent(c.incident_id)}`);
  const incData = inc.data;
  const triggers =
    c.trigger_sources ??
    (Array.isArray(incData?.trigger_sources) ? (incData.trigger_sources as string[]) : null);
  const root =
    c.merkle_root_hash ??
    (typeof incData?.merkle_root_hash === "string" ? incData.merkle_root_hash : null);

  const verified = Boolean(c.police_verified_at) || c.case_status === "POLICE_VERIFIED_ACTIVE";
  const dcEscalated = c.case_status === "DC_ESCALATED_T18H";
  const cd = rahatCountdown(
    c.deadline_24h_48h_utc,
    now || Date.now(),
    c.crash_detected_at_utc ?? c.created_at_utc,
  );

  const mvaf = describeMvafBucket(c.mvaf_account_bucket, c.vahan_insurer_code);
  const psMeta = deriveJurisdictionDefaults(c);
  const entropy = buildEntropyChecklist(triggers, incData, c as unknown as Obj);

  const rawStatus = (c.case_status ?? "PROVISIONAL_STABILIZATION").replace(/_/g, " ").toLowerCase();
  const statusLabel = rawStatus.charAt(0).toUpperCase() + rawStatus.slice(1);
  const statusDot = verified
    ? "bg-sealed"
    : dcEscalated || cd.tone === "critical" || cd.tone === "expired"
      ? "bg-p1"
      : cd.tone === "warn"
        ? "bg-p2"
        : "bg-ink-icon";
  const statusTextCls = verified
    ? "text-sealed font-medium"
    : dcEscalated || cd.tone === "critical" || cd.tone === "expired"
      ? "text-p1 font-medium"
      : cd.tone === "warn"
        ? "text-p2 font-medium"
        : "text-ink-2";

  return (
    <Card aria-labelledby="case-title" className="p-6">
      <CardTitle
        id="case-title"
        subtitle="Gazette S.O. 2489(E) · Clauses 6.3, 6.8 & 7.9"
        aside={
          <span className={`inline-flex items-center gap-1.5 text-xs ${statusTextCls}`}>
            <span aria-hidden="true" className={`size-1.5 shrink-0 rounded-pill ${statusDot}`} />
            {statusLabel}
          </span>
        }
      >
        Case <span className="font-mono tabular">{shortHash(c.case_id, 8, 4)}</span>
      </CardTitle>

      {/* Top Band: Precision CountdownRing + Architectural 3-Column Hairline Stat Ledger */}
      <div className="flex flex-col gap-6 border-t border-border-subtle pt-5 sm:flex-row sm:items-center">
        <div className="shrink-0 self-center sm:pr-2">
          <CountdownRing c={cd} verified={verified} dcEscalated={dcEscalated} />
        </div>

        <dl className="grid min-w-0 flex-1 grid-cols-1 divide-y divide-border-subtle sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="min-w-0 py-3 first:pt-0 sm:px-5 sm:py-1 sm:first:pl-0">
            <dt className="text-xs text-ink-2">Cashless cover</dt>
            <dd className="mt-1 font-mono tabular text-xl font-semibold text-ink">
              {formatInr(c.cap_inr)}
            </dd>
            <dd className="mt-0.5 text-xs text-ink-2">7-day NHA TMS 2.0 cap</dd>
          </div>

          <div className="min-w-0 py-3 sm:px-5 sm:py-1">
            <dt className="text-xs text-ink-2">VAHAN / MVAF bucket</dt>
            <dd className="mt-1.5">
              {mvaf.tone === "urgent" ? (
                <Badge tone="urgent" className="max-w-full truncate">
                  {mvaf.label}
                </Badge>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink">
                  <span
                    aria-hidden="true"
                    className={`size-1.5 shrink-0 rounded-pill ${mvaf.tone === "sealed" ? "bg-sealed" : "bg-ink-icon"}`}
                  />
                  <span className="truncate">{mvaf.label}</span>
                </span>
              )}
            </dd>
            <dd className="mt-0.5 text-xs text-ink-2">{mvaf.detail}</dd>
          </div>

          <div className="min-w-0 py-3 last:pb-0 sm:px-5 sm:py-1 sm:last:pr-0">
            <dt className="text-xs text-ink-2">Jurisdiction & TMS</dt>
            <dd className="mt-1 truncate text-sm font-semibold text-ink">{psMeta.stationLabel}</dd>
            <dd className="mt-0.5 truncate font-mono tabular text-xs text-ink-2">
              {c.tms_patient_reg_id}
            </dd>
          </div>
        </dl>
      </div>

      {/* Hairline-Divided 2x2 Physical Entropy Proof Grid (Zero Nested Rounded Boxes) */}
      <div className="mt-6 border-t border-border-subtle pt-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-medium text-ink">
            Physical entropy proofs (R-05 anti-fraud)
          </h3>
          <span className={`font-mono tabular text-xs font-medium ${entropy.quorumMet ? "text-p3" : "text-p2"}`}>
            {entropy.quorumMet
              ? `Quorum met · ${entropy.orthogonalCount} orthogonal sources`
              : `Held · ${entropy.orthogonalCount} of 2 sources`}
          </span>
        </div>

        <ul
          className="grid divide-y divide-border-subtle border-y border-border-subtle sm:grid-cols-2 sm:divide-y-0 sm:[&>*:nth-child(-n+2)]:border-b sm:[&>*:nth-child(-n+2)]:border-border-subtle sm:[&>*:nth-child(odd)]:border-r sm:[&>*:nth-child(odd)]:border-border-subtle"
          aria-label="Physical crash sensor proofs"
        >
          {entropy.channels.map((ch) => (
            <li
              key={ch.id}
              className="flex items-start gap-3 px-1 py-3.5 text-xs transition-colors duration-150 hover:bg-surface-subtle sm:px-4"
            >
              {ch.present ? (
                <CheckCircle2 {...ICON} className="mt-0.5 shrink-0 text-p3" />
              ) : (
                <XCircle {...ICON} className="mt-0.5 shrink-0 text-ink-icon" />
              )}
              <div className="min-w-0">
                <p className="font-medium text-ink">{ch.title}</p>
                <p className="mt-0.5 text-ink-2">{ch.summary}</p>
              </div>
            </li>
          ))}
        </ul>

        {/* Calm 1-Line Redacted DPDP Sec 7(f) + Merkle Root Strip */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-2">
          <span className="inline-flex items-center gap-2">
            <EyeOff {...ICON} className="shrink-0 text-ink-icon" />
            DPDP Sec 7(f) in-RAM face/plate blur · 0 bystander PII in eDAR
          </span>
          <Link
            href={`/audit?incident=${encodeURIComponent(c.incident_id)}`}
            className="inline-flex items-center gap-1 font-mono tabular text-link transition-colors duration-150 hover:text-ink-black hover:underline"
          >
            Root {shortHash(root, 10, 6)}
            <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Verified Confirmation Row OR Single-Row ApproveForm */}
      <div className="mt-5 border-t border-border-subtle pt-5">
        {verified ? (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-4 text-sm"
          >
            <div className="flex items-center gap-2.5">
              <ShieldCheck size={18} strokeWidth={1.5} aria-hidden="true" className="shrink-0 text-sealed" />
              <div>
                <p className="font-semibold text-sealed">
                  eDAR verified · ₹1,50,000 NHA TMS 2.0 cashless cover active
                </p>
                <p className="text-xs text-ink-2">
                  Victim ID <span className="font-mono font-medium text-ink">{c.edar_victim_id ?? "recorded"}</span>
                  {c.approved_by_sho ? ` · ${c.approved_by_sho}` : ""}
                </p>
              </div>
            </div>
            <PillLink
              href={apiUrl(`/api/v1/incidents/${encodeURIComponent(c.incident_id)}/bsa63.pdf`)}
              external
              tone="chip"
              size="sm"
              icon={<FileDown {...ICON} />}
            >
              BSA Sec 63 PDF
            </PillLink>
          </div>
        ) : (
          <ApproveForm c={c} quorumMet={entropy.quorumMet} onApproved={onApproved} />
        )}
      </div>
    </Card>
  );
}
