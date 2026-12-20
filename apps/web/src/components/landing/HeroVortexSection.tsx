"use client";

import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  ShieldCheck,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useCallback } from "react";
import { EyeEmblem } from "@/components/shell/EyeEmblem";
import { JUDGE_VERIFY_OPEN_EVENT } from "@/components/shell/JudgeVerifyModal";
import { VortexParticleCanvas } from "./VortexParticleCanvas";

export function HeroVortexSection() {
  const reducedMotion = useReducedMotion();

  const openJudgeVerify = useCallback(() => {
    window.dispatchEvent(new CustomEvent(JUDGE_VERIFY_OPEN_EVENT));
  }, []);

  return (
    <section
      id="top"
      aria-labelledby="hero-vortex-heading"
      className="relative flex min-h-[780px] w-full scroll-mt-28 flex-col items-center justify-start overflow-clip px-4 pt-9 pb-20 sm:px-6 sm:pt-12 sm:pb-24 lg:min-h-[840px] lg:px-8 lg:pt-12 lg:pb-28"
    >
      {/* Subtle top atmospheric sky glow + interactive Antigravity capsule vortex */}
      <div
        aria-hidden="true"
        className="atmosphere pointer-events-none absolute inset-x-0 top-0 h-[420px] opacity-75"
      />
      <VortexParticleCanvas variant="hero" />

      {/* Central Quiet-Zone Content Column (fits cleanly inside 1280x800 above fold) */}
      <motion.div
        initial={reducedMotion ? false : { y: 14 }}
        animate={{ y: 0 }}
        transition={
          reducedMotion
            ? { duration: 0 }
            : { type: "spring", bounce: 0, duration: 0.45 }
        }
        className="relative z-10 mx-auto flex w-full max-w-[1040px] flex-col items-center text-center"
      >
        {/* Centered Sacred-Tech Chakadola Lockup */}
        <div className="inline-flex items-center gap-3 rounded-pill border border-border-subtle bg-surface/90 px-4 py-1.5 shadow-[var(--shadow-card)] backdrop-blur-md">
          <EyeEmblem active={true} size={46} />
          <div className="flex flex-wrap items-center gap-2 text-left">
            <span className="text-[19px] leading-6 font-medium tracking-[-0.015em] text-ink-black sm:text-[21px]">
              Chakadola
            </span>
            <span aria-hidden="true" className="text-ink-muted">
              ·
            </span>
            <span
              lang="or"
              className="font-odia text-[18px] leading-7 font-medium text-ink-2 sm:text-[20px]"
            >
              ଚକାଡୋଳା
            </span>
          </div>
        </div>

        {/* Monumental Antigravity Display Headline */}
        <h1
          id="hero-vortex-heading"
          className="mt-5 max-w-[980px] text-[clamp(2.6rem,5.4vw,4.5rem)] leading-[1.08] font-[420] tracking-[-0.03em] text-ink-black [overflow-wrap:break-word]"
        >
          Unblinking liftoff for India&apos;s golden hour
        </h1>

        {/* Concise 1-Sentence Operational Lead */}
        <p className="mt-5 max-w-[680px] text-[17px] leading-[1.55] text-[var(--ink-secondary)] sm:text-[19px]">
          Autonomous highway crash vision, capacitated CoERS TPL trauma routing,
          and sub-5-minute PM-RAHAT cashless care engineered for Odisha NH-16
          and Bharat.
        </p>

        {/* Dual Antigravity Pill CTAs */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href="/console"
            className="press inline-flex min-h-[46px] items-center justify-center gap-2.5 rounded-pill bg-ink-black px-6 text-[15px] leading-5 font-medium text-canvas shadow-[var(--shadow-card)] hover:opacity-90"
          >
            <span>Go to command dashboard</span>
            <ArrowRight size={17} strokeWidth={2} aria-hidden="true" />
          </Link>

          <Link
            href="/vision"
            className="press inline-flex min-h-[46px] items-center justify-center gap-2 rounded-pill border border-hairline bg-surface/90 px-6 text-[15px] leading-5 font-medium text-ink-black backdrop-blur-md hover:bg-chip"
          >
            <span>Launch vision &amp; ML studio</span>
            <ArrowUpRight size={17} strokeWidth={1.9} aria-hidden="true" />
          </Link>
        </div>

        {/* Institutional & Jury Notice Pill Bar (Antigravity Workspace/Cloud Ribbon Pattern) */}
        <div className="mt-7 flex w-full max-w-[920px] flex-col items-center justify-between gap-2.5 rounded-[24px] border border-hairline bg-surface/95 p-2 shadow-[var(--shadow-card)] backdrop-blur-md sm:flex-row sm:rounded-pill sm:py-1.5 sm:pr-2 sm:pl-3">
          <div className="flex min-w-0 items-center gap-2.5 px-1 sm:px-0">
            <span
              aria-hidden="true"
              className="hidden shrink-0 items-center gap-1.5 rounded-pill bg-chip px-2.5 py-1 sm:inline-flex"
            >
              <ShieldCheck
                size={14}
                strokeWidth={2}
                className="text-vermilion"
              />
              <Activity size={14} strokeWidth={2} className="text-link" />
            </span>

            <p className="text-center text-[13px] leading-5 text-ink-2 sm:text-left sm:text-[13.5px]">
              IIT Madras CoERS &amp; RBG Labs Hackathon 2027 · 96 km Odisha
              NH-16 mesh · Offline &lt;12 MB Rakshak PWA
            </p>
          </div>

          <button
            type="button"
            onClick={openJudgeVerify}
            className="press inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-pill bg-[var(--action-primary)] px-4 py-1.5 text-[13px] leading-5 font-medium text-[var(--ink-on-dark)] hover:opacity-90"
          >
            <span>Verify all 8 rubric gates (⌘J)</span>
            <ArrowRight size={14} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      </motion.div>
    </section>
  );
}
