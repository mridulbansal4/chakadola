"use client";

import {
  ArrowRight,
  ArrowUpRight,
  ClipboardCheck,
  Menu,
  Sparkles,
  X,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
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

export function LandingHeader() {
  const reducedMotion = useReducedMotion();
  const headerRef = useRef<HTMLElement | null>(null);
  const lastScrollYRef = useRef(0);

  const [hiddenOnScroll, setHiddenOnScroll] = useState(false);
  const [activeHref, setActiveHref] = useState<string>("#stage-3d");
  const [hoveredHref, setHoveredHref] = useState<string | null>(null);
  const [announcementOpen, setAnnouncementOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const openJudgeVerify = useCallback(() => {
    setMobileMenuOpen(false);
    window.dispatchEvent(new CustomEvent(JUDGE_VERIFY_OPEN_EVENT));
  }, []);

  useEffect(() => {
    lastScrollYRef.current = window.scrollY;
    let ticking = false;

    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        const y = Math.max(0, window.scrollY);
        const delta = y - lastScrollYRef.current;
        const focusInside =
          headerRef.current !== null &&
          document.activeElement instanceof Node &&
          headerRef.current.contains(document.activeElement);

        if (y < 72 || mobileMenuOpen || focusInside) {
          setHiddenOnScroll(false);
        } else if (delta > 8) {
          setHiddenOnScroll(true);
        } else if (delta < -5) {
          setHiddenOnScroll(false);
        }

        lastScrollYRef.current = y;
        ticking = false;
      });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [mobileMenuOpen]);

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
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  const highlightedHref = hoveredHref ?? activeHref;

  return (
    <header
      ref={headerRef}
      onFocusCapture={() => setHiddenOnScroll(false)}
      className={`sticky top-0 z-40 w-full border-b border-border-subtle bg-[var(--bg-glass-chrome)] backdrop-blur-md transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        hiddenOnScroll ? "translate-y-[-100%]" : "translate-y-0"
      }`}
    >
      <div className="mx-auto flex h-[60px] w-full max-w-[1440px] items-center justify-between gap-2 px-4 sm:px-6 lg:gap-3 lg:px-8">
        {/* Left Sovereign Brand Lockup */}
        <Link
          href="#top"
          onClick={() => setMobileMenuOpen(false)}
          className="press inline-flex min-h-[36px] shrink-0 items-center gap-2 rounded-pill pr-2 text-ink whitespace-nowrap sm:gap-2.5"
        >
          <EyeEmblem active={false} size={32} />
          <span className="sr-only">Chakadola</span>
          <ChakadolaWordmark height={14} />
          <span
            aria-hidden="true"
            className="hidden text-[13px] text-ink-muted sm:inline lg:hidden xl:inline"
          >
            ·
          </span>
          <span
            lang="or"
            className="font-odia hidden text-[14px] font-medium text-ink-2 sm:inline lg:hidden xl:inline"
          >
            ଚକାଡୋଳା
          </span>
        </Link>

        {/* Center Desktop Navigation Pills */}
        <nav
          aria-label="Landing sections"
          onMouseLeave={() => setHoveredHref(null)}
          className="hidden shrink-0 items-center gap-0.5 lg:flex"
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
                className={`press relative inline-flex h-9 min-h-[36px] shrink-0 items-center justify-center rounded-pill px-2.5 text-[13.5px] leading-5 font-medium whitespace-nowrap transition-[color] duration-150 xl:px-3 ${
                  isHighlighted ? "text-ink-black" : "text-ink-2 hover:text-ink"
                }`}
              >
                {isHighlighted ? (
                  <motion.span
                    layoutId="landing-header-nav-pill"
                    aria-hidden="true"
                    transition={
                      reducedMotion
                        ? { duration: 0 }
                        : { type: "spring", bounce: 0, duration: 0.32 }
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
            className="press hidden h-9 min-h-[36px] shrink-0 items-center gap-1.5 rounded-pill border border-hairline bg-surface px-3.5 text-[13.5px] leading-5 font-medium text-ink whitespace-nowrap hover:bg-chip 2xl:inline-flex"
          >
            <span>Launch ML studio</span>
            <ArrowUpRight size={15} strokeWidth={1.85} aria-hidden="true" />
          </Link>

          <Link
            href="/console"
            className="press hidden h-9 min-h-[36px] shrink-0 items-center gap-1.5 rounded-pill bg-ink-black px-3.5 text-[13.5px] leading-5 font-medium text-canvas whitespace-nowrap hover:opacity-90 sm:inline-flex xl:px-4"
          >
            <span>Go to dashboard</span>
            <ArrowRight size={15} strokeWidth={1.95} aria-hidden="true" />
          </Link>

          <button
            type="button"
            onClick={openJudgeVerify}
            title="Judge ⌘J — open 8-point CoERS jury rubric checklist"
            className="press hidden h-9 min-h-[36px] shrink-0 items-center gap-1.5 rounded-pill border border-hairline bg-chip px-3 text-[13px] leading-5 font-medium text-ink whitespace-nowrap hover:bg-surface md:inline-flex lg:hidden xl:inline-flex"
          >
            <ClipboardCheck
              size={14}
              strokeWidth={1.85}
              aria-hidden="true"
              className="text-ink-icon"
            />
            <span>Judge ⌘J</span>
          </button>

          <div className="hidden shrink-0 sm:block">
            <ThemeToggle />
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="landing-mobile-drawer"
            aria-label={
              mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"
            }
            className="press inline-flex size-9 min-h-[36px] min-w-[36px] items-center justify-center rounded-pill border border-hairline bg-surface text-ink hover:bg-chip lg:hidden"
          >
            {mobileMenuOpen ? (
              <X size={18} strokeWidth={1.85} aria-hidden="true" />
            ) : (
              <Menu size={18} strokeWidth={1.85} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Dismissible 36px Sovereign Release Ribbon */}
      {announcementOpen ? (
        <div
          role="region"
          aria-label="Latest platform release"
          className="border-t border-border-subtle bg-surface-subtle"
        >
          <div className="mx-auto flex min-h-[36px] w-full max-w-[1440px] items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
            <span aria-hidden="true" className="hidden w-9 shrink-0 sm:block" />

            <div className="flex min-w-0 flex-1 items-center justify-center gap-2 text-[12.5px] leading-5 sm:gap-2.5 sm:text-[13px]">
              <span className="inline-flex shrink-0 items-center gap-1 rounded-pill bg-ink-black px-2.5 py-0.5 text-[11.5px] leading-4 font-semibold text-canvas">
                <Sparkles size={11} strokeWidth={2} aria-hidden="true" />
                <span>New</span>
              </span>

              <p className="truncate text-ink">
                5-fold OOF YOLO11n + DashcamCrashNet ONNX &amp; 64-WAV
                Odia/Tamil/Hindi ATLS voice bank live
              </p>

              <span
                aria-hidden="true"
                className="hidden text-ink-muted md:inline"
              >
                |
              </span>

              <Link
                href="/vision"
                className="press hidden min-h-[36px] shrink-0 items-center gap-1 rounded-pill px-2.5 text-[13px] font-medium text-link hover:bg-chip md:inline-flex"
              >
                <span>Inspect ML studio</span>
                <ArrowRight size={13} strokeWidth={2} aria-hidden="true" />
              </Link>
            </div>

            <button
              type="button"
              onClick={() => setAnnouncementOpen(false)}
              aria-label="Dismiss release announcement"
              className="press inline-flex size-9 min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-pill text-ink-icon hover:bg-chip hover:text-ink"
            >
              <X size={15} strokeWidth={1.85} aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : null}

      {/* Responsive Mobile Navigation Drawer (390x844 Safe) */}
      <AnimatePresence>
        {mobileMenuOpen ? (
          <motion.div
            id="landing-mobile-drawer"
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={
              reducedMotion
                ? { duration: 0 }
                : { type: "spring", bounce: 0, duration: 0.28 }
            }
            className="border-t border-hairline bg-surface px-4 py-4 shadow-[var(--shadow-card)] lg:hidden"
          >
            <nav
              aria-label="Mobile landing navigation"
              className="flex flex-col gap-1.5"
            >
              {LANDING_NAV_ITEMS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => {
                    setActiveHref(item.href);
                    setMobileMenuOpen(false);
                  }}
                  className={`press flex min-h-[40px] items-center justify-between rounded-pill px-4 text-[14px] leading-5 font-medium ${
                    activeHref === item.href
                      ? "bg-chip text-ink-black"
                      : "text-ink hover:bg-surface-subtle"
                  }`}
                >
                  <span>{item.label}</span>
                  <ArrowRight
                    size={15}
                    strokeWidth={1.75}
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
                className="press inline-flex min-h-[44px] items-center justify-center gap-2 rounded-pill bg-ink-black px-4 text-[14px] leading-5 font-medium text-canvas"
              >
                <span>Go to dashboard</span>
                <ArrowRight size={16} strokeWidth={1.95} aria-hidden="true" />
              </Link>

              <Link
                href="/vision"
                onClick={() => setMobileMenuOpen(false)}
                className="press inline-flex min-h-[44px] items-center justify-center gap-2 rounded-pill border border-hairline bg-surface-subtle px-4 text-[14px] leading-5 font-medium text-ink"
              >
                <span>Launch ML studio</span>
                <ArrowUpRight size={16} strokeWidth={1.85} aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={openJudgeVerify}
                className="press inline-flex min-h-[38px] items-center gap-1.5 rounded-pill border border-hairline bg-chip px-3.5 text-[13px] leading-5 font-medium text-ink"
              >
                <ClipboardCheck
                  size={15}
                  strokeWidth={1.85}
                  aria-hidden="true"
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
