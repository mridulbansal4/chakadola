"use client";
import { useEffect, useState, type RefObject } from "react";

/**
 * Gates continuous animations on viewport intersection, tab visibility, and reduced-motion preference
 * (/fix-ui-lag §2.5) so off-screen or background-tab elements consume zero idle CPU/GPU.
 */
export function useVisibilityGate(ref: RefObject<Element | null>): boolean {
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => setReducedMotion(mq.matches);
    syncMotion();
    mq.addEventListener("change", syncMotion);

    const syncTab = () => setTabVisible(!document.hidden);
    syncTab();
    document.addEventListener("visibilitychange", syncTab);

    const node = ref.current;
    let io: IntersectionObserver | null = null;
    if (node && typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (entry) setInView(entry.isIntersecting);
        },
        { threshold: 0.05 },
      );
      io.observe(node);
    }

    return () => {
      mq.removeEventListener("change", syncMotion);
      document.removeEventListener("visibilitychange", syncTab);
      io?.disconnect();
    };
  }, [ref]);

  return inView && tabVisible && !reducedMotion;
}
