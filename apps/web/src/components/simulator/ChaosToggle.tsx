"use client";
import { ScanLine } from "lucide-react";
import { useState } from "react";
import { apiPost, describeError } from "@/lib/api";
import { useLive } from "@/components/live/LiveProvider";

export const SCB_HFR = "IN0410000001";

/** Flips SCB CT functional state via POST /api/v1/simulator/chaos, then asks the parent to re-run. */
export function ChaosToggle({ chaos, onChange, onAfterFlip, disabled }: {
  chaos: boolean;
  onChange: (v: boolean) => void;
  onAfterFlip: (down: boolean) => void;
  disabled?: boolean;
}) {
  const { refreshHospitals } = useLive();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const flip = async () => {
    const next = !chaos;
    setPending(true);
    setError(null);
    try {
      await apiPost("/api/v1/simulator/chaos", { hfr_id: SCB_HFR, ct_functional: !next });
      onChange(next);
      refreshHospitals();
      onAfterFlip(next);
    } catch (err) {
      setError(describeError(err));
    } finally {
      setPending(false);
    }
  };

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        role="switch"
        aria-checked={chaos}
        onClick={() => void flip()}
        disabled={disabled || pending}
        className={`press inline-flex h-11 items-center gap-2 rounded-pill border px-4 text-sm font-medium disabled:opacity-50 ${
          chaos ? "border-p1 bg-surface text-p1" : "border-hairline bg-surface text-ink"
        }`}
      >
        <ScanLine size={16} strokeWidth={1.75} aria-hidden />
        {chaos ? "SCB CT scanner down — restore" : "Flip SCB CT scanner down"}
      </button>
      {error ? <span role="alert" className="text-sm text-p1">{error}</span> : null}
    </span>
  );
}
