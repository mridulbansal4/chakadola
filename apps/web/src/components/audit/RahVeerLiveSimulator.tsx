"use client";

import {
  CheckCircle2,
  ChevronDown,
  Clock,
  FileKey2,
  KeyRound,
  Loader2,
  Lock,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { useRef, useState } from "react";
import type { GoodSamaritanPoAToken } from "@chakadola/shared-schemas";
import { Card, CardTitle } from "@/components/ui/Card";
import { ApiError, apiPost, describeError } from "@/lib/api";
import { formatInr, formatLatency } from "@/lib/format";
import { bytesToHex } from "@/lib/merkle";
import {
  generateEphemeralEd25519,
  rahVeerClaimMessage,
  rahVeerEmtMessage,
  rahVeerQrMessage,
  verifyEd25519Hex,
  type Ed25519Status,
} from "./ed25519";
import { CopyHashRow } from "./ProofViewer";
import { Verdict } from "./Verdict";

const ICON = { size: 16, strokeWidth: 1.5, "aria-hidden": true } as const;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const DEFAULT_EMT_UNIT_ID = "OD-108-ALS-001";
const DEFAULT_HANDOVER_GEOHASH7 = "tgs5x9m";

const SKY_RUN_BTN =
  "press inline-grid min-h-[44px] sm:min-h-0 sm:h-10 cursor-pointer place-items-center rounded-pill border border-transparent bg-sky px-5 text-sm font-semibold " +
  "leading-none whitespace-nowrap text-on-sky hover:brightness-[0.97] " +
  "disabled:cursor-default disabled:opacity-50";

const CHIP_SECONDARY_BTN =
  "press inline-grid min-h-[44px] sm:min-h-0 sm:h-10 cursor-pointer place-items-center rounded-pill border border-transparent bg-chip px-4 text-xs font-medium " +
  "leading-none whitespace-nowrap text-ink hover:bg-surface-subtle hover:text-ink-black " +
  "disabled:cursor-default disabled:opacity-50";

export interface RahVeerLiveSimulatorProps {
  incidentId?: string | null;
  onMinted?: () => void;
}

export interface SettlementJwtHeader {
  alg: string;
  typ: string;
  [k: string]: unknown;
}

export interface SettlementJwtClaims {
  iss: string;
  sub: string;
  poa_token_id?: string;
  incident_id?: string;
  reward_amount_inr: number;
  scheme?: string;
  iat?: number;
  exp: number;
  jti: string;
  [k: string]: unknown;
}

export interface DecodedSettlementJwt {
  header: SettlementJwtHeader;
  claims: SettlementJwtClaims;
  signingInput: string;
  signatureHex: string;
  raw: string;
}

interface DemoEmtSignResponse {
  emt_ed25519_sig: string;
  emt_ed25519_pubkey_hex: string;
  signed_message: string;
  bystander_qr_message_to_sign: string;
  sandbox_only?: boolean;
}

type MintedPoaResponse = GoodSamaritanPoAToken & {
  emt_ed25519_pubkey_hex?: string;
  handover_timestamp_utc?: string;
  node_ed25519_sig?: string;
  minted_at_utc?: string;
  merkle_leaf_index?: number;
  merkle_root_hash?: string;
  pii_stored?: boolean;
};

interface VerifyClaimResponse {
  verified: boolean;
  poa_token_id: string;
  rah_veer_eligible: boolean;
  reward_amount_inr: number;
  cmo_major_trauma_certified?: boolean;
  pfms_settlement_attestation_jwt: string;
  reason?: string;
  sandbox_note?: string;
}

type StepKey = "keygen" | "emtSign" | "poaHandshake" | "verifyClaim";
type StepState = "idle" | "running" | "verified" | "failed";

interface StepTelemetry {
  state: StepState;
  durationUs: number | null;
}

interface SimulationRunResult {
  incidentId: string;
  publicKeyHashHex: string;
  privateKeyExtractable: boolean;
  piiBytesInEdar: number;
  rawPubkeyWithheld: boolean;
  emtUnitId: string;
  handoverGeohash7: string;
  handoverTimestampUtc: string;
  qrMessage: string;
  emtMessage: string;
  pfmsChallengeNonce: string;
  emtSigStatus: Ed25519Status;
  minted: MintedPoaResponse;
  claim: VerifyClaimResponse;
  decodedJwt: DecodedSettlementJwt | null;
  totalDurationUs: number;
}

const INITIAL_STEPS: Record<StepKey, StepTelemetry> = {
  keygen: { state: "idle", durationUs: null },
  emtSign: { state: "idle", durationUs: null },
  poaHandshake: { state: "idle", durationUs: null },
  verifyClaim: { state: "idle", durationUs: null },
};

const PIPELINE_META: ReadonlyArray<{
  key: StepKey;
  stepNum: string;
  title: string;
  endpoint: string;
}> = [
  {
    key: "keygen",
    stepNum: "Step 1",
    title: "WebCrypto Ed25519 keygen",
    endpoint: "extractable: false in RAM",
  },
  {
    key: "emtSign",
    stepNum: "Step 2",
    title: "108 EMT countersign",
    endpoint: "/api/v1/rah-veer/demo-emt-sign",
  },
  {
    key: "poaHandshake",
    stepNum: "Step 3",
    title: "API-12 zero-PII PoA mint",
    endpoint: "/api/v1/rah-veer/poa-handshake",
  },
  {
    key: "verifyClaim",
    stepNum: "Step 4",
    title: "API-13 PFMS settlement",
    endpoint: "/api/v1/rah-veer/verify-claim",
  },
];

function newUuidV4(): string {
  if (typeof globalThis.crypto !== "undefined" && typeof globalThis.crypto.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof globalThis.crypto !== "undefined" && typeof globalThis.crypto.getRandomValues === "function") {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = bytesToHex(bytes);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

function decodeBase64UrlBytes(segment: string): Uint8Array {
  const std = segment.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (std.length % 4)) % 4;
  const padded = `${std}${"=".repeat(padLen)}`;
  const binary = globalThis.atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

/**
 * Decodes a compact RFC 8037 `EdDSA` `settlement_jwt` (`header.payload.signature`)
 * minted by `chakadola_crypto::rah_veer::settlement_jwt`.
 */
export function decodeEdDsaSettlementJwt(jwt: string): DecodedSettlementJwt | null {
  if (!jwt || typeof jwt !== "string") return null;
  const parts = jwt.trim().split(".");
  if (parts.length !== 3) return null;
  const [headerSeg, payloadSeg, sigSeg] = parts;
  if (!headerSeg || !payloadSeg || !sigSeg) return null;

  try {
    const decoder = new TextDecoder("utf-8", { fatal: true });
    const headerObj = JSON.parse(decoder.decode(decodeBase64UrlBytes(headerSeg))) as Record<string, unknown>;
    const claimsObj = JSON.parse(decoder.decode(decodeBase64UrlBytes(payloadSeg))) as Record<string, unknown>;
    const sigBytes = decodeBase64UrlBytes(sigSeg);

    return {
      header: {
        ...headerObj,
        alg: typeof headerObj.alg === "string" ? headerObj.alg : "EdDSA",
        typ: typeof headerObj.typ === "string" ? headerObj.typ : "JWT",
      },
      claims: {
        ...claimsObj,
        iss: typeof claimsObj.iss === "string" ? claimsObj.iss : "",
        sub: typeof claimsObj.sub === "string" ? claimsObj.sub : "",
        poa_token_id: typeof claimsObj.poa_token_id === "string" ? claimsObj.poa_token_id : undefined,
        incident_id: typeof claimsObj.incident_id === "string" ? claimsObj.incident_id : undefined,
        reward_amount_inr:
          typeof claimsObj.reward_amount_inr === "number" ? claimsObj.reward_amount_inr : 25000,
        scheme: typeof claimsObj.scheme === "string" ? claimsObj.scheme : undefined,
        iat: typeof claimsObj.iat === "number" ? claimsObj.iat : undefined,
        exp: typeof claimsObj.exp === "number" ? claimsObj.exp : 0,
        jti: typeof claimsObj.jti === "string" ? claimsObj.jti : "",
      },
      signingInput: `${headerSeg}.${payloadSeg}`,
      signatureHex: bytesToHex(sigBytes),
      raw: jwt.trim(),
    };
  } catch {
    return null;
  }
}

function formatUnixEpochUtc(epochSec: number | undefined): string {
  if (typeof epochSec !== "number" || !Number.isFinite(epochSec) || epochSec <= 0) {
    return "-";
  }
  return new Date(epochSec * 1000).toISOString().replace(".000Z", "Z");
}

/**
 * 1-Click Zero-PII `Rah-Veer` (`₹25,000` Good Samaritan) End-to-End Handshake & PFMS Settlement JWT Simulator.
 * Executes WebCrypto `Ed25519` keygen (`extractable: false`) -> `/api/v1/rah-veer/demo-emt-sign` ->
 * `API-12 /api/v1/rah-veer/poa-handshake` -> `API-13 /api/v1/rah-veer/verify-claim` in one click.
 */
export function RahVeerLiveSimulator({ incidentId, onMinted }: RahVeerLiveSimulatorProps = {}) {
  const [steps, setSteps] = useState<Record<StepKey, StepTelemetry>>(INITIAL_STEPS);
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const [localKeyPreview, setLocalKeyPreview] = useState<{
    publicKeyHashHex: string;
    extractable: boolean;
  } | null>(null);
  const [result, setResult] = useState<SimulationRunResult | null>(null);
  const [rawOpen, setRawOpen] = useState(false);

  const [piiProbeBusy, setPiiProbeBusy] = useState(false);
  const [piiProbeOutcome, setPiiProbeOutcome] = useState<{ ok: boolean; message: string } | null>(null);

  const runGuardRef = useRef(false);
  const piiGuardRef = useRef(false);

  const resolveTargetIncidentId = (): string => {
    const clean = incidentId?.trim() ?? "";
    return UUID_RE.test(clean) ? clean : newUuidV4();
  };

  const runOneClickHandshake = async () => {
    if (runGuardRef.current) return;
    runGuardRef.current = true;
    setRunning(true);
    setRunError(null);
    setSteps({
      keygen: { state: "running", durationUs: null },
      emtSign: { state: "idle", durationUs: null },
      poaHandshake: { state: "idle", durationUs: null },
      verifyClaim: { state: "idle", durationUs: null },
    });

    const tStart = performance.now();
    let activeStep: StepKey = "keygen";

    try {
      const targetIncidentId = resolveTargetIncidentId();
      const emtUnitId = DEFAULT_EMT_UNIT_ID;
      const handoverGeohash7 = DEFAULT_HANDOVER_GEOHASH7;
      const handoverTimestampUtc = new Date().toISOString();

      // Step 1: Non-exportable WebCrypto Ed25519 keygen (extractable: false) + SHA-256(pk_B)
      const t1 = performance.now();
      const identity = await generateEphemeralEd25519();
      const d1Us = (performance.now() - t1) * 1000;
      if (identity.privateKeyExtractable) {
        throw new Error("WebCrypto private key must be non-exportable (extractable: false)");
      }
      setLocalKeyPreview({
        publicKeyHashHex: identity.publicKeyHashHex,
        extractable: identity.privateKeyExtractable,
      });
      setSteps((prev) => ({
        ...prev,
        keygen: { state: "verified", durationUs: d1Us },
        emtSign: { state: "running", durationUs: null },
      }));

      // Step 2: Sandbox 108 EMT Ed25519 countersignature + local sk_B QR signature
      activeStep = "emtSign";
      const t2 = performance.now();
      const emtSigned = await apiPost<DemoEmtSignResponse>("/api/v1/rah-veer/demo-emt-sign", {
        incident_id: targetIncidentId,
        bystander_ephemeral_pubkey_hex: identity.publicKeyHex,
        emt_unit_id: emtUnitId,
        handover_geohash7: handoverGeohash7,
        handover_timestamp_utc: handoverTimestampUtc,
      });
      const qrMessage = rahVeerQrMessage(
        targetIncidentId,
        identity.publicKeyHex,
        handoverGeohash7,
        handoverTimestampUtc,
      );
      const bystanderSig = await identity.signUtf8(qrMessage);
      const d2Us = (performance.now() - t2) * 1000;

      setSteps((prev) => ({
        ...prev,
        emtSign: { state: "verified", durationUs: d2Us },
        poaHandshake: { state: "running", durationUs: null },
      }));

      // Step 3: API-12 Zero-PII PoA handshake (records ONLY SHA-256(pk_B) + T2B Merkle leaf)
      activeStep = "poaHandshake";
      const t3 = performance.now();
      const minted = await apiPost<MintedPoaResponse>(
        "/api/v1/rah-veer/poa-handshake",
        {
          incident_id: targetIncidentId,
          bystander_ephemeral_pubkey_hex: identity.publicKeyHex,
          emt_unit_id: emtUnitId,
          handover_geohash7: handoverGeohash7,
          handover_timestamp_utc: handoverTimestampUtc,
          bystander_ed25519_sig: bystanderSig,
          emt_ed25519_sig: emtSigned.emt_ed25519_sig,
          emt_ed25519_pubkey_hex: emtSigned.emt_ed25519_pubkey_hex,
        },
        true,
      );
      const emtMessage = rahVeerEmtMessage(
        targetIncidentId,
        identity.publicKeyHashHex,
        emtUnitId,
        handoverGeohash7,
        handoverTimestampUtc,
      );
      const emtSigStatus = await verifyEd25519Hex(
        emtSigned.emt_ed25519_pubkey_hex,
        emtMessage,
        minted.emt_ed25519_sig,
      );
      const d3Us = (performance.now() - t3) * 1000;

      setSteps((prev) => ({
        ...prev,
        poaHandshake: { state: "verified", durationUs: d3Us },
        verifyClaim: { state: "running", durationUs: null },
      }));

      // Step 4: API-13 Zero-PII PFMS DBT claim verification & RFC 8037 EdDSA settlement_jwt
      activeStep = "verifyClaim";
      const t4 = performance.now();
      const pfmsChallengeNonce = `PFMS-${newUuidV4().replace(/-/g, "")}`;
      const claimSignedMessage = rahVeerClaimMessage(minted.poa_token_id, pfmsChallengeNonce);
      const challengeSig = await identity.signUtf8(claimSignedMessage);
      const claim = await apiPost<VerifyClaimResponse>("/api/v1/rah-veer/verify-claim", {
        poa_token_id: minted.poa_token_id,
        bystander_ephemeral_pubkey_hex: identity.publicKeyHex,
        pfms_challenge_nonce: pfmsChallengeNonce,
        challenge_ed25519_sig: challengeSig,
      });
      const d4Us = (performance.now() - t4) * 1000;
      const totalDurationUs = (performance.now() - tStart) * 1000;

      const decodedJwt = decodeEdDsaSettlementJwt(claim.pfms_settlement_attestation_jwt);
      const serializedMinted = JSON.stringify(minted).toLowerCase();
      const rawPubkeyWithheld = !serializedMinted.includes(identity.publicKeyHex.toLowerCase());
      const piiBytesInEdar = minted.pii_stored === true ? 1 : 0;

      setSteps((prev) => ({
        ...prev,
        verifyClaim: { state: "verified", durationUs: d4Us },
      }));

      setResult({
        incidentId: minted.incident_id ?? targetIncidentId,
        publicKeyHashHex: minted.ephemeral_pubkey_hash || identity.publicKeyHashHex,
        privateKeyExtractable: identity.privateKeyExtractable,
        piiBytesInEdar,
        rawPubkeyWithheld,
        emtUnitId,
        handoverGeohash7,
        handoverTimestampUtc,
        qrMessage,
        emtMessage,
        pfmsChallengeNonce: claimSignedMessage,
        emtSigStatus,
        minted,
        claim,
        decodedJwt,
        totalDurationUs,
      });

      onMinted?.();
    } catch (err) {
      const failedStep = activeStep;
      setSteps((prev) => ({
        ...prev,
        [failedStep]: { state: "failed", durationUs: null },
      }));
      setRunError(describeError(err));
    } finally {
      runGuardRef.current = false;
      setRunning(false);
    }
  };

  const runZeroPiiGuardProbe = async () => {
    if (piiGuardRef.current) return;
    piiGuardRef.current = true;
    setPiiProbeBusy(true);
    setPiiProbeOutcome(null);

    try {
      const targetIncidentId = resolveTargetIncidentId();
      const identity = await generateEphemeralEd25519();
      const dummySig = await identity.signUtf8("CHK-PII-PROBE");
      await apiPost("/api/v1/rah-veer/poa-handshake", {
        incident_id: targetIncidentId,
        bystander_ephemeral_pubkey_hex: identity.publicKeyHex,
        phone: "9876543210",
        emt_unit_id: DEFAULT_EMT_UNIT_ID,
        handover_geohash7: DEFAULT_HANDOVER_GEOHASH7,
        bystander_ed25519_sig: dummySig,
        emt_ed25519_sig: dummySig,
      });
      setPiiProbeOutcome({
        ok: false,
        message: "Unexpected 2xx response on synthetic PII probe",
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 422) {
        setPiiProbeOutcome({
          ok: true,
          message: "HTTP 422 enforced · synthetic phone field rejected before storage (MV Act Sec 134A)",
        });
      } else {
        setPiiProbeOutcome({
          ok: false,
          message: describeError(err),
        });
      }
    } finally {
      piiGuardRef.current = false;
      setPiiProbeBusy(false);
    }
  };

  const activePkHash = result?.publicKeyHashHex ?? localKeyPreview?.publicKeyHashHex ?? null;
  const decoded = result?.decodedJwt ?? null;
  const subMatchesPkHash = Boolean(
    decoded?.claims.sub && activePkHash && decoded.claims.sub.toLowerCase() === activePkHash.toLowerCase(),
  );
  const ttlSeconds =
    decoded && typeof decoded.claims.iat === "number" && typeof decoded.claims.exp === "number"
      ? decoded.claims.exp - decoded.claims.iat
      : 900;

  return (
    <Card
      data-testid="audit-rahveer-live-sim"
      aria-labelledby="rahveer-live-sim-title"
      className="p-6"
    >
      <CardTitle
        id="rahveer-live-sim-title"
        subtitle="1-click WebCrypto Ed25519 (extractable: false) → demo EMT countersign → API-12 PoA → API-13 PFMS EdDSA settlement JWT"
        aside={
          <span className="inline-flex items-center gap-2 font-mono tabular text-xs text-ink-muted">
            <Lock {...ICON} className="text-ink-icon" />
            <span>₹25,000 DBT · 0 bytes PII in eDAR</span>
          </span>
        }
      >
        Zero-PII Rah-Veer handshake & PFMS settlement simulator
      </CardTitle>

      {/* Primary 1-Click Trigger & Optional Sec 134A HTTP 422 Guard Probe */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            data-testid="rahveer-sim-run-btn"
            disabled={running}
            aria-busy={running}
            onClick={() => void runOneClickHandshake()}
            className={SKY_RUN_BTN}
          >
            <span className="col-start-1 row-start-1 invisible inline-flex items-center gap-2" aria-hidden="true">
              <KeyRound {...ICON} />
              <span>Run 1-click zero-PII handshake</span>
            </span>
            <span className="col-start-1 row-start-1 invisible inline-flex items-center gap-2" aria-hidden="true">
              <Loader2 {...ICON} />
              <span>Running 4-step Ed25519 flow…</span>
            </span>
            <span className="col-start-1 row-start-1 inline-flex items-center gap-2">
              {running ? <Loader2 {...ICON} className="spin" /> : <KeyRound {...ICON} />}
              <span>
                {running ? "Running 4-step Ed25519 flow…" : "Run 1-click zero-PII handshake"}
              </span>
            </span>
          </button>

          <button
            type="button"
            data-testid="rahveer-sim-pii-guard-btn"
            disabled={piiProbeBusy || running}
            aria-busy={piiProbeBusy}
            onClick={() => void runZeroPiiGuardProbe()}
            className={CHIP_SECONDARY_BTN}
          >
            <span className="col-start-1 row-start-1 invisible inline-flex items-center gap-1.5" aria-hidden="true">
              <ShieldCheck {...ICON} className="text-ink-icon" />
              <span>Test HTTP 422 PII guard</span>
            </span>
            <span className="col-start-1 row-start-1 invisible inline-flex items-center gap-1.5" aria-hidden="true">
              <Loader2 {...ICON} className="text-ink-icon" />
              <span>Probing Sec 134A gate…</span>
            </span>
            <span className="col-start-1 row-start-1 inline-flex items-center gap-1.5">
              {piiProbeBusy ? (
                <Loader2 {...ICON} className="spin text-ink-icon" />
              ) : (
                <ShieldCheck {...ICON} className="text-ink-icon" />
              )}
              <span>{piiProbeBusy ? "Probing Sec 134A gate…" : "Test HTTP 422 PII guard"}</span>
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-ink-2">
          {result ? (
            <Verdict
              ok={result.claim.verified && result.claim.rah_veer_eligible}
              label={
                result.claim.rah_veer_eligible
                  ? `Settled · ${formatInr(result.claim.reward_amount_inr)} DBT (${formatLatency(result.totalDurationUs)})`
                  : `Checked · ${result.claim.reason ?? "ineligible"}`
              }
            />
          ) : (
            <span className="font-mono tabular text-ink-muted">
              MoRTH Rah-Veer Cl. 7.1 · MV Act Sec 134A
            </span>
          )}
        </div>
      </div>

      {runError ? (
        <p role="alert" className="mt-3 text-xs font-medium text-p1">
          {runError}
        </p>
      ) : null}

      {piiProbeOutcome ? (
        <p
          role={piiProbeOutcome.ok ? "status" : "alert"}
          className={`mt-3 text-xs font-medium ${piiProbeOutcome.ok ? "text-sealed" : "text-p1"}`}
        >
          {piiProbeOutcome.message}
        </p>
      ) : null}

      {/* 4-Stage Open 1px Architectural Hairline Pipeline Strip (Zero Nested Boxes) */}
      <ol
        aria-label="Zero-PII Rah-Veer cryptographic handshake stages"
        className="mt-4 grid grid-cols-1 divide-y divide-border-subtle border-y border-border-subtle sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x"
      >
        {PIPELINE_META.map((item, idx) => {
          const st = steps[item.key];
          const smBorder =
            idx === 0
              ? "sm:border-b sm:border-r sm:border-border-subtle lg:border-b-0 lg:border-r-0 sm:pr-4 lg:pr-3"
              : idx === 1
                ? "sm:border-b sm:border-border-subtle lg:border-b-0 sm:pl-4 lg:px-3"
                : idx === 2
                  ? "sm:border-r sm:border-border-subtle lg:border-r-0 sm:pr-4 lg:px-3"
                  : "sm:pl-4 lg:pl-3 lg:pr-0";
          return (
            <li
              key={item.key}
              className={`flex flex-col justify-between py-3 transition-colors duration-150 hover:bg-surface-subtle ${smBorder}`.trim()}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono tabular text-xs text-ink-muted">{item.stepNum}</span>
                {st.state === "verified" ? (
                  <CheckCircle2 {...ICON} className="shrink-0 text-sealed" />
                ) : st.state === "running" ? (
                  <Loader2 {...ICON} className="shrink-0 spin text-ink-icon" />
                ) : st.state === "failed" ? (
                  <ShieldAlert {...ICON} className="shrink-0 text-p1" />
                ) : (
                  <Clock {...ICON} className="shrink-0 text-ink-icon" />
                )}
              </div>
              <p className="mt-1 text-xs font-semibold text-ink">{item.title}</p>
              <div className="mt-1 flex items-center justify-between gap-2 font-mono tabular text-xs">
                <span className="truncate text-ink-2" title={item.endpoint}>
                  {item.endpoint}
                </span>
                <span
                  className={
                    st.state === "verified"
                      ? "shrink-0 font-medium text-sealed"
                      : st.state === "failed"
                        ? "shrink-0 font-medium text-p1"
                        : "shrink-0 text-ink-muted"
                  }
                >
                  {st.durationUs !== null
                    ? formatLatency(st.durationUs)
                    : st.state === "running"
                      ? "Running…"
                      : st.state === "failed"
                        ? "Failed"
                        : "Ready"}
                </span>
              </div>
            </li>
          );
        })}
      </ol>

      {/* Zero-PII Attestation & SHA-256(pk_B) Hairline Ledger */}
      <div className="divide-y divide-border-subtle border-b border-border-subtle text-xs">
        <div data-testid="rahveer-sim-pk-hash">
          {activePkHash ? (
            <CopyHashRow
              label="SHA-256(pk_B) recorded in eDAR (0 bytes PII)"
              value={activePkHash}
              tone="sealed"
            />
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div>
                <span className="block text-xs text-ink-2">SHA-256(pk_B) recorded in eDAR</span>
                <span className="mt-0.5 block font-mono tabular text-xs text-ink-muted">
                  Click above to generate ephemeral 32-byte Ed25519 keypair in WebCrypto RAM
                </span>
              </div>
              <span className="font-mono tabular text-xs font-medium text-sealed">0 bytes PII in eDAR</span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 divide-y divide-border-subtle sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="py-2.5 sm:pr-4">
            <span className="block text-ink-muted">eDAR PII footprint</span>
            <span
              data-testid="rahveer-sim-zero-pii-badge"
              className="mt-0.5 block font-mono tabular font-semibold text-sealed"
            >
              {result ? `${result.piiBytesInEdar} bytes PII in eDAR` : "0 bytes PII in eDAR"}
            </span>
            <span className="mt-0.5 block text-ink-2">
              {result?.rawPubkeyWithheld
                ? "pii_stored: false · raw pk_B withheld"
                : "No name, phone, address, or Aadhaar"}
            </span>
          </div>

          <div className="py-2.5 sm:px-4">
            <span className="block text-ink-muted">WebCrypto private key sk_B</span>
            <span className="mt-0.5 block font-mono tabular font-semibold text-ink">
              extractable: {String(result?.privateKeyExtractable ?? localKeyPreview?.extractable ?? false)}
            </span>
            <span className="mt-0.5 block text-ink-2">Non-exportable SubtleCrypto key handle</span>
          </div>

          <div className="py-2.5 sm:pl-4">
            <span className="block text-ink-muted">108 EMT & Merkle attestation</span>
            <span className="mt-0.5 block font-mono tabular font-semibold text-ink">
              {result
                ? `${result.emtUnitId}${
                    typeof result.minted.merkle_leaf_index === "number"
                      ? ` · Leaf ${result.minted.merkle_leaf_index}`
                      : ""
                  }`
                : `${DEFAULT_EMT_UNIT_ID} · geohash7 ${DEFAULT_HANDOVER_GEOHASH7}`}
            </span>
            <span className="mt-0.5 block text-ink-2">
              {result
                ? result.emtSigStatus === "verified"
                  ? "EMT Ed25519 signature verified in browser"
                  : `EMT signature status: ${result.emtSigStatus}`
                : "T2B_POA_HANDSHAKE_MINTED leaf target"}
            </span>
          </div>
        </div>
      </div>

      {/* Decoded RFC 8037 EdDSA settlement_jwt Hairline Ledger */}
      <div data-testid="rahveer-sim-jwt-ledger" className="mt-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
          <span className="inline-flex items-center gap-2 font-semibold text-ink">
            <FileKey2 {...ICON} className="text-ink-icon" />
            <span>Decoded EdDSA settlement_jwt ledger (RFC 8037)</span>
          </span>
          <span className="font-mono tabular text-ink-muted">
            {decoded
              ? `alg: ${decoded.header.alg} · typ: ${decoded.header.typ}`
              : "alg: EdDSA · typ: JWT"}
          </span>
        </div>

        <dl className="divide-y divide-border-subtle border-y border-border-subtle">
          <div className="grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-12 sm:items-baseline sm:gap-3">
            <dt className="font-mono text-ink-muted sm:col-span-4">iss</dt>
            <dd className="min-w-0 font-mono tabular text-ink sm:col-span-8">
              {decoded ? decoded.claims.iss : "chakadola-node"}
              {!decoded ? <span className="ml-2 font-sans text-ink-muted">(node signer)</span> : null}
            </dd>
          </div>

          <div className="grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-12 sm:items-baseline sm:gap-3">
            <dt className="font-mono text-ink-muted sm:col-span-4">sub</dt>
            <dd className="min-w-0 sm:col-span-8">
              <span
                className={`block truncate font-mono tabular ${decoded ? "text-sealed" : "text-ink-muted"}`}
                title={decoded?.claims.sub ?? "SHA-256(pk_B)"}
              >
                {decoded ? decoded.claims.sub : "SHA-256(pk_B) - minted on API-13 claim verification"}
              </span>
              {decoded && subMatchesPkHash ? (
                <span className="mt-0.5 block text-ink-2">
                  Matches SHA-256(pk_B) · zero personal identifiers in JWT subject
                </span>
              ) : null}
            </dd>
          </div>

          <div className="grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-12 sm:items-baseline sm:gap-3">
            <dt className="font-mono text-ink-muted sm:col-span-4">reward_amount_inr</dt>
            <dd className="min-w-0 font-mono tabular font-semibold text-ink sm:col-span-8">
              {decoded ? decoded.claims.reward_amount_inr : 25000}{" "}
              <span className="font-sans font-normal text-ink-2">
                ({formatInr(decoded ? decoded.claims.reward_amount_inr : 25000)} ·{" "}
                {decoded?.claims.scheme ?? "MoRTH Rah-Veer (Good Samaritan)"})
              </span>
            </dd>
          </div>

          <div className="grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-12 sm:items-baseline sm:gap-3">
            <dt className="font-mono text-ink-muted sm:col-span-4">exp</dt>
            <dd className="min-w-0 font-mono tabular text-ink sm:col-span-8">
              {decoded ? (
                <>
                  <span>{decoded.claims.exp}</span>
                  <span className="ml-2 font-sans text-ink-2">
                    ({formatUnixEpochUtc(decoded.claims.exp)} · +{ttlSeconds}s TTL
                    {typeof decoded.claims.iat === "number" ? ` from iat ${decoded.claims.iat}` : ""})
                  </span>
                </>
              ) : (
                <span className="text-ink-muted">iat + 900s (15-minute PFMS DBT settlement window)</span>
              )}
            </dd>
          </div>

          <div className="grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-12 sm:items-baseline sm:gap-3">
            <dt className="font-mono text-ink-muted sm:col-span-4">jti</dt>
            <dd
              className={`min-w-0 truncate font-mono tabular sm:col-span-8 ${decoded ? "text-ink" : "text-ink-muted"}`}
              title={decoded?.claims.jti}
            >
              {decoded ? decoded.claims.jti : "Per-settlement UUID v4 replay guard"}
            </dd>
          </div>

          {decoded?.claims.poa_token_id ? (
            <div className="grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-12 sm:items-baseline sm:gap-3">
              <dt className="font-mono text-ink-muted sm:col-span-4">poa_token_id</dt>
              <dd
                className="min-w-0 truncate font-mono tabular text-ink sm:col-span-8"
                title={decoded.claims.poa_token_id}
              >
                {decoded.claims.poa_token_id}
              </dd>
            </div>
          ) : null}
        </dl>
      </div>

      {/* Smooth min-h-0 CSS Grid 0fr <-> 1fr Disclosure for Raw Compact JWT & Wire Payloads */}
      {result ? (
        <div className="mt-4 text-xs">
          <button
            type="button"
            aria-expanded={rawOpen}
            onClick={() => setRawOpen((open) => !open)}
            className="press flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 py-1 text-left font-medium text-ink hover:text-ink-black sm:min-h-0"
          >
            <span>Inspect compact EdDSA JWT & signed wire transcripts</span>
            <ChevronDown
              {...ICON}
              className={`text-ink-icon transition-transform duration-200 ${rawOpen ? "rotate-180" : ""}`}
            />
          </button>

          <div
            data-open={rawOpen ? "true" : "false"}
            aria-hidden={!rawOpen}
            inert={!rawOpen || undefined}
            className={`disclosure-collapse ${
              rawOpen
                ? ""
                : "pointer-events-none [visibility:hidden] [transition:grid-template-rows_280ms_cubic-bezier(0.22,1,0.36,1),opacity_220ms_ease,visibility_0s_linear_280ms]"
            }`}
          >
            <div className="min-h-0 overflow-clip">
              <div className="mt-2 divide-y divide-border-subtle border-t border-border-subtle">
                {result.claim.pfms_settlement_attestation_jwt ? (
                  <CopyHashRow
                    label="Compact EdDSA settlement_jwt (header.payload.sig)"
                    value={result.claim.pfms_settlement_attestation_jwt}
                    tone="sealed"
                  />
                ) : null}
                {decoded?.signatureHex ? (
                  <CopyHashRow
                    label="Decoded Ed25519 node JWT signature (64 bytes)"
                    value={decoded.signatureHex}
                  />
                ) : null}
                <CopyHashRow
                  label="Bystander QR payload signed by sk_B"
                  value={result.qrMessage}
                />
                <CopyHashRow
                  label="108 EMT countersigned PoA payload"
                  value={result.emtMessage}
                />
                <CopyHashRow
                  label="PFMS challenge nonce signed by sk_B"
                  value={result.pfmsChallengeNonce}
                />
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </Card>
  );
}
