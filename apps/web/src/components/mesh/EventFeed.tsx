"use client";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { SseEnvelope } from "@chakadola/shared-schemas";
import { Card, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/States";
import { useLive } from "@/components/live/LiveProvider";
import { formatClock, humanizeType, shortHash } from "@/lib/format";

const SPRING = { type: "spring", bounce: 0, duration: 0.35 } as const;

function summary(ev: SseEnvelope): string {
  const p = ev.payload as Record<string, unknown>;
  const pick = ["status", "selected_optimal_hfr", "hfr_id", "junction_id", "case_status", "label", "event_type", "chainage_nh"];
  for (const k of pick) if (typeof p[k] === "string") return `${k.replace(/_/g, " ")}: ${p[k] as string}`;
  return ev.incident_id ? `incident ${shortHash(ev.incident_id, 8, 4)}` : "";
}

export function EventFeed({ filter, title = "Event bus", limit = 60 }: {
  filter?: (ev: SseEnvelope) => boolean;
  title?: string;
  limit?: number;
}) {
  const { state, stream } = useLive();
  const reduce = useReducedMotion();
  const events = (filter ? state.events.filter(filter) : state.events).slice(0, limit);
  return (
    <Card aria-labelledby="feed-title" className="flex min-h-0 flex-col">
      <CardTitle id="feed-title" aside={<span className="font-mono tabular text-xs text-ink-muted">{state.events.length}</span>}>
        {title}
      </CardTitle>
      {events.length === 0 ? (
        <EmptyState title={stream === "live" ? "Listening — no events yet" : "No events received"}>
          {stream === "live"
            ? "Events from /api/v1/stream/events will appear here as they are emitted."
            : "The SSE stream is not connected; it retries automatically."}
        </EmptyState>
      ) : (
        <ol aria-live="polite" aria-relevant="additions" className="-mx-1 min-h-0 flex-1 space-y-0.5 overflow-y-auto">
          <AnimatePresence initial={false}>
            {events.map((ev) => (
              <motion.li
                key={ev.event_id}
                layout={!reduce}
                initial={reduce ? false : { opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={SPRING}
                className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 rounded-[10px] px-1 py-1.5 text-sm"
              >
                <time className="font-mono tabular text-xs text-ink-muted" dateTime={new Date(ev.ts_ms).toISOString()}>
                  {formatClock(ev.ts_ms)}
                </time>
                <span className="min-w-0">
                  <span className="font-medium text-ink">{humanizeType(ev.type)}</span>
                  <span className="block truncate text-xs text-ink-2">{summary(ev)}</span>
                </span>
              </motion.li>
            ))}
          </AnimatePresence>
        </ol>
      )}
    </Card>
  );
}
