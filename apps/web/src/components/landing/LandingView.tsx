"use client";

import React from "react";
import { Chakadola3DOrbitalStage } from "./Chakadola3DOrbitalStage";
import { FeatureExplorerSection } from "./FeatureExplorerSection";
import { HeroVortexSection } from "./HeroVortexSection";
import { LandingHeader } from "./LandingHeader";
import { LaunchBannerFooter } from "./LaunchBannerFooter";
import { ManifestoMeaningSection } from "./ManifestoMeaningSection";
import { OdishaEcosystemSection } from "./OdishaEcosystemSection";
import { TrainingEvolutionSlider } from "./TrainingEvolutionSlider";
import { VortexParticleCanvas } from "./VortexParticleCanvas";

export function LandingView() {
  return (
    <div data-testid="antigravity-landing-view" className="relative min-h-dvh bg-canvas text-ink">
      <LandingHeader />
      <main aria-label="CHAKADOLA platform overview">
        <HeroVortexSection />
        <Chakadola3DOrbitalStage />
        <ManifestoMeaningSection />
        <OdishaEcosystemSection />
        <FeatureExplorerSection />
        <TrainingEvolutionSlider />
      </main>
      <LaunchBannerFooter backgroundCanvas={<VortexParticleCanvas variant="cta-dark" />} />
    </div>
  );
}
