"use client";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  FileDown,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import type { MerkleProofResponse } from "@chakadola/shared-schemas";
import { Card, CardTitle } from "@/components/ui/Card";
import { PillLink } from "@/components/ui/Pill";
import { LoadingState } from "@/components/ui/States";
import { apiUrl } from "@/lib/config";
import { shortHash } from "@/lib/format";
import { flipFirstHexNibble, merkleNodeSigMessage } from "./ed25519";
import { useVerification } from "./use-verification";
import { Verdict } from "./Verdict";

const ICON = { size: 16, strokeWidth: 1.5, "aria-hidden": true } as const;
const DOCKER_INTERNAL_HOSTS = new Set(["orchestrator", "router", "ingestor", "vision", "0.0.0.0"]);

function resolveBrowserBsaPdfHref(incidentId: string, candidateUrl?: string | null): string {
  const canonical = apiUrl(`/api/v1/incidents/${encodeURIComponent(incidentId)}/bsa63.pdf`);
  if (!candidateUrl || !candidateUrl.startsWith("http")) {
    return canonical;
  }
  try {
    const parsed = new URL(candidateUrl);
    if (DOCKER_INTERNAL_HOSTS.has(parsed.hostname.toLowerCase())) {
      return canonical;
    }
    return candidateUrl;
  } catch {
    return canonical;
  }
}

export const CANONICAL_STAGES = [
  { code: "T0_CRASH_DETECTED", short: "T0 crash", detail: "Multi-sensor MOI" },
  { code: "T1_RAKSHAK_ARRIVED", short: "T1 Rakshak", detail: "Platinum-10 ATLS" },
  { code: "T2_108_DISPATCHED", short: "T2 108 route", detail: "TPL survival solve" },
  { code: "T2B_POA_HANDSHAKE_MINTED", short: "T2B Rah-Veer", detail: "Zero-PII Ed25519" },
  { code: "T3_ER_SOFTLOCK_ADMITTED", short: "T3 ER bay", detail: "30m O-neg lock" },
  { code: "T4_EDAR_POLICE_VERIFIED", short: "T4 eDAR seal", detail: "PM-RAHAT ₹1.5L" },
] as const;

const STAGE_HUMAN: Record<string, string> = {
  T0_CRASH_DETECTED: "T0 crash detected",
  T1_RAKSHAK_ARRIVED: "T1 Rakshak ATLS",
  T2_108_DISPATCHED: "T2 108 dispatch",
  T2B_POA_HANDSHAKE_MINTED: "T2B Rah-Veer PoA",
  T3_ER_SOFTLOCK_ADMITTED: "T3 ER soft-lock",
  T4_EDAR_POLICE_VERIFIED: "T4 SHO eDAR seal",
  HOSPITAL_DIVERSION_LOGGED: "Diversion logged",
};

const PILL_GRID_BTN =
  "press inline-grid min-h-[44px] sm:min-h-0 sm:h-9 cursor-pointer place-items-center rounded-pill border px-4 text-xs font-semibold leading-none " +
  "whitespace-nowrap disabled:cursor-default disabled:opacity-50";

export function CopyHashRow({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
  tone?: "default" | "sealed" | "critical";
}) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    if (!value || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard blocked in non-secure test contexts; ignore silently
    }
  };

  const textColor =
    tone === "sealed" ? "text-sealed" : tone === "critical" ? "text-p1" : "text-ink";

  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <div className="min-w-0 flex-1">
        <span className="block text-xs text-ink-2">{label}</span>
        <span className={`mt-0.5 block truncate font-mono tabular text-xs ${textColor}`} title={value}>
          {value}
        </span>
      </div>
      <button
        type="button"
        onClick={() => void copy()}
        aria-label={`Copy ${label.toLowerCase()}`}
        className="press inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-pill bg-chip text-ink-icon hover:bg-surface-subtle hover:text-ink sm:size-8"
      >
        {copied ? (
          <Check {...ICON} className="text-sealed" />
        ) : (
          <Copy {...ICON} />
        )}
      </button>
    </div>
  );
}

/** Unified 6-Column Architectural Hairline Lifecycle Strip (zero separate boxed mini-cards). */
export function MerkleStageStrip({
  proof,
  selectedLeafIndex,
  onSelectLeaf,
}: {
  proof: MerkleProofResponse | null;
  selectedLeafIndex: number | null;
  onSelectLeaf: (leafIndex: number) => void;
}) {
  const leafByStage = useMemo(() => {
    const map = new Map<string, MerkleProofResponse["leaves"][number]>();
    for (const l of proof?.leaves ?? []) {
      if (!map.has(l.event_type)) map.set(l.event_type, l);
    }
    return map;
  }, [proof]);

  return (
    <section aria-label="Golden-hour Merkle lifecycle stages">
      <ol className="grid grid-cols-2 divide-y divide-border-subtle overflow-clip rounded-card border border-border-subtle bg-surface sm:grid-cols-3 sm:divide-y-0 xl:grid-cols-6 xl:divide-x">
        {CANONICAL_STAGES.map((st) => {
          const match = leafByStage.get(st.code);
          const selected = Boolean(match && selectedLeafIndex === match.leaf_index);
          return (
            <li
              key={st.code}
              className="sm:[&:nth-child(-n+3)]:border-b sm:[&:nth-child(-n+3)]:border-border-subtle sm:[&:nth-child(3n+1)]:border-r sm:[&:nth-child(3n+2)]:border-r xl:border-b-0 xl:[&:nth-child(-n+3)]:border-b-0"
            >
              {match ? (
                <button
                  type="button"
                  onClick={() => onSelectLeaf(match.leaf_index)}
                  aria-current={selected ? "true" : undefined}
                  className={`press relative flex h-full w-full cursor-pointer flex-col justify-between p-4 text-left ${
                    selected
                      ? "bg-surface-subtle text-ink"
                      : "bg-transparent text-ink hover:bg-surface-subtle"
                  }`}
                >
                  {selected ? (
                    <span aria-hidden="true" className="absolute inset-x-4 bottom-0 h-0.5 rounded-pill bg-sky" />
                  ) : null}
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-semibold text-ink">{st.short}</span>
                    <CheckCircle2 {...ICON} className="shrink-0 text-sealed" />
                  </div>
                  <div className="mt-2">
                    <span className="block text-xs text-ink-2">{st.detail}</span>
                    <span className="mt-0.5 block font-mono tabular text-xs font-medium text-sealed">
                      Leaf {match.leaf_index}
                    </span>
                  </div>
                </button>
              ) : (
                <div className="flex h-full flex-col justify-between p-4">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-medium text-ink-2">{st.short}</span>
                    <Clock {...ICON} className="shrink-0 text-ink-icon" />
                  </div>
                  <div className="mt-2">
                    <span className="block text-xs text-ink-muted">{st.detail}</span>
                    <span className="mt-0.5 block font-mono text-xs text-ink-muted">Pending</span>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function ProofViewer({
  proof,
  selectedLeaf,
  onSelectLeaf,
}: {
  proof: MerkleProofResponse;
  selectedLeaf?: number | null;
  onSelectLeaf?: (leafIndex: number) => void;
}) {
  const [internalSel, setInternalSel] = useState<number | null>(null);
  const [tamperLeaf, setTamperLeaf] = useState<number | null>(null);
  const [payloadOpen, setPayloadOpen] = useState(true);
  const verifyGuardRef = useRef(false);

  const sel = selectedLeaf !== undefined ? selectedLeaf : internalSel;
  const v = useVerification(proof, tamperLeaf);

  const leaves = useMemo(
    () => [...proof.leaves].sort((a, b) => a.leaf_index - b.leaf_index),
    [proof.leaves],
  );
  const activeIndex = sel ?? leaves[leaves.length - 1]?.leaf_index ?? 0;
  const chosenRaw = leaves.find((l) => l.leaf_index === activeIndex) ?? leaves[leaves.length - 1];
  const chosenVerdict = v.tree?.leaves.find((l) => l.leaf_index === chosenRaw?.leaf_index);
  const chosenEdStatus = chosenRaw ? v.ed25519Leaves[chosenRaw.leaf_index] : undefined;

  const setSel = (idx: number) => {
    if (chosenRaw?.leaf_index === idx) {
      setPayloadOpen((open) => !open);
      return;
    }
    setPayloadOpen(true);
    setInternalSel(idx);
    onSelectLeaf?.(idx);
  };

  const pdfHref = resolveBrowserBsaPdfHref(proof.incident_id, proof.bsa_sec63_pdf_url);

  const triggerRerun = () => {
    if (verifyGuardRef.current || v.status === "running") return;
    verifyGuardRef.current = true;
    v.rerun();
    setTimeout(() => {
      verifyGuardRef.current = false;
    }, 150);
  };

  const toggleTamper = () => {
    if (!chosenRaw) return;
    setTamperLeaf((prev) => (prev === null ? chosenRaw.leaf_index : null));
  };

  const displayedPayloadSha =
    chosenRaw && tamperLeaf === chosenRaw.leaf_index
      ? flipFirstHexNibble(chosenRaw.payload_sha256)
      : chosenRaw?.payload_sha256 ?? "";

  const canonicalSigPayload = chosenRaw
    ? merkleNodeSigMessage(
        chosenRaw.incident_id ?? proof.incident_id,
        chosenRaw.leaf_index,
        displayedPayloadSha,
        chosenRaw.new_root_hash,
      )
    : "";

  return (
    <Card aria-labelledby="leaves-title" className="p-6">
      <CardTitle
        id="leaves-title"
        subtitle={
          v.verifyMs !== null
            ? `Re-verified in browser Web Crypto in ${v.verifyMs.toFixed(2)} ms · NIC samay1.nic.in`
            : "Independent browser Web Crypto SHA-256 & Ed25519 verifier"
        }
        aside={
          <div className="flex flex-wrap items-center gap-2">
            {v.tree ? (
              <Verdict
                ok={v.tree.root_matches}
                label={v.tree.root_matches ? "Root verified" : "Root mismatch"}
              />
            ) : null}
            {v.allEd25519Ok !== null ? (
              <Verdict
                ok={v.allEd25519Ok}
                label={v.allEd25519Ok ? "Ed25519 verified" : "Sig rejected"}
              />
            ) : null}
          </div>
        }
      >
        RFC 6962 Merkle & BSA Sec 63 verifier{" "}
        <span className="font-mono tabular text-sm font-normal text-ink-muted">
          ({proof.tree_size})
        </span>
      </CardTitle>

      {/* Tamper Red-Team Simulation Notice */}
      {tamperLeaf !== null ? (
        <div
          role="status"
          className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-tint-p1 px-4 py-2.5 text-xs"
        >
          <span className="inline-flex items-center gap-2 font-semibold text-p1">
            <ShieldAlert {...ICON} />
            Client-side 1-bit tamper test active on leaf {tamperLeaf} (server ledger untouched)
          </span>
          <button
            type="button"
            onClick={() => setTamperLeaf(null)}
            className="press inline-flex cursor-pointer items-center gap-1.5 rounded-pill bg-surface px-3 py-1 font-semibold text-ink hover:bg-surface-subtle"
          >
            <RotateCcw {...ICON} />
            Restore
          </button>
        </div>
      ) : null}

      {/* Hairline-Divided Cryptographic Root & Node Public Key Ledger (Zero Nested Boxes) */}
      <div className="divide-y divide-border-subtle border-y border-border-subtle">
        <div className="grid divide-y divide-border-subtle sm:grid-cols-2 sm:divide-x sm:divide-y-0">
          <div className="sm:pr-4">
            <CopyHashRow label="Claimed Merkle root" value={proof.current_root_hash} />
          </div>
          <div className="sm:pl-4">
            <CopyHashRow
              label="Browser-recomputed root"
              value={v.tree?.computed_root ?? "Computing…"}
              tone={v.tree ? (v.tree.root_matches ? "sealed" : "critical") : "default"}
            />
          </div>
        </div>
        {proof.node_ed25519_pubkey ? (
          <CopyHashRow label="Node Ed25519 public key (RFC 8032)" value={proof.node_ed25519_pubkey} />
        ) : null}
      </div>

      {/* Action Strip: Re-verify + 1-Bit Tamper + Statutory BSA Sec 63 PDF */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={v.status === "running"}
            aria-busy={v.status === "running"}
            onClick={triggerRerun}
            className={`${PILL_GRID_BTN} border-transparent bg-sky text-on-sky hover:brightness-[0.97]`}
          >
            <span className="col-start-1 row-start-1 invisible inline-flex items-center gap-1.5" aria-hidden="true">
              <RefreshCw {...ICON} />
              <span>Re-verify in browser</span>
            </span>
            <span className="col-start-1 row-start-1 invisible inline-flex items-center gap-1.5" aria-hidden="true">
              <RefreshCw {...ICON} />
              <span>Verifying…</span>
            </span>
            <span className="col-start-1 row-start-1 inline-flex items-center gap-1.5">
              <RefreshCw {...ICON} />
              <span>{v.status === "running" ? "Verifying…" : "Re-verify in browser"}</span>
            </span>
          </button>

          <button
            type="button"
            onClick={toggleTamper}
            disabled={!chosenRaw}
            className={`${PILL_GRID_BTN} border-transparent ${
              tamperLeaf !== null ? "bg-tint-p1 text-p1" : "bg-chip text-ink hover:bg-surface-subtle"
            }`}
          >
            <span className="col-start-1 row-start-1 invisible" aria-hidden="true">
              Simulate 1-bit tamper
            </span>
            <span className="col-start-1 row-start-1 invisible" aria-hidden="true">
              Restore authentic leaf
            </span>
            <span className="col-start-1 row-start-1">
              {tamperLeaf !== null ? "Restore authentic leaf" : "Simulate 1-bit tamper"}
            </span>
          </button>
        </div>

        <PillLink
          href={pdfHref}
          external
          tone="chip"
          size="sm"
          icon={<FileDown {...ICON} />}
        >
          BSA Sec 63 PDF
        </PillLink>
      </div>

      {v.status === "running" && !v.tree ? (
        <LoadingState label="Verifying SHA-256 Merkle paths & Ed25519 signatures" />
      ) : null}
      {v.error ? (
        <p role="alert" className="mt-2 text-sm font-medium text-p1">
          {v.error}
        </p>
      ) : null}

      {/* Clean Merkle Leaves Table */}
      <div
        className="mt-5 overflow-x-auto overscroll-contain border-t border-border-subtle pt-3"
        tabIndex={0}
        role="region"
        aria-label="Merkle audit leaves table"
      >
        <table className="w-full min-w-[520px] text-left text-sm">
          <thead className="text-xs text-ink-2">
            <tr className="border-b border-border-subtle">
              <th scope="col" className="py-2 pr-3 font-medium">
                Leaf
              </th>
              <th scope="col" className="py-2 pr-3 font-medium">
                Stage
              </th>
              <th scope="col" className="py-2 pr-3 font-medium">
                Payload digest
              </th>
              <th scope="col" className="py-2 pr-3 font-medium">
                Inclusion
              </th>
              <th scope="col" className="py-2 pr-3 font-medium">
                Ed25519
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {leaves.map((l) => {
              const lv = v.tree?.leaves.find((x) => x.leaf_index === l.leaf_index);
              const serverOk = v.serverPaths[l.leaf_index];
              const ed = v.ed25519Leaves[l.leaf_index];
              const isChosen = chosenRaw?.leaf_index === l.leaf_index;
              const payloadHex =
                tamperLeaf === l.leaf_index ? flipFirstHexNibble(l.payload_sha256) : l.payload_sha256;

              return (
                <tr
                  key={l.leaf_index}
                  className={`transition-colors duration-150 hover:bg-surface-subtle ${isChosen ? "bg-surface-subtle" : ""}`}
                >
                  <td className="py-2.5 pr-3 font-mono tabular">
                    <button
                      type="button"
                      onClick={() => setSel(l.leaf_index)}
                      aria-expanded={isChosen ? payloadOpen : false}
                      aria-label={`Inspect leaf ${l.leaf_index}`}
                      className={`press cursor-pointer rounded-pill px-2.5 py-0.5 text-xs font-semibold ${
                        isChosen ? "bg-sky text-on-sky" : "bg-chip text-ink hover:bg-surface-subtle"
                      }`}
                    >
                      {l.leaf_index}
                    </button>
                  </td>
                  <td className="py-2.5 pr-3 text-xs font-medium text-ink">
                    {STAGE_HUMAN[l.event_type] ?? l.event_type}
                  </td>
                  <td className="py-2.5 pr-3 font-mono tabular text-xs text-ink-2">
                    {shortHash(payloadHex, 8, 6)}
                  </td>
                  <td className="py-2.5 pr-3">
                    {lv ? <Verdict ok={lv.verified && serverOk !== false} /> : "…"}
                  </td>
                  <td className="py-2.5 pr-3">
                    {ed === "verified" ? (
                      <Verdict ok label="Signed" />
                    ) : ed === "failed" ? (
                      <Verdict ok={false} label="Invalid" />
                    ) : (
                      <span className="text-xs text-ink-muted">-</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Expandable Cryptographic Leaf Payload & Inclusion Path (grid-template-rows Compression / Extension) */}
      {chosenRaw && chosenVerdict ? (
        <div className="mt-5 border-t border-border-subtle pt-4 text-xs">
          <button
            type="button"
            aria-expanded={payloadOpen}
            onClick={() => setPayloadOpen((open) => !open)}
            className="press flex w-full cursor-pointer items-center justify-between gap-2 py-1 text-left"
          >
            <span className="font-semibold text-ink">
              Leaf {chosenRaw.leaf_index} inclusion proof · {STAGE_HUMAN[chosenRaw.event_type] ?? chosenRaw.event_type}
            </span>
            <span className="inline-flex items-center gap-2 font-mono tabular text-ink-2">
              <span>
                {chosenVerdict.path.length} sibling{chosenVerdict.path.length === 1 ? "" : "s"}
                {chosenEdStatus === "verified" ? " · Ed25519 verified" : ""}
              </span>
              <ChevronDown
                {...ICON}
                className={`text-ink-icon transition-transform duration-200 ${payloadOpen ? "rotate-180" : ""}`}
              />
            </span>
          </button>

          <div
            data-open={payloadOpen ? "true" : "false"}
            aria-hidden={!payloadOpen}
            inert={!payloadOpen || undefined}
            className={`disclosure-collapse ${
              payloadOpen
                ? ""
                : "pointer-events-none [visibility:hidden] [transition:grid-template-rows_280ms_cubic-bezier(0.22,1,0.36,1),opacity_220ms_ease,visibility_0s_linear_280ms]"
            }`}
          >
            <div className="min-h-0 overflow-clip">
              <div className="mt-2 divide-y divide-border-subtle border-t border-border-subtle">
                <CopyHashRow label="Canonical signed message" value={canonicalSigPayload} />
                <CopyHashRow label="Leaf hash H(0x00 || payload)" value={chosenVerdict.leaf_hash} />

                {chosenVerdict.path.map((h, i) => (
                  <CopyHashRow
                    key={`${i}-${h}`}
                    label={`Sibling ${i + 1} · H(0x01 || left || right)`}
                    value={h}
                  />
                ))}

                {chosenRaw.ed25519_node_sig ? (
                  <CopyHashRow
                    label="Ed25519 node signature (RFC 8032)"
                    value={chosenRaw.ed25519_node_sig}
                    tone={chosenEdStatus === "verified" ? "sealed" : chosenEdStatus === "failed" ? "critical" : "default"}
                  />
                ) : null}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </Card>
  );
}
