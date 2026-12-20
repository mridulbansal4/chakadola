/** Orchestrator gateway client (:8080). Every request body passes the zero-PII guard first. */
import { assertNoPii, signMessageHex, toHex, type Keypair, type VerifyClaimBody } from '../crypto/handshake';
import type { Lang } from '../clinical/atls_offline';

export const API_BASE: string = (import.meta.env.VITE_ORCHESTRATOR_API_URL as string | undefined) ?? 'http://localhost:8080';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function postJson<T>(
  path: string,
  body: object,
  opts: { timeoutMs?: number; kp?: Keypair | null; idempotent?: boolean } = {},
): Promise<T> {
  assertNoPii(body);
  const json = JSON.stringify(body);
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (opts.idempotent) headers['Idempotency-Key'] = crypto.randomUUID();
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
}
export interface MobileSosResponse {
  incident_id: string | null;
  deduplicated_existing?: boolean;
  trigger_sources: string[];
  initial_atls_opus_prompt_id: string;
  status: string;
}
export const postMobileSos = (b: MobileSosInput, kp?: Keypair | null) =>
  postJson<MobileSosResponse>('/api/v1/ingest/mobile-sos', b, { kp, idempotent: true });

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

// ---- API-13 ----
export interface VerifyClaimResponse {
  verified: boolean;
  poa_token_id: string;
  rah_veer_eligible: boolean;
  reward_amount_inr: number;
  cmo_major_trauma_certified?: boolean;
  pfms_settlement_attestation_jwt: string;
}
export const postVerifyClaim = (b: VerifyClaimBody, kp?: Keypair | null) =>
  postJson<VerifyClaimResponse>('/api/v1/rah-veer/verify-claim', b, { kp, timeoutMs: 6000 });

// ---- audio bank ----
export const apiAudioUrl = (lang: Lang, protocolId: string) =>
  `${API_BASE}/api/v1/audio/${lang}/${encodeURIComponent(protocolId)}`;
