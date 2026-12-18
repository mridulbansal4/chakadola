"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Radio, Server } from "lucide-react";
import { useLive, type StreamStatus } from "@/components/live/LiveProvider";
import { EyeEmblem } from "./EyeEmblem";
import { NAV_ITEMS } from "./nav";
import { ThemeToggle } from "./ThemeToggle";

const STREAM_LABEL: Record<StreamStatus, string> = {
  connecting: "Event bus connecting",
  live: "Event bus live",
  reconnecting: "Event bus offline · retrying",
  unsupported: "Event bus unsupported in this browser",
};

function Dot({ tone }: { tone: "ok" | "warn" | "idle" }) {
  const cls = tone === "ok" ? "bg-p3" : tone === "warn" ? "bg-p2" : "bg-ink-muted";
  return <span aria-hidden className={`inline-block size-2 rounded-full ${cls}`} />;
}

export function TopBar() {
  const { stream, health, active } = useLive();
  const pathname = usePathname();
  const mode = typeof health.data?.dpi_adapter_mode === "string" ? health.data.dpi_adapter_mode : null;
  return (
    <header className="flex flex-col gap-2 px-5 pt-4 pb-2 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 lg:hidden">
          <EyeEmblem active={active.length > 0} size={32} />
          <span className="font-display text-[22px] tracking-[-0.025em]">Chakadola</span>
        </div>
        <ul aria-label="System status" className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-ink-2">
          <li className="inline-flex items-center gap-2" aria-live="polite">
            <Radio size={16} strokeWidth={1.75} aria-hidden />
            <Dot tone={stream === "live" ? "ok" : stream === "connecting" ? "idle" : "warn"} />
            {STREAM_LABEL[stream]}
          </li>
          <li className="inline-flex items-center gap-2">
            <Server size={16} strokeWidth={1.75} aria-hidden />
            <Dot tone={!health.checked ? "idle" : health.ok ? "ok" : "warn"} />
            {!health.checked ? "Gateway checking" : health.ok ? "Gateway :8080 healthy" : "Gateway offline"}
            {mode ? <span className="font-mono tabular text-xs text-ink-muted">{mode}</span> : null}
          </li>
          <li className="inline-flex items-center gap-2">
            <Dot tone={active.length > 0 ? "warn" : "idle"} />
            <span className="font-mono tabular">{active.length}</span> active incident{active.length === 1 ? "" : "s"}
          </li>
        </ul>
        <ThemeToggle />
      </div>
      <nav aria-label="Primary (compact)" className="-mx-1 flex gap-1.5 overflow-x-auto pb-1 lg:hidden">
        {NAV_ITEMS.map(({ href, label }) => {
          const current = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={current ? "page" : undefined}
              className={`press shrink-0 rounded-pill border px-3.5 py-2 text-sm font-medium ${
                current ? "border-hairline bg-surface text-indigo" : "border-transparent text-ink-2"
              }`}
            >
              {label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
