/** Orchestrator gateway client (:8080). Every request body passes the zero-PII guard first. */
import type { Lang } from '../clinical/atls_offline';
import { assertNoPii, signMessageHex, toHex, type Keypair, type VerifyClaimBody } from '../crypto/handshake';
import { UUID_RE } from '../lib/env';

export const API_BASE: string = (import.meta.env.VITE_ORCHESTRATOR_API_URL as string | undefined) ?? 'http://localhost:8080';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function getJson<T>(path: string, timeoutMs = 2500): Promise<T> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${API_BASE}${path}`, { method: 'GET', signal: ctrl.signal });
    if (!res.ok) throw new ApiError(`${path} -> HTTP ${res.status}`, res.status);
    return (await res.json()) as T;
  } finally {
    clearTimeout(t);
  }
}

export async function postJson<T>(
  path: string,
  body: object,
  opts: { timeoutMs?: number; kp?: Keypair | null; idempotent?: boolean; idempotencyKey?: string } = {},
): Promise<T> {
  assertNoPii(body);
  const json = JSON.stringify(body);
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (opts.idempotencyKey) {
    headers['Idempotency-Key'] = opts.idempotencyKey;
  } else if (opts.idempotent) {
    headers['Idempotency-Key'] = crypto.randomUUID();
  }
  if (opts.kp) {
    headers['X-Ed25519-Pubkey'] = toHex(opts.kp.publicKey);
    headers['X-Ed25519-Signature'] = await signMessageHex(opts.kp, json);
  }
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 2500);
  try {
    const res = await fetch(`${API_BASE}${path}`, { method: 'POST', headers, body: json, signal: ctrl.signal });
    if (!res.ok) throw new ApiError(`${path} -> HTTP ${res.status}`, res.status);
    return (await res.json()) as T;
  } finally {
    clearTimeout(t);
  }
}

// ---- API-03 ----
export interface MobileSosInput {
  transport_channel: 'HTTPS_PWA' | 'GSM_2G_SMS' | 'BLE_LORA_RELAY';
  lat: number;
  lon: number;
  peak_g: number;
  tcn_crash_confidence: number;
  cancel_window_15s_elapsed: boolean;
  acoustic_crash_prob?: number;
  pre_impact_speed_kmh?: number;
  ephemeral_pubkey_hex?: string;
  sms_body?: string;
}
export interface MobileSosSmsGatewayInput {
  transport_channel: 'GSM_2G_SMS';
  sms_body: string;
  lat?: number;
  lon?: number;
  peak_g?: number;
}
export interface MobileSosResponse {
  incident_id: string | null;
  deduplicated_existing?: boolean;
  trigger_sources: string[];
  trigger_quorum_count?: number;
  initial_atls_opus_prompt_id: string;
  status: string;
  transport_channel?: string;
  decoded_from_sms?: boolean;
}
export const postMobileSos = (
  b: MobileSosInput,
  kp?: Keypair | null,
  opts?: { timeoutMs?: number; idempotencyKey?: string },
) =>
  postJson<MobileSosResponse>('/api/v1/ingest/mobile-sos', b, {
    kp,
    idempotent: true,
    timeoutMs: opts?.timeoutMs,
    idempotencyKey: opts?.idempotencyKey,
  });

export const postSmsGatewaySos = (b: MobileSosSmsGatewayInput, kp?: Keypair | null) =>
  postJson<MobileSosResponse>('/api/v1/ingest/mobile-sos', b, { kp, idempotent: true });

// ---- Incident binding helper (resolves /r/demo-inc or unpersisted local UUIDs before API-04 / API-12) ----
export async function fetchLatestIncidentId(): Promise<string | null> {
  try {
    const raw = await getJson<unknown>('/api/v1/incidents', 2000);
    const list = Array.isArray(raw)
      ? raw
      : raw && typeof raw === 'object' && Array.isArray((raw as { incidents?: unknown }).incidents)
        ? (raw as { incidents: unknown[] }).incidents
        : [];
    for (const item of list) {
      const id = item && typeof item === 'object' ? (item as { incident_id?: unknown }).incident_id : null;
      if (typeof id === 'string' && UUID_RE.test(id)) return id;
    }
  } catch {
    /* gateway offline */
  }
  return null;
}

export async function ensureServerIncidentId(
  currentId: string,
  serverBound: boolean,
  kp?: Keypair | null,
): Promise<string> {
  if (serverBound && UUID_RE.test(currentId)) {
    try {
      await getJson<unknown>(`/api/v1/incidents/${encodeURIComponent(currentId)}`, 1500);
      return currentId;
    } catch {
      /* fall through to latest active incident or sandbox SOS mint */
    }
  }
  const latest = await fetchLatestIncidentId();
  if (latest) return latest;
  const created = await postMobileSos(
    {
      transport_channel: 'HTTPS_PWA',
      lat: 19.92143,
      lon: 85.39421,
      peak_g: 9.4,
      tcn_crash_confidence: 0.94,
      cancel_window_15s_elapsed: true,
      ...(kp ? { ephemeral_pubkey_hex: toHex(kp.publicKey) } : {}),
    },
    kp,
  );
  if (created.incident_id && UUID_RE.test(created.incident_id)) {
    return created.incident_id;
  }
  return currentId;
}

// ---- API-04 ----
export interface VoiceTurnRequest {
  current_fsm_node: string;
  language_code: Lang;
  button_override: 'YES' | 'NO' | 'REPEAT' | null;
  audio_opus_base64: string | null;
}
export interface TriageAssessmentResponse {
  triage_id: string;
  incident_id: string;
  next_fsm_node: string;
  deterministic_opus_prompt_id: string;
  deterministic_display_copy_local?: string;
  extracted_clinical_state: Record<string, unknown>;
  asr_engine_used?: string;
}
export const postVoiceTurn = (incidentId: string, b: VoiceTurnRequest, kp?: Keypair | null) =>
  postJson<TriageAssessmentResponse>(`/api/v1/incidents/${encodeURIComponent(incidentId)}/triage/voice`, b, { kp });

// ---- API-12 (Rah-Veer PoA Handshake + Sandbox 108 EMT Countersigner) ----
export interface DemoEmtSignRequest {
  incident_id: string;
  bystander_ephemeral_pubkey_hex: string;
  emt_unit_id: string;
  handover_geohash7: string;
  handover_timestamp_utc?: string;
}
export interface DemoEmtSignResponse {
  emt_ed25519_sig: string;
  emt_ed25519_pubkey_hex: string;
  signed_message: string;
  sandbox_only: boolean;
}
export interface PoaHandshakeRequest {
  incident_id: string;
  bystander_ephemeral_pubkey_hex: string;
  emt_unit_id: string;
  handover_geohash7: string;
  handover_timestamp_utc?: string;
  bystander_ed25519_sig: string;
  bystander_nonce?: string;
  emt_ed25519_sig: string;
  emt_ed25519_pubkey_hex?: string;
}
export interface PoaTokenResponse {
  poa_token_id: string;
  incident_id: string;
  ephemeral_pubkey_hash: string;
  emt_unit_id: string;
  handover_geohash7: string;
  rah_veer_eligible: boolean;
  merkle_leaf_index?: number;
  merkle_root_hash?: string;
  minted_at_utc: string;
}
export const postDemoEmtSign = (b: DemoEmtSignRequest, kp?: Keypair | null) =>
  postJson<DemoEmtSignResponse>('/api/v1/rah-veer/demo-emt-sign', b, { kp, timeoutMs: 4000 });

export const postPoaHandshake = (b: PoaHandshakeRequest, kp?: Keypair | null) =>
  postJson<PoaTokenResponse>('/api/v1/rah-veer/poa-handshake', b, { kp, idempotent: true, timeoutMs: 6000 });

// ---- API-13 ----
export interface VerifyClaimResponse {
  verified: boolean;
  poa_token_id: string;
  rah_veer_eligible: boolean;
  reward_amount_inr: number;
  cmo_major_trauma_certified?: boolean;
  pfms_settlement_attestation_jwt: string;
  reason?: string;
}
export const postVerifyClaim = (b: VerifyClaimBody, kp?: Keypair | null) =>
  postJson<VerifyClaimResponse>('/api/v1/rah-veer/verify-claim', b, { kp, idempotent: true, timeoutMs: 6000 });

// ---- audio bank ----
export const apiAudioUrl = (lang: Lang, protocolId: string) =>
  `${API_BASE}/api/v1/audio/${lang}/${encodeURIComponent(protocolId)}`;
