"use client";
import {
  BadgeCheck,
  CheckCircle2,
  ChevronDown,
  Fingerprint,
  KeyRound,
  Lock,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { GoodSamaritanPoAToken } from "@chakadola/shared-schemas";
import { Badge } from "@/components/ui/Badge";
import { Card, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/States";
import { useLive } from "@/components/live/LiveProvider";
import { apiPost, describeError } from "@/lib/api";
import { formatClock, formatInr } from "@/lib/format";
import {
  generateEphemeralEd25519,
  rahVeerEmtMessage,
  rahVeerQrMessage,
  verifyEd25519Hex,
  type Ed25519Status,
} from "./ed25519";
import { CopyHashRow } from "./ProofViewer";
import { Verdict } from "./Verdict";

type Obj = Record<string, unknown>;
const ICON = { size: 16, strokeWidth: 1.5, "aria-hidden": true } as const;

interface DemoSignResponse {
  emt_ed25519_sig: string;
  emt_ed25519_pubkey_hex: string;
  signed_message: string;
  bystander_qr_message_to_sign: string;
}

interface ClaimVerifyResponse {
  verified: boolean;
  poa_token_id: string;
  rah_veer_eligible: boolean;
  reward_amount_inr: number;
  cmo_major_trauma_certified?: boolean;
  pfms_settlement_attestation_jwt: string;
  reason?: string;
  sandbox_note?: string;
}

interface LocalMintedRecord {
  token: GoodSamaritanPoAToken & {
    emt_ed25519_pubkey_hex?: string;
    handover_timestamp_utc?: string;
    merkle_leaf_index?: number;
  };
  claim: ClaimVerifyResponse | null;
  emtSigStatus: Ed25519Status;
  mintedAtMs: number;
}

const SKY_GRID_BTN =
  "press inline-grid h-10 w-full cursor-pointer place-items-center rounded-pill border border-transparent bg-sky px-5 text-sm font-semibold " +
  "leading-none whitespace-nowrap text-on-sky hover:brightness-[0.97] " +
  "disabled:cursor-default disabled:opacity-50";

const ACTION_GRID_BTN =
  "press inline-grid h-9 cursor-pointer place-items-center rounded-pill border border-transparent bg-action px-4 text-xs font-semibold " +
  "leading-none whitespace-nowrap text-on-action hover:opacity-92 " +
  "disabled:cursor-default disabled:opacity-50";

const INPUT_CLASS =
  "mt-1 block h-9 w-full rounded-pill border border-hairline bg-surface-subtle px-3.5 font-mono text-base text-ink placeholder:text-ink-muted sm:text-xs";

const ZERO_PII_PILLS = [
  "0 name stored",
  "0 phone stored",
  "0 address stored",
  "0 Aadhaar stored",
] as const;

/**
 * Zero-PII Rah-Veer (`₹25,000` Good Samaritan DBT) cryptographic verifier (`R-06`, `MV Act Sec 134A`).
 * Explicitly demonstrates that ONLY `SHA-256(pk_B)` is recorded.
 */
export function RahVeerPanel({
  incidentId,
  onMinted,
}: {
  incidentId: string | null;
  onMinted?: () => void;
}) {
  const { state } = useLive();
  const [mintedList, setMintedList] = useState<LocalMintedRecord[]>([]);
  const [sandboxStatus, setSandboxStatus] = useState<"idle" | "minting" | "done">("idle");
  const [sandboxError, setSandboxError] = useState<string | null>(null);
  const sandboxGuardRef = useRef(false);

  // Manual API-13 claim verifier state
  const [claimOpen, setClaimOpen] = useState(false);
  const [tokenId, setTokenId] = useState("");
  const [pubkeyHex, setPubkeyHex] = useState("");
  const [challengeNonce, setChallengeNonce] = useState("PFMS-DBT-CHALLENGE-2026-OD");
  const [challengeSig, setChallengeSig] = useState("");
  const [manualBusy, setManualBusy] = useState(false);
  const [manualResult, setManualResult] = useState<ClaimVerifyResponse | null>(null);
  const [manualError, setManualError] = useState<string | null>(null);
  const manualGuardRef = useRef(false);

  const [liveSigs, setLiveSigs] = useState<Record<string, Ed25519Status>>({});
  const sseTokens = state.poa.filter(
    (e) => !incidentId || e.incident_id === incidentId || (e.payload as Obj).incident_id === incidentId,
  );

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const next: Record<string, Ed25519Status> = {};
      for (const ev of sseTokens) {
        const p = ev.payload as Obj;
        const emtPk = typeof p.emt_ed25519_pubkey_hex === "string" ? p.emt_ed25519_pubkey_hex : null;
        const emtSig = typeof p.emt_ed25519_sig === "string" ? p.emt_ed25519_sig : null;
        const iid = typeof p.incident_id === "string" ? p.incident_id : ev.incident_id;
        const pkHash = typeof p.ephemeral_pubkey_hash === "string" ? p.ephemeral_pubkey_hash : null;
        const unit = typeof p.emt_unit_id === "string" ? p.emt_unit_id : null;
        const gh = typeof p.handover_geohash7 === "string" ? p.handover_geohash7 : null;
        const ts = typeof p.handover_timestamp_utc === "string" ? p.handover_timestamp_utc : "";
        if (emtPk && emtSig && iid && pkHash && unit && gh) {
          next[ev.event_id] = await verifyEd25519Hex(
            emtPk,
            rahVeerEmtMessage(iid, pkHash, unit, gh, ts),
            emtSig,
          );
        }
      }
      if (!cancelled && Object.keys(next).length > 0) {
        setLiveSigs((prev) => ({ ...prev, ...next }));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [sseTokens]);

  const runSandboxZeroPiiProof = async () => {
    if (!incidentId || sandboxGuardRef.current) return;
    sandboxGuardRef.current = true;
    setSandboxStatus("minting");
    setSandboxError(null);

    try {
      const identity = await generateEphemeralEd25519();
      const emtUnitId = "OD-108-ALS-001";
      const geohash7 = "tgs5x9m";
      const tsUtc = new Date().toISOString();

      const emtSigned = await apiPost<DemoSignResponse>("/api/v1/rah-veer/demo-emt-sign", {
        incident_id: incidentId,
        bystander_ephemeral_pubkey_hex: identity.publicKeyHex,
        emt_unit_id: emtUnitId,
        handover_geohash7: geohash7,
        handover_timestamp_utc: tsUtc,
      });

      const qrMsg = rahVeerQrMessage(incidentId, identity.publicKeyHex, geohash7, tsUtc);
      const bystanderSig = await identity.signUtf8(qrMsg);

      const minted = await apiPost<
        GoodSamaritanPoAToken & {
          emt_ed25519_pubkey_hex?: string;
          handover_timestamp_utc?: string;
          merkle_leaf_index?: number;
        }
      >(
        "/api/v1/rah-veer/poa-handshake",
        {
          incident_id: incidentId,
          bystander_ephemeral_pubkey_hex: identity.publicKeyHex,
          emt_unit_id: emtUnitId,
          handover_geohash7: geohash7,
          handover_timestamp_utc: tsUtc,
          bystander_ed25519_sig: bystanderSig,
          emt_ed25519_sig: emtSigned.emt_ed25519_sig,
          emt_ed25519_pubkey_hex: emtSigned.emt_ed25519_pubkey_hex,
        },
        true,
      );

      const emtSigStatus = await verifyEd25519Hex(
        emtSigned.emt_ed25519_pubkey_hex,
        rahVeerEmtMessage(incidentId, identity.publicKeyHashHex, emtUnitId, geohash7, tsUtc),
        minted.emt_ed25519_sig,
      );

      const pfmsNonce = `PFMS-OD-${Date.now()}`;
      const pfmsSig = await identity.signUtf8(pfmsNonce);
      const claim = await apiPost<ClaimVerifyResponse>("/api/v1/rah-veer/verify-claim", {
        poa_token_id: minted.poa_token_id,
        bystander_ephemeral_pubkey_hex: identity.publicKeyHex,
        pfms_challenge_nonce: pfmsNonce,
        challenge_ed25519_sig: pfmsSig,
      });

      setMintedList((prev) => [
        {
          token: minted,
          claim,
          emtSigStatus,
          mintedAtMs: Date.now(),
        },
        ...prev,
      ]);
      setSandboxStatus("done");
      onMinted?.();
    } catch (err) {
      setSandboxError(describeError(err));
      setSandboxStatus("idle");
    } finally {
      sandboxGuardRef.current = false;
    }
  };

  const submitManualVerify = async (e: FormEvent) => {
    e.preventDefault();
    if (manualGuardRef.current) return;
    manualGuardRef.current = true;
    setManualBusy(true);
    setManualError(null);
    setManualResult(null);
    try {
      const res = await apiPost<ClaimVerifyResponse>("/api/v1/rah-veer/verify-claim", {
        poa_token_id: tokenId.trim(),
        bystander_ephemeral_pubkey_hex: pubkeyHex.trim(),
        pfms_challenge_nonce: challengeNonce.trim(),
        challenge_ed25519_sig: challengeSig.trim(),
      });
      setManualResult(res);
    } catch (err) {
      setManualError(describeError(err));
    } finally {
      manualGuardRef.current = false;
      setManualBusy(false);
    }
  };

  const visibleMinted = mintedList.filter((m) => !incidentId || m.token.incident_id === incidentId);
  const localIds = new Set(visibleMinted.map((m) => m.token.poa_token_id));
  const dedupedSse = sseTokens.filter((ev) => {
    const tid = (ev.payload as Obj).poa_token_id;
    return typeof tid !== "string" || !localIds.has(tid);
  });

  return (
    <Card aria-labelledby="rv-title" className="p-6">
      <CardTitle
        id="rv-title"
        subtitle="MV Act Sec 134A & R-06: only SHA256(pk_B) is recorded; personal fields trigger HTTP 422"
        aside={
          <span className="font-mono tabular text-xs text-ink-muted">
            ₹25,000 DBT
          </span>
        }
      >
        Zero-PII Rah-Veer inspector
      </CardTitle>

      {/* Hairline R-06 Zero-PII Schema Matrix (Zero Nested Boxes) */}
      <div className="text-xs">
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 font-medium text-ink">
            <Lock {...ICON} className="text-ink-icon" />
            Recorded on eDAR: <code className="font-mono text-sealed">SHA256(pk_B)</code> only
          </span>
        </div>

        <ul className="grid grid-cols-2 border-y border-border-subtle [&>*:nth-child(-n+2)]:border-b [&>*:nth-child(-n+2)]:border-border-subtle [&>*:nth-child(odd)]:border-r [&>*:nth-child(odd)]:border-border-subtle">
          {ZERO_PII_PILLS.map((item) => (
            <li
              key={item}
              className="inline-flex items-center gap-2 px-3 py-2.5 font-medium text-ink transition-colors duration-150 hover:bg-surface-subtle"
            >
              <CheckCircle2 {...ICON} className="shrink-0 text-sealed" />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        <div className="mt-4">
          <button
            type="button"
            disabled={!incidentId || sandboxStatus === "minting"}
            aria-busy={sandboxStatus === "minting"}
            onClick={() => void runSandboxZeroPiiProof()}
            className={SKY_GRID_BTN}
          >
            <span className="col-start-1 row-start-1 invisible inline-flex items-center gap-2" aria-hidden="true">
              <KeyRound {...ICON} />
              <span>Mint & verify zero-PII token</span>
            </span>
            <span className="col-start-1 row-start-1 invisible inline-flex items-center gap-2" aria-hidden="true">
              <KeyRound {...ICON} />
              <span>Signing Ed25519 proof…</span>
            </span>
            <span className="col-start-1 row-start-1 inline-flex items-center gap-2">
              <KeyRound {...ICON} />
              <span>
                {sandboxStatus === "minting" ? "Signing Ed25519 proof…" : "Mint & verify zero-PII token"}
              </span>
            </span>
          </button>
          {sandboxError ? (
            <p role="alert" className="mt-2 text-xs font-medium text-p1">
              {sandboxError}
            </p>
          ) : null}
        </div>
      </div>

      {/* Minted & Live SSE Zero-PII Tokens */}
      <div className="mt-5 border-t border-border-subtle pt-4">
        {visibleMinted.length === 0 && dedupedSse.length === 0 ? (
          <EmptyState title="No PoA tokens minted yet">
            Mint a browser Ed25519 proof above or scan from the Rakshak mobile PWA
          </EmptyState>
        ) : (
          <ul className="divide-y divide-border-subtle" aria-label="Verified zero-PII Rah-Veer tokens">
            {visibleMinted.map((rec) => (
              <li key={rec.token.poa_token_id} className="py-3 first:pt-0 last:pb-0 text-xs">
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <Verdict
                    ok={rec.emtSigStatus === "verified"}
                    label={
                      rec.claim?.rah_veer_eligible
                        ? `Verified · ${formatInr(rec.claim.reward_amount_inr)} DBT`
                        : "Zero-PII PoA minted"
                    }
                  />
                  <span className="font-mono tabular text-ink-2">
                    {rec.token.emt_unit_id} · {formatClock(rec.mintedAtMs).slice(0, 8)}
                  </span>
                </div>

                <div className="divide-y divide-border-subtle">
                  <CopyHashRow
                    label="Recorded SHA256(pk_B) (0 PII)"
                    value={rec.token.ephemeral_pubkey_hash}
                    tone="sealed"
                  />

                  {rec.claim?.pfms_settlement_attestation_jwt ? (
                    <CopyHashRow
                      label="EdDSA PFMS settlement JWT (RFC 8037)"
                      value={rec.claim.pfms_settlement_attestation_jwt}
                    />
                  ) : null}
                </div>
              </li>
            ))}

            {dedupedSse.map((ev) => {
              const p = ev.payload as Obj;
              const sigState = liveSigs[ev.event_id];
              const hashVal = String(p.ephemeral_pubkey_hash ?? "not reported");
              return (
                <li key={ev.event_id} className="py-3 first:pt-0 last:pb-0 text-xs">
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                    <Badge tone="sealed" icon={<Fingerprint {...ICON} />}>
                      {sigState === "verified" ? "EMT sig verified" : "Live PoA"}
                    </Badge>
                    <span className="font-mono tabular text-ink-2">{formatClock(ev.ts_ms).slice(0, 8)}</span>
                  </div>
                  <CopyHashRow label="Recorded SHA256(pk_B)" value={hashVal} tone="sealed" />
                  <p className="mt-1 text-ink-2">
                    {String(p.emt_unit_id ?? "—")} · geohash7{" "}
                    <span className="font-mono text-ink">{String(p.handover_geohash7 ?? "—")}</span> ·{" "}
                    <span className="font-medium text-ink">
                      {p.rah_veer_eligible === true ? "Eligible for ₹25,000" : "Awaiting CMO sign-off"}
                    </span>
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Smooth Compression / Extension External Token Claim Verifier (API-13) */}
      <div className="mt-5 border-t border-border-subtle pt-4 text-xs">
        <button
          type="button"
          aria-expanded={claimOpen}
          onClick={() => setClaimOpen((open) => !open)}
          className="press flex w-full cursor-pointer items-center justify-between gap-2 py-1 text-left font-medium text-ink"
        >
          <span className="inline-flex items-center gap-2">
            <BadgeCheck {...ICON} className="text-ink-icon" />
            Verify external PWA claim (API-13)
          </span>
          <ChevronDown
            {...ICON}
            className={`text-ink-icon transition-transform duration-200 ${claimOpen ? "rotate-180" : ""}`}
          />
        </button>

        <div
          data-open={claimOpen ? "true" : "false"}
          aria-hidden={!claimOpen}
          className={`disclosure-collapse ${claimOpen ? "" : "invisible pointer-events-none"}`}
        >
          <form onSubmit={submitManualVerify} className="mt-3 space-y-2.5 pt-1">
            <div>
              <label htmlFor="rv-token-id" className="block text-xs font-medium text-ink-2">
                PoA token UUID
              </label>
              <input
                id="rv-token-id"
                required
                tabIndex={claimOpen ? 0 : -1}
                value={tokenId}
                onChange={(e) => setTokenId(e.target.value)}
                placeholder="poa_token_id"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="rv-pubkey-hex" className="block text-xs font-medium text-ink-2">
                Ephemeral Ed25519 public key (64 hex chars)
              </label>
              <input
                id="rv-pubkey-hex"
                required
                tabIndex={claimOpen ? 0 : -1}
                value={pubkeyHex}
                onChange={(e) => setPubkeyHex(e.target.value)}
                placeholder="64-char hex pk_B"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="rv-nonce" className="block text-xs font-medium text-ink-2">
                PFMS challenge nonce
              </label>
              <input
                id="rv-nonce"
                required
                tabIndex={claimOpen ? 0 : -1}
                value={challengeNonce}
                onChange={(e) => setChallengeNonce(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="rv-sig-hex" className="block text-xs font-medium text-ink-2">
                Challenge Ed25519 signature (128 hex chars)
              </label>
              <input
                id="rv-sig-hex"
                required
                tabIndex={claimOpen ? 0 : -1}
                value={challengeSig}
                onChange={(e) => setChallengeSig(e.target.value)}
                placeholder="128-char hex signature"
                className={INPUT_CLASS}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="submit"
                tabIndex={claimOpen ? 0 : -1}
                disabled={manualBusy || !tokenId.trim() || !pubkeyHex.trim() || !challengeSig.trim()}
                aria-busy={manualBusy}
                className={ACTION_GRID_BTN}
              >
                <span className="col-start-1 row-start-1 invisible" aria-hidden="true">
                  Verify ₹25,000 claim
                </span>
                <span className="col-start-1 row-start-1 invisible" aria-hidden="true">
                  Checking…
                </span>
                <span className="col-start-1 row-start-1">
                  {manualBusy ? "Checking…" : "Verify ₹25,000 claim"}
                </span>
              </button>

              {manualResult ? (
                <span role="status" className="font-semibold text-sealed">
                  {manualResult.verified && manualResult.rah_veer_eligible
                    ? `Verified · ${formatInr(manualResult.reward_amount_inr)} DBT`
                    : `Checked · ${manualResult.reason ?? "ineligible"}`}
                </span>
              ) : null}

              {manualError ? (
                <span role="alert" className="font-medium text-p1">
                  {manualError}
                </span>
              ) : null}
            </div>
          </form>
        </div>
      </div>
    </Card>
  );
}
