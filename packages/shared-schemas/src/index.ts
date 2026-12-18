// Hand-written convenience aliases over the generated OpenAPI types (src/openapi.ts).
import type { components, paths } from "./openapi";

export type { components, paths };
type S = components["schemas"];

export type CrashIncident = S["CrashIncident"];
export type KinematicMOIEvidence = S["KinematicMOIEvidence"];
export type HospitalFacilityTPL = S["HospitalFacilityTPL"];
export type TPLHeartbeatInput = S["TPLHeartbeatInput"];
export type BloodStockSnapshot = S["BloodStockSnapshot"];
export type AmbulanceUnit = S["AmbulanceUnit"];
export type RoutingDecision = S["RoutingDecision"];
export type RakshakResponder = S["RakshakResponder"];
export type PreAlertRequest = S["PreAlertRequest"];
export type PreAlertResponse = S["PreAlertResponse"];
export type GoodSamaritanPoAToken = S["GoodSamaritanPoAToken"];
export type PMRahatPreAuthCase = S["PMRahatPreAuthCase"];
export type MerkleAuditLeaf = S["MerkleAuditLeaf"];
export type GreenCorridorSignalLease = S["GreenCorridorSignalLease"];
export type ProblemDetails = S["ProblemDetails"];

export type MerkleProofResponse =
  paths["/api/v1/incidents/{incident_id}/merkle-proof"]["get"]["responses"]["200"]["content"]["application/json"];
export type SimulatorReplayRequest = NonNullable<
  paths["/api/v1/simulator/replay"]["post"]["requestBody"]
>["content"]["application/json"];
export type SimulatorReplayResponse =
  paths["/api/v1/simulator/replay"]["post"]["responses"]["200"]["content"]["application/json"];
export type PoliceApproveRequest = NonNullable<
  paths["/api/v1/pm-rahat/{case_id}/police-approve"]["post"]["requestBody"]
>["content"]["application/json"];

/** API-18 SSE envelope (see .agent/CONTRACTS.md). */
export type SseEventType =
  | "incident.detected"
  | "incident.updated"
  | "triage.updated"
  | "route.decided"
  | "rakshak.dispatched"
  | "hospital.tpl_updated"
  | "hospital.prealert"
  | "corridor.preempted"
  | "pmrahat.case_updated"
  | "poa.minted"
  | "merkle.appended"
  | "ais140.packet"
  | "simulator.step";

export interface SseEnvelope<P = Record<string, unknown>> {
  event_id: string;
  type: SseEventType | string;
  incident_id: string | null;
  ts_ms: number;
  payload: P;
}
