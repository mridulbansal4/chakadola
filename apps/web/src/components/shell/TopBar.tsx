"use client";
import { ClipboardCheck, Menu } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type RefObject } from "react";
import { useLive } from "@/components/live/LiveProvider";
import { EyeEmblem } from "./EyeEmblem";
import { Omnibox } from "./Omnibox";
import { ThemeToggle } from "./ThemeToggle";

function formatIstClock(nowMs: number): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(new Date(nowMs));
}

function formatGoldenHourElapsed(firstTsMs: number | undefined, nowMs: number): string | null {
  if (typeof firstTsMs !== "number" || !Number.isFinite(firstTsMs) || firstTsMs <= 0) return null;
  const sec = Math.max(0, Math.floor((nowMs - firstTsMs) / 1000));
  const mm = String(Math.floor(sec / 60)).padStart(2, "0");
  const ss = String(sec % 60).padStart(2, "0");
  return `T+${mm}:${ss}`;
}

export function TopBar({
  mobileOpen = false,
  onOpenMobile,
  mobileTriggerRef,
  onOpenJudgeVerify,
  judgeTriggerRef,
}: {
  mobileOpen?: boolean;
  onOpenMobile?: () => void;
  mobileTriggerRef?: RefObject<HTMLButtonElement | null>;
  onOpenJudgeVerify?: () => void;
  judgeTriggerRef?: RefObject<HTMLButtonElement | null>;
}) {
  const { stream, health, active, hospitals } = useLive();
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      if (!document.hidden) setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const tplReadyCount = hospitals.filter((h) => h.ct_functional && h.neurosurgeon_on_call).length;
  const isLive = stream === "live" || health.ok;
  const leadIncident = active[0];
  const goldenClock = nowMs !== null ? formatGoldenHourElapsed(leadIncident?.first_ts_ms, nowMs) : null;

  return (
    <header className="relative z-30 shrink-0 px-6 py-2.5 md:py-0 lg:px-10">
      <div className="mx-auto grid w-full max-w-[1440px] grid-cols-[1fr_auto] items-center gap-3 md:h-16 md:grid-cols-[auto_minmax(0,1fr)_auto] md:gap-5">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          {onOpenMobile ? (
            <button
              ref={mobileTriggerRef}
              type="button"
              onClick={onOpenMobile}
              aria-expanded={mobileOpen}
              aria-label="Open navigation menu"
              className="surface-elevated press inline-flex size-9 shrink-0 items-center justify-center rounded-pill text-ink hover:bg-chip lg:hidden"
            >
              <Menu size={18} strokeWidth={1.75} aria-hidden="true" />
            </button>
          ) : null}

          <Link href="/" aria-label="Chakadola home" className="inline-flex shrink-0 items-center lg:hidden">
            <EyeEmblem active={active.length > 0} size={28} />
          </Link>

          <div
            aria-live="polite"
            className="inline-flex min-w-0 items-center gap-2 text-[13px] leading-5 text-ink-muted whitespace-nowrap"
          >
            <span
              aria-hidden="true"
              className={`inline-block size-2 shrink-0 rounded-pill ${isLive ? "bg-p3" : "bg-p2"}`}
            />
            <span>
              {isLive ? "Live" : "Seed"} ·{" "}
              <span className="font-mono tabular font-medium text-ink-2">
                {tplReadyCount}/{hospitals.length}
              </span>
              <span className="hidden sm:inline"> TPL ready</span>
            </span>
          </div>

          {active.length > 0 ? (
            <Link
              href="/console"
              className="press inline-flex h-6 shrink-0 items-center gap-1.5 rounded-pill bg-tint-p1 px-2.5 font-mono tabular text-xs font-medium text-p1 whitespace-nowrap"
            >
              <span>{active.length} P1</span>
              {goldenClock ? <span className="hidden sm:inline">· {goldenClock}</span> : null}
            </Link>
          ) : null}
        </div>

        <div className="order-3 col-span-2 min-w-0 md:order-none md:col-span-1">
          <Omnibox />
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2 sm:gap-2.5">
          <span className="hidden font-mono tabular text-xs text-ink-muted whitespace-nowrap xl:inline">
            {nowMs !== null ? `${formatIstClock(nowMs)} IST` : "samay1.nic.in"}
          </span>

          {onOpenJudgeVerify ? (
            <button
              ref={judgeTriggerRef}
              type="button"
              onClick={onOpenJudgeVerify}
              className="press inline-flex h-9 min-h-[36px] min-w-[36px] items-center justify-center gap-2 rounded-pill border border-hairline bg-surface px-2.5 text-[13px] leading-5 font-medium text-ink hover:bg-chip sm:px-3.5"
            >
              <ClipboardCheck size={15} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-ink-icon" />
              <span className="sr-only sm:not-sr-only">Judge verify</span>
              <kbd
                aria-hidden="true"
                className="hidden rounded-pill bg-chip px-1.5 py-0.5 font-mono text-[11px] leading-4 text-ink-muted md:inline"
              >
                ⌘J
              </kbd>
            </button>
          ) : null}

          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
