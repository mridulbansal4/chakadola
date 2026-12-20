"use client";
import { AlertTriangle, Check, RadioTower, ScanLine, Stethoscope } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLive } from "@/components/live/LiveProvider";
import { apiPost, describeError } from "@/lib/api";
import type { ChaosFaultState } from "./use-replay";

export const SCB_HFR = "IN0410000001";
export const AIIMS_HFR = "IN0410000009";
export const KIMS_HFR = "IN0410000028";

/**
 * Resolves the primary Level-1 trauma centre along each demo clip's NH-16 sector
 * so toggling CT outage forces a genuine live Level-1 failover on every crash clip.
 */
export function primaryLevel1HfrForClip(clipId: string): { hfrId: string; shortLabel: string } {
  const up = clipId.trim().toUpperCase();
  if (up === "C") {
    return { hfrId: KIMS_HFR, shortLabel: "KIMS CT down" };
  }
  if (up === "A" || up === "B" || up === "D") {
    return { hfrId: AIIMS_HFR, shortLabel: "AIIMS CT down" };
  }
  return { hfrId: SCB_HFR, shortLabel: "SCB CT down" };
}

const ICON = { size: 16, strokeWidth: 1.5, "aria-hidden": true } as const;

interface ChaosToggleProps {
  clipId?: string;
  faults: ChaosFaultState;
  onChange: (next: ChaosFaultState) => void;
  onAfterFlip: (next: ChaosFaultState) => void;
  disabled?: boolean;
}

/**
 * Compact 9999px Chaos Fault Injection Pills for the single-bar Simulator control strip.
 * Calm tonal surface highlight on hover (0px movement), crisp press feedback on pointer-down,
 * and automatic CT restoration on clip switch or unmount so hospital state never leaks.
 */
export function ChaosToggle({ clipId = "B", faults, onChange, onAfterFlip, disabled }: ChaosToggleProps) {
  const { refreshHospitals } = useLive();
  const [pendingCt, setPendingCt] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ctLockRef = useRef(false);
  const disabledHfrsRef = useRef<Set<string>>(new Set());

  const target = primaryLevel1HfrForClip(clipId);

  useEffect(() => {
    return () => {
      if (disabledHfrsRef.current.size === 0) return;
      const toRestore = [...disabledHfrsRef.current];
      disabledHfrsRef.current.clear();
      for (const hfr of toRestore) {
        void apiPost("/api/v1/simulator/chaos", { hfr_id: hfr, ct_functional: true }).catch(() => undefined);
      }
    };
  }, []);

  useEffect(() => {
    if (!faults.ctDown) return;
    if (disabledHfrsRef.current.has(target.hfrId) && disabledHfrsRef.current.size === 1) return;
    const stale = [...disabledHfrsRef.current].filter((h) => h !== target.hfrId);
    for (const hfr of stale) {
      disabledHfrsRef.current.delete(hfr);
      void apiPost("/api/v1/simulator/chaos", { hfr_id: hfr, ct_functional: true }).catch(() => undefined);
    }
    if (!disabledHfrsRef.current.has(target.hfrId)) {
      disabledHfrsRef.current.add(target.hfrId);
      void apiPost("/api/v1/simulator/chaos", { hfr_id: target.hfrId, ct_functional: false })
        .then(() => refreshHospitals())
        .catch(() => undefined);
    }
  }, [faults.ctDown, refreshHospitals, target.hfrId]);

  const toggleCut4g = () => {
    if (disabled) return;
    const next: ChaosFaultState = { ...faults, cut4g: !faults.cut4g };
    onChange(next);
    onAfterFlip(next);
  };

  const toggleAirwayPitstop = () => {
    if (disabled) return;
    const next: ChaosFaultState = { ...faults, airwayPitstop: !faults.airwayPitstop };
    onChange(next);
    onAfterFlip(next);
  };

  const togglePrimaryCt = async () => {
    if (disabled || ctLockRef.current) return;
    ctLockRef.current = true;
    const nextDown = !faults.ctDown;
    setPendingCt(true);
    setError(null);
    try {
      if (nextDown) {
        await apiPost("/api/v1/simulator/chaos", { hfr_id: target.hfrId, ct_functional: false });
        disabledHfrsRef.current.add(target.hfrId);
      } else {
        const toRestore = new Set<string>([target.hfrId, ...disabledHfrsRef.current]);
        disabledHfrsRef.current.clear();
        await Promise.all(
          [...toRestore].map((hfr) => apiPost("/api/v1/simulator/chaos", { hfr_id: hfr, ct_functional: true })),
        );
      }
      const next: ChaosFaultState = { ...faults, ctDown: nextDown };
      onChange(next);
      refreshHospitals();
      onAfterFlip(next);
    } catch (err) {
      setError(describeError(err));
    } finally {
      ctLockRef.current = false;
      setPendingCt(false);
    }
  };

  const busy = Boolean(disabled || pendingCt);

  const pillClass = (active: boolean, variant: "neutral" | "critical" | "urgent") => {
    const base =
      "press inline-flex min-h-[44px] sm:h-8 sm:min-h-0 cursor-pointer items-center gap-1.5 rounded-pill border px-3 text-xs font-medium " +
      "transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)] " +
      "disabled:cursor-default disabled:opacity-50";
    if (!active) {
      return `${base} border-transparent bg-chip text-ink-2 hover:bg-surface-subtle hover:text-ink-black`;
    }
    if (variant === "critical") {
      return `${base} border-p1/40 bg-tint-p1 text-p1`;
    }
    if (variant === "urgent") {
      return `${base} border-p2/40 bg-tint-p2 text-p2`;
    }
    return `${base} border-transparent bg-action text-on-action`;
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs font-medium text-ink-muted">Chaos</span>
      <div role="group" aria-label="Chaos fault injection controls" className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          aria-pressed={faults.cut4g}
          disabled={busy}
          onClick={toggleCut4g}
          data-testid="chaos-cut-4g"
          className={pillClass(faults.cut4g, "neutral")}
        >
          {faults.cut4g ? <Check {...ICON} /> : <RadioTower {...ICON} className="text-ink-icon" />}
          <span>Cut 4G</span>
        </button>

        <button
          type="button"
          aria-pressed={faults.ctDown}
          aria-busy={pendingCt}
          disabled={busy}
          onClick={() => void togglePrimaryCt()}
          data-testid="chaos-scb-ct"
          className={pillClass(faults.ctDown, "critical")}
        >
          {faults.ctDown ? <AlertTriangle {...ICON} /> : <ScanLine {...ICON} className="text-ink-icon" />}
          <span>{target.shortLabel}</span>
        </button>

        <button
          type="button"
          aria-pressed={faults.airwayPitstop}
          disabled={busy}
          onClick={toggleAirwayPitstop}
          data-testid="chaos-airway-pitstop"
          className={pillClass(faults.airwayPitstop, "urgent")}
        >
          {faults.airwayPitstop ? <Check {...ICON} /> : <Stethoscope {...ICON} className="text-ink-icon" />}
          <span>Airway → 8m pit-stop</span>
        </button>
      </div>

      {error ? (
        <span role="alert" className="text-xs text-p1">
          {error}
        </span>
      ) : null}
    </div>
  );
}
