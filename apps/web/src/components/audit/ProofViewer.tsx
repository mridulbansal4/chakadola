"use client";
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileDown,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useMemo, useRef, useState } from "react";
import type { MerkleProofResponse } from "@chakadola/shared-schemas";
import { Card, CardTitle, Divider } from "@/components/ui/Card";
import { PillLink } from "@/components/ui/Pill";
import { LoadingState } from "@/components/ui/States";
import { apiUrl } from "@/lib/config";
import { shortHash } from "@/lib/format";
import { flipFirstHexNibble, merkleNodeSigMessage } from "./ed25519";
import { useVerification } from "./use-verification";
import { Verdict } from "./Verdict";

const ICON = { size: 15, strokeWidth: 1.75, "aria-hidden": true } as const;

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
  "press inline-grid h-9 cursor-pointer place-items-center rounded-pill border px-4 text-xs font-semibold leading-none " +
  "whitespace-nowrap transition-[background-color,color,border-color,opacity,scale,transform] duration-150 " +
  "ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100 " +
  "disabled:cursor-default disabled:opacity-50";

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
    <div className="flex items-center justify-between gap-2 rounded-xl bg-surface px-3.5 py-2.5">
      <div className="min-w-0 flex-1">
        <span className="block text-[11px] font-medium text-ink-2">{label}</span>
        <span className={`mt-0.5 block truncate font-mono tabular text-xs ${textColor}`} title={value}>
          {value}
        </span>
      </div>
      <button
        type="button"
        onClick={() => void copy()}
        aria-label={`Copy ${label.toLowerCase()}`}
        className="press inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-pill bg-chip text-ink-2 hover:text-ink"
      >
        {copied ? (
          <Check size={14} strokeWidth={1.75} aria-hidden="true" className="text-sealed" />
        ) : (
          <Copy size={14} strokeWidth={1.75} aria-hidden="true" />
        )}
      </button>
    </div>
  );
}

/** 6-Step T0..T4 Flat Tonal Lifecycle Chain Strip (zero outer box wrapper). */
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
      <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {CANONICAL_STAGES.map((st) => {
          const match = leafByStage.get(st.code);
          const selected = Boolean(match && selectedLeafIndex === match.leaf_index);
          return (
            <li key={st.code}>
              {match ? (
                <button
                  type="button"
                  onClick={() => onSelectLeaf(match.leaf_index)}
                  aria-current={selected ? "true" : undefined}
                  className={`press flex h-full w-full cursor-pointer flex-col justify-between rounded-[20px] p-4 text-left transition-[background-color,color,scale,transform] duration-150 active:scale-[0.98] ${
                    selected
                      ? "bg-chip text-ink"
                      : "bg-surface text-ink hover:bg-surface-subtle"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-semibold text-ink">{st.short}</span>
                    <CheckCircle2 size={14} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-sealed" />
                  </div>
                  <div className="mt-2">
                    <span className="block text-xs text-ink-2">{st.detail}</span>
                    <span className="mt-0.5 block font-mono tabular text-[11px] font-medium text-sealed">
                      Leaf {match.leaf_index}
                    </span>
                  </div>
                </button>
              ) : (
                <div className="flex h-full flex-col justify-between rounded-[20px] bg-surface-subtle p-4">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-medium text-ink-2">{st.short}</span>
                    <Clock size={13} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-ink-muted" />
                  </div>
                  <div className="mt-2">
                    <span className="block text-xs text-ink-muted">{st.detail}</span>
                    <span className="mt-0.5 block text-[11px] text-ink-muted">Pending</span>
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
  const reduceMotion = useReducedMotion();
  const [internalSel, setInternalSel] = useState<number | null>(null);
  const [tamperLeaf, setTamperLeaf] = useState<number | null>(null);
  const verifyGuardRef = useRef(false);

  const sel = selectedLeaf !== undefined ? selectedLeaf : internalSel;
  const setSel = (idx: number) => {
    setInternalSel(idx);
    onSelectLeaf?.(idx);
  };

  const v = useVerification(proof, tamperLeaf);

  const leaves = useMemo(
    () => [...proof.leaves].sort((a, b) => a.leaf_index - b.leaf_index),
    [proof.leaves],
  );
  const activeIndex = sel ?? leaves[leaves.length - 1]?.leaf_index ?? 0;
  const chosenRaw = leaves.find((l) => l.leaf_index === activeIndex) ?? leaves[leaves.length - 1];
  const chosenVerdict = v.tree?.leaves.find((l) => l.leaf_index === chosenRaw?.leaf_index);
  const chosenEdStatus = chosenRaw ? v.ed25519Leaves[chosenRaw.leaf_index] : undefined;

  const pdfHref = proof.bsa_sec63_pdf_url?.startsWith("http")
    ? proof.bsa_sec63_pdf_url
    : apiUrl(`/api/v1/incidents/${encodeURIComponent(proof.incident_id)}/bsa63.pdf`);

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
          <span className="inline-flex items-center gap-1.5 font-semibold text-p1">
            <ShieldAlert {...ICON} />
            Client-side 1-bit tamper test active on leaf {tamperLeaf} (server ledger untouched)
          </span>
          <button
            type="button"
            onClick={() => setTamperLeaf(null)}
            className="press inline-flex cursor-pointer items-center gap-1 rounded-pill bg-surface px-3 py-1 font-semibold text-ink"
          >
            <RotateCcw size={12} strokeWidth={1.75} aria-hidden="true" />
            Restore
          </button>
        </div>
      ) : null}

      {/* Single-Line Truncated Mono Hashes + Copy Buttons (Zero 3-Line Hex Walls!) */}
      <div className="grid gap-2.5 rounded-2xl bg-surface-subtle p-3.5 sm:grid-cols-2">
        <CopyHashRow label="Claimed Merkle root" value={proof.current_root_hash} />
        <CopyHashRow
          label="Browser-recomputed root"
          value={v.tree?.computed_root ?? "Computing…"}
          tone={v.tree ? (v.tree.root_matches ? "sealed" : "critical") : "default"}
        />
        {proof.node_ed25519_pubkey ? (
          <div className="sm:col-span-2">
            <CopyHashRow label="Node Ed25519 public key (RFC 8032)" value={proof.node_ed25519_pubkey} />
          </div>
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
            className={`${PILL_GRID_BTN} border-transparent bg-sky text-on-sky`}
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

      <Divider className="my-5" />

      {/* Clean Merkle Leaves Table */}
      <div
        className="overflow-x-auto overscroll-contain"
        tabIndex={0}
        role="region"
        aria-label="Merkle audit leaves table"
      >
        <table className="w-full min-w-[520px] text-left text-sm">
          <thead className="text-xs text-ink-2">
            <tr className="border-b border-hairline">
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
          <tbody>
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
                  className={`border-b border-hairline last:border-0 ${isChosen ? "bg-surface-subtle" : ""}`}
                >
                  <td className="py-2.5 pr-3 font-mono tabular">
                    <button
                      type="button"
                      onClick={() => setSel(l.leaf_index)}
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
                      <span className="text-xs text-ink-muted">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Selected Leaf Inclusion Path Drawer-In-Place */}
      {chosenRaw && chosenVerdict ? (
        <motion.div
          key={`${chosenRaw.leaf_index}-${tamperLeaf ?? "clean"}`}
          initial={reduceMotion ? false : { opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", bounce: 0, duration: 0.35 }}
          className="mt-5 space-y-2.5 rounded-2xl bg-surface-subtle p-4 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-ink">
              Leaf {chosenRaw.leaf_index} inclusion proof · {STAGE_HUMAN[chosenRaw.event_type] ?? chosenRaw.event_type}
            </span>
            <span className="text-ink-2">
              {chosenVerdict.path.length} sibling{chosenVerdict.path.length === 1 ? "" : "s"}
              {chosenEdStatus === "verified" ? " · Ed25519 verified" : ""}
            </span>
          </div>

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
              label={`Ed25519 signature over ${merkleNodeSigMessage(
                chosenRaw.incident_id ?? proof.incident_id,
                chosenRaw.leaf_index,
                displayedPayloadSha,
                chosenRaw.new_root_hash,
              ).slice(0, 34)}…`}
              value={chosenRaw.ed25519_node_sig}
              tone={chosenEdStatus === "verified" ? "sealed" : chosenEdStatus === "failed" ? "critical" : "default"}
            />
          ) : null}
        </motion.div>
      ) : null}
    </Card>
  );
}
