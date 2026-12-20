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
import { EyeEmblem } from "@/components/shell/EyeEmblem";
import { JUDGE_VERIFY_OPEN_EVENT } from "@/components/shell/JudgeVerifyModal";
import { VortexParticleCanvas } from "./VortexParticleCanvas";

const HERO_SCROLL_SPRING = {
  stiffness: 260,
  damping: 32,
  mass: 0.8,
} as const;

export function HeroVortexSection() {
  const reducedMotion = useReducedMotion();
  const { scrollY } = useScroll();

  const rawScale = useTransform(scrollY, [0, 500], [1, 0.94]);
  const rawOpacity = useTransform(scrollY, [0, 500], [1, 0.28]);
  const rawY = useTransform(scrollY, [0, 500], [0, 24]);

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
      className="relative flex min-h-[780px] w-full scroll-mt-28 flex-col items-center justify-start overflow-clip px-4 pt-12 pb-20 sm:px-6 sm:pt-14 sm:pb-24 lg:min-h-[840px] lg:px-8 lg:pt-16 lg:pb-28"
    >
      {/* Subtle top atmospheric neutral/sky elevation + interactive Antigravity capsule vortex */}
      <div
        aria-hidden="true"
        className="atmosphere pointer-events-none absolute inset-x-0 top-0 h-[420px] opacity-60"
      />
      <VortexParticleCanvas variant="hero" />

      {/* Central Quiet-Zone Content Column with Apple Scroll-Exit Compression */}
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
        className="relative z-10 mx-auto flex w-full max-w-[1040px] flex-col items-center text-center will-change-[transform,opacity]"
      >
        {/* Unboxed Sacred-Tech Chakadola Lockup Sitting Directly on Open Calm Space */}
        <div className="inline-flex items-center gap-3">
          <EyeEmblem active={false} size={40} />
          <div className="flex flex-wrap items-center gap-2 text-left">
            <span className="text-[18px] leading-6 font-medium tracking-[-0.015em] text-ink-black sm:text-[20px]">
              Chakadola
            </span>
            <span aria-hidden="true" className="text-ink-muted">
              ·
            </span>
            <span
              lang="or"
              className="font-odia text-[17px] leading-7 font-medium text-ink-2 sm:text-[19px]"
            >
              ଚକାଡୋଳା
            </span>
          </div>
        </div>

        {/* Monumental Antigravity Display Headline */}
        <h1
          id="hero-vortex-heading"
          className="mt-6 max-w-[980px] text-[clamp(2.6rem,5.4vw,4.5rem)] leading-[1.08] font-[420] tracking-[-0.03em] text-ink-black [overflow-wrap:break-word]"
        >
          Unblinking liftoff for India&apos;s golden hour
        </h1>

        {/* Concise 1-Sentence Operational Lead */}
        <p className="mt-5 max-w-[680px] text-[17px] leading-[1.55] text-[var(--ink-secondary)] sm:text-[19px]">
          Autonomous highway crash vision, capacitated CoERS TPL trauma routing,
          and sub-5-minute PM-RAHAT cashless care engineered for Odisha NH-16
          and Bharat.
        </p>

        {/* Dual Antigravity Pill CTAs (0px hover movement, calm tonal highlight) */}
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
            className="press inline-flex min-h-[48px] items-center justify-center gap-2 rounded-pill border border-hairline bg-surface/90 px-6 text-[15px] leading-5 font-medium text-ink-black backdrop-blur-md transition-colors duration-150 hover:bg-chip"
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

        {/* Quiet Unboxed Institutional Metadata & Inline Jury Trigger */}
        <div className="mt-8 flex max-w-[920px] flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[13.5px] leading-5 text-ink-muted">
          <span>
            IIT Madras CoERS &amp; RBG Labs Hackathon 2027 · 96 km Odisha NH-16
            mesh · Offline &lt;12 MB Rakshak PWA
          </span>
          <span aria-hidden="true" className="hidden sm:inline">
            ·
          </span>
          <button
            type="button"
            onClick={openJudgeVerify}
            className="press inline-flex min-h-[36px] items-center gap-1.5 rounded-pill px-2 font-medium text-ink-2 underline-offset-4 transition-colors duration-150 hover:text-ink-black hover:underline"
          >
            <span>Verify all 8 rubric gates (⌘J)</span>
            <ArrowRight
              size={16}
              strokeWidth={1.5}
              aria-hidden="true"
              className="text-ink-icon"
            />
          </button>
        </div>
      </motion.div>
    </section>
  );
}
