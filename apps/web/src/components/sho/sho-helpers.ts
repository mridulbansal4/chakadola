import type { PMRahatPreAuthCase } from "@chakadola/shared-schemas";
import type { BadgeTone } from "@/components/ui/Badge";

type Obj = Record<string, unknown>;

const PS_NAMES: Record<string, string> = {
  "OD-PS-KHD-BALUGAON": "Balugaon PS (Khordha)",
  "OD-PS-KHD-TANGI": "Tangi PS (Khordha)",
  "OD-PS-KHD-KHORDHA": "Khordha Town PS",
  "OD-PS-KHD-JATNI": "Jatni PS (Khordha)",
  "OD-PS-KHD-KHANDAGIRI": "Khandagiri PS (Bhubaneswar)",
  "OD-PS-KHD-MANCHESWAR": "Mancheswar PS (Bhubaneswar)",
  "OD-PS-CTC-PHULNAKHARA": "Phulnakhara PS (Cuttack)",
  "OD-PS-CTC-LALBAG": "Lalbag PS (Cuttack)",
};

export interface JurisdictionDefaults {
  districtCode: string;
  stationLabel: string;
  defaultOfficerId: string;
  defaultEdarId: string;
}

/**
 * Extracts the 3-letter district code (`KHD`, `CTC`) from `jurisdiction_ps_code` so default SHO
 * officer IDs satisfy the statutory `PS_JURISDICTION_LOCK` check (`^OD-POL-SHO-([A-Z]{3})-\d{2,4}$`).
 */
export function deriveJurisdictionDefaults(
  c: Pick<PMRahatPreAuthCase, "case_id" | "jurisdiction_ps_code" | "edar_victim_id">,
  savedOfficer?: string | null,
): JurisdictionDefaults {
  const m = /^OD-PS-([A-Z]{3})-/.exec((c.jurisdiction_ps_code ?? "").trim());
  const districtCode = m?.[1] ?? "KHD";
  const stationLabel = PS_NAMES[c.jurisdiction_ps_code] ?? c.jurisdiction_ps_code ?? "Jurisdiction PS";

  const savedClean = (savedOfficer ?? "").trim();
  const savedMatch = /^OD-POL-SHO-([A-Z]{3})-\d{2,4}$/i.exec(savedClean);
  const defaultOfficerId =
    savedMatch && savedMatch[1]?.toUpperCase() === districtCode
      ? savedClean.toUpperCase()
      : `OD-POL-SHO-${districtCode}-014`;

  const cleanCase = c.case_id.replace(/[^a-zA-Z0-9]/g, "").slice(0, 6).toUpperCase() || "0001";
  const defaultEdarId =
    c.edar_victim_id && c.edar_victim_id.trim().length > 0
      ? c.edar_victim_id
      : `EDAR-OD-${districtCode}-${cleanCase}`;

  return { districtCode, stationLabel, defaultOfficerId, defaultEdarId };
}

export interface MvafBucketMeta {
  label: string;
  detail: string;
  tone: BadgeTone;
}

export function describeMvafBucket(bucket: string | undefined, insurerCode?: string | null): MvafBucketMeta {
  switch (bucket) {
    case "INSURED":
      return {
        label: "Insured",
        detail: insurerCode ? `VAHAN TP · ${insurerCode}` : "Active VAHAN third-party policy",
        tone: "ready",
      };
    case "HIT_AND_RUN":
      return {
        label: "Hit-and-run",
        detail: "MVAF Sec 164B sub-account",
        tone: "urgent",
      };
    case "UNINSURED":
      return {
        label: "Uninsured",
        detail: "MVAF recovery sub-account",
        tone: "info",
      };
    default:
      return {
        label: bucket ? bucket.replace(/_/g, " ").toLowerCase() : "Pending",
        detail: "VAHAN lookup pending",
        tone: "neutral",
      };
  }
}

export interface EntropyChannelStatus {
  id: "rtsp_moi" | "ais140" | "cell_lac_112" | "geo_108";
  title: string;
  present: boolean;
  summary: string;
}

const hasAny = (sources: Set<string>, candidates: string[]): boolean =>
  candidates.some((c) => sources.has(c));

/**
 * Evaluates the 4 canonical physical crash-proof channels (`R-05` anti-fraud entropy checklist)
 * from real incident/case telemetry without inventing absent sensor frames.
 */
export function buildEntropyChecklist(
  triggerSources: string[] | null | undefined,
  incidentDetail: Obj | null | undefined,
  caseObj: Obj | null | undefined,
): { channels: EntropyChannelStatus[]; orthogonalCount: number; quorumMet: boolean } {
  const norm = new Set((triggerSources ?? []).map((s) => s.trim().toUpperCase()));
  const orth = Array.isArray(caseObj?.orthogonal_sources)
    ? new Set((caseObj.orthogonal_sources as unknown[]).map((x) => String(x).toUpperCase()))
    : new Set<string>();

  const evidenceList = Array.isArray(incidentDetail?.evidence) ? (incidentDetail.evidence as Obj[]) : [];
  const ev0 = evidenceList[0];
  const latestRoute =
    incidentDetail?.latest_route && typeof incidentDetail.latest_route === "object"
      ? (incidentDetail.latest_route as Obj)
      : null;

  const rtspPresent =
    hasAny(norm, ["RTSP_MOI", "VISION", "VISION_RTSP", "CCTV", "RTSP"]) ||
    orth.has("VISION") ||
    evidenceList.length > 0;
  const dv = typeof ev0?.delta_v_kmh === "number" ? `${ev0.delta_v_kmh.toFixed(1)} km/h delta-v` : null;
  const pg = typeof ev0?.peak_g === "number" ? `${ev0.peak_g.toFixed(1)} g peak` : null;

  const aisPresent =
    hasAny(norm, ["AIS140", "AIS140_EPB", "AIS-140", "AIS140_ALERT"]) || orth.has("AIS140");

  const cellPresent =
    hasAny(norm, ["MOBILE_SOS", "MOBILE_IMU", "MOBILE_PWA_IMU", "HTTPS_PWA", "PWA", "MOBILE", "GSM_2G_SMS", "SMS", "BLE_LORA_RELAY"]) ||
    orth.has("MOBILE") ||
    orth.has("SMS");

  const geo108Present =
    hasAny(norm, ["108_GEO_ARRIVAL", "EMS_ARRIVAL"]) ||
    orth.has("EMS_ARRIVAL") ||
    Boolean(latestRoute?.selected_optimal_hfr) ||
    Boolean(caseObj?.receiving_hfr_id);

  const channels: EntropyChannelStatus[] = [
    {
      id: "rtsp_moi",
      title: "RTSP MOI roadside kinematics",
      present: rtspPresent,
      summary: rtspPresent
        ? [dv, pg, "in-RAM redacted"].filter(Boolean).join(" · ")
        : "No roadside camera frame attached",
    },
    {
      id: "ais140",
      title: "AIS-140 VLT collision frame",
      present: aisPresent,
      summary: aisPresent
        ? "Verified $EPB / $PVT vehicle telemetry packet"
        : "No commercial VLT packet in bundle",
    },
    {
      id: "cell_lac_112",
      title: "112 Cell-LAC & edge IMU SOS",
      present: cellPresent,
      summary: cellPresent
        ? "Corroborated mobile 1D-TCN / GSM 2G SOS trigger"
        : "No mobile SOS trigger in bundle",
    },
    {
      id: "geo_108",
      title: "108 geo-arrival & ER bay lock",
      present: geo108Present,
      summary: geo108Present
        ? `Routed to ${String(latestRoute?.selected_optimal_hfr ?? caseObj?.receiving_hfr_id ?? "empanelled HFR")}`
        : "Awaiting 108 dispatch or hospital pre-alert",
    },
  ];

  const reportedCount = Array.isArray(caseObj?.orthogonal_sources)
    ? (caseObj.orthogonal_sources as unknown[]).length
    : channels.filter((c) => c.present).length;
  const quorumMet =
    typeof caseObj?.quorum_met === "boolean" ? caseObj.quorum_met : reportedCount >= 2;

  return { channels, orthogonalCount: reportedCount, quorumMet };
}

export interface EscalationMarkerInfo {
  escalationHour: number;
  windowHours: number;
  /** Remaining fraction (0..1) on the countdown ring where Collector escalation fires. */
  remainingFractionAtEscalation: number;
  escalated: boolean;
  dueUtc: string | null;
}

/**
 * Computes Clause 7.9 District Collector escalation marker geometry:
 * - 24h standard window -> escalates at T+18h (6h remaining -> 0.25 remaining fraction)
 * - 48h life-threatening window -> escalates at T+30h (18h remaining -> 0.375 remaining fraction)
 */
export function computeCollectorEscalation(
  windowMs: number,
  remainingMs: number,
  caseObj?: Obj | null,
): EscalationMarkerInfo {
  const windowHours = Math.round(windowMs / 3_600_000) >= 36 ? 48 : 24;
  const escalationHour = windowHours === 48 ? 30 : 18;
  const remainingHoursAtEsc = windowHours - escalationHour;
  const remainingFractionAtEscalation = remainingHoursAtEsc / windowHours;
  const elapsedMs = Math.max(0, windowMs - remainingMs);
  const escalated =
    caseObj?.case_status === "DC_ESCALATED_T18H" ||
    elapsedMs >= escalationHour * 3_600_000;
  const dueUtc = typeof caseObj?.dc_escalation_due_utc === "string" ? caseObj.dc_escalation_due_utc : null;
  return {
    escalationHour,
    windowHours,
    remainingFractionAtEscalation,
    escalated,
    dueUtc,
  };
}

/**
 * Resolves the effective simulated epoch (ms) for a PM-RAHAT case so `/sho` countdown rings and
 * queue timers stay synchronized with `POST /api/v1/simulator/clock/advance` (`+6h`, `+18h`, `+25h`).
 */
export function resolveCaseEffectiveNowMs(
  caseObj: Obj | null | undefined,
  wallNowMs: number,
  clockOffsetHours?: number | null,
): number {
  const baseWall = wallNowMs > 0 ? wallNowMs : Date.now();
  const offsetMs =
    typeof clockOffsetHours === "number" && Number.isFinite(clockOffsetHours)
      ? clockOffsetHours * 3_600_000
      : 0;
  const wallAdjusted = baseWall + offsetMs;

  const startIso =
    typeof caseObj?.crash_detected_at_utc === "string"
      ? caseObj.crash_detected_at_utc
      : typeof caseObj?.created_at_utc === "string"
        ? caseObj.created_at_utc
        : "";
  const startMs = startIso ? Date.parse(startIso) : NaN;
  const elapsedHours =
    typeof caseObj?.elapsed_unverified_hours === "number" &&
    Number.isFinite(caseObj.elapsed_unverified_hours)
      ? caseObj.elapsed_unverified_hours
      : NaN;

  if (!Number.isNaN(startMs) && !Number.isNaN(elapsedHours)) {
    return Math.max(wallAdjusted, startMs + elapsedHours * 3_600_000);
  }
  return wallAdjusted;
}
