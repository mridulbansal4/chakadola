"use client";
import { Layers, Search, Shield } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { CrashIncident, MerkleProofResponse } from "@chakadola/shared-schemas";
import { Card, PageHeading } from "@/components/ui/Card";
import { Pill, PillLink } from "@/components/ui/Pill";
import { EmptyState, LoadingState, OfflineState } from "@/components/ui/States";
import { useApi } from "@/hooks/use-api";
import { apiPost, asArray, describeError } from "@/lib/api";
import { shortHash } from "@/lib/format";
import { MerkleStageStrip, ProofViewer } from "./ProofViewer";
import { RahVeerLiveSimulator } from "./RahVeerLiveSimulator";
import { RahVeerPanel } from "./RahVeerPanel";

const ICON = { size: 16, strokeWidth: 1.5, "aria-hidden": true } as const;

const SKY_SEARCH_BTN =
  "press inline-grid min-h-[44px] sm:min-h-0 sm:h-10 shrink-0 cursor-pointer place-items-center rounded-pill border border-transparent bg-sky px-5 text-sm font-semibold " +
  "leading-none whitespace-nowrap text-on-sky hover:brightness-[0.97] " +
  "disabled:cursor-default disabled:opacity-50";

export function AuditView() {
  const params = useSearchParams();
  const router = useRouter();
  const queryIncidentId = params.get("incident");
  const incidents = useApi<unknown>("/api/v1/incidents", 20000);
  const list = asArray<CrashIncident>(incidents.data, "incidents").filter((i) => Boolean(i?.incident_id));

  const [mintedIncidentId, setMintedIncidentId] = useState<string | null>(null);
  const effectiveIncidentId = queryIncidentId ?? mintedIncidentId ?? list[0]?.incident_id ?? null;
  const [draft, setDraft] = useState(queryIncidentId ?? "");
  const [selectedLeaf, setSelectedLeaf] = useState<number | null>(null);
  const [genBusy, setGenBusy] = useState(false);
  const [genErr, setGenErr] = useState<string | null>(null);
  const genBusyRef = useRef(false);

  useEffect(() => {
    if (queryIncidentId) {
      setDraft(queryIncidentId);
    } else if (!draft && list[0]?.incident_id) {
      setDraft(list[0].incident_id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryIncidentId, list[0]?.incident_id]);

  useEffect(() => {
    setSelectedLeaf(null);
  }, [effectiveIncidentId]);

  const proof = useApi<MerkleProofResponse>(
    effectiveIncidentId ? `/api/v1/incidents/${encodeURIComponent(effectiveIncidentId)}/merkle-proof` : null,
  );
  const incidentDetail = useApi<Record<string, unknown>>(
    effectiveIncidentId ? `/api/v1/incidents/${encodeURIComponent(effectiveIncidentId)}` : null,
  );
  const dpdpFeed = useApi<{
    records?: Array<Record<string, unknown>>;
    entries?: Array<Record<string, unknown>>;
    legal_basis?: string;
  }>(effectiveIncidentId ? null : "/api/v1/vision/dpdp-log");

  const rawDpdp = (() => {
    const incDpdp = incidentDetail.data?.dpdp_log;
    if (incDpdp && typeof incDpdp === "object") return incDpdp as Record<string, unknown>;
    const rec = dpdpFeed.data?.records?.[0] ?? dpdpFeed.data?.entries?.[0];
    return rec && typeof rec === "object" ? rec : null;
  })();
  const dpdpBasis =
    typeof rawDpdp?.legal_basis_code === "string"
      ? rawDpdp.legal_basis_code
      : typeof rawDpdp?.legal_basis === "string"
        ? rawDpdp.legal_basis
        : "DPDP_SEC_7F_MEDICAL_EMERGENCY";
  const dpdpInvokedAt =
    typeof rawDpdp?.invoked_at === "string"
      ? rawDpdp.invoked_at
      : typeof rawDpdp?.invoked_at_utc === "string"
        ? rawDpdp.invoked_at_utc
        : typeof proof.data?.leaves?.[0]?.created_at_utc === "string"
          ? proof.data.leaves[0].created_at_utc
          : "NIC samay1.nic.in";
  const dpdpPurgeAt =
    typeof rawDpdp?.auto_purge_scheduled_at === "string"
      ? rawDpdp.auto_purge_scheduled_at.slice(0, 10)
      : typeof rawDpdp?.auto_purge_at_utc === "string"
        ? rawDpdp.auto_purge_at_utc.slice(0, 10)
        : "T0 + 30d";
  const dpdpLogId = typeof rawDpdp?.log_id === "string" ? shortHash(rawDpdp.log_id, 8, 4) : null;

  const selectIncident = (id: string) => {
    setMintedIncidentId(id);
    setDraft(id);
    router.replace(`/audit?incident=${encodeURIComponent(id)}`);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (trimmed) selectIncident(trimmed);
  };

  const generateLiveChain = async () => {
    if (genBusyRef.current) return;
    genBusyRef.current = true;
    setGenBusy(true);
    setGenErr(null);
    try {
      const raw = await apiPost<Record<string, unknown>>(
        "/api/v1/simulator/replay",
        {
          scenario_id: "AUDIT_LIVE_MERKLE_T0_T4",
          cadp_clip_id: "B",
          clip_id: "B",
          monte_carlo_iterations: 200,
          language_code: "or",
        },
        false,
        25_000,
      );
      const iid = typeof raw?.incident_id === "string" ? raw.incident_id : null;
      if (!iid) {
        throw new Error("Replay did not return an incident UUID");
      }

      const dec =
        raw.routing_decision && typeof raw.routing_decision === "object"
          ? (raw.routing_decision as Record<string, unknown>)
          : null;
      const hfr = typeof dec?.selected_optimal_hfr === "string" ? dec.selected_optimal_hfr : null;
      const decisionId = typeof dec?.decision_id === "string" ? dec.decision_id : null;
      const amb = typeof dec?.ambulance_unit_id === "string" ? dec.ambulance_unit_id : "OD-108-ALS-001";

      if (hfr && decisionId) {
        try {
          await apiPost(
            `/api/v1/hospitals/${encodeURIComponent(hfr)}/pre-alert`,
            {
              incident_id: iid,
              decision_id: decisionId,
              ambulance_unit_id: amb,
              role: "DEFINITIVE_TRAUMA_CENTRE",
              reserve_o_neg_units: 0,
              reserve_ventilator: false,
            },
            true,
          );
        } catch {
          // Best-effort T3 soft-lock leaf enrichment; T0/T1/T2/T4 are already sealed by replay
        }
      }

      await incidents.reload();
      selectIncident(iid);
    } catch (err) {
      setGenErr(describeError(err));
    } finally {
      genBusyRef.current = false;
      setGenBusy(false);
    }
  };

  const activeLeafForStrip =
    selectedLeaf ??
    (proof.data?.leaves.length
      ? Math.max(...proof.data.leaves.map((l) => l.leaf_index))
      : null);

  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        title="Audit explorer"
        lede="Client-side Web Crypto RFC 6962 SHA-256 Merkle chain, Ed25519 signature verifier, BSA Sec 63 certificate, and zero-PII Rah-Veer inspector"
      >
        <Pill
          tone="sky"
          size="sm"
          icon={<Layers {...ICON} />}
          busy={genBusy}
          busyLabel="Sealing T0–T4…"
          onClick={() => void generateLiveChain()}
        >
          Generate live T0–T4 Merkle chain
        </Pill>
      </PageHeading>

      {genErr ? (
        <p role="alert" className="rounded-2xl bg-tint-p1 px-4 py-3 text-xs font-medium text-p1">
          {genErr}
        </p>
      ) : null}

      {/* Sleek Single-Row Incident Lookup Bar + Compact Recent Incident Chips */}
      <Card className="px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <form onSubmit={submit} className="flex min-w-[260px] flex-1 items-center gap-2.5" aria-label="Inspect incident audit chain">
            <label htmlFor="audit-incident-id" className="sr-only">
              Incident UUID
            </label>
            <input
              id="audit-incident-id"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              list="incident-ids"
              placeholder="Paste or select incident UUID"
              className="min-h-[44px] min-w-0 flex-1 rounded-pill border border-hairline bg-surface-subtle px-4 font-mono text-[16px] text-ink placeholder:text-ink-muted sm:h-10 sm:min-h-0 sm:text-xs"
            />
            <datalist id="incident-ids">
              {list.map((i) => (
                <option key={i.incident_id} value={i.incident_id}>
                  {i.chainage_nh}
                </option>
              ))}
            </datalist>
            <button type="submit" disabled={!draft.trim()} className={SKY_SEARCH_BTN}>
              <span className="col-start-1 row-start-1 inline-flex items-center gap-1.5">
                <Search {...ICON} />
                <span>Load proof</span>
              </span>
            </button>
          </form>

          {list.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Recent corridor incidents">
              {list.slice(0, 4).map((inc) => {
                const active = effectiveIncidentId === inc.incident_id;
                return (
                  <button
                    key={inc.incident_id}
                    type="button"
                    aria-current={active ? "true" : undefined}
                    onClick={() => selectIncident(inc.incident_id)}
                    className={`press min-h-[44px] cursor-pointer whitespace-nowrap rounded-pill px-3.5 font-mono tabular text-xs font-medium sm:h-9 sm:min-h-0 ${
                      active ? "bg-sky text-on-sky" : "bg-chip text-ink hover:bg-surface-subtle"
                    }`}
                  >
                    {shortHash(inc.incident_id, 6, 4)}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
      </Card>

      {/* E-13 DPDP Act 2023 Sec 7(f) Emergency Redaction Audit Strip */}
      <Card className="px-5 py-3.5" aria-label="DPDP Act 2023 Section 7(f) emergency redaction audit log">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs">
          <span className="inline-flex flex-wrap items-center gap-2 text-ink">
            <Shield {...ICON} className="shrink-0 text-sealed" />
            <span className="font-semibold">E-13 DPDP Act 2023 Sec 7(f):</span>
            <code className="font-mono text-sealed">{dpdpBasis}</code>
            {dpdpLogId ? <span className="font-mono tabular text-ink-muted">· log {dpdpLogId}</span> : null}
          </span>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-ink-2">
            <span>
              Invoked <span className="font-mono tabular text-ink">{dpdpInvokedAt}</span>
            </span>
            <span>
              Auto-purge <span className="font-mono tabular font-medium text-ink">{dpdpPurgeAt}</span>
            </span>
            <span className="font-mono tabular font-semibold text-sealed">0 B bystander PII</span>
          </div>
        </div>
      </Card>

      {/* 6-Step T0..T4 Unified Architectural Lifecycle Strip */}
      {effectiveIncidentId ? (
        <MerkleStageStrip
          proof={proof.data ?? null}
          selectedLeafIndex={activeLeafForStrip}
          onSelectLeaf={(idx) => setSelectedLeaf(idx)}
        />
      ) : null}

      {/* Balanced 12-Col Forensic Grid: 7 Cols Merkle Verifier + 5 Cols Zero-PII Rah-Veer */}
      <div className="grid items-start gap-6 xl:grid-cols-12">
        <div className="min-w-0 xl:col-span-7">
          {incidents.status === "error" && !effectiveIncidentId ? (
            <OfflineState what="Incident ledger index" detail={incidents.error} />
          ) : !effectiveIncidentId ? (
            <Card className="p-6">
              <EmptyState title="No recorded incidents in ledger yet">
                Generate a live corridor incident in place or enter an incident UUID above to inspect its RFC 6962
                Merkle chain and BSA Section 63 certificate
              </EmptyState>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4 text-xs text-ink-2">
                <span>Seals signed T0 through T4 leaves into the Rust Ed25519 Merkle ledger on the spot</span>
                <div className="flex flex-wrap items-center gap-2">
                  <PillLink href="/simulator" tone="chip" size="sm">
                    Open simulator
                  </PillLink>
                  <Pill
                    tone="sky"
                    size="sm"
                    icon={<Layers {...ICON} />}
                    busy={genBusy}
                    busyLabel="Sealing T0–T4…"
                    onClick={() => void generateLiveChain()}
                  >
                    Generate live T0–T4 Merkle chain
                  </Pill>
                </div>
              </div>
            </Card>
          ) : proof.status === "loading" && !proof.data ? (
            <Card className="p-6">
              <LoadingState label="Fetching RFC 6962 Merkle proof from chakadola-crypto" />
            </Card>
          ) : proof.status === "error" ? (
            <div className="space-y-3">
              <OfflineState what="Merkle proof" detail={proof.error} />
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-3 text-xs text-ink-2">
                <span>Mint a fresh live corridor incident to load a valid RFC 6962 Merkle proof immediately</span>
                <Pill
                  tone="sky"
                  size="sm"
                  icon={<Layers {...ICON} />}
                  busy={genBusy}
                  busyLabel="Sealing T0–T4…"
                  onClick={() => void generateLiveChain()}
                >
                  Generate live T0–T4 Merkle chain
                </Pill>
              </div>
            </div>
          ) : proof.data && Array.isArray(proof.data.leaves) ? (
            <ProofViewer
              proof={proof.data}
              selectedLeaf={selectedLeaf}
              onSelectLeaf={(idx) => setSelectedLeaf(idx)}
            />
          ) : (
            <Card className="p-6">
              <EmptyState title="Merkle proof response contained zero leaves" />
            </Card>
          )}
        </div>

        <div className="min-w-0 xl:col-span-5">
          <RahVeerPanel
            incidentId={effectiveIncidentId}
            nodePubkeyHex={proof.data?.node_ed25519_pubkey ?? null}
            onMinted={(mintedIid) => {
              void incidents.reload();
              if (mintedIid && !effectiveIncidentId) {
                selectIncident(mintedIid);
              } else if (effectiveIncidentId) {
                void proof.reload();
              }
            }}
          />
        </div>
      </div>

      {/* Interactive 4-Step End-to-End Rah-Veer Handshake & PFMS Settlement JWT Simulator */}
      <RahVeerLiveSimulator
        incidentId={effectiveIncidentId}
        onMinted={() => {
          void incidents.reload();
          if (effectiveIncidentId) void proof.reload();
        }}
      />
    </div>
  );
}
