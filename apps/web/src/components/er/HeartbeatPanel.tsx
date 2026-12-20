"use client";
import {
  Activity,
  AlertTriangle,
  BedDouble,
  Brain,
  CheckCircle2,
  ChevronDown,
  Droplets,
  HeartPulse,
  Lock,
  ScanLine,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { HospitalFacilityTPL, TPLHeartbeatInput } from "@chakadola/shared-schemas";
import { Badge } from "@/components/ui/Badge";
import { Card, CardTitle } from "@/components/ui/Card";
import { useLive } from "@/components/live/LiveProvider";
import { apiPost, describeError } from "@/lib/api";
import { formatClock, shortHash } from "@/lib/format";
import type { HospitalState } from "@/lib/seed";
import { detectDiversionLosses, resolveFacilityBlood, sha256HexDigest } from "./er-helpers";

type Preset = "green" | "ct_down" | "icu_full" | "custom";
const ICON = { size: 16, strokeWidth: 1.5, "aria-hidden": true } as const;

interface AuditEntry {
  id: string;
  at: number;
  preset: Preset;
  note: string;
  ok: boolean;
  detail: string;
  sha256: string;
  losses: string[];
}

const PRESET_LABEL: Record<Preset, string> = {
  green: "All green",
  ct_down: "CT scanner down",
  icu_full: "ICU ventilators full",
  custom: "Custom shift matrix",
};

const BASE_GRID_BTN =
  "press inline-grid min-h-[44px] sm:min-h-0 sm:h-10 cursor-pointer place-items-center rounded-pill border px-4 text-xs font-semibold leading-none " +
  "whitespace-nowrap disabled:cursor-default disabled:opacity-50";

function buildPresetPayload(
  h: HospitalState,
  preset: Exclude<Preset, "custom">,
  code: string,
  note: string,
): TPLHeartbeatInput & { audit_note?: string } {
  if (h.tpl_tier === "LEVEL_4_CHC") {
    return {
      ct_functional: false,
      neurosurgeon_on_call: false,
      ortho_on_call: false,
      ot_available: false,
      icu_ventilators_free: 0,
      shift_nurse_or_cmo_code: code.trim() || undefined,
      audit_note: note.trim() || "R-02 8-min airway pit-stop bay ready",
    };
  }
  const base = {
    ct_functional: h.ct_functional,
    neurosurgeon_on_call: h.neurosurgeon_on_call,
    ortho_on_call: h.ortho_on_call,
    icu_ventilators_free: h.icu_ventilators_free,
    ot_available: h.ot_available,
  };
  const patch =
    preset === "green"
      ? {
          ct_functional: true,
          neurosurgeon_on_call: true,
          ortho_on_call: true,
          ot_available: true,
          icu_ventilators_free: Math.max(2, h.icu_ventilators_free),
        }
      : preset === "ct_down"
        ? { ct_functional: false }
        : { icu_ventilators_free: 0 };
  return {
    ...base,
    ...patch,
    shift_nurse_or_cmo_code: code.trim() || undefined,
    audit_note: note.trim() || undefined,
  };
}

export function HeartbeatPanel({ hospital }: { hospital: HospitalState }) {
  const { refreshHospitals } = useLive();
  const [code, setCode] = useState("CMO-SHIFT-OD-01");
  const [note, setNote] = useState("");
  const [ctUp, setCtUp] = useState(hospital.ct_functional);
  const [neuroUp, setNeuroUp] = useState(hospital.neurosurgeon_on_call);
  const [orthoUp, setOrthoUp] = useState(hospital.ortho_on_call);
  const [otUp, setOtUp] = useState(hospital.ot_available);
  const [vents, setVents] = useState(hospital.icu_ventilators_free);
  const [busyPreset, setBusyPreset] = useState<Preset | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<{
    preset: Preset;
    payload: TPLHeartbeatInput & { audit_note?: string };
    losses: string[];
  } | null>(null);
  const [log, setLog] = useState<AuditEntry[]>([]);
  const [logOpen, setLogOpen] = useState(false);
  const busyRef = useRef(false);
  const confirmTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const blood = resolveFacilityBlood(hospital);
  const isChc = hospital.tpl_tier === "LEVEL_4_CHC";

  const clearPendingConfirm = () => {
    if (confirmTimerRef.current !== null) {
      clearTimeout(confirmTimerRef.current);
      confirmTimerRef.current = null;
    }
    setPendingConfirm(null);
  };

  useEffect(() => {
    return () => {
      if (confirmTimerRef.current !== null) {
        clearTimeout(confirmTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    clearPendingConfirm();
    setCtUp(hospital.ct_functional);
    setNeuroUp(hospital.neurosurgeon_on_call);
    setOrthoUp(hospital.ortho_on_call);
    setOtUp(hospital.ot_available);
    setVents(hospital.icu_ventilators_free);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    hospital.hfr_id,
    hospital.ct_functional,
    hospital.neurosurgeon_on_call,
    hospital.ortho_on_call,
    hospital.ot_available,
    hospital.icu_ventilators_free,
  ]);

  const commitPayload = async (
    preset: Preset,
    payload: TPLHeartbeatInput & { audit_note?: string },
  ) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusyPreset(preset);
    const losses = detectDiversionLosses(hospital, payload);
    const digest = await sha256HexDigest({
      hfr_id: hospital.hfr_id,
      ...payload,
    });
    try {
      const res = await apiPost<HospitalFacilityTPL & { diversion_logged?: boolean; lost_capabilities?: string[] }>(
        `/api/v1/hospitals/${encodeURIComponent(hospital.hfr_id)}/tpl-heartbeat`,
        payload,
      );
      setCtUp(payload.ct_functional);
      setNeuroUp(payload.neurosurgeon_on_call);
      setOrthoUp(payload.ortho_on_call);
      setOtUp(payload.ot_available);
      setVents(payload.icu_ventilators_free);
      setLog((prev) => [
        {
          id: `${Date.now()}-${preset}`,
          at: Date.now(),
          preset,
          note: note.trim(),
          ok: true,
          detail: `Synced ${res?.last_heartbeat_at ?? "live"}`,
          sha256: digest,
          losses: Array.isArray(res?.lost_capabilities) && res.lost_capabilities.length > 0 ? res.lost_capabilities : losses,
        },
        ...prev,
      ]);
      setLogOpen(true);
      setNote("");
      refreshHospitals();
    } catch (err) {
      setLog((prev) => [
        {
          id: `${Date.now()}-${preset}`,
          at: Date.now(),
          preset,
          note: note.trim(),
          ok: false,
          detail: describeError(err),
          sha256: digest,
          losses,
        },
        ...prev,
      ]);
      setLogOpen(true);
    } finally {
      busyRef.current = false;
      setBusyPreset(null);
    }
  };

  const requestOrCommit = (
    preset: Preset,
    payload: TPLHeartbeatInput & { audit_note?: string },
  ) => {
    if (busyRef.current) return;
    const losses = isChc ? [] : detectDiversionLosses(hospital, payload);
    if (losses.length > 0 && pendingConfirm?.preset !== preset) {
      if (confirmTimerRef.current !== null) clearTimeout(confirmTimerRef.current);
      setPendingConfirm({ preset, payload, losses });
      confirmTimerRef.current = setTimeout(() => {
        setPendingConfirm(null);
        confirmTimerRef.current = null;
      }, 8000);
      return;
    }
    clearPendingConfirm();
    void commitPayload(preset, payload);
  };

  const triggerPreset = (preset: Exclude<Preset, "custom">) => {
    requestOrCommit(preset, buildPresetPayload(hospital, preset, code, note));
  };

  const triggerCustom = () => {
    requestOrCommit("custom", {
      ct_functional: isChc ? false : ctUp,
      neurosurgeon_on_call: isChc ? false : neuroUp,
      ortho_on_call: isChc ? false : orthoUp,
      ot_available: isChc ? false : otUp,
      icu_ventilators_free: isChc ? 0 : vents,
      shift_nurse_or_cmo_code: code.trim() || undefined,
      audit_note: note.trim() || (isChc ? "R-02 8-min airway pit-stop bay sync" : undefined),
    });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "1") {
        e.preventDefault();
        triggerPreset("green");
      } else if (e.key === "2" && !isChc) {
        e.preventDefault();
        triggerPreset("ct_down");
      } else if (e.key === "3" && !isChc) {
        e.preventDefault();
        triggerPreset("icu_full");
      } else if (e.key === "4") {
        e.preventDefault();
        triggerCustom();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hospital, code, note, isChc, ctUp, neuroUp, orthoUp, otUp, vents, pendingConfirm]);

  const capabilityToggles = [
    {
      id: "ct",
      label: "CT scanner",
      active: ctUp,
      onToggle: () => setCtUp((v) => !v),
      statusText: ctUp ? "Functional" : isChc ? "CHC airway bay" : "Down",
      icon: <ScanLine {...ICON} />,
    },
    {
      id: "neuro",
      label: "Neurosurgery",
      active: neuroUp,
      onToggle: () => setNeuroUp((v) => !v),
      statusText: neuroUp ? "On call" : isChc ? "Level-1 onward" : "Off shift",
      icon: <Brain {...ICON} />,
    },
    {
      id: "ortho",
      label: "Orthopaedics",
      active: orthoUp,
      onToggle: () => setOrthoUp((v) => !v),
      statusText: orthoUp ? "On call" : isChc ? "Level-1 onward" : "Off shift",
      icon: <Activity {...ICON} />,
    },
    {
      id: "ot",
      label: "Trauma OT",
      active: otUp,
      onToggle: () => setOtUp((v) => !v),
      statusText: otUp ? "Ready" : isChc ? "480s door bay" : "Occupied",
      icon: <HeartPulse {...ICON} />,
    },
  ] as const;

  return (
    <Card aria-labelledby="hb-title" className="p-6">
      <CardTitle
        id="hb-title"
        subtitle="1-tap capability updates re-solve inbound NH-16 ambulance routes in under 4 ms"
      >
        Shift TPL heartbeat
      </CardTitle>

      {isChc ? (
        <div className="mb-4 flex items-center justify-between gap-2 border-y border-border-subtle py-2.5 text-xs">
          <span className="inline-flex items-center gap-2 font-medium text-p3">
            <CheckCircle2 {...ICON} className="shrink-0 text-p3" />
            R-02 airway pit-stop bay ready · 08:00 (480s) door cap
          </span>
          <span className="font-mono text-ink-muted">No ward admission</span>
        </div>
      ) : null}

      {/* Instant Shift Preset Pills (scoped to Airway Bay on LEVEL_4_CHC, 2-tap diversion guard on Level-1..3) */}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Shift capability presets">
        <button
          type="button"
          disabled={busyPreset !== null}
          aria-busy={busyPreset === "green"}
          onClick={() => triggerPreset("green")}
          className={`${BASE_GRID_BTN} border-transparent bg-sky text-on-sky hover:brightness-[0.97]`}
        >
          <span className="col-start-1 row-start-1 invisible inline-flex items-center gap-1.5" aria-hidden="true">
            <CheckCircle2 {...ICON} />
            <span>{isChc ? "Airway bay ready" : "All green"}</span>
          </span>
          <span className="col-start-1 row-start-1 invisible inline-flex items-center gap-1.5" aria-hidden="true">
            <CheckCircle2 {...ICON} />
            <span>Syncing…</span>
          </span>
          <span className="col-start-1 row-start-1 inline-flex items-center gap-1.5">
            <CheckCircle2 {...ICON} />
            <span>{busyPreset === "green" ? "Syncing…" : isChc ? "Airway bay ready" : "All green"}</span>
          </span>
        </button>

        {!isChc ? (
          <>
            <button
              type="button"
              disabled={busyPreset !== null}
              aria-busy={busyPreset === "ct_down"}
              onClick={() => triggerPreset("ct_down")}
              className={`${BASE_GRID_BTN} border-transparent ${
                pendingConfirm?.preset === "ct_down"
                  ? "bg-tint-p1 text-p1 ring-1 ring-[var(--border-hairline)]"
                  : "bg-chip text-p1 hover:bg-surface-subtle"
              }`}
            >
              <span className="col-start-1 row-start-1 invisible inline-flex items-center gap-1.5" aria-hidden="true">
                <ScanLine {...ICON} />
                <span>Confirm CT down</span>
              </span>
              <span className="col-start-1 row-start-1 invisible inline-flex items-center gap-1.5" aria-hidden="true">
                <ScanLine {...ICON} />
                <span>CT scanner down</span>
              </span>
              <span className="col-start-1 row-start-1 invisible inline-flex items-center gap-1.5" aria-hidden="true">
                <ScanLine {...ICON} />
                <span>Logging…</span>
              </span>
              <span className="col-start-1 row-start-1 inline-flex items-center gap-1.5">
                <ScanLine {...ICON} />
                <span>
                  {busyPreset === "ct_down"
                    ? "Logging…"
                    : pendingConfirm?.preset === "ct_down"
                      ? "Confirm CT down"
                      : "CT scanner down"}
                </span>
              </span>
            </button>

            <button
              type="button"
              disabled={busyPreset !== null}
              aria-busy={busyPreset === "icu_full"}
              onClick={() => triggerPreset("icu_full")}
              className={`${BASE_GRID_BTN} border-transparent ${
                pendingConfirm?.preset === "icu_full"
                  ? "bg-tint-p1 text-p1 ring-1 ring-[var(--border-hairline)]"
                  : "bg-chip text-p1 hover:bg-surface-subtle"
              }`}
            >
              <span className="col-start-1 row-start-1 invisible inline-flex items-center gap-1.5" aria-hidden="true">
                <BedDouble {...ICON} />
                <span>Confirm ICU ventilators full</span>
              </span>
              <span className="col-start-1 row-start-1 invisible inline-flex items-center gap-1.5" aria-hidden="true">
                <BedDouble {...ICON} />
                <span>ICU ventilators full</span>
              </span>
              <span className="col-start-1 row-start-1 invisible inline-flex items-center gap-1.5" aria-hidden="true">
                <BedDouble {...ICON} />
                <span>Logging…</span>
              </span>
              <span className="col-start-1 row-start-1 inline-flex items-center gap-1.5">
                <BedDouble {...ICON} />
                <span>
                  {busyPreset === "icu_full"
                    ? "Logging…"
                    : pendingConfirm?.preset === "icu_full"
                      ? "Confirm ICU ventilators full"
                      : "ICU ventilators full"}
                </span>
              </span>
            </button>
          </>
        ) : null}
      </div>

      {/* 2-Tap Diversion Safety Confirmation Strip (ACCESSIBILITY.md §5.2) */}
      {pendingConfirm ? (
        <div
          role="alert"
          className="mt-3 flex flex-wrap items-center justify-between gap-2.5 border-y border-border-subtle bg-tint-p1 px-4 py-2.5 text-xs"
        >
          <span className="inline-flex items-center gap-2 font-medium text-p1">
            <AlertTriangle {...ICON} className="shrink-0" />
            <span>
              Confirm diversion ({pendingConfirm.losses.join(", ")})? Re-routes inbound 108 units &amp; evicts affected holds
            </span>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="hb-confirm-diversion"
              onClick={() => {
                const target = pendingConfirm;
                clearPendingConfirm();
                void commitPayload(target.preset, target.payload);
              }}
              className="press min-h-[44px] cursor-pointer rounded-pill bg-action px-3.5 text-xs font-semibold text-on-action sm:h-8 sm:min-h-0"
            >
              Confirm diversion
            </button>
            <button
              type="button"
              onClick={clearPendingConfirm}
              className="press min-h-[44px] cursor-pointer rounded-pill bg-surface px-3 text-xs font-medium text-ink hover:bg-surface-subtle sm:h-8 sm:min-h-0"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}

      {/* Scoped CHC Airway-Bay Readout OR Level-1..3 Hairline 2x3 Capability Toggle Matrix */}
      {isChc ? (
        <dl className="mt-5 grid grid-cols-2 border-y border-border-subtle [&>*:nth-child(-n+2)]:border-b [&>*:nth-child(-n+2)]:border-border-subtle [&>*:nth-child(odd)]:border-r [&>*:nth-child(odd)]:border-border-subtle">
          <div className="px-4 py-3.5">
            <dt className="flex items-center gap-2 text-xs text-ink-2">
              <ScanLine {...ICON} className="text-ink-icon" />
              CT scanner
            </dt>
            <dd className="mt-1.5 text-sm font-semibold text-ink-muted">No CT (8m airway bay)</dd>
          </div>
          <div className="px-4 py-3.5">
            <dt className="flex items-center gap-2 text-xs text-ink-2">
              <HeartPulse {...ICON} className="text-ink-icon" />
              Airway pit-stop bay
            </dt>
            <dd className="mt-1.5 text-sm font-semibold text-p3">Ready · 480s door cap</dd>
          </div>
          <div className="px-4 py-3.5">
            <dt className="flex items-center gap-2 text-xs text-ink-2">
              <Brain {...ICON} className="text-ink-icon" />
              Definitive care
            </dt>
            <dd className="mt-1.5 text-sm font-semibold text-ink">Level-1 onward</dd>
          </div>
          <div className="px-4 py-3.5">
            <dt className="flex items-center gap-2 text-xs text-ink-2">
              <Droplets {...ICON} className="text-ink-icon" />
              e-RaktKosh O-neg
            </dt>
            <dd className="mt-1.5 font-mono tabular text-sm font-semibold text-ink">
              {blood.oNegAfterLocks ?? blood.oNeg} u
            </dd>
          </div>
        </dl>
      ) : (
        <div className="mt-5 grid grid-cols-2 border-y border-border-subtle [&>*:nth-child(-n+4)]:border-b [&>*:nth-child(-n+4)]:border-border-subtle [&>*:nth-child(odd)]:border-r [&>*:nth-child(odd)]:border-border-subtle">
          {capabilityToggles.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={item.active}
              onClick={item.onToggle}
              className={`press flex min-h-[44px] cursor-pointer flex-col items-start justify-between px-4 py-3.5 text-left ${
                item.active ? "bg-transparent text-ink hover:bg-surface-subtle" : "bg-tint-p1 text-p1"
              }`}
            >
              <span className="flex items-center gap-2 text-xs text-ink-2">
                <span className="text-ink-icon">{item.icon}</span>
                {item.label}
              </span>
              <span className="mt-1.5 text-sm font-semibold">{item.statusText}</span>
            </button>
          ))}

          <div className="flex flex-col justify-between px-4 py-3.5">
            <label htmlFor="hb-vents-input" className="flex items-center gap-2 text-xs text-ink-2">
              <BedDouble {...ICON} className="text-ink-icon" />
              ICU ventilators
            </label>
            <div className="mt-1.5 flex items-center gap-2">
              <input
                id="hb-vents-input"
                type="number"
                min={0}
                max={40}
                value={vents}
                onChange={(e) => setVents(Math.max(0, Math.min(40, Number(e.target.value) || 0)))}
                className="min-h-[44px] w-16 rounded-pill border border-hairline bg-surface-subtle px-2.5 font-mono tabular text-[16px] font-semibold text-ink sm:h-8 sm:min-h-0 sm:text-sm"
              />
              <span className="text-xs text-ink-2">free</span>
            </div>
          </div>

          <div className="flex flex-col justify-between px-4 py-3.5">
            <span className="flex items-center gap-2 text-xs text-ink-2">
              <Droplets {...ICON} className="text-ink-icon" />
              e-RaktKosh O-neg
            </span>
            <span className="mt-1.5 font-mono tabular text-sm font-semibold text-ink">
              {blood.oNegAfterLocks ?? blood.oNeg} u{" "}
              <span className="font-sans text-xs font-normal text-ink-2">
                ({blood.source === "live" ? "live" : "seed"})
              </span>
            </span>
          </div>
        </div>
      )}

      {/* Compact Shift Credentials + Commit Row */}
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="hb-cmo-code" className="block text-xs font-medium text-ink-2">
            Shift CMO / nurse code
          </label>
          <input
            id="hb-cmo-code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="CMO-SHIFT-OD-01"
            className="mt-1 block min-h-[44px] w-full rounded-pill border border-hairline bg-surface-subtle px-4 font-mono text-[16px] text-ink sm:h-10 sm:min-h-0 sm:text-xs"
          />
        </div>
        <div>
          <label htmlFor="hb-audit-note" className="block text-xs font-medium text-ink-2">
            Audit note (optional)
          </label>
          <input
            id="hb-audit-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="CT gantry maintenance"
            className="mt-1 block min-h-[44px] w-full rounded-pill border border-hairline bg-surface-subtle px-4 text-[16px] text-ink placeholder:text-ink-muted sm:h-10 sm:min-h-0 sm:text-xs"
          />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs text-ink-muted">
          {isChc ? "Alt+1/4 airway sync" : "Alt+1..4 shortcuts · 2-tap confirms diversions"}
        </span>
        <button
          type="button"
          disabled={busyPreset !== null}
          aria-busy={busyPreset === "custom"}
          onClick={triggerCustom}
          className={`${BASE_GRID_BTN} border-transparent bg-action text-on-action hover:opacity-92`}
        >
          <span className="col-start-1 row-start-1 invisible" aria-hidden="true">
            Confirm diversion matrix
          </span>
          <span className="col-start-1 row-start-1 invisible" aria-hidden="true">
            Commit shift matrix
          </span>
          <span className="col-start-1 row-start-1 invisible" aria-hidden="true">
            Committing…
          </span>
          <span className="col-start-1 row-start-1">
            {busyPreset === "custom"
              ? "Committing…"
              : pendingConfirm?.preset === "custom"
                ? "Confirm diversion matrix"
                : "Commit shift matrix"}
          </span>
        </button>
      </div>

      {/* Smooth Compression / Extension SHA-256 Diversion Hash Log */}
      <div className="mt-5 border-t border-border-subtle pt-4 text-xs">
        <button
          type="button"
          aria-expanded={logOpen}
          onClick={() => setLogOpen((open) => !open)}
          className="press flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 py-1 text-left font-medium text-ink sm:min-h-0"
        >
          <span className="inline-flex items-center gap-2">
            <Lock {...ICON} className="text-ink-icon" />
            SHA-256 anti-dumping diversion log (R-03)
          </span>
          <span className="inline-flex items-center gap-1.5 font-mono tabular text-ink-2">
            {log.length}
            <ChevronDown
              {...ICON}
              className={`text-ink-icon transition-transform duration-200 ${logOpen ? "rotate-180" : ""}`}
            />
          </span>
        </button>

        <div
          data-open={logOpen ? "true" : "false"}
          aria-hidden={!logOpen}
          inert={!logOpen || undefined}
          className={`disclosure-collapse ${
            logOpen
              ? ""
              : "pointer-events-none [visibility:hidden] [transition:grid-template-rows_280ms_cubic-bezier(0.22,1,0.36,1),opacity_220ms_ease,visibility_0s_linear_280ms]"
          }`}
        >
          <div className="min-h-0 overflow-clip">
            <div className="pt-2">
              <p className="leading-relaxed text-ink-2">
                Capability downgrades are SHA-256 hashed with the shift officer code and broadcast to active 108 units
              </p>
              {log.length > 0 ? (
                <ol
                  className="mt-3 max-h-40 divide-y divide-border-subtle overflow-y-auto overscroll-contain border-t border-border-subtle"
                  aria-live="polite"
                  aria-label="Session heartbeat SHA-256 audit trail"
                >
                  {log.map((entry) => (
                    <li key={entry.id} className="py-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium text-ink">
                          <span className="font-mono tabular text-ink-2">{formatClock(entry.at).slice(0, 8)}</span>{" "}
                          {PRESET_LABEL[entry.preset]}
                        </span>
                        <Badge tone={entry.ok ? (entry.losses.length > 0 ? "urgent" : "sealed") : "critical"}>
                          {entry.ok ? (entry.losses.length > 0 ? "Diversion" : "Synced") : "Error"}
                        </Badge>
                      </div>
                      <p className={`mt-0.5 ${entry.ok ? "text-ink-2" : "text-p1"}`}>
                        {entry.detail}
                        {entry.losses.length > 0 ? ` · ${entry.losses.join(", ")}` : ""}
                      </p>
                      <p className="mt-0.5 truncate font-mono tabular text-ink-muted">
                        SHA-256 {shortHash(entry.sha256, 12, 8)}
                      </p>
                    </li>
                  ))}
                </ol>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}
