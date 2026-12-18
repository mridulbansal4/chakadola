"use client";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { formatTPlus } from "@/lib/format";
import type { TimelineStep } from "@/lib/replay";

const SPRING = { type: "spring", bounce: 0, duration: 0.35 } as const;

/** Steps reveal on an accelerated playback clock (1 real second ≈ 6 simulated minutes). */
export function Timeline({ steps, runKey, tone }: { steps: TimelineStep[]; runKey: string; tone: "legacy" | "chakadola" }) {
  const reduce = useReducedMotion();
  const [clock, setClock] = useState(0);
  const end = steps.length ? steps[steps.length - 1]!.t_min : 0;

  useEffect(() => {
    if (reduce) {
      setClock(Number.POSITIVE_INFINITY);
      return;
    }
    setClock(0);
    const start = performance.now();
    let raf = 0;
    const tick = () => {
      const t = ((performance.now() - start) / 1000) * 6;
      setClock(t);
      if (t <= end) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [runKey, end, reduce]);

  if (!steps.length) return <p className="text-sm text-ink-muted">No timeline steps reported for this lane.</p>;
  const dot = tone === "legacy" ? "bg-p2" : "bg-indigo";
  return (
    <ol className="relative space-y-2 border-l border-hairline pl-4" aria-label={`${tone} timeline`}>
      {steps.map((s, i) => {
        const shown = clock >= s.t_min;
        return (
          <motion.li
            key={`${s.t_min}-${i}`}
            initial={false}
            animate={{ opacity: shown ? 1 : 0.25, x: shown || reduce ? 0 : -4 }}
            transition={SPRING}
            className="relative text-sm"
          >
            <span aria-hidden className={`absolute -left-[21px] top-1.5 size-2.5 rounded-full ${shown ? dot : "bg-chip"}`} />
            <span className="font-mono tabular text-xs text-ink-muted">{formatTPlus(s.t_min)}</span>{" "}
            <span className="text-ink">{s.label}</span>
          </motion.li>
        );
      })}
    </ol>
  );
}
