"use client";
import { Terminal, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode, type UIEvent } from "react";
import { LiveProvider } from "@/components/live/LiveProvider";
import { trapModalTabKey } from "./focus-trap";
import { JUDGE_VERIFY_OPEN_EVENT, JudgeVerifyModal } from "./JudgeVerifyModal";
import { OMNIBOX_FOCUS_EVENT, OMNIBOX_OPEN_EVENT, Omnibox } from "./Omnibox";
import { Rail } from "./Rail";
import { TopBar } from "./TopBar";

const RAIL_COLLAPSED_KEY = "chakadola.rail_collapsed";

function LandingOmniboxModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const reducedMotion = useReducedMotion();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);

  const closeAndRestore = useCallback(() => {
    onClose();
    const target = lastFocusedRef.current;
    window.requestAnimationFrame(() => {
      target?.focus({ preventScroll: true });
    });
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    lastFocusedRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeAndRestore();
        return;
      }
      trapModalTabKey(e, dialogRef.current);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, closeAndRestore]);

  return (
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-16 sm:p-6 sm:pt-24">
          <motion.div
            key="omni-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.16 }}
            onClick={closeAndRestore}
            aria-hidden="true"
            className="fixed inset-0 bg-ink-black/45"
          />
          <motion.div
            key="omni-dialog"
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="omni-modal-title"
            tabIndex={-1}
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: 8 }}
            animate={reducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: 6 }}
            transition={reducedMotion ? { duration: 0.1 } : { type: "spring", bounce: 0, duration: 0.28 }}
            className="bezel-card relative z-10 w-full max-w-[600px] rounded-panel p-4 shadow-[var(--shadow-omnibox)] outline-none sm:p-5"
          >
            <div className="mb-3 flex items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2">
                <Terminal size={16} strokeWidth={1.5} aria-hidden="true" className="text-ink-icon" />
                <h2 id="omni-modal-title" className="text-[14px] font-[540] text-ink">
                  Chakadola command omnibox
                </h2>
              </div>
              <button
                type="button"
                onClick={closeAndRestore}
                aria-label="Close command omnibox"
                className="press inline-flex size-11 items-center justify-center rounded-pill text-ink-icon hover:bg-chip hover:text-ink-black sm:size-8"
              >
                <X size={16} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>
            <Omnibox autoFocus defaultOpenPresets onExecuted={onClose} />
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [railCollapsed, setRailCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [judgeOpen, setJudgeOpen] = useState(false);
  const [omniModalOpen, setOmniModalOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const mobileTriggerRef = useRef<HTMLButtonElement | null>(null);
  const judgeTriggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    try {
      setRailCollapsed(window.localStorage.getItem(RAIL_COLLAPSED_KEY) === "1");
    } catch {
      /* ignore storage errors */
    }
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setOmniModalOpen(false);
    setScrolled(false);
  }, [pathname]);

  useEffect(() => {
    const syncVisibility = () => {
      document.documentElement.setAttribute("data-tab-hidden", document.hidden ? "true" : "false");
    };
    syncVisibility();
    document.addEventListener("visibilitychange", syncVisibility);
    return () => document.removeEventListener("visibilitychange", syncVisibility);
  }, []);

  useEffect(() => {
    const openOmnibox = () => {
      if (pathname === "/") {
        setJudgeOpen(false);
        setOmniModalOpen(true);
      } else {
        setJudgeOpen(false);
        setMobileOpen(false);
        window.dispatchEvent(new CustomEvent(OMNIBOX_FOCUS_EVENT));
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey) {
        const key = e.key.toLowerCase();
        if (key === "j") {
          e.preventDefault();
          setOmniModalOpen(false);
          setJudgeOpen((prev) => !prev);
          return;
        }
        if (key === "k") {
          e.preventDefault();
          if (pathname === "/") {
            setJudgeOpen(false);
            setOmniModalOpen((prev) => !prev);
          } else {
            openOmnibox();
          }
        }
      }
    };
    const onOpenJudge = () => {
      setOmniModalOpen(false);
      setJudgeOpen(true);
    };
    const onOpenOmni = () => {
      openOmnibox();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener(JUDGE_VERIFY_OPEN_EVENT, onOpenJudge);
    window.addEventListener(OMNIBOX_OPEN_EVENT, onOpenOmni);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener(JUDGE_VERIFY_OPEN_EVENT, onOpenJudge);
      window.removeEventListener(OMNIBOX_OPEN_EVENT, onOpenOmni);
    };
  }, [pathname]);

  const toggleCollapse = () => {
    setRailCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(RAIL_COLLAPSED_KEY, next ? "1" : "0");
      } catch {
        /* ignore storage errors */
      }
      return next;
    });
  };

  const handleMainScroll = (e: UIEvent<HTMLElement>) => {
    const next = e.currentTarget.scrollTop > 16;
    setScrolled((prev) => (prev === next ? prev : next));
  };

  if (pathname === "/") {
    return (
      <LiveProvider>
        <div
          inert={judgeOpen || omniModalOpen || undefined}
          className="min-h-dvh overflow-x-clip bg-canvas text-ink"
        >
          {children}
        </div>
        <LandingOmniboxModal open={omniModalOpen} onClose={() => setOmniModalOpen(false)} />
        <JudgeVerifyModal open={judgeOpen} onClose={() => setJudgeOpen(false)} triggerRef={judgeTriggerRef} />
      </LiveProvider>
    );
  }

  return (
    <LiveProvider>
      <div className="flex h-dvh overflow-clip bg-canvas text-ink">
        <Rail
          collapsed={railCollapsed}
          onToggleCollapse={toggleCollapse}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
          mobileTriggerRef={mobileTriggerRef}
          modalOpen={judgeOpen}
        />
        <div
          inert={judgeOpen || mobileOpen || undefined}
          className="relative flex min-w-0 flex-1 flex-col overflow-x-clip"
        >
          <TopBar
            scrolled={scrolled}
            mobileOpen={mobileOpen}
            onOpenMobile={() => setMobileOpen(true)}
            mobileTriggerRef={mobileTriggerRef}
            onOpenJudgeVerify={() => setJudgeOpen(true)}
            judgeTriggerRef={judgeTriggerRef}
          />
          <main
            id="main"
            tabIndex={0}
            aria-label="Workspace"
            onScroll={handleMainScroll}
            className="atmosphere min-h-0 flex-1 overflow-y-auto overflow-x-clip overscroll-contain px-4 py-6 sm:px-6 lg:px-10 lg:py-8"
          >
            <div className="mx-auto w-full max-w-[1440px]">{children}</div>
          </main>
        </div>
        <JudgeVerifyModal open={judgeOpen} onClose={() => setJudgeOpen(false)} triggerRef={judgeTriggerRef} />
      </div>
    </LiveProvider>
  );
}
