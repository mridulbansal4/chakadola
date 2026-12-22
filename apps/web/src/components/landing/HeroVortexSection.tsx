"use client";

import { ArrowRight, ArrowUpRight } from "lucide-react";
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import Link from "next/link";
import { useCallback } from "react";
import { useLive } from "@/components/live/LiveProvider";
import { JUDGE_VERIFY_OPEN_EVENT } from "@/components/shell/JudgeVerifyModal";
import { SUBMISSION_LINKS } from "@/lib/config";
import { isCriticalP1 } from "@/lib/live-state";
import { VortexParticleCanvas } from "./VortexParticleCanvas";

const HERO_SCROLL_SPRING = {
  stiffness: 260,
  damping: 32,
  mass: 0.8,
} as const;

/** SSR-safe read so standalone server tests work without wrapping <LiveProvider>. */
function useOptionalCriticalP1Count(): number {
  try {
    return useLive().active.filter(isCriticalP1).length;
  } catch {
    return 0;
  }
}

export function HeroVortexSection() {
  const reducedMotion = useReducedMotion();
  const criticalP1Count = useOptionalCriticalP1Count();
  const { scrollY } = useScroll();

  const rawScale = useTransform(scrollY, [0, 560], [1, 0.94]);
  const rawOpacity = useTransform(scrollY, [0, 220, 560], [1, 1, 0.68]);
  const rawY = useTransform(scrollY, [0, 560], [0, 24]);

  const heroScale = useSpring(rawScale, HERO_SCROLL_SPRING);
  const heroOpacity = useSpring(rawOpacity, HERO_SCROLL_SPRING);
  const heroY = useSpring(rawY, HERO_SCROLL_SPRING);

  const openJudgeVerify = useCallback(() => {
    window.dispatchEvent(new CustomEvent(JUDGE_VERIFY_OPEN_EVENT));
  }, []);

  return (
    <section
      id="top"
      aria-labelledby="hero-vortex-heading"
      className="relative flex min-h-[760px] w-full scroll-mt-24 flex-col items-center justify-center overflow-clip px-4 py-16 sm:px-6 lg:min-h-[820px] lg:px-8 lg:py-20"
    >
      {/* Subtle top atmospheric neutral/sky elevation + elliptical-stadium Antigravity capsule vortex */}
      <div
        aria-hidden="true"
        className="atmosphere pointer-events-none absolute inset-x-0 top-0 h-[420px] opacity-60"
      />
      <VortexParticleCanvas variant="hero" />

      {/* Central Quiet-Zone Content Column (Optically centered, WCAG contrast-safe scroll compression) */}
      <motion.div
        style={
          reducedMotion
            ? undefined
            : {
                scale: heroScale,
                opacity: heroOpacity,
                y: heroY,
              }
        }
        className="relative z-10 mx-auto flex w-full max-w-[1040px] flex-col items-center text-center will-change-[transform,opacity] focus-within:!opacity-100"
      >
        {/* Quiet Unboxed Odia & CoERS Theme 03 Overline */}
        <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[14px] leading-6 text-ink-2">
          <span lang="or" className="font-odia font-medium text-ink-black">
            ଚକାଡୋଳା
          </span>
          <span aria-hidden="true" className="text-ink-muted">
            ·
          </span>
          <span>Theme 03 · IIT Madras CoERS &amp; RBG Labs 2027</span>
          {criticalP1Count > 0 ? (
            <>
              <span aria-hidden="true" className="text-ink-muted">
                ·
              </span>
              <Link
                href="/console"
                className="press inline-flex min-h-[44px] items-center gap-1.5 rounded-pill px-2.5 text-[13px] font-medium text-p1 transition-colors duration-150 hover:bg-tint-p1 sm:min-h-[36px]"
              >
                <span
                  aria-hidden="true"
                  className="size-1.5 shrink-0 rounded-pill bg-p1"
                />
                <span className="tabular">
                  {criticalP1Count} live P1 active →
                </span>
              </Link>
            </>
          ) : null}
        </div>

        {/* Monumental Display Headline (Google Sans Flex Light 350 Hierarchy) */}
        <h1
          id="hero-vortex-heading"
          className="heading-gemini mt-5 max-w-[960px] text-[clamp(2.6rem,5.4vw,4.5rem)] leading-[1.08] font-[350] tracking-[-0.03em] text-ink-black [overflow-wrap:break-word]"
        >
          Unblinking command for India&apos;s golden hour
        </h1>

        {/* Concise Single-Sentence Lead Naming All 4 Closed-Loop Pillars (no trailing period) */}
        <p className="mt-5 max-w-[760px] text-[17px] leading-[1.55] text-[var(--ink-secondary)] sm:text-[18.5px]">
          Autonomous &lt;15s crash AI and Odia ATLS voice coach, &lt;4 ms CoERS
          TPL + e-RaktKosh survival routing, &lt;5-min PM-RAHAT ₹1.5L pre-auth,
          and zero-PII Rah-Veer ₹25,000 proof across Odisha NH-16
        </p>

        {/* Dual Antigravity Pill CTAs (0px hover movement, .glass reduced-transparency safe) */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/console"
            className="press inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-pill bg-ink-black px-6 text-[15px] leading-5 font-medium text-canvas shadow-[var(--shadow-card)] transition-opacity duration-150 hover:opacity-90"
          >
            <span>Go to command dashboard</span>
            <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
          </Link>

          <Link
            href="/vision"
            className="glass press inline-flex min-h-[48px] items-center justify-center gap-2 rounded-pill border border-hairline px-6 text-[15px] leading-5 font-medium text-ink-black transition-colors duration-150 hover:bg-chip"
          >
            <span>Launch vision &amp; ML studio</span>
            <ArrowUpRight
              size={16}
              strokeWidth={1.5}
              aria-hidden="true"
              className="text-ink-icon"
            />
          </Link>
        </div>

        {/* Quiet Unboxed Above-the-Fold Links: Offline Rakshak PWA + 1-Click Clip B Auto-Replay + 8-Gate Rubric */}
        <div className="mt-7 flex max-w-[960px] flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[13.5px] leading-5 text-ink-muted">
          <Link
            href="/bystander"
            className="press inline-flex min-h-[44px] items-center gap-1 rounded-pill px-2 font-medium text-ink-2 underline-offset-4 transition-colors duration-150 hover:text-ink-black hover:underline sm:min-h-[36px]"
          >
            <span>Offline &lt;12 MB Rakshak PWA</span>
          </Link>

          <span aria-hidden="true" className="hidden sm:inline">
            ·
          </span>

          <Link
            href="/simulator?clip=B&run=1"
            className="press inline-flex min-h-[44px] items-center gap-1 rounded-pill px-2 font-medium text-ink-2 underline-offset-4 transition-colors duration-150 hover:text-ink-black hover:underline sm:min-h-[36px]"
          >
            <span>Run live Tangi 2W replay</span>
          </Link>

          <span aria-hidden="true" className="hidden sm:inline">
            ·
          </span>

          <button
            type="button"
            onClick={openJudgeVerify}
            className="press inline-flex min-h-[44px] items-center gap-1.5 rounded-pill px-2 font-medium text-ink-2 underline-offset-4 transition-colors duration-150 hover:text-ink-black hover:underline sm:min-h-[36px]"
          >
            <span>Verify all 8 rubric gates (⌘J)</span>
            <ArrowRight
              size={16}
              strokeWidth={1.5}
              aria-hidden="true"
              className="text-ink-icon"
            />
          </button>

          <span aria-hidden="true" className="hidden sm:inline">
            ·
          </span>

          <a
            href={SUBMISSION_LINKS.card04PitchDeckCanva}
            target="_blank"
            rel="noreferrer"
            className="press inline-flex min-h-[44px] items-center gap-1 rounded-pill px-2 font-medium text-ink-2 underline-offset-4 transition-colors duration-150 hover:text-ink-black hover:underline sm:min-h-[36px]"
          >
            <span>10-slide pitch deck</span>
            <ArrowUpRight size={15} strokeWidth={1.5} aria-hidden="true" className="text-ink-icon" />
          </a>

          <span aria-hidden="true" className="hidden sm:inline">
            ·
          </span>

          <a
            href={SUBMISSION_LINKS.card03DemoVideoDrive}
            target="_blank"
            rel="noreferrer"
            className="press inline-flex min-h-[44px] items-center gap-1 rounded-pill px-2 font-medium text-ink-2 underline-offset-4 transition-colors duration-150 hover:text-ink-black hover:underline sm:min-h-[36px]"
          >
            <span>2-min demo video</span>
            <ArrowUpRight size={15} strokeWidth={1.5} aria-hidden="true" className="text-ink-icon" />
          </a>
        </div>
      </motion.div>
    </section>
  );
}
