"use client";

import { motion, useReducedMotion, useScroll, useSpring } from "motion/react";
import React from "react";
import { Chakadola3DOrbitalStage } from "./Chakadola3DOrbitalStage";
import { FeatureExplorerSection } from "./FeatureExplorerSection";
import { HeroVortexSection } from "./HeroVortexSection";
import { LandingHeader } from "./LandingHeader";
import { LaunchBannerFooter } from "./LaunchBannerFooter";
import { LiveCorridorPulseBar } from "./LiveCorridorPulseBar";
import { ManifestoMeaningSection } from "./ManifestoMeaningSection";
import { OdishaAlignmentSection } from "./OdishaAlignmentSection";
import { OdishaEcosystemSection } from "./OdishaEcosystemSection";
import { ProvenTeamSection } from "./ProvenTeamSection";
import { TrainingEvolutionSlider } from "./TrainingEvolutionSlider";
import { VortexParticleCanvas } from "./VortexParticleCanvas";

export function LandingView() {
  const reducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 260,
    damping: 32,
    mass: 0.8,
    restDelta: 0.001,
  });

  return (
    <div data-testid="antigravity-landing-view" className="relative min-h-dvh bg-canvas text-ink">
      {/* Whisper-thin 2px top scroll-progress indicator (omitted when prefers-reduced-motion is active) */}
      {!reducedMotion ? (
        <motion.div
          aria-hidden="true"
          data-testid="landing-scroll-progress"
          style={{ scaleX: smoothProgress }}
          className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2px] origin-left bg-vermilion will-change-transform"
        />
      ) : null}

      <LandingHeader />

      <main id="main" tabIndex={-1} aria-label="CHAKADOLA platform overview" className="flex flex-col outline-none">
        <HeroVortexSection />
        <LiveCorridorPulseBar />
        <Chakadola3DOrbitalStage />
        <ManifestoMeaningSection />
        <OdishaEcosystemSection />
        <FeatureExplorerSection />
        <TrainingEvolutionSlider />
        <ProvenTeamSection />
        <OdishaAlignmentSection />
      </main>

      <LaunchBannerFooter backgroundCanvas={<VortexParticleCanvas variant="cta-dark" />} />
    </div>
  );
}
