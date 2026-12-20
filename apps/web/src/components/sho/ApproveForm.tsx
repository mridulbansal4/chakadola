"use client";
import { BadgeCheck, FileDown } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { PMRahatPreAuthCase } from "@chakadola/shared-schemas";
import { PillLink } from "@/components/ui/Pill";
import { OFFICER_KEY } from "@/components/shell/use-omnibox";
import { apiPost, describeError } from "@/lib/api";
import { apiUrl } from "@/lib/config";
import { deriveJurisdictionDefaults, type JurisdictionTransferHint } from "./sho-helpers";

const INPUT_CLASS =
  "mt-1 block min-h-[44px] sm:min-h-0 sm:h-10 w-full rounded-pill border border-hairline bg-surface-subtle px-4 font-mono text-[16px] text-ink placeholder:text-ink-muted sm:text-xs";

const SKY_SUBMIT_PILL =
  "press inline-grid min-h-[44px] sm:min-h-0 sm:h-10 cursor-pointer place-items-center rounded-pill border border-transparent bg-sky px-5 text-sm font-semibold " +
  "leading-none whitespace-nowrap text-on-sky hover:brightness-[0.97] " +
  "disabled:cursor-default disabled:opacity-50";

const ICON = { size: 16, strokeWidth: 1.5, "aria-hidden": true } as const;

export function ApproveForm({
  c,
  effectiveNowMs,
  quorumMet = true,
  deadlineLapsed = false,
  dcEscalated = false,
  onApproved,
}: {
  c: PMRahatPreAuthCase & {
    inter_ps_transfer?: JurisdictionTransferHint | null;
    elapsed_unverified_hours?: number;
  };
  effectiveNowMs?: number;
  quorumMet?: boolean;
  deadlineLapsed?: boolean;
  dcEscalated?: boolean;
  onApproved: (next: PMRahatPreAuthCase) => void;
}) {
  const [officer, setOfficer] = useState("");
  const [edar, setEdar] = useState("");
  const [status, setStatus] = useState<"idle" | "approving" | "approved">("idle");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const busyRef = useRef(false);
  const submitBtnRef = useRef<HTMLButtonElement | null>(null);

  const defaults = deriveJurisdictionDefaults(c, null, effectiveNowMs);

  useEffect(() => {
    const saved = typeof window !== "undefined" ? window.localStorage.getItem(OFFICER_KEY) : null;
    const resolved = deriveJurisdictionDefaults(c, saved, effectiveNowMs);
    setOfficer(resolved.defaultOfficerId);
    setEdar(resolved.defaultEdarId);
    setStatus("idle");
    setMsg(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.case_id, c.jurisdiction_ps_code, c.edar_victim_id, defaults.districtCode, defaults.handoffUnlocked]);

  // Alt+A focuses the primary Approve eDAR victim ID pill (ACCESSIBILITY.md §5.1)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === "a") {
        e.preventDefault();
        submitBtnRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busyRef.current) return;
    const cleanOfficer = officer.trim();
    const cleanEdar = edar.trim();
    if (!cleanOfficer || !cleanEdar) return;

    busyRef.current = true;
    setStatus("approving");
    setMsg(null);
    try {
      window.localStorage.setItem(OFFICER_KEY, cleanOfficer);
      const res = await apiPost<PMRahatPreAuthCase>(
        `/api/v1/pm-rahat/${encodeURIComponent(c.case_id)}/police-approve`,
        {
          sho_officer_id: cleanOfficer,
          edar_victim_id: cleanEdar,
        },
        true,
      );
      setStatus("approved");
      setMsg({
        ok: true,
        text: `Approved · ₹1,50,000 NHA TMS 2.0 unlocked (${res?.case_status?.replace(/_/g, " ").toLowerCase() ?? "verified"})`,
      });
      if (res?.case_id) onApproved(res);
    } catch (err) {
      setStatus("idle");
      setMsg({ ok: false, text: describeError(err) });
    } finally {
      busyRef.current = false;
    }
  };

  return (
    <form onSubmit={submit} aria-label="Approve eDAR victim ID" className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-[180px] flex-1">
          <label htmlFor="sho-officer-id" className="block text-xs font-medium text-ink-2">
            SHO ID ({defaults.districtCode})
          </label>
          <input
            id="sho-officer-id"
            required
            value={officer}
            onChange={(e) => setOfficer(e.target.value)}
            placeholder={`OD-POL-SHO-${defaults.districtCode}-014`}
            className={INPUT_CLASS}
          />
        </div>

        <div className="min-w-[180px] flex-1">
          <label htmlFor="sho-edar-victim-id" className="block text-xs font-medium text-ink-2">
            eDAR victim ID
          </label>
          <input
            id="sho-edar-victim-id"
            required
            value={edar}
            onChange={(e) => setEdar(e.target.value)}
            placeholder={defaults.defaultEdarId}
            className={INPUT_CLASS}
          />
        </div>

        <button
          ref={submitBtnRef}
          type="submit"
          disabled={status === "approving" || !officer.trim() || !edar.trim() || !quorumMet || (deadlineLapsed && !dcEscalated)}
          aria-busy={status === "approving"}
          className={SKY_SUBMIT_PILL}
        >
          <span className="col-start-1 row-start-1 invisible inline-flex items-center gap-2" aria-hidden="true">
            <BadgeCheck {...ICON} />
            <span>Approve eDAR victim ID</span>
          </span>
          <span className="col-start-1 row-start-1 invisible inline-flex items-center gap-2" aria-hidden="true">
            <BadgeCheck {...ICON} />
            <span>Signing eDAR leaf…</span>
          </span>
          <span className="col-start-1 row-start-1 inline-flex items-center gap-2">
            <BadgeCheck {...ICON} />
            <span>{status === "approving" ? "Signing eDAR leaf…" : "Approve eDAR victim ID"}</span>
          </span>
        </button>

        <PillLink
          href={apiUrl(`/api/v1/incidents/${encodeURIComponent(c.incident_id)}/bsa63.pdf`)}
          external
          tone="chip"
          size="md"
          className="min-h-[44px] sm:min-h-0"
          icon={<FileDown {...ICON} />}
        >
          BSA Sec 63 PDF
        </PillLink>
      </div>

      {!quorumMet ? (
        <p className="text-xs font-medium text-p2">
          Held under R-05: requires at least 2 orthogonal physical crash sources before 1-tap approval
        </p>
      ) : deadlineLapsed && dcEscalated ? (
        <p className="text-xs font-medium text-p2">
          Clause 7.9 District Collector escalation active — condoned post-window SHO eDAR sign-off remains unlocked
        </p>
      ) : deadlineLapsed ? (
        <p className="text-xs font-medium text-p1">
          Statutory window lapsed without Collector condonation
        </p>
      ) : null}

      {msg ? (
        <p
          role={msg.ok ? "status" : "alert"}
          className={`text-xs font-medium ${msg.ok ? "text-sealed" : "text-p1"}`}
        >
          {msg.text}
        </p>
      ) : null}
    </form>
  );
}
