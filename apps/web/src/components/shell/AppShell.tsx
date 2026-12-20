"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode, type UIEvent } from "react";
import { LiveProvider } from "@/components/live/LiveProvider";
import { JUDGE_VERIFY_OPEN_EVENT, JudgeVerifyModal } from "./JudgeVerifyModal";
import { Rail } from "./Rail";
import { TopBar } from "./TopBar";

const RAIL_COLLAPSED_KEY = "chakadola.rail_collapsed";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [railCollapsed, setRailCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [judgeOpen, setJudgeOpen] = useState(false);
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
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setJudgeOpen((prev) => !prev);
      }
    };
    const onOpenEvent = () => setJudgeOpen(true);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener(JUDGE_VERIFY_OPEN_EVENT, onOpenEvent);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener(JUDGE_VERIFY_OPEN_EVENT, onOpenEvent);
    };
  }, []);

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
        <div id="main" tabIndex={-1} className="min-h-dvh overflow-x-clip bg-canvas text-ink">
          {children}
        </div>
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
        />
        <div className="relative flex min-w-0 flex-1 flex-col overflow-x-clip">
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
            className="atmosphere min-h-0 flex-1 overflow-y-auto overflow-x-clip overscroll-contain px-6 py-7 lg:px-10 lg:py-8"
          >
            <div className="mx-auto w-full max-w-[1440px]">{children}</div>
          </main>
        </div>
        <JudgeVerifyModal open={judgeOpen} onClose={() => setJudgeOpen(false)} triggerRef={judgeTriggerRef} />
      </div>
    </LiveProvider>
  );
}
