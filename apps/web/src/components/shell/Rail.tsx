"use client";
import { ArrowUpRight, Code2, Globe, MapPin, PanelLeftClose, PanelLeftOpen, Smartphone, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, type RefObject } from "react";
import { useLive } from "@/components/live/LiveProvider";
import { pwaUrl, SUBMISSION_LINKS } from "@/lib/config";
import { ChakadolaWordmark, EyeEmblem } from "./EyeEmblem";
import { trapModalTabKey } from "./focus-trap";
import { NAV_ITEMS } from "./nav";

export interface RailProps {
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  mobileTriggerRef?: RefObject<HTMLButtonElement | null>;
  modalOpen?: boolean;
}

function RailList({
  pathname,
  activeCount,
  p1Count,
  collapsed,
  reducedMotion,
  onNavigate,
}: {
  pathname: string;
  activeCount: number;
  p1Count: number;
  collapsed: boolean;
  reducedMotion: boolean;
  onNavigate?: () => void;
}) {
  return (
    <ul className="mt-6 space-y-1">
      {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
        const current = href === "/" ? pathname === "/" : pathname.startsWith(href);
        return (
          <li key={href} className={collapsed ? "flex justify-center" : ""}>
            <Link
              href={href}
              onClick={onNavigate}
              aria-current={current ? "page" : undefined}
              title={collapsed ? label : undefined}
              className={
                collapsed
                  ? `press relative inline-flex size-10 items-center justify-center rounded-pill ${
                      current
                        ? "bg-chip font-[540] text-ink-black"
                        : "text-ink-icon hover:bg-surface-subtle hover:text-ink-black"
                    }`
                  : `press nav-rail-item overflow-clip ${current ? "nav-rail-item-active" : ""}`
              }
            >
              <Icon
                size={18}
                strokeWidth={1.5}
                aria-hidden="true"
                className={current ? "shrink-0 text-ink-black" : "shrink-0 text-ink-icon"}
              />
              <motion.span
                initial={false}
                animate={{ opacity: collapsed ? 0 : 1 }}
                transition={{ duration: reducedMotion ? 0 : 0.16 }}
                className={collapsed ? "sr-only" : "truncate"}
              >
                {label}
              </motion.span>
              {href === "/console" && activeCount > 0 ? (
                collapsed ? (
                  <span
                    aria-hidden="true"
                    className={`absolute top-1.5 right-1.5 inline-block size-2 rounded-pill ${
                      p1Count > 0 ? "bg-p1" : "bg-ink-icon"
                    }`}
                  />
                ) : (
                  <span
                    className={`ml-auto rounded-pill px-2 py-0.5 font-mono tabular text-xs leading-4 font-medium ${
                      p1Count > 0 ? "bg-tint-p1 text-p1" : "bg-chip text-ink-2"
                    }`}
                    aria-label={
                      p1Count > 0 ? `${p1Count} critical P1 incidents` : `${activeCount} active incidents`
                    }
                  >
                    {p1Count > 0 ? p1Count : activeCount}
                  </span>
                )
              ) : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function RailFooter({
  collapsed,
  onNavigate,
}: {
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  if (collapsed) {
    return (
      <div className="flex flex-col items-center pt-3">
        <a
          href={pwaUrl()}
          target="_blank"
          rel="noreferrer"
          aria-label="Open Rakshak PWA"
          title="Open Rakshak PWA"
          className="press inline-flex size-10 items-center justify-center rounded-pill bg-sky text-on-sky hover:brightness-[0.97]"
        >
          <Smartphone size={18} strokeWidth={1.5} aria-hidden="true" />
        </a>
      </div>
    );
  }

  return (
    <div className="space-y-4 overflow-clip pt-4">
      <div className="space-y-0.5 px-1">
        <div className="flex items-center gap-2">
          <MapPin size={16} strokeWidth={1.5} aria-hidden="true" className="shrink-0 text-ink-icon" />
          <Link
            href="/console"
            onClick={onNavigate}
            title="Balugaon–Tangi–Khordha–Bhubaneswar–Cuttack · 96 km"
            className="corridor-link truncate text-[13px] leading-5 font-[370]"
          >
            Odisha NH-16 · 96 km
          </Link>
        </div>
        <p className="pl-6 text-xs leading-relaxed text-ink-muted whitespace-nowrap">
          NIC NTP synced · Zero-PII
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 px-1">
        <a
          href={SUBMISSION_LINKS.liveWebApp}
          target="_blank"
          rel="noreferrer"
          className="press inline-flex h-7 items-center gap-1 rounded-pill bg-chip px-2.5 text-[11.5px] font-medium text-ink hover:bg-surface-subtle hover:text-ink-black"
        >
          <Globe size={12} strokeWidth={1.5} aria-hidden="true" className="text-ink-icon" />
          <span>duckdns</span>
        </a>
        <a
          href={SUBMISSION_LINKS.card02GithubRepo}
          target="_blank"
          rel="noreferrer"
          className="press inline-flex h-7 items-center gap-1 rounded-pill bg-chip px-2.5 text-[11.5px] font-medium text-ink hover:bg-surface-subtle hover:text-ink-black"
        >
          <Code2 size={12} strokeWidth={1.5} aria-hidden="true" className="text-ink-icon" />
          <span>GitHub</span>
        </a>
      </div>

      <a
        href={pwaUrl()}
        target="_blank"
        rel="noreferrer"
        className="press flex min-h-[44px] w-full items-center justify-between rounded-pill bg-sky px-4 text-[13.5px] leading-5 font-medium whitespace-nowrap text-on-sky hover:brightness-[0.97] sm:h-10 sm:min-h-0"
      >
        <span className="inline-flex items-center gap-2">
          <Smartphone size={16} strokeWidth={1.5} aria-hidden="true" />
          Open Rakshak PWA
        </span>
        <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />
      </a>
    </div>
  );
}

export function Rail({
  collapsed = false,
  onToggleCollapse,
  mobileOpen = false,
  onCloseMobile,
  mobileTriggerRef,
  modalOpen = false,
}: RailProps) {
  const pathname = usePathname();
  const { active, criticalP1 } = useLive();
  const reducedMotion = Boolean(useReducedMotion());
  const drawerRef = useRef<HTMLElement | null>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);

  const closeMobileAndRestore = useCallback(() => {
    onCloseMobile?.();
    const target = mobileTriggerRef?.current ?? lastFocusedRef.current;
    window.requestAnimationFrame(() => {
      target?.focus({ preventScroll: true });
    });
  }, [onCloseMobile, mobileTriggerRef]);

  useEffect(() => {
    if (!mobileOpen) return;
    lastFocusedRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const raf = window.requestAnimationFrame(() => {
      drawerRef.current?.focus({ preventScroll: true });
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeMobileAndRestore();
        return;
      }
      trapModalTabKey(e, drawerRef.current);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen, closeMobileAndRestore]);

  return (
    <>
      <motion.nav
        aria-label="Primary"
        inert={modalOpen || mobileOpen || undefined}
        initial={false}
        animate={{ width: collapsed ? 72 : 288 }}
        transition={reducedMotion ? { duration: 0 } : { type: "spring", bounce: 0, duration: 0.3 }}
        className={`hidden h-dvh shrink-0 flex-col justify-between overflow-x-clip overflow-y-auto overscroll-contain border-r border-border-subtle bg-surface py-6 dark:border-hairline lg:flex ${
          collapsed ? "px-3" : "px-4"
        }`}
      >
        <div>
          <div className={`flex items-center ${collapsed ? "flex-col gap-2" : "justify-between gap-2 px-1"}`}>
            <Link
              href="/"
              aria-label={collapsed ? "Chakadola overview home" : undefined}
              className="press flex min-w-0 items-center gap-3 overflow-clip rounded-pill py-1"
            >
              <EyeEmblem active={criticalP1.length > 0} size={collapsed ? 34 : 38} />
              {!collapsed ? (
                <motion.span
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: reducedMotion ? 0 : 0.18 }}
                  className="min-w-0 whitespace-nowrap"
                >
                  <span className="sr-only">Chakadola</span>
                  <ChakadolaWordmark height={15} />
                  <span lang="or" className="font-odia mt-0.5 block truncate text-xs leading-[1.7] text-ink-muted">
                    ଚକାଡୋଳା · Golden-hour OS
                  </span>
                </motion.span>
              ) : null}
            </Link>
            {onToggleCollapse ? (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-expanded={!collapsed}
                aria-label={collapsed ? "Expand navigation sidebar" : "Collapse navigation sidebar"}
                className="press inline-flex size-9 shrink-0 items-center justify-center rounded-pill text-ink-icon hover:bg-chip hover:text-ink-black"
              >
                {collapsed ? (
                  <PanelLeftOpen size={18} strokeWidth={1.5} aria-hidden="true" />
                ) : (
                  <PanelLeftClose size={18} strokeWidth={1.5} aria-hidden="true" />
                )}
              </button>
            ) : null}
          </div>

          <RailList
            pathname={pathname}
            activeCount={active.length}
            p1Count={criticalP1.length}
            collapsed={collapsed}
            reducedMotion={reducedMotion}
          />
        </div>

        <RailFooter collapsed={collapsed} />
      </motion.nav>

      <AnimatePresence>
        {mobileOpen ? (
          <>
            <motion.div
              key="rail-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reducedMotion ? 0 : 0.18 }}
              onClick={closeMobileAndRestore}
              onWheel={(e) => e.stopPropagation()}
              onTouchMove={(e) => e.stopPropagation()}
              aria-hidden="true"
              className="fixed inset-0 z-40 bg-ink-black/45 lg:hidden"
            />
            <motion.aside
              key="rail-drawer"
              ref={drawerRef}
              role="dialog"
              aria-modal="true"
              aria-label="Primary navigation"
              inert={modalOpen || undefined}
              tabIndex={-1}
              initial={reducedMotion ? { opacity: 0 } : { x: "-100%" }}
              animate={reducedMotion ? { opacity: 1 } : { x: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { x: "-100%" }}
              transition={reducedMotion ? { duration: 0.12 } : { type: "spring", bounce: 0, duration: 0.35 }}
              className="fixed inset-y-0 left-0 z-50 flex w-[var(--rail-width)] max-w-[86vw] flex-col justify-between overflow-y-auto overscroll-contain border-r border-hairline bg-surface px-4 py-6 shadow-[var(--shadow-omnibox)] outline-none lg:hidden"
            >
              <div>
                <div className="flex items-center justify-between gap-2 px-1">
                  <Link
                    href="/"
                    onClick={onCloseMobile}
                    className="press flex min-w-0 items-center gap-3 rounded-pill py-1"
                  >
                    <EyeEmblem active={criticalP1.length > 0} size={38} />
                    <span className="min-w-0">
                      <span className="sr-only">Chakadola</span>
                      <ChakadolaWordmark height={15} />
                      <span lang="or" className="font-odia mt-0.5 block truncate text-xs leading-[1.7] text-ink-muted">
                        ଚକାଡୋଳା · Golden-hour OS
                      </span>
                    </span>
                  </Link>
                  <button
                    type="button"
                    onClick={closeMobileAndRestore}
                    aria-label="Close navigation menu"
                    className="press inline-flex size-11 shrink-0 items-center justify-center rounded-pill text-ink-icon hover:bg-chip hover:text-ink-black sm:size-9"
                  >
                    <X size={18} strokeWidth={1.5} aria-hidden="true" />
                  </button>
                </div>

                <RailList
                  pathname={pathname}
                  activeCount={active.length}
                  p1Count={criticalP1.length}
                  collapsed={false}
                  reducedMotion={reducedMotion}
                  onNavigate={onCloseMobile}
                />
              </div>

              <RailFooter collapsed={false} onNavigate={onCloseMobile} />
            </motion.aside>
          </>
        ) : null}
      </AnimatePresence>
    </>
  );
}
