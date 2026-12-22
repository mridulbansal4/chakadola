"use client";

import {
  ArrowRight,
  ArrowUpRight,
  ClipboardCheck,
  Code2,
  Globe,
  Menu,
  Terminal,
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
  type MouseEvent as ReactMouseEvent,
} from "react";
import { useLive } from "@/components/live/LiveProvider";
import { ChakadolaWordmark, EyeEmblem } from "@/components/shell/EyeEmblem";
import { trapModalTabKey } from "@/components/shell/focus-trap";
import { JUDGE_VERIFY_OPEN_EVENT } from "@/components/shell/JudgeVerifyModal";
import { OMNIBOX_OPEN_EVENT } from "@/components/shell/Omnibox";
import { ThemeToggle } from "@/components/shell/ThemeToggle";
import { SUBMISSION_LINKS } from "@/lib/config";
import { isCriticalP1 } from "@/lib/live-state";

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
  { href: "#team", sectionId: "team", label: "Team" },
] as const;

/** SSR-safe read so standalone server rendering works without <LiveProvider>. */
function useOptionalCriticalP1Count(): number {
  try {
    return useLive().active.filter(isCriticalP1).length;
  } catch {
    return 0;
  }
}

export function LandingHeader() {
  const reducedMotion = useReducedMotion();
  const criticalP1Count = useOptionalCriticalP1Count();
  const headerRef = useRef<HTMLElement | null>(null);
  const menuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const mobileDrawerRef = useRef<HTMLDivElement | null>(null);

  const [scrolled, setScrolled] = useState(false);
  const [activeHref, setActiveHref] = useState<string>("#stage-3d");
  const [hoveredHref, setHoveredHref] = useState<string | null>(null);
  const [announcementOpen, setAnnouncementOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const closeMobileMenu = useCallback((restoreFocus = false) => {
    setMobileMenuOpen(false);
    if (restoreFocus) {
      window.requestAnimationFrame(() => {
        menuTriggerRef.current?.focus({ preventScroll: true });
      });
    }
  }, []);

  const openJudgeVerify = useCallback((fromMobileDrawer = false) => {
    if (fromMobileDrawer) {
      // Move focus to persistent hamburger trigger before unmounting drawer so Escape restores cleanly
      menuTriggerRef.current?.focus({ preventScroll: true });
      setMobileMenuOpen(false);
    }
    window.dispatchEvent(new CustomEvent(JUDGE_VERIFY_OPEN_EVENT));
  }, []);

  const openCommandOmnibox = useCallback(() => {
    menuTriggerRef.current?.focus({ preventScroll: true });
    setMobileMenuOpen(false);
    window.dispatchEvent(new CustomEvent(OMNIBOX_OPEN_EVENT));
  }, []);

  const handleMobileSectionClick = useCallback(
    (event: ReactMouseEvent<HTMLAnchorElement>, item: NavItem) => {
      event.preventDefault();
      setActiveHref(item.href);
      setMobileMenuOpen(false);
      window.requestAnimationFrame(() => {
        const target = document.getElementById(item.sectionId);
        if (target) {
          target.scrollIntoView?.({
            behavior: reducedMotion ? "auto" : "smooth",
            block: "start",
          });
          window.history.replaceState(null, "", item.href);
        }
      });
    },
    [reducedMotion],
  );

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

    const mainEl = document.getElementById("main");
    const hadInert = mainEl?.hasAttribute("inert") ?? false;
    if (mainEl && !hadInert) {
      mainEl.setAttribute("inert", "");
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeMobileMenu(true);
        return;
      }
      trapModalTabKey(event, mobileDrawerRef.current);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (mainEl && !hadInert) {
        mainEl.removeAttribute("inert");
      }
    };
  }, [closeMobileMenu, mobileMenuOpen]);

  const handleNavBlur = useCallback((event: ReactFocusEvent<HTMLElement>) => {
    const nextFocused = event.relatedTarget as Node | null;
    if (!nextFocused || !event.currentTarget.contains(nextFocused)) {
      setHoveredHref(null);
    }
  }, []);

  const highlightedHref = hoveredHref ?? activeHref;
  const isCompressed = scrolled && !mobileMenuOpen;
  const showAnnouncement = announcementOpen && !scrolled && !mobileMenuOpen;

  return (
    <header
      ref={headerRef}
      className={`sticky top-0 z-40 w-full transition-[background-color,border-color] duration-200 ${
        isCompressed
          ? "pointer-events-none border-b border-transparent bg-transparent px-3 sm:px-4"
          : "glass border-b border-border-subtle"
      }`}
    >
      {/* Dynamic-Island Capsule Wrapper: Fits cleanly across 1024px–1920px+ with 0px overflow */}
      <motion.div
        layout={!reducedMotion}
        transition={
          reducedMotion
            ? { duration: 0 }
            : { type: "spring", stiffness: 260, damping: 32, mass: 0.8 }
        }
        className={`pointer-events-auto relative z-40 mx-auto flex w-full items-center justify-between gap-2 transition-[background-color,border-color,box-shadow] duration-200 ${
          isCompressed
            ? "glass max-w-[min(940px,calc(100%-24px))] translate-y-2 rounded-pill border border-border-subtle px-3 py-1.5 shadow-[var(--shadow-card)]"
            : "h-16 max-w-[1400px] translate-y-0 px-4 sm:px-6 lg:gap-2.5 lg:px-8"
        }`}
      >
        {/* Left Sovereign Brand Lockup */}
        <Link
          href="#top"
          onClick={() => setMobileMenuOpen(false)}
          className="press inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-pill pr-1 text-ink whitespace-nowrap sm:gap-2.5 lg:min-h-[36px]"
        >
          <EyeEmblem
            active={criticalP1Count > 0}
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
                    ? "px-2 text-[12.5px] xl:text-[13px]"
                    : "px-2 text-[13px] xl:px-3 xl:text-[13.5px]"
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

        {/* Right Command & Studio Actions (Gated cleanly so 1024px-1280px laptops never clip) */}
        <div className="flex shrink-0 items-center gap-1.5 xl:gap-2">
          <a
            href={SUBMISSION_LINKS.liveWebApp}
            target="_blank"
            rel="noreferrer"
            title="Live deployed web app - chakadola.duckdns.org"
            className={`press h-9 min-h-[36px] shrink-0 items-center gap-1.5 rounded-pill px-2.5 text-[12.5px] leading-5 font-medium text-ink-2 whitespace-nowrap transition-colors duration-150 hover:bg-chip hover:text-ink-black ${
              isCompressed ? "hidden xl:inline-flex" : "hidden xl:inline-flex"
            }`}
          >
            <Globe size={15} strokeWidth={1.5} aria-hidden="true" className="text-ink-icon" />
            <span>chakadola.duckdns.org</span>
          </a>

          <a
            href={SUBMISSION_LINKS.card02GithubRepo}
            target="_blank"
            rel="noreferrer"
            title="GitHub repository - github.com/mridulbansal4/chakadola"
            className="press hidden h-9 min-h-[36px] shrink-0 items-center gap-1.5 rounded-pill px-2.5 text-[12.5px] leading-5 font-medium text-ink-2 whitespace-nowrap transition-colors duration-150 hover:bg-chip hover:text-ink-black md:inline-flex"
          >
            <Code2 size={15} strokeWidth={1.5} aria-hidden="true" className="text-ink-icon" />
            <span>GitHub</span>
          </a>

          <Link
            href="/console"
            className={`press hidden h-9 min-h-[36px] shrink-0 items-center gap-1.5 rounded-pill bg-ink-black leading-5 font-medium text-canvas whitespace-nowrap transition-opacity duration-150 hover:opacity-90 sm:inline-flex ${
              isCompressed
                ? "px-3 text-[13px]"
                : "px-3 text-[13px] xl:px-4 xl:text-[13.5px]"
            }`}
          >
            <span>Go to dashboard</span>
            <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
          </Link>

          <button
            type="button"
            onClick={() => openJudgeVerify(false)}
            title="Judge ⌘J - open 8-point CoERS jury rubric checklist"
            className={`press hidden h-9 min-h-[36px] shrink-0 items-center gap-1.5 rounded-pill border border-border-subtle bg-chip leading-5 font-medium text-ink whitespace-nowrap transition-colors duration-150 hover:bg-surface md:inline-flex ${
              isCompressed ? "px-2.5 text-[12.5px]" : "px-2.5 text-[13px] 2xl:px-3"
            }`}
          >
            <ClipboardCheck
              size={16}
              strokeWidth={1.5}
              aria-hidden="true"
              className="text-ink-icon"
            />
            <span className={isCompressed ? "hidden" : "hidden 2xl:inline"}>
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

      {/* Quiet Single-Line Release Strip: Explicit grid-cols-[minmax(0,1fr)] + min-w-0 so mobile X never clips */}
      {announcementOpen ? (
        <div
          role="region"
          aria-label="Latest platform release"
          aria-hidden={!showAnnouncement}
          inert={!showAnnouncement ? true : undefined}
          className={`pointer-events-auto grid grid-cols-[minmax(0,1fr)] transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            showAnnouncement
              ? "grid-rows-[1fr] border-t border-border-subtle bg-surface-subtle/85 opacity-100"
              : "pointer-events-none grid-rows-[0fr] opacity-0"
          }`}
        >
          <div className="min-h-0 min-w-0 overflow-clip">
            <div className="mx-auto flex h-11 w-full max-w-[1400px] min-w-0 items-center justify-between gap-2 px-4 sm:px-6 md:h-9 lg:px-8">
              <span
                aria-hidden="true"
                className="hidden w-9 shrink-0 md:block"
              />

              <div className="flex min-w-0 flex-1 items-center justify-center gap-2 overflow-hidden text-[12.5px] leading-5 sm:gap-2.5 sm:text-[13px]">
                <span className="shrink-0 font-mono text-[12px] font-medium text-ink-black">
                  New
                </span>
                <span aria-hidden="true" className="shrink-0 text-ink-muted">
                  ·
                </span>

                {/* Interactive Link on <md with min-w-0 + overflow-hidden so X remains inside 320px–390px */}
                <Link
                  href="/vision"
                  className="press flex min-h-[44px] min-w-0 flex-1 items-center overflow-hidden text-ink-2 underline-offset-4 transition-colors duration-150 hover:text-ink-black hover:underline md:hidden"
                >
                  <span className="block min-w-0 truncate">
                    5-fold OOF YOLO11n + DashcamCrashNet ONNX &amp; 64-WAV ATLS
                    voice bank live
                  </span>
                </Link>

                <p className="hidden min-w-0 truncate text-ink-2 md:block">
                  5-fold OOF YOLO11n + DashcamCrashNet ONNX &amp; 64-WAV
                  Odia/Tamil/Hindi ATLS voice bank live
                </p>

                <span
                  aria-hidden="true"
                  className="hidden shrink-0 text-ink-muted md:inline"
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

                <span
                  aria-hidden="true"
                  className="hidden shrink-0 text-ink-muted lg:inline"
                >
                  ·
                </span>

                <a
                  href={SUBMISSION_LINKS.card03DemoVideoDrive}
                  target="_blank"
                  rel="noreferrer"
                  className="press hidden min-h-[36px] shrink-0 items-center gap-1 rounded-pill px-2 text-[13px] font-medium text-ink-black underline-offset-4 transition-colors duration-150 hover:bg-chip lg:inline-flex"
                >
                  <span>2-min demo video</span>
                  <ArrowUpRight
                    size={15}
                    strokeWidth={1.5}
                    aria-hidden="true"
                    className="text-ink-icon"
                  />
                </a>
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

      {/* Responsive Mobile Modal Navigation Drawer (role="dialog", focus-trapped, backdrop dismiss, 44px controls) */}
      <AnimatePresence>
        {mobileMenuOpen ? (
          <>
            <motion.div
              key="landing-mobile-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reducedMotion ? 0 : 0.16 }}
              onClick={() => closeMobileMenu(true)}
              aria-hidden="true"
              className="pointer-events-auto fixed inset-0 top-16 z-30 bg-ink-black/40 lg:hidden"
            />
            <motion.div
              key="landing-mobile-dialog"
              ref={mobileDrawerRef}
              id="landing-mobile-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Mobile navigation menu"
              tabIndex={-1}
              initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={
                reducedMotion
                  ? { duration: 0 }
                  : { type: "spring", bounce: 0, duration: 0.3 }
              }
              className="pointer-events-auto relative z-40 border-t border-hairline bg-surface px-4 py-4 shadow-[var(--shadow-card)] outline-none lg:hidden"
            >
              <nav
                aria-label="Mobile landing navigation"
                className="flex flex-col gap-1"
              >
                {LANDING_NAV_ITEMS.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={(e) => handleMobileSectionClick(e, item)}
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

                <a
                  href={SUBMISSION_LINKS.liveWebApp}
                  target="_blank"
                  rel="noreferrer"
                  className="press inline-flex min-h-[44px] items-center justify-center gap-2 rounded-pill border border-hairline bg-surface-subtle px-4 text-[13.5px] leading-5 font-medium text-ink transition-colors duration-150 hover:bg-chip"
                >
                  <Globe size={15} strokeWidth={1.5} aria-hidden="true" className="text-ink-icon" />
                  <span>chakadola.duckdns.org</span>
                </a>

                <a
                  href={SUBMISSION_LINKS.card02GithubRepo}
                  target="_blank"
                  rel="noreferrer"
                  className="press inline-flex min-h-[44px] items-center justify-center gap-2 rounded-pill border border-hairline bg-surface-subtle px-4 text-[13.5px] leading-5 font-medium text-ink transition-colors duration-150 hover:bg-chip"
                >
                  <Code2 size={15} strokeWidth={1.5} aria-hidden="true" className="text-ink-icon" />
                  <span>GitHub repo</span>
                </a>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openJudgeVerify(true)}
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

                  <button
                    type="button"
                    onClick={openCommandOmnibox}
                    className="press inline-flex min-h-[44px] items-center gap-2 rounded-pill border border-hairline bg-chip px-4 text-[13px] leading-5 font-medium text-ink transition-colors duration-150 hover:bg-surface"
                  >
                    <Terminal
                      size={16}
                      strokeWidth={1.5}
                      aria-hidden="true"
                      className="text-ink-icon"
                    />
                    <span>Command ⌘K</span>
                  </button>
                </div>

                <div className="[&_button]:min-h-[44px] [&_button]:px-4">
                  <ThemeToggle />
                </div>
              </div>
            </motion.div>
          </>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
