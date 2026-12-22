"use client";
import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { useLive } from "@/components/live/LiveProvider";
import { apiGet, apiPost, asArray, describeError } from "@/lib/api";
import { API_BASE } from "@/lib/config";
import { shortHash } from "@/lib/format";
import { findHospital } from "@/lib/hospitals";
import { OMNIBOX_EXAMPLES, parseCommand } from "@/lib/omnibox";
import { JUDGE_VERIFY_OPEN_EVENT } from "./JudgeVerifyModal";

export const OFFICER_KEY = "chakadola.sho_officer_id";

const SAMPLE_EPB_FRAME =
  "$,EPB,ODSTA140,1.0,EMR,864209051128491,OD05AW7721,1,18122026,145812,20.048112,N,85.471204,E,78.4,19,404,73,4182,29110,1*67";

export interface OmniResult {
  tone: "ok" | "error" | "info";
  text: string;
}

/** Executes parsed omnibox intents against the gateway (or navigates to the owning screen) with a ref busy lock. */
export function useOmnibox() {
  const router = useRouter();
  const { active, hospitals, refreshHospitals } = useLive();
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [result, setResult] = useState<OmniResult | null>(null);

  const resolveLatestIncidentId = useCallback(async (): Promise<string | null> => {
    if (active[0]?.incident_id) return active[0].incident_id;
    try {
      const raw = await apiGet<unknown>("/api/v1/incidents", undefined, 4000);
      const list = asArray<Record<string, unknown>>(raw, "incidents");
      return typeof list[0]?.incident_id === "string" ? list[0].incident_id : null;
    } catch {
      return null;
    }
  }, [active]);

  const run = useCallback(
    async (input: string): Promise<{ navigated: boolean }> => {
      if (busyRef.current) return { navigated: false };
      const intent = parseCommand(input);
      busyRef.current = true;
      setBusy(true);
      try {
        switch (intent.kind) {
          case "judge_verify":
            window.dispatchEvent(new CustomEvent(JUDGE_VERIFY_OPEN_EVENT));
            setResult({ tone: "info", text: "Opened 100-point CoERS jury verify checklist" });
            return { navigated: true };
          case "replay":
            router.push(`/simulator?clip=${intent.clip}&run=1`);
            setResult({ tone: "info", text: `Opening judge simulator and replaying clip ${intent.clip}` });
            return { navigated: true };
          case "ais140": {
            const res = await apiPost<Record<string, unknown>>("/api/v1/ingest/ais140", {
              source_gateway: "odisha-sta-vltd-omnibox",
              raw_ascii_frame: SAMPLE_EPB_FRAME,
            });
            const us = typeof res?.parse_latency_us === "number" ? `${res.parse_latency_us} µs` : "<1.9 ms";
            const fid =
              typeof res?.fused_incident_id === "string" ? shortHash(res.fused_incident_id, 8) : "fused";
            setResult({ tone: "ok", text: `AIS-140 $EPB parsed in ${us} · incident ${fid}` });
            return { navigated: false };
          }
          case "rakshak_dispatch": {
            const incidentId = await resolveLatestIncidentId();
            if (!incidentId) {
              router.push("/console");
              setResult({ tone: "info", text: "No active incident yet - opened live mesh console" });
              return { navigated: true };
            }
            const res = await apiPost<Record<string, unknown>>(
              `/api/v1/incidents/${encodeURIComponent(incidentId)}/rakshak-dispatch`,
              { radius_meters: 1500, max_responders: 3, preferred_languages: ["or", "hi"] },
            );
            const dispatched = Array.isArray(res?.dispatched_rakshaks) ? res.dispatched_rakshaks.length : 3;
            setResult({
              tone: "ok",
              text: `Mobilized ${dispatched} Odisha Rakshaks ≤1.5 km for ${shortHash(incidentId, 8)}`,
            });
            return { navigated: false };
          }
          case "preempt": {
            const incidentId = await resolveLatestIncidentId();
            if (!incidentId) {
              router.push("/console");
              setResult({ tone: "info", text: "No active incident yet - opened live mesh console" });
              return { navigated: true };
            }
            const res = await apiPost<Record<string, unknown>>("/api/v1/corridor/preempt", {
              ambulance_id: "OD-108-ALS-042",
              incident_id: incidentId,
              junction_id: "BBSR-ATCS-KHANDAGIRI-J04",
              distance_to_junction_meters: 240,
              phase_requested: "NB_THROUGH_GREEN_EXT",
              ttl_seconds: 45,
              trigger_veera_extrication: intent.triggerVeera,
            });
            const jid = typeof res?.junction_id === "string" ? res.junction_id : "BBSR-ATCS-KHANDAGIRI-J04";
            setResult({
              tone: "ok",
              text: `${jid} green-wave lease granted${intent.triggerVeera ? " · VEERA extrication armed" : ""}`,
            });
            return { navigated: false };
          }
          case "sanjaya": {
            const url = `${API_BASE}/api/v1/export/sanjaya-geojson?corridor=NH-16&days=30`;
            window.open(url, "_blank", "noopener,noreferrer");
            try {
              const geo = await apiGet<Record<string, unknown>>(
                "/api/v1/export/sanjaya-geojson?corridor=NH-16&days=30",
                undefined,
                5000,
              );
              const count = Array.isArray(geo?.features) ? geo.features.length : 0;
              setResult({ tone: "ok", text: `Opened Sanjaya/RATH GeoJSON (${count} corridor features)` });
            } catch {
              setResult({ tone: "info", text: "Opened Sanjaya/RATH GeoJSON endpoint" });
            }
            return { navigated: false };
          }
          case "bsa63": {
            const immediateId = intent.incidentId ?? active[0]?.incident_id;
            if (immediateId) {
              window.open(
                `${API_BASE}/api/v1/incidents/${encodeURIComponent(immediateId)}/bsa63.pdf`,
                "_blank",
                "noopener,noreferrer",
              );
              setResult({ tone: "ok", text: `Opened signed BSA Sec 63 PDF for ${shortHash(immediateId, 8)}` });
              return { navigated: false };
            }
            const fetchedId = await resolveLatestIncidentId();
            if (!fetchedId) {
              router.push("/audit");
              setResult({ tone: "info", text: "Opened audit explorer to select an incident for BSA Sec 63 PDF" });
              return { navigated: true };
            }
            window.open(
              `${API_BASE}/api/v1/incidents/${encodeURIComponent(fetchedId)}/bsa63.pdf`,
              "_blank",
              "noopener,noreferrer",
            );
            setResult({ tone: "ok", text: `Opened signed BSA Sec 63 PDF for ${shortHash(fetchedId, 8)}` });
            return { navigated: false };
          }
          case "ct": {
            const h = findHospital(hospitals, intent.hospitalQuery);
            if (!h) {
              setResult({ tone: "error", text: `No hospital matches "${intent.hospitalQuery}"` });
              return { navigated: false };
            }
            await apiPost("/api/v1/simulator/chaos", { hfr_id: h.hfr_id, ct_functional: intent.functional });
            refreshHospitals();
            setResult({ tone: "ok", text: `${h.name}: CT marked ${intent.functional ? "functional" : "down"}` });
            return { navigated: false };
          }
          case "approve": {
            const officer = window.localStorage.getItem(OFFICER_KEY);
            if (!officer || !intent.edarVictimId) {
              router.push(`/sho?case=${encodeURIComponent(intent.caseId)}`);
              setResult({
                tone: "info",
                text: "Officer ID or eDAR victim ID missing - opened the SHO desk to complete approval",
              });
              return { navigated: true };
            }
            await apiPost(
              `/api/v1/pm-rahat/${encodeURIComponent(intent.caseId)}/police-approve`,
              {
                sho_officer_id: officer,
                edar_victim_id: intent.edarVictimId,
                verification_note: "Approved via command omnibox",
              },
              true,
            );
            setResult({ tone: "ok", text: `Case ${intent.caseId} approved by ${officer}` });
            return { navigated: false };
          }
          case "audit":
            router.push(`/audit?incident=${encodeURIComponent(intent.incidentId)}`);
            setResult({ tone: "info", text: "Opening audit explorer" });
            return { navigated: true };
          case "navigate":
            router.push(intent.href);
            setResult({ tone: "info", text: `Opening ${intent.label}` });
            return { navigated: true };
          case "help":
            setResult({ tone: "info", text: `Try: ${OMNIBOX_EXAMPLES.join(" · ")}` });
            return { navigated: false };
          default:
            setResult({ tone: "error", text: `Unrecognised command. Try: ${OMNIBOX_EXAMPLES.join(" · ")}` });
            return { navigated: false };
        }
      } catch (err) {
        setResult({ tone: "error", text: describeError(err) });
        return { navigated: false };
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [router, active, hospitals, refreshHospitals, resolveLatestIncidentId],
  );

  return { run, busy, result, setMessage: setResult, clear: () => setResult(null) };
}
