"use client";
import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { useLive } from "@/components/live/LiveProvider";
import { apiPost, describeError } from "@/lib/api";
import { findHospital } from "@/lib/hospitals";
import { OMNIBOX_EXAMPLES, parseCommand } from "@/lib/omnibox";
import { JUDGE_VERIFY_OPEN_EVENT } from "./JudgeVerifyModal";

export const OFFICER_KEY = "chakadola.sho_officer_id";

export interface OmniResult {
  tone: "ok" | "error" | "info";
  text: string;
}

/** Executes parsed omnibox intents against the gateway (or navigates to the owning screen) with a ref busy lock. */
export function useOmnibox() {
  const router = useRouter();
  const { hospitals, refreshHospitals } = useLive();
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [result, setResult] = useState<OmniResult | null>(null);

  const run = useCallback(
    async (input: string) => {
      if (busyRef.current) return;
      const intent = parseCommand(input);
      busyRef.current = true;
      setBusy(true);
      try {
        switch (intent.kind) {
          case "judge_verify":
            window.dispatchEvent(new CustomEvent(JUDGE_VERIFY_OPEN_EVENT));
            setResult({ tone: "info", text: "Opened CoERS jury quick-verify checklist" });
            break;
          case "replay":
            router.push(`/simulator?clip=${intent.clip}&run=1`);
            setResult({ tone: "info", text: `Opening judge simulator and replaying clip ${intent.clip}` });
            break;
          case "ct": {
            const h = findHospital(hospitals, intent.hospitalQuery);
            if (!h) {
              setResult({ tone: "error", text: `No hospital matches "${intent.hospitalQuery}"` });
              break;
            }
            await apiPost("/api/v1/simulator/chaos", { hfr_id: h.hfr_id, ct_functional: intent.functional });
            refreshHospitals();
            setResult({ tone: "ok", text: `${h.name}: CT marked ${intent.functional ? "functional" : "down"}` });
            break;
          }
          case "approve": {
            const officer = window.localStorage.getItem(OFFICER_KEY);
            if (!officer || !intent.edarVictimId) {
              router.push(`/sho?case=${encodeURIComponent(intent.caseId)}`);
              setResult({
                tone: "info",
                text: "Officer ID or eDAR victim ID missing — opened the SHO desk to complete approval",
              });
              break;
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
            break;
          }
          case "audit":
            router.push(`/audit?incident=${encodeURIComponent(intent.incidentId)}`);
            setResult({ tone: "info", text: "Opening audit explorer" });
            break;
          case "navigate":
            router.push(intent.href);
            setResult({ tone: "info", text: `Opening ${intent.label}` });
            break;
          case "help":
            setResult({ tone: "info", text: `Try: ${OMNIBOX_EXAMPLES.join(" · ")}` });
            break;
          default:
            setResult({ tone: "error", text: `Unrecognised command. Try: ${OMNIBOX_EXAMPLES.join(" · ")}` });
        }
      } catch (err) {
        setResult({ tone: "error", text: describeError(err) });
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [router, hospitals, refreshHospitals],
  );

  return { run, busy, result, clear: () => setResult(null) };
}
