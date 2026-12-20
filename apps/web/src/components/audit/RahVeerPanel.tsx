"use client";
import {
  BadgeCheck,
  CheckCircle2,
  ChevronDown,
  Fingerprint,
  KeyRound,
  Lock,
  ShieldAlert,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { GoodSamaritanPoAToken, MerkleProofResponse } from "@chakadola/shared-schemas";
import { Badge } from "@/components/ui/Badge";
import { Card, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/States";
import { useLive } from "@/components/live/LiveProvider";
import { ApiError, apiGet, apiPost, describeError } from "@/lib/api";
import { formatClock, formatInr, shortHash } from "@/lib/format";
import {
  generateEphemeralEd25519,
  rahVeerClaimMessage,
  rahVeerEmtMessage,
  rahVeerQrMessage,
  verifyEd25519Hex,
  type Ed25519Status,
} from "./ed25519";
import { CopyHashRow } from "./ProofViewer";
import { decodeEdDsaSettlementJwt, type DecodedSettlementJwt } from "./RahVeerLiveSimulator";
import { Verdict } from "./Verdict";

type Obj = Record<string, unknown>;
type JwtSigState = Ed25519Status | "pending";
const ICON = { size: 16, strokeWidth: 1.5, "aria-hidden": true } as const;

function fallbackIncidentUuid(): string {
  if (typeof globalThis.crypto !== "undefined" && typeof globalThis.crypto.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return "00000000-0000-4000-8000-000000000108";
}

async function resolveAndVerifySettlementJwt(
  jwt: string | undefined,
  knownNodePubkeyHex: string | null | undefined,
  incidentUuid?: string | null,
): Promise<{ decoded: DecodedSettlementJwt | null; sigStatus: JwtSigState }> {
  if (!jwt) return { decoded: null, sigStatus: "pending" };
  const decoded = decodeEdDsaSettlementJwt(jwt);
  if (!decoded) return { decoded: null, sigStatus: "failed" };

  let pubkey = knownNodePubkeyHex ?? null;
  if (!pubkey && incidentUuid) {
    try {
      const mp = await apiGet<MerkleProofResponse>(
        `/api/v1/incidents/${encodeURIComponent(incidentUuid)}/merkle-proof`,
      );
      pubkey = mp?.node_ed25519_pubkey ?? null;
    } catch {
      // Fallback to /health when incident proof is not yet indexed
    }
  }
  if (!pubkey) {
    try {
      const h = await apiGet<Record<string, unknown>>("/health");
      if (typeof h?.node_ed25519_pubkey === "string") {
        pubkey = h.node_ed25519_pubkey;
      }
    } catch {
      // Node pubkey unavailable offline
    }
  }
  if (!pubkey) return { decoded, sigStatus: "pending" };
  const sigStatus = await verifyEd25519Hex(pubkey, decoded.signingInput, decoded.signatureHex);
  return { decoded, sigStatus };
}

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
  decodedJwt: DecodedSettlementJwt | null;
  jwtSigStatus: JwtSigState;
  mintedAtMs: number;
}

const SKY_GRID_BTN =
  "press inline-grid min-h-[44px] sm:min-h-0 sm:h-10 w-full cursor-pointer place-items-center rounded-pill border border-transparent bg-sky px-5 text-sm font-semibold " +
  "leading-none whitespace-nowrap text-on-sky hover:brightness-[0.97] " +
  "disabled:cursor-default disabled:opacity-50";

const CHIP_GUARD_BTN =
  "press inline-grid min-h-[44px] sm:min-h-0 sm:h-9 w-full cursor-pointer place-items-center rounded-pill border border-hairline bg-chip px-4 text-xs font-medium " +
  "leading-none whitespace-nowrap text-ink hover:bg-surface-subtle " +
  "disabled:cursor-default disabled:opacity-50";

const ACTION_GRID_BTN =
  "press inline-grid min-h-[44px] sm:min-h-0 sm:h-9 cursor-pointer place-items-center rounded-pill border border-transparent bg-action px-4 text-xs font-semibold " +
  "leading-none whitespace-nowrap text-on-action hover:opacity-92 " +
  "disabled:cursor-default disabled:opacity-50";

const INPUT_CLASS =
  "mt-1 block min-h-[44px] sm:min-h-0 sm:h-9 w-full rounded-pill border border-hairline bg-surface-subtle px-3.5 font-mono text-[16px] text-ink placeholder:text-ink-muted sm:text-xs";

const ZERO_PII_PILLS = [
  "0 name stored",
  "0 phone stored",
  "0 address stored",
  "0 Aadhaar stored",
] as const;

function DecodedJwtStrip({
  decoded,
  sigStatus,
}: {
  decoded: DecodedSettlementJwt;
  sigStatus: JwtSigState;
}) {
  return (
    <div className="py-2 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium text-ink">
          RFC 8037 <code className="font-mono">{decoded.header.alg}</code> PFMS JWT claims
        </span>
        {sigStatus === "verified" || sigStatus === "failed" ? (
          <Verdict
            ok={sigStatus === "verified"}
            label={sigStatus === "verified" ? "EdDSA JWT sig verified" : "EdDSA JWT sig rejected"}
          />
        ) : (
          <span className="font-mono text-ink-muted">Awaiting node pubkey</span>
        )}
      </div>
      <dl className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1 font-mono tabular text-ink-2">
        <div>
          <dt className="inline text-ink-muted">iss </dt>
          <dd className="inline text-ink">{decoded.claims.iss || "chakadola-node"}</dd>
        </div>
        <div>
          <dt className="inline text-ink-muted">amt </dt>
          <dd className="inline font-semibold text-sealed">
            {formatInr(decoded.claims.reward_amount_inr)}
          </dd>
        </div>
        <div className="col-span-2 truncate">
          <dt className="inline text-ink-muted">sub (0 PII) </dt>
          <dd className="inline text-sealed">{shortHash(decoded.claims.sub, 12, 8)}</dd>
        </div>
      </dl>
    </div>
  );
}

/**
 * Zero-PII Rah-Veer (`₹25,000` Good Samaritan DBT) cryptographic verifier (`R-06`, `MV Act Sec 134A`).
 * Explicitly demonstrates that ONLY `SHA-256(pk_B)` is recorded.
 */
export function RahVeerPanel({
  incidentId,
  nodePubkeyHex = null,
  onMinted,
}: {
  incidentId: string | null;
  nodePubkeyHex?: string | null;
  onMinted?: (mintedIncidentId?: string) => void;
}) {
  const { state } = useLive();
  const [mintedList, setMintedList] = useState<LocalMintedRecord[]>([]);
  const [sandboxStatus, setSandboxStatus] = useState<"idle" | "minting" | "done">("idle");
  const [sandboxError, setSandboxError] = useState<string | null>(null);
  const sandboxGuardRef = useRef(false);

  const [piiProbeBusy, setPiiProbeBusy] = useState(false);
  const [piiProbeMsg, setPiiProbeMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const piiProbeGuardRef = useRef(false);

  // Manual API-13 claim verifier state
  const [claimOpen, setClaimOpen] = useState(false);
  const [tokenId, setTokenId] = useState("");
  const [pubkeyHex, setPubkeyHex] = useState("");
  const [challengeNonce, setChallengeNonce] = useState("PFMS-DBT-CHALLENGE-2026-OD");
  const [challengeSig, setChallengeSig] = useState("");
  const [manualBusy, setManualBusy] = useState(false);
  const [manualResult, setManualResult] = useState<ClaimVerifyResponse | null>(null);
  const [manualJwt, setManualJwt] = useState<{
    decoded: DecodedSettlementJwt | null;
    sigStatus: JwtSigState;
  } | null>(null);
  const [manualError, setManualError] = useState<string | null>(null);
  const manualGuardRef = useRef(false);

  const [liveSigs, setLiveSigs] = useState<Record<string, Ed25519Status>>({});
  const sseTokens = state.poa.filter(
    (e) => !incidentId || e.incident_id === incidentId || (e.payload as Obj).incident_id === incidentId,
  );

  // Re-verify any pending settlement JWTs once nodePubkeyHex arrives from Merkle proof
  useEffect(() => {
    if (!nodePubkeyHex) return;
    let cancelled = false;
    void (async () => {
      let changed = false;
      const updated = await Promise.all(
        mintedList.map(async (rec) => {
          if (rec.decodedJwt && rec.jwtSigStatus === "pending") {
            const sigStatus = await verifyEd25519Hex(
              nodePubkeyHex,
              rec.decodedJwt.signingInput,
              rec.decodedJwt.signatureHex,
            );
            changed = true;
            return { ...rec, jwtSigStatus: sigStatus };
          }
          return rec;
        }),
      );
      if (!cancelled && changed) {
        setMintedList(updated);
      }
      if (!cancelled && manualJwt?.decoded && manualJwt.sigStatus === "pending") {
        const sigStatus = await verifyEd25519Hex(
          nodePubkeyHex,
          manualJwt.decoded.signingInput,
          manualJwt.decoded.signatureHex,
        );
        if (!cancelled) {
          setManualJwt({ decoded: manualJwt.decoded, sigStatus });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [nodePubkeyHex, mintedList, manualJwt]);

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
    if (sandboxGuardRef.current) return;
    sandboxGuardRef.current = true;
    setSandboxStatus("minting");
    setSandboxError(null);

    try {
      const targetIncidentId = incidentId ?? fallbackIncidentUuid();
      const identity = await generateEphemeralEd25519();
      const emtUnitId = "OD-108-ALS-001";
      const geohash7 = "tgs5x9m";
      const tsUtc = new Date().toISOString();

      const emtSigned = await apiPost<DemoSignResponse>("/api/v1/rah-veer/demo-emt-sign", {
        incident_id: targetIncidentId,
        bystander_ephemeral_pubkey_hex: identity.publicKeyHex,
        emt_unit_id: emtUnitId,
        handover_geohash7: geohash7,
        handover_timestamp_utc: tsUtc,
      });

      const qrMsg = rahVeerQrMessage(targetIncidentId, identity.publicKeyHex, geohash7, tsUtc);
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
          incident_id: targetIncidentId,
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
        rahVeerEmtMessage(targetIncidentId, identity.publicKeyHashHex, emtUnitId, geohash7, tsUtc),
        minted.emt_ed25519_sig,
      );

      const pfmsNonce = `PFMS-OD-${Date.now().toString(16)}`;
      const pfmsSig = await identity.signUtf8(rahVeerClaimMessage(minted.poa_token_id, pfmsNonce));
      const claim = await apiPost<ClaimVerifyResponse>("/api/v1/rah-veer/verify-claim", {
        poa_token_id: minted.poa_token_id,
        bystander_ephemeral_pubkey_hex: identity.publicKeyHex,
        pfms_challenge_nonce: pfmsNonce,
        challenge_ed25519_sig: pfmsSig,
      });

      const jwtVerdict = await resolveAndVerifySettlementJwt(
        claim.pfms_settlement_attestation_jwt,
        nodePubkeyHex,
        targetIncidentId,
      );

      setTokenId(minted.poa_token_id);
      setPubkeyHex(identity.publicKeyHex);
      setChallengeNonce(pfmsNonce);
      setChallengeSig(pfmsSig);

      setMintedList((prev) => [
        {
          token: minted,
          claim,
          emtSigStatus,
          decodedJwt: jwtVerdict.decoded,
          jwtSigStatus: jwtVerdict.sigStatus,
          mintedAtMs: Date.now(),
        },
        ...prev,
      ]);
      setSandboxStatus("done");
      onMinted?.(targetIncidentId);
    } catch (err) {
      setSandboxError(describeError(err));
      setSandboxStatus("idle");
    } finally {
      sandboxGuardRef.current = false;
    }
  };

  const runPiiRejectionProbe = async () => {
    if (piiProbeGuardRef.current) return;
    piiProbeGuardRef.current = true;
    setPiiProbeBusy(true);
    setPiiProbeMsg(null);
    try {
      await apiPost("/api/v1/rah-veer/poa-handshake", {
        incident_id: incidentId ?? fallbackIncidentUuid(),
        full_name: "Redacted Citizen",
        phone: "9000000000",
      });
      setPiiProbeMsg({ ok: false, text: "Unexpected 2xx response on PII payload" });
    } catch (err) {
      if (err instanceof ApiError && (err.status === 422 || err.status === 400)) {
        setPiiProbeMsg({
          ok: true,
          text: `HTTP ${err.status} confirmed · PII fields rejected by R-06 schema guard`,
        });
      } else {
        setPiiProbeMsg({ ok: false, text: describeError(err) });
      }
    } finally {
      piiProbeGuardRef.current = false;
      setPiiProbeBusy(false);
    }
  };

  const submitManualVerify = async (e: FormEvent) => {
    e.preventDefault();
    if (manualGuardRef.current) return;
    manualGuardRef.current = true;
    setManualBusy(true);
    setManualError(null);
    setManualResult(null);
    setManualJwt(null);
    try {
      const res = await apiPost<ClaimVerifyResponse>("/api/v1/rah-veer/verify-claim", {
        poa_token_id: tokenId.trim(),
        bystander_ephemeral_pubkey_hex: pubkeyHex.trim(),
        pfms_challenge_nonce: challengeNonce.trim(),
        challenge_ed25519_sig: challengeSig.trim(),
      });
      const jwtVerdict = await resolveAndVerifySettlementJwt(
        res.pfms_settlement_attestation_jwt,
        nodePubkeyHex,
        incidentId,
      );
      setManualResult(res);
      setManualJwt(jwtVerdict);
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

        <div className="mt-4 space-y-2">
          <button
            type="button"
            disabled={sandboxStatus === "minting"}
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

          <button
            type="button"
            disabled={piiProbeBusy}
            aria-busy={piiProbeBusy}
            onClick={() => void runPiiRejectionProbe()}
            className={CHIP_GUARD_BTN}
          >
            <span className="col-start-1 row-start-1 invisible inline-flex items-center gap-1.5" aria-hidden="true">
              <ShieldAlert {...ICON} />
              <span>Test HTTP 422 PII guard</span>
            </span>
            <span className="col-start-1 row-start-1 invisible inline-flex items-center gap-1.5" aria-hidden="true">
              <ShieldAlert {...ICON} />
              <span>Probing R-06 guard…</span>
            </span>
            <span className="col-start-1 row-start-1 inline-flex items-center gap-1.5">
              <ShieldAlert {...ICON} />
              <span>{piiProbeBusy ? "Probing R-06 guard…" : "Test HTTP 422 PII guard"}</span>
            </span>
          </button>

          {piiProbeMsg ? (
            <p
              role="status"
              className={`text-xs font-medium ${piiProbeMsg.ok ? "text-sealed" : "text-p1"}`}
            >
              {piiProbeMsg.text}
            </p>
          ) : null}

          {sandboxError ? (
            <p role="alert" className="text-xs font-medium text-p1">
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

                  {rec.decodedJwt ? (
                    <DecodedJwtStrip decoded={rec.decodedJwt} sigStatus={rec.jwtSigStatus} />
                  ) : null}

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
          aria-controls="rv-external-claim-panel"
          onClick={() => setClaimOpen((open) => !open)}
          className="press flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 py-1 text-left font-medium text-ink sm:min-h-0"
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
          id="rv-external-claim-panel"
          data-open={claimOpen ? "true" : "false"}
          aria-hidden={!claimOpen}
          inert={!claimOpen || undefined}
          className={`disclosure-collapse ${
            claimOpen
              ? ""
              : "pointer-events-none [visibility:hidden] [transition:grid-template-rows_280ms_cubic-bezier(0.22,1,0.36,1),opacity_220ms_ease,visibility_0s_linear_280ms]"
          }`}
        >
          <div className="min-h-0 overflow-clip">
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

              {manualJwt?.decoded ? (
                <div className="border-t border-border-subtle pt-1">
                  <DecodedJwtStrip decoded={manualJwt.decoded} sigStatus={manualJwt.sigStatus} />
                </div>
              ) : null}
            </form>
          </div>
        </div>
      </div>
    </Card>
  );
}
