"use client";

import {
  ArrowRight,
  ArrowUpRight,
  ClipboardCheck,
  Menu,
  X,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FocusEvent as ReactFocusEvent,
} from "react";
import { useLive } from "@/components/live/LiveProvider";
import { ChakadolaWordmark, EyeEmblem } from "@/components/shell/EyeEmblem";
import { JUDGE_VERIFY_OPEN_EVENT } from "@/components/shell/JudgeVerifyModal";
import { ThemeToggle } from "@/components/shell/ThemeToggle";

interface NavItem {
  href: string;
  sectionId: string;
  label: string;
}

const LANDING_NAV_ITEMS: readonly NavItem[] = [
  { href: "#stage-3d", sectionId: "stage-3d", label: "3D system" },
  { href: "#meaning", sectionId: "meaning", label: "Meaning & ethos" },
  { href: "#odisha-dpi", sectionId: "odisha-dpi", label: "Odisha & DPI" },
  { href: "#surfaces", sectionId: "surfaces", label: "Platform" },
  { href: "#training", sectionId: "training", label: "ML & training" },
] as const;

/** SSR-safe read so standalone server rendering works without <LiveProvider>. */
function useOptionalActiveIncidentCount(): number {
  try {
    return useLive().active.length;
  } catch {
    return 0;
  }
}

export function LandingHeader() {
  const reducedMotion = useReducedMotion();
  const activeIncidentCount = useOptionalActiveIncidentCount();
  const headerRef = useRef<HTMLElement | null>(null);
  const menuTriggerRef = useRef<HTMLButtonElement | null>(null);

  const [scrolled, setScrolled] = useState(false);
  const [activeHref, setActiveHref] = useState<string>("#stage-3d");
  const [hoveredHref, setHoveredHref] = useState<string | null>(null);
  const [announcementOpen, setAnnouncementOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const openJudgeVerify = useCallback(() => {
    setMobileMenuOpen(false);
    window.dispatchEvent(new CustomEvent(JUDGE_VERIFY_OPEN_EVENT));
  }, []);

  useEffect(() => {
    const applyHysteresis = (y: number) => {
      setScrolled((prev) => {
        if (!prev && y > 40) return true;
        if (prev && y < 14) return false;
        return prev;
      });
    };
    applyHysteresis(window.scrollY);

    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        applyHysteresis(window.scrollY);
        ticking = false;
      });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const targets = LANDING_NAV_ITEMS.map((item) =>
      document.getElementById(item.sectionId),
    ).filter((el): el is HTMLElement => el !== null);

    if (targets.length === 0 || typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveHref(`#${visible[0].target.id}`);
        }
      },
      {
        rootMargin: "-22% 0px -55% 0px",
        threshold: [0.1, 0.3, 0.6],
      },
    );

    for (const el of targets) {
      observer.observe(el);
    }
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
        window.requestAnimationFrame(() => {
          menuTriggerRef.current?.focus();
        });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  const handleNavBlur = useCallback((event: ReactFocusEvent<HTMLElement>) => {
    const nextFocused = event.relatedTarget as Node | null;
    if (!nextFocused || !event.currentTarget.contains(nextFocused)) {
      setHoveredHref(null);
    }
  }, []);

  const highlightedHref = hoveredHref ?? activeHref;
  const isCompressed = scrolled && !mobileMenuOpen;
  const showAnnouncement = announcementOpen && !isCompressed;

  return (
    <header
      ref={headerRef}
      className={`sticky top-0 z-40 w-full transition-[background-color,border-color] duration-200 ${
        isCompressed
          ? "pointer-events-none border-b border-transparent bg-transparent px-3 sm:px-4"
          : "border-b border-border-subtle bg-[var(--bg-glass-chrome)] backdrop-blur-md"
      }`}
    >
      {/* Dynamic-Island Capsule Wrapper: Zero CSS transform transition so Motion layout FLIP never jitters */}
      <motion.div
        layout={!reducedMotion}
        transition={
          reducedMotion
            ? { duration: 0 }
            : { type: "spring", stiffness: 260, damping: 32, mass: 0.8 }
        }
        className={`pointer-events-auto mx-auto flex w-full items-center justify-between gap-2 transition-[background-color,border-color,box-shadow] duration-200 ${
          isCompressed
            ? "max-w-[980px] translate-y-2 rounded-pill border border-border-subtle bg-[var(--bg-glass-chrome)] px-3.5 py-1.5 shadow-[var(--shadow-card)] backdrop-blur-xl saturate-180"
            : "h-16 max-w-[1400px] translate-y-0 px-4 sm:px-6 lg:gap-3 lg:px-8"
        }`}
      >
        {/* Left Sovereign Brand Lockup (Pulses strictly when LiveProvider has an active crash) */}
        <Link
          href="#top"
          onClick={() => setMobileMenuOpen(false)}
          className="press inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-pill pr-1.5 text-ink whitespace-nowrap sm:gap-2.5 lg:min-h-[36px]"
        >
          <EyeEmblem
            active={activeIncidentCount > 0}
            size={isCompressed ? 28 : 32}
          />
          <span className="sr-only">Chakadola</span>
          <ChakadolaWordmark height={isCompressed ? 13 : 14} />
          <span
            aria-hidden="true"
            className={`text-[13px] text-ink-muted ${
              isCompressed ? "hidden" : "hidden sm:inline lg:hidden 2xl:inline"
            }`}
          >
            ·
          </span>
          <span
            lang="or"
            className={`font-odia text-[14px] font-medium text-ink-2 ${
              isCompressed ? "hidden" : "hidden sm:inline lg:hidden 2xl:inline"
            }`}
          >
            ଚକାଡୋଳା
          </span>
        </Link>

        {/* Center Desktop Navigation Pills (Calm sliding bg-chip, 0px hover movement) */}
        <nav
          aria-label="Landing sections"
          onMouseLeave={() => setHoveredHref(null)}
          onBlur={handleNavBlur}
          className="hidden shrink-0 items-center lg:flex"
        >
          {LANDING_NAV_ITEMS.map((item) => {
            const isHighlighted = highlightedHref === item.href;
            const isCurrent = activeHref === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onMouseEnter={() => setHoveredHref(item.href)}
                onFocus={() => setHoveredHref(item.href)}
                onClick={() => setActiveHref(item.href)}
                aria-current={isCurrent ? "location" : undefined}
                className={`press relative inline-flex h-9 min-h-[36px] shrink-0 items-center justify-center rounded-pill leading-5 font-medium whitespace-nowrap transition-colors duration-150 ${
                  isCompressed
                    ? "px-2 text-[13px]"
                    : "px-2.5 text-[13.5px] xl:px-3"
                } ${
                  isHighlighted
                    ? "text-ink-black"
                    : "text-ink-2 hover:text-ink-black"
                }`}
              >
                {isHighlighted ? (
                  <motion.span
                    layoutId="landing-header-nav-pill"
                    aria-hidden="true"
                    transition={
                      reducedMotion
                        ? { duration: 0 }
                        : { type: "spring", bounce: 0, duration: 0.22 }
                    }
                    className="absolute inset-0 -z-10 rounded-pill bg-chip"
                  />
                ) : null}
                <span className="relative z-10">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right Command & Studio Actions */}
        <div className="flex shrink-0 items-center gap-1.5 xl:gap-2">
          <Link
            href="/vision"
            className={`press h-9 min-h-[36px] shrink-0 items-center gap-1.5 rounded-pill px-3 text-[13px] leading-5 font-medium text-ink-2 whitespace-nowrap transition-colors duration-150 hover:bg-chip hover:text-ink-black ${
              isCompressed ? "hidden" : "hidden xl:inline-flex"
            }`}
          >
            <span>Launch ML studio</span>
            <ArrowUpRight
              size={16}
              strokeWidth={1.5}
              aria-hidden="true"
              className="text-ink-icon"
            />
          </Link>

          <Link
            href="/console"
            className={`press hidden h-9 min-h-[36px] shrink-0 items-center gap-1.5 rounded-pill bg-ink-black leading-5 font-medium text-canvas whitespace-nowrap transition-opacity duration-150 hover:opacity-90 sm:inline-flex ${
              isCompressed
                ? "px-3 text-[13px]"
                : "px-3.5 text-[13.5px] xl:px-4"
            }`}
          >
            <span>Go to dashboard</span>
            <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
          </Link>

          <button
            type="button"
            onClick={openJudgeVerify}
            title="Judge ⌘J — open 8-point CoERS jury rubric checklist"
            className={`press hidden h-9 min-h-[36px] shrink-0 items-center gap-1.5 rounded-pill border border-border-subtle bg-chip leading-5 font-medium text-ink whitespace-nowrap transition-colors duration-150 hover:bg-surface md:inline-flex ${
              isCompressed ? "px-2.5 text-[12.5px]" : "px-2.5 text-[13px] xl:px-3"
            }`}
          >
            <ClipboardCheck
              size={16}
              strokeWidth={1.5}
              aria-hidden="true"
              className="text-ink-icon"
            />
            <span className={isCompressed ? "hidden" : "hidden xl:inline"}>
              Judge
            </span>
            <span className="font-mono text-[12px]">⌘J</span>
          </button>

          <div className="hidden shrink-0 sm:block">
            <ThemeToggle />
          </div>

          <button
            ref={menuTriggerRef}
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="landing-mobile-drawer"
            aria-label={
              mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"
            }
            className="press inline-flex size-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-pill border border-hairline bg-surface text-ink transition-colors duration-150 hover:bg-chip lg:hidden"
          >
            {mobileMenuOpen ? (
              <X
                size={18}
                strokeWidth={1.5}
                aria-hidden="true"
                className="text-ink-icon"
              />
            ) : (
              <Menu
                size={18}
                strokeWidth={1.5}
                aria-hidden="true"
                className="text-ink-icon"
              />
            )}
          </button>
        </div>
      </motion.div>

      {/* Quiet Single-Line Release Strip: Smoothly compresses (1fr -> 0fr) on scroll */}
      {announcementOpen ? (
        <div
          role="region"
          aria-label="Latest platform release"
          aria-hidden={!showAnnouncement}
          inert={!showAnnouncement ? true : undefined}
          className={`pointer-events-auto grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            showAnnouncement
              ? "grid-rows-[1fr] border-t border-border-subtle bg-surface-subtle/85 opacity-100"
              : "pointer-events-none grid-rows-[0fr] opacity-0"
          }`}
        >
          <div className="min-h-0 overflow-clip">
            <div className="mx-auto flex h-11 w-full max-w-[1400px] items-center justify-between gap-2 px-4 sm:px-6 md:h-9 lg:px-8">
              <span
                aria-hidden="true"
                className="hidden w-9 shrink-0 md:block"
              />

              <div className="flex min-w-0 flex-1 items-center justify-center gap-2 text-[12.5px] leading-5 sm:gap-2.5 sm:text-[13px]">
                <span className="shrink-0 font-mono text-[12px] font-medium text-ink-black">
                  New
                </span>
                <span aria-hidden="true" className="text-ink-muted">
                  ·
                </span>

                {/* Interactive Link on <md so mobile release text navigates to /vision */}
                <Link
                  href="/vision"
                  className="press inline-flex min-h-[44px] min-w-0 items-center truncate text-ink-2 underline-offset-4 transition-colors duration-150 hover:text-ink-black hover:underline md:hidden"
                >
                  <span className="truncate">
                    5-fold OOF YOLO11n + DashcamCrashNet ONNX &amp; 64-WAV ATLS
                    voice bank live
                  </span>
                </Link>

                <p className="hidden truncate text-ink-2 md:block">
                  5-fold OOF YOLO11n + DashcamCrashNet ONNX &amp; 64-WAV
                  Odia/Tamil/Hindi ATLS voice bank live
                </p>

                <span
                  aria-hidden="true"
                  className="hidden text-ink-muted md:inline"
                >
                  ·
                </span>

                <Link
                  href="/vision"
                  className="press hidden min-h-[36px] shrink-0 items-center gap-1 rounded-pill px-2 text-[13px] font-medium text-ink-black underline-offset-4 transition-colors duration-150 hover:bg-chip md:inline-flex"
                >
                  <span>Inspect ML studio</span>
                  <ArrowRight
                    size={16}
                    strokeWidth={1.5}
                    aria-hidden="true"
                    className="text-ink-icon"
                  />
                </Link>
              </div>

              <button
                type="button"
                onClick={() => setAnnouncementOpen(false)}
                aria-label="Dismiss release announcement"
                className="press inline-flex size-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-pill text-ink-icon transition-colors duration-150 hover:bg-chip hover:text-ink-black md:size-9 md:min-h-[36px] md:min-w-[36px]"
              >
                <X size={16} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Responsive Mobile Navigation Drawer (390x844 Safe, Strict 44px 4px-Grid Controls) */}
      <AnimatePresence>
        {mobileMenuOpen ? (
          <motion.div
            id="landing-mobile-drawer"
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={
              reducedMotion
                ? { duration: 0 }
                : { type: "spring", bounce: 0, duration: 0.32 }
            }
            className="pointer-events-auto border-t border-hairline bg-surface px-4 py-4 shadow-[var(--shadow-card)] lg:hidden"
          >
            <nav
              aria-label="Mobile landing navigation"
              className="flex flex-col gap-1"
            >
              {LANDING_NAV_ITEMS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => {
                    setActiveHref(item.href);
                    setMobileMenuOpen(false);
                  }}
                  className={`press flex min-h-[44px] items-center justify-between rounded-pill px-4 text-[14px] leading-5 font-medium transition-colors duration-150 ${
                    activeHref === item.href
                      ? "bg-chip text-ink-black"
                      : "text-ink hover:bg-surface-subtle"
                  }`}
                >
                  <span>{item.label}</span>
                  <ArrowRight
                    size={16}
                    strokeWidth={1.5}
                    aria-hidden="true"
                    className="text-ink-icon"
                  />
                </Link>
              ))}
            </nav>

            <div className="mt-4 grid grid-cols-1 gap-2 border-t border-border-subtle pt-4 sm:grid-cols-2">
              <Link
                href="/console"
                onClick={() => setMobileMenuOpen(false)}
                className="press inline-flex min-h-[44px] items-center justify-center gap-2 rounded-pill bg-ink-black px-4 text-[14px] leading-5 font-medium text-canvas transition-opacity duration-150 hover:opacity-90"
              >
                <span>Go to dashboard</span>
                <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
              </Link>

              <Link
                href="/vision"
                onClick={() => setMobileMenuOpen(false)}
                className="press inline-flex min-h-[44px] items-center justify-center gap-2 rounded-pill border border-hairline bg-surface-subtle px-4 text-[14px] leading-5 font-medium text-ink transition-colors duration-150 hover:bg-chip"
              >
                <span>Launch ML studio</span>
                <ArrowUpRight
                  size={16}
                  strokeWidth={1.5}
                  aria-hidden="true"
                  className="text-ink-icon"
                />
              </Link>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={openJudgeVerify}
                className="press inline-flex min-h-[44px] items-center gap-2 rounded-pill border border-hairline bg-chip px-4 text-[13px] leading-5 font-medium text-ink transition-colors duration-150 hover:bg-surface"
              >
                <ClipboardCheck
                  size={16}
                  strokeWidth={1.5}
                  aria-hidden="true"
                  className="text-ink-icon"
                />
                <span>Judge ⌘J</span>
              </button>

              <ThemeToggle />
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
