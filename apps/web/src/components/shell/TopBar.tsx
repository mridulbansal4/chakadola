"use client";
import { ClipboardCheck, Code2, Globe, Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type RefObject } from "react";
import { useLive } from "@/components/live/LiveProvider";
import { SUBMISSION_LINKS } from "@/lib/config";
import { countTplReady } from "@/lib/hospitals";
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
  scrolled = false,
  mobileOpen = false,
  onOpenMobile,
  mobileTriggerRef,
  onOpenJudgeVerify,
  judgeTriggerRef,
}: {
  scrolled?: boolean;
  mobileOpen?: boolean;
  onOpenMobile?: () => void;
  mobileTriggerRef?: RefObject<HTMLButtonElement | null>;
  onOpenJudgeVerify?: () => void;
  judgeTriggerRef?: RefObject<HTMLButtonElement | null>;
}) {
  const pathname = usePathname();
  const { stream, health, active, criticalP1, hospitals } = useLive();
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      if (!document.hidden) setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const tpl = countTplReady(hospitals);
  const isLive = stream === "live" || health.ok;
  const offsetHours =
    typeof health.data?.clock_offset_hours === "number" && Number.isFinite(health.data.clock_offset_hours)
      ? health.data.clock_offset_hours
      : 0;
  const effectiveNowMs = nowMs !== null ? nowMs + offsetHours * 3_600_000 : null;
  const leadIncident = criticalP1[0] ?? active[0];
  const goldenClock =
    effectiveNowMs !== null ? formatGoldenHourElapsed(leadIncident?.first_ts_ms, effectiveNowMs) : null;

  return (
    <header
      className={`relative z-30 shrink-0 border-b px-4 py-2 transition-[opacity,background-color,border-color] duration-200 ease-out sm:px-6 md:h-16 md:py-0 lg:px-10 ${
        scrolled ? "glass border-border-subtle" : "border-transparent bg-transparent"
      }`}
    >
      <div className="mx-auto grid h-full w-full max-w-[1440px] grid-cols-[1fr_auto] items-center gap-2 sm:gap-3 md:grid-cols-[auto_minmax(0,1fr)_auto] md:gap-4">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          {onOpenMobile ? (
            <button
              ref={mobileTriggerRef}
              type="button"
              onClick={onOpenMobile}
              aria-expanded={mobileOpen}
              aria-label="Open navigation menu"
              className="surface-elevated press inline-flex size-11 shrink-0 items-center justify-center rounded-pill text-ink-icon hover:bg-chip hover:text-ink-black sm:size-9 lg:hidden"
            >
              <Menu size={18} strokeWidth={1.5} aria-hidden="true" />
            </button>
          ) : null}

          <Link
            href="/"
            aria-label="Chakadola home"
            className="inline-flex min-h-[44px] shrink-0 items-center sm:min-h-0 lg:hidden"
          >
            <EyeEmblem active={criticalP1.length > 0} size={28} />
          </Link>

          <div
            aria-live="polite"
            className="inline-flex min-w-0 items-center gap-2 text-[13px] leading-5 text-ink-muted whitespace-nowrap"
          >
            <span
              aria-hidden="true"
              className={`inline-block size-1.5 shrink-0 rounded-pill ${isLive ? "bg-p3" : "bg-p2"}`}
            />
            <span>
              {isLive ? "Live" : "Seed"} ·{" "}
              <span className="font-mono tabular font-medium text-ink-2">
                {tpl.ready}/{tpl.total}
              </span>
              <span className="hidden sm:inline"> TPL ready</span>
            </span>
          </div>

          {criticalP1.length > 0 ? (
            <Link
              href="/console"
              className="press inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-pill bg-tint-p1 px-2.5 font-mono tabular text-xs font-medium text-p1 whitespace-nowrap sm:h-7 sm:min-h-0"
            >
              <span>{criticalP1.length} P1</span>
              {goldenClock ? <span className="hidden sm:inline">· {goldenClock}</span> : null}
            </Link>
          ) : active.length > 0 ? (
            <Link
              href="/console"
              className="press inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-pill bg-chip px-2.5 font-mono tabular text-xs font-medium text-ink hover:bg-surface-subtle hover:text-ink-black whitespace-nowrap sm:h-7 sm:min-h-0"
            >
              <span>{active.length} active</span>
            </Link>
          ) : pathname !== "/console" ? (
            <Link
              href="/console"
              className="press inline-flex min-h-[44px] shrink-0 items-center rounded-pill bg-chip px-2.5 text-xs font-medium text-ink hover:bg-surface-subtle hover:text-ink-black whitespace-nowrap sm:h-7 sm:min-h-0"
            >
              Live mesh
            </Link>
          ) : null}
        </div>

        <div className="order-3 col-span-2 min-w-0 md:order-none md:col-span-1">
          <Omnibox />
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2">
          <a
            href={SUBMISSION_LINKS.liveWebApp}
            target="_blank"
            rel="noreferrer"
            title="Live deployed web app - chakadola.duckdns.org"
            className="press hidden h-9 min-h-[36px] shrink-0 items-center gap-1.5 rounded-pill px-2.5 text-xs font-medium whitespace-nowrap text-ink-2 hover:bg-chip hover:text-ink-black 2xl:inline-flex"
          >
            <Globe size={14} strokeWidth={1.5} aria-hidden="true" className="text-ink-icon" />
            <span>chakadola.duckdns.org</span>
          </a>

          <a
            href={SUBMISSION_LINKS.card02GithubRepo}
            target="_blank"
            rel="noreferrer"
            title="GitHub repository - github.com/mridulbansal4/chakadola"
            className="press hidden h-9 min-h-[36px] shrink-0 items-center gap-1.5 rounded-pill px-2.5 text-xs font-medium whitespace-nowrap text-ink-2 hover:bg-chip hover:text-ink-black xl:inline-flex"
          >
            <Code2 size={14} strokeWidth={1.5} aria-hidden="true" className="text-ink-icon" />
            <span>GitHub</span>
          </a>

          <span className="hidden font-mono tabular text-xs text-ink-muted whitespace-nowrap xl:inline">
            {effectiveNowMs !== null
              ? `${formatIstClock(effectiveNowMs)} IST${
                  offsetHours !== 0 ? ` (+${offsetHours}h sim)` : ""
                }`
              : "IST clock"}
          </span>

          {onOpenJudgeVerify ? (
            <button
              ref={judgeTriggerRef}
              type="button"
              onClick={onOpenJudgeVerify}
              className="press inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-2 rounded-pill border border-hairline bg-surface px-2.5 text-[13px] leading-5 font-medium whitespace-nowrap text-ink hover:bg-chip hover:text-ink-black sm:h-9 sm:min-h-[36px] sm:min-w-[36px] sm:px-3"
            >
              <ClipboardCheck size={16} strokeWidth={1.5} aria-hidden="true" className="shrink-0 text-ink-icon" />
              <span className="sr-only sm:not-sr-only">Judge verify</span>
              <span
                aria-hidden="true"
                className="hidden font-mono text-[11px] leading-4 text-ink-muted md:inline"
              >
                ⌘J
              </span>
            </button>
          ) : null}

          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
