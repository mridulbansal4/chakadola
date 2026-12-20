"use client";
import {
  Activity,
  ArrowUp,
  Lock,
  Navigation,
  Radio,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { SseEnvelope } from "@chakadola/shared-schemas";
import { useLive } from "@/components/live/LiveProvider";
import { Card, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/States";
import { humanizeType, pad2, shortHash } from "@/lib/format";

type FeedCategory = "all" | "clinical" | "routing" | "crypto";
type EventBucket = "clinical" | "routing" | "crypto" | "other";

function categoryOf(type: string): EventBucket {
  if (type.startsWith("incident.") || type.startsWith("triage.")) return "clinical";
  if (type.startsWith("merkle.") || type.startsWith("pmrahat.") || type.startsWith("poa.")) return "crypto";
  if (
    type.startsWith("route.") ||
    type.startsWith("corridor.") ||
    type.startsWith("hospital.") ||
    type.startsWith("ais140.") ||
    type.startsWith("rakshak.")
  ) {
    return "routing";
  }
  return "other";
}

function formatCompactClock(tsMs: number): string {
  const d = new Date(tsMs);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

function summary(ev: SseEnvelope): string {
  const p = (ev.payload ?? {}) as Record<string, unknown>;
  if (ev.type === "merkle.appended") {
    const evt = typeof p.event_type === "string" ? p.event_type.replace(/_/g, " ").toLowerCase() : "leaf";
    const root = typeof p.new_root_hash === "string" ? shortHash(p.new_root_hash, 8, 4) : "";
    return root ? `${evt} · root ${root}` : evt;
  }
  if (ev.type === "route.decided") {
    const opt = typeof p.selected_optimal_hfr === "string" ? p.selected_optimal_hfr : "—";
    const pit = typeof p.stabilize_pitstop_hfr === "string" ? ` via ${p.stabilize_pitstop_hfr}` : "";
    return `optimal ${opt}${pit}`;
  }
  const pick = ["chainage_nh", "selected_optimal_hfr", "junction_id", "case_status", "label", "status", "hfr_id"];
  for (const k of pick) {
    if (typeof p[k] === "string" && p[k]) {
      const val = p[k] as string;
      if (k === "chainage_nh" && val.trim().length < 5) continue;
      return `${k.replace(/_/g, " ")}: ${val}`;
    }
  }
  return ev.incident_id ? `incident ${shortHash(ev.incident_id, 8, 4)}` : "";
}

function cryptoTag(ev: SseEnvelope): string | null {
  const p = (ev.payload ?? {}) as Record<string, unknown>;
  if (typeof p.leaf_index === "number") {
    const h = typeof p.payload_sha256 === "string" ? shortHash(p.payload_sha256, 6, 0) : null;
    return h ? `L${p.leaf_index} · ${h}` : `L${p.leaf_index}`;
  }
  if (typeof p.poa_token_id === "string") return `Ed25519 · ${shortHash(p.poa_token_id, 6, 0)}`;
  if (typeof p.merkle_root_hash === "string" && !p.merkle_root_hash.startsWith("000000")) {
    return `root · ${shortHash(p.merkle_root_hash, 6, 0)}`;
  }
  if (ev.incident_id) return `inc · ${shortHash(ev.incident_id, 6, 0)}`;
  return null;
}

function EventIcon({ type }: { type: string }) {
  const cat = categoryOf(type);
  const cls = "shrink-0 text-ink-icon";
  if (type.startsWith("pmrahat.")) return <ShieldCheck size={16} strokeWidth={1.5} className={cls} aria-hidden="true" />;
  if (cat === "crypto") return <Lock size={16} strokeWidth={1.5} className={cls} aria-hidden="true" />;
  if (type.startsWith("corridor.")) return <Radio size={16} strokeWidth={1.5} className={cls} aria-hidden="true" />;
  if (cat === "routing") return <Navigation size={16} strokeWidth={1.5} className={cls} aria-hidden="true" />;
  return <Activity size={16} strokeWidth={1.5} className={cls} aria-hidden="true" />;
}

function eventStateDotClass(type: string): string | null {
  if (type === "incident.detected") return "bg-p1";
  if (type.startsWith("merkle.") || type.startsWith("pmrahat.") || type.startsWith("poa.")) return "bg-sealed";
  if (type === "route.decided") return "bg-p3";
  return null;
}

/**
 * Live SSE operational event stream with non-intrusive smart scroll pinning (/fix-scroll §2.6):
 * pins only the local list scrollTop (zero page-scroll hijacking), contains overscroll, and avoids 60-item FLIP layout thrash.
 */
export function EventFeed({
  filter,
  title = "Live SSE event stream",
  limit = 60,
}: {
  filter?: (ev: SseEnvelope) => boolean;
  title?: string;
  limit?: number;
}) {
  const { state, stream } = useLive();
  const [cat, setCat] = useState<FeedCategory>("all");
  const listRef = useRef<HTMLOListElement>(null);
  const pinnedTopRef = useRef(true);
  const [pinnedTop, setPinnedTop] = useState(true);
  const [unseenCount, setUnseenCount] = useState(0);
  const prevHeadIdRef = useRef<string | null>(null);

  const events = useMemo(() => {
    const base = filter ? state.events.filter(filter) : state.events;
    const byCat = cat === "all" ? base : base.filter((e) => categoryOf(e.type) === cat);
    return byCat.slice(0, limit);
  }, [state.events, filter, cat, limit]);

  const headId = events[0]?.event_id ?? null;

  useEffect(() => {
    if (!headId || headId === prevHeadIdRef.current) return;
    prevHeadIdRef.current = headId;
    if (pinnedTopRef.current) {
      if (listRef.current) listRef.current.scrollTop = 0;
      setUnseenCount(0);
    } else {
      setUnseenCount((n) => n + 1);
    }
  }, [headId]);

  const handleScroll = () => {
    const el = listRef.current;
    if (!el) return;
    const nearTop = el.scrollTop <= 20;
    pinnedTopRef.current = nearTop;
    setPinnedTop(nearTop);
    if (nearTop) setUnseenCount(0);
  };

  const jumpToLatest = () => {
    if (listRef.current) listRef.current.scrollTop = 0;
    pinnedTopRef.current = true;
    setPinnedTop(true);
    setUnseenCount(0);
  };

  const chips: ReadonlyArray<{ id: FeedCategory; label: string }> = [
    { id: "all", label: "All" },
    { id: "clinical", label: "Crash & ATLS" },
    { id: "routing", label: "Routing" },
    { id: "crypto", label: "Merkle" },
  ];

  return (
    <Card aria-labelledby="feed-title" className="relative flex min-h-0 flex-col overflow-clip p-6">
      <CardTitle
        id="feed-title"
        aside={
          <span className="inline-flex items-center gap-1.5 font-mono tabular text-xs text-ink-muted">
            <span
              aria-hidden="true"
              className={`inline-block size-1.5 rounded-full ${stream === "live" ? "bg-p3" : "bg-ink-muted"}`}
            />
            <span>{state.events.length} frames</span>
          </span>
        }
      >
        {title}
      </CardTitle>

      <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="Filter SSE events">
        {chips.map((c) => {
          const active = cat === c.id;
          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={active}
              onClick={() => setCat(c.id)}
              className={`inline-flex min-h-[44px] cursor-pointer items-center rounded-pill px-3 text-xs font-medium outline-none transition-[transform,background-color,color] duration-150 active:scale-[0.98] motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-[var(--ring-focus)] sm:min-h-0 sm:h-8 ${
                active
                  ? "bg-action text-on-action"
                  : "bg-chip text-ink-2 hover:bg-surface-subtle hover:text-ink-black"
              }`}
            >
              {c.label}
            </button>
          );
        })}
      </div>

      {!pinnedTop && unseenCount > 0 ? (
        <div className="mb-3 flex justify-center">
          <button
            type="button"
            onClick={jumpToLatest}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-pill bg-sky px-3.5 text-xs font-medium text-on-sky outline-none transition-[transform,opacity] duration-150 hover:opacity-92 active:scale-[0.98] motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-[var(--ring-focus)] sm:min-h-0 sm:h-8"
          >
            <ArrowUp size={16} strokeWidth={1.5} aria-hidden="true" />
            <span>Jump to latest · {unseenCount} new</span>
          </button>
        </div>
      ) : null}

      {events.length === 0 ? (
        <EmptyState title={stream === "live" ? "Listening — zero frames yet" : "Awaiting SSE connection"}>
          {stream === "live"
            ? "Real-time frames from /api/v1/stream/events stream here with RFC 6962 Merkle tags."
            : "The SSE command bus reconnects automatically when the gateway answers."}
        </EmptyState>
      ) : (
        <ol
          ref={listRef}
          onScroll={handleScroll}
          tabIndex={0}
          aria-labelledby="feed-title"
          aria-live="polite"
          aria-relevant="additions"
          className="max-h-[460px] min-h-0 flex-1 divide-y divide-border-subtle overflow-y-auto overscroll-contain border-t border-border-subtle outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring-focus)]"
        >
          {events.map((ev) => {
            const tag = cryptoTag(ev);
            const dotCls = eventStateDotClass(ev.type);
            return (
              <li
                key={ev.event_id}
                className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 py-3 text-xs transition-colors duration-150 hover:bg-surface-subtle"
              >
                <span className="mt-0.5 inline-flex items-center gap-2">
                  <EventIcon type={ev.type} />
                  <time
                    className="font-mono tabular text-xs text-ink-muted"
                    dateTime={new Date(ev.ts_ms).toISOString()}
                  >
                    {formatCompactClock(ev.ts_ms)}
                  </time>
                </span>
                <span className="min-w-0">
                  <span className="flex items-center justify-between gap-2">
                    <span className="inline-flex min-w-0 items-center gap-1.5">
                      {dotCls ? (
                        <span aria-hidden="true" className={`inline-block size-1.5 shrink-0 rounded-full ${dotCls}`} />
                      ) : null}
                      <span className="truncate font-medium text-ink">{humanizeType(ev.type)}</span>
                    </span>
                    {tag ? (
                      <span className="shrink-0 font-mono tabular text-[11px] text-ink-muted">
                        {tag}
                      </span>
                    ) : null}
                  </span>
                  <span className="mt-0.5 block truncate text-ink-muted">{summary(ev)}</span>
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}
