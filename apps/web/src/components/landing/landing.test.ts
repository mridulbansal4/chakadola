import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FeatureExplorerSection, OPERATIONAL_SURFACES } from "./FeatureExplorerSection";
import { LandingView } from "./LandingView";
import { FOOTER_LINK_GROUPS, LAUNCH_BANNER_ACTIONS, LaunchBannerFooter } from "./LaunchBannerFooter";
import { ODISHA_BODIES } from "./OdishaEcosystemSection";
import {
  appleProject,
  appleRubberband,
  TRAINING_EVOLUTION_CARDS,
  TRAINING_METRICS_LOCK,
  TrainingEvolutionSlider,
} from "./TrainingEvolutionSlider";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "../../../../..");
const appRoutesDir = path.resolve(here, "../../app");

const CANONICAL_WORKSTATION_ROUTES = [
  "/console",
  "/vision",
  "/simulator",
  "/er",
  "/sho",
  "/audit",
  "/bystander",
  "/benchmarks",
] as const;

interface StratifiedEvalJson {
  synthetic: boolean;
  coers_rule: string;
  overall_vision_oof: {
    n_clips: number;
    n_crash: number;
    n_non_crash: number;
    tp: number;
    fn: number;
    fp: number;
    tn: number;
    recall: number;
    fpr: number;
    latency_ms_p50: number;
    onnx_head_ms_p50: number;
  };
  strata: {
    DAY: { recall: number; fpr: number };
    NIGHT_GLARE: { recall: number; fpr: number };
    MONSOON_RAIN: { recall: number; fpr: number };
    RURAL_DEAD_ZONE: {
      imu_only_crash_recall: number;
      false_crash_rate_POTHOLE_OR_SPEEDBUMP: number;
    };
  };
}

interface DashcamMetricsJson {
  onnx_bytes: number;
  oof_overall: {
    n_clips: number;
    n_crash: number;
    tp: number;
    fn: number;
    recall: number;
  };
}

interface ImuMetricsJson {
  params: number;
  onnx_bytes: number;
  test_accuracy_int8: number;
  held_out_real_stride_test: {
    pothole_or_bump: {
      n_windows: number;
      fused_false_crash: number;
      fused_fpr: number;
    };
    normal_driving: {
      n_windows: number;
      fused_false_crash: number;
      fused_fpr: number;
    };
  };
  held_out_synthetic_test: {
    model_plus_physics_gate: {
      crash_recall: number;
    };
  };
}

function normalizeInternalPath(href: string): string {
  const withoutHash = href.split("#")[0] ?? href;
  const withoutQuery = withoutHash.split("?")[0] ?? withoutHash;
  return withoutQuery || "/";
}

function routeHasPageFile(pathname: string): boolean {
  if (pathname === "/") {
    return existsSync(path.join(appRoutesDir, "page.tsx"));
  }
  const cleanSegments = pathname.replace(/^\/+|\/+$/g, "").split("/");
  return existsSync(path.join(appRoutesDir, ...cleanSegments, "page.tsx"));
}

describe("Landing operational surfaces, CoERS Rule 02 training slider, and footer parity", () => {
  it("locks TRAINING_METRICS_LOCK and slide copy byte-for-byte to stratified_eval.json and crash_imu_tcn.metrics.json", () => {
    const stratified = JSON.parse(
      readFileSync(path.join(repoRoot, "data/models/stratified_eval.json"), "utf8"),
    ) as StratifiedEvalJson;
    const dashcam = JSON.parse(
      readFileSync(path.join(repoRoot, "data/models/dashcam_crash_net.metrics.json"), "utf8"),
    ) as DashcamMetricsJson;
    const imu = JSON.parse(
      readFileSync(path.join(repoRoot, "data/models/crash_imu_tcn.metrics.json"), "utf8"),
    ) as ImuMetricsJson;

    expect(stratified.synthetic).toBe(false);
    expect(stratified.coers_rule).toBe("02");

    // 5-Fold Stratified Out-of-Fold Vision Parity (8/17 = 0.4706 -> 47.1%)
    expect(TRAINING_METRICS_LOCK.visionTotalClips).toBe(stratified.overall_vision_oof.n_clips);
    expect(TRAINING_METRICS_LOCK.visionCrashClips).toBe(stratified.overall_vision_oof.n_crash);
    expect(TRAINING_METRICS_LOCK.visionNonCrashClips).toBe(stratified.overall_vision_oof.n_non_crash);
    expect(TRAINING_METRICS_LOCK.visionOofTp).toBe(stratified.overall_vision_oof.tp);
    expect(TRAINING_METRICS_LOCK.visionOofFn).toBe(stratified.overall_vision_oof.fn);
    expect(TRAINING_METRICS_LOCK.visionOofFp).toBe(stratified.overall_vision_oof.fp);
    expect(TRAINING_METRICS_LOCK.visionOofTn).toBe(stratified.overall_vision_oof.tn);
    expect(TRAINING_METRICS_LOCK.visionOofTp).toBe(8);
    expect(TRAINING_METRICS_LOCK.visionCrashClips).toBe(17);

    expect(TRAINING_METRICS_LOCK.visionOofRecallExact).toBe(dashcam.oof_overall.recall);
    expect(TRAINING_METRICS_LOCK.visionOofRecallExact).toBe(0.4706);
    expect(TRAINING_METRICS_LOCK.visionOofRecallRounded).toBe(stratified.overall_vision_oof.recall);
    expect(`${(dashcam.oof_overall.recall * 100).toFixed(1)}%`).toBe(TRAINING_METRICS_LOCK.visionOofRecallPct);
    expect(TRAINING_METRICS_LOCK.visionOofRecallPct).toBe("47.1%");
    expect(`${((stratified.overall_vision_oof.fn / stratified.overall_vision_oof.n_crash) * 100).toFixed(1)}%`).toBe(
      TRAINING_METRICS_LOCK.visionOofMissedPct,
    );

    expect(TRAINING_METRICS_LOCK.visionDayRecall).toBe(stratified.strata.DAY.recall);
    expect(TRAINING_METRICS_LOCK.visionDayFpr).toBe(stratified.strata.DAY.fpr);
    expect(TRAINING_METRICS_LOCK.visionNightRecall).toBe(stratified.strata.NIGHT_GLARE.recall);
    expect(TRAINING_METRICS_LOCK.visionNightFpr).toBe(stratified.strata.NIGHT_GLARE.fpr);
    expect(TRAINING_METRICS_LOCK.visionRainRecall).toBe(stratified.strata.MONSOON_RAIN.recall);
    expect(TRAINING_METRICS_LOCK.visionRainFpr).toBe(stratified.strata.MONSOON_RAIN.fpr);
    expect(TRAINING_METRICS_LOCK.visionLatencyP50Ms).toBe(stratified.overall_vision_oof.latency_ms_p50);
    expect(TRAINING_METRICS_LOCK.visionOnnxHeadLatencyP50Ms).toBe(stratified.overall_vision_oof.onnx_head_ms_p50);

    // Model binary byte sizes on disk
    expect(TRAINING_METRICS_LOCK.yolo11nBytes).toBe(statSync(path.join(repoRoot, "data/models/yolo11n.onnx")).size);
    expect(TRAINING_METRICS_LOCK.dashcamCrashNetBytes).toBe(dashcam.onnx_bytes);
    expect(TRAINING_METRICS_LOCK.imuTcnInt8Bytes).toBe(imu.onnx_bytes);

    // Held-out real STRIDE pothole zero-FPR parity (0 / 47 = 0.0%)
    expect(TRAINING_METRICS_LOCK.imuTcnParams).toBe(imu.params);
    expect(TRAINING_METRICS_LOCK.stridePotholeWindows).toBe(imu.held_out_real_stride_test.pothole_or_bump.n_windows);
    expect(TRAINING_METRICS_LOCK.stridePotholeWindows).toBe(47);
    expect(TRAINING_METRICS_LOCK.stridePotholeFalsePositives).toBe(
      imu.held_out_real_stride_test.pothole_or_bump.fused_false_crash,
    );
    expect(TRAINING_METRICS_LOCK.stridePotholeFalsePositives).toBe(0);
    expect(imu.held_out_real_stride_test.pothole_or_bump.fused_fpr).toBe(0.0);

    expect(TRAINING_METRICS_LOCK.strideNormalWindows).toBe(imu.held_out_real_stride_test.normal_driving.n_windows);
    expect(TRAINING_METRICS_LOCK.strideNormalFalsePositives).toBe(
      imu.held_out_real_stride_test.normal_driving.fused_false_crash,
    );
    expect(TRAINING_METRICS_LOCK.imuSynthFusedRecall).toBe(
      imu.held_out_synthetic_test.model_plus_physics_gate.crash_recall,
    );
    expect(TRAINING_METRICS_LOCK.imuRuralDeadZoneRecall).toBe(stratified.strata.RURAL_DEAD_ZONE.imu_only_crash_recall);
    expect(TRAINING_METRICS_LOCK.imuInt8Accuracy).toBe(imu.test_accuracy_int8);

    // Verify all 6 engineering cards carry honest Rule 02 disclosures
    expect(TRAINING_EVOLUTION_CARDS).toHaveLength(6);
    expect(TRAINING_EVOLUTION_CARDS.map((c) => c.step)).toEqual(["01", "02", "03", "04", "05", "06"]);
    expect(TRAINING_EVOLUTION_CARDS[0]!.conclusion).toContain("47.1%");
    expect(TRAINING_EVOLUTION_CARDS[0]!.conclusion).toContain("8/17");
    expect(TRAINING_EVOLUTION_CARDS[0]!.conclusion).toContain("0.4706");
    expect(TRAINING_EVOLUTION_CARDS[0]!.conclusion).toContain("9887.2 ms");
    expect(TRAINING_EVOLUTION_CARDS[0]!.conclusion).toContain("5.559 ms");
    expect(TRAINING_EVOLUTION_CARDS[1]!.whatChanged).toContain("52.9%");
    expect(TRAINING_EVOLUTION_CARDS[1]!.whatChanged).toContain("25.0%");
    expect(TRAINING_EVOLUTION_CARDS[2]!.conclusion).toContain("0 / 47 (0.0%)");
    expect(TRAINING_EVOLUTION_CARDS[3]!.conclusion).toContain("31% to 89%");
    expect(TRAINING_EVOLUTION_CARDS[4]!.conclusion).toContain("64");
    expect(TRAINING_EVOLUTION_CARDS[4]!.conclusion).toContain("184");
    expect(TRAINING_EVOLUTION_CARDS[5]!.whatChanged).toContain("19.3%");
    expect(TRAINING_EVOLUTION_CARDS[5]!.conclusion).toContain("₹25,000");
  });

  it("wires all 8 Odisha/DPI workstation routes with zero broken internal or external links", () => {
    expect(OPERATIONAL_SURFACES).toHaveLength(4);
    expect(OPERATIONAL_SURFACES.map((s) => s.id)).toEqual(["console", "vision", "desks", "pwa"]);
    expect(ODISHA_BODIES).toHaveLength(8);

    const allLinks: Array<{ href: string; external?: boolean }> = [
      { href: LAUNCH_BANNER_ACTIONS.dashboardHref },
      { href: LAUNCH_BANNER_ACTIONS.visionHref },
      ...ODISHA_BODIES.flatMap((b) => [{ href: b.workstationHref }, { href: b.secondaryHref }]),
      ...OPERATIONAL_SURFACES.flatMap((s) => s.ctas.map((c) => ({ href: c.href, external: c.external }))),
      ...TRAINING_EVOLUTION_CARDS.flatMap((c) => c.links.map((l) => ({ href: l.href }))),
      ...FOOTER_LINK_GROUPS.flatMap((g) => g.links.map((l) => ({ href: l.href, external: l.external }))),
    ];

    const internalNormalized = new Set<string>();

    for (const item of allLinks) {
      expect(item.href.length).toBeGreaterThan(0);
      if (item.external) {
        expect(() => new URL(item.href)).not.toThrow();
        expect(item.href).toMatch(/^https?:\/\//);
      } else {
        expect(item.href.startsWith("/")).toBe(true);
        const routePath = normalizeInternalPath(item.href);
        internalNormalized.add(routePath);
        expect(routeHasPageFile(routePath), `Broken internal route: ${item.href} -> ${routePath}`).toBe(true);
      }
    }

    // All 8 Odisha/DPI workstation routes must be reachable from the landing surfaces & footer
    for (const requiredRoute of CANONICAL_WORKSTATION_ROUTES) {
      expect(internalNormalized.has(requiredRoute), `Missing workstation href: ${requiredRoute}`).toBe(true);
    }

    // Verify zero raw ASCII code operators (->, >=, <=, !=) leak into proportional card/surface copy
    const proportionalCopy = [
      ...OPERATIONAL_SURFACES.flatMap((s) => [s.title, s.summary, ...s.highlights]),
      ...TRAINING_EVOLUTION_CARDS.flatMap((c) => [c.title, c.metricCallout, c.whatChanged, c.conclusion]),
    ];
    for (const text of proportionalCopy) {
      expect(text).not.toContain("->");
      expect(text).not.toContain(">=");
      expect(text).not.toContain("<=");
      expect(text).not.toContain("!=");
    }

    expect(LAUNCH_BANNER_ACTIONS.judgeEvent).toBe("chakadola:open-judge-verify");
  });

  it("enforces Apple WWDC rubber-band boundary resistance and exponential-decay momentum projection", () => {
    expect(appleRubberband(0, 400)).toBe(0);
    expect(appleRubberband(100, 0)).toBe(0);

    const smallPull = appleRubberband(40, 400);
    const largePull = appleRubberband(200, 400);
    expect(smallPull).toBeGreaterThan(0);
    expect(smallPull).toBeLessThan(40);
    expect(largePull).toBeGreaterThan(smallPull);
    expect(largePull).toBeLessThan(400);
    expect(appleRubberband(-120, 400)).toBeCloseTo(-appleRubberband(120, 400), 6);

    expect(appleProject(0)).toBe(0);
    expect(appleProject(1200)).toBeGreaterThan(150);
    expect(appleProject(-1200)).toBeCloseTo(-appleProject(1200), 6);
  });

  it("renders FeatureExplorerSection, TrainingEvolutionSlider, LaunchBannerFooter, and LandingView cleanly on the server", () => {
    (globalThis as Record<string, unknown>).React = React;
    const surfacesHtml = renderToStaticMarkup(React.createElement(FeatureExplorerSection));
    expect(surfacesHtml).toContain('id="surfaces"');
    expect(surfacesHtml).toContain('aria-controls="surface-disclosure-console"');
    expect(surfacesHtml).toContain("Command dashboard");
    expect(surfacesHtml).toContain("Vision &amp; ML studio");
    expect(surfacesHtml).toContain("ER &amp; SHO statutory desks");
    expect(surfacesHtml).toContain("Offline Rakshak field PWA");
    expect(surfacesHtml).toContain("AIIMS");
    expect(surfacesHtml).toContain("Kavach-Tag");
    expect(surfacesHtml).toContain("/simulator?clip=B&amp;run=1");

    const trainingHtml = renderToStaticMarkup(React.createElement(TrainingEvolutionSlider));
    expect(trainingHtml).toContain('id="training"');
    expect(trainingHtml).toContain("0.0% stub → 47.1% 5-fold OOF ONNX");
    expect(trainingHtml).toContain("0 / 47");
    expect(trainingHtml).toContain("STRIDE pothole FPR");
    expect(trainingHtml).toContain("translate3d(-0px, 0, 0)");

    const footerHtml = renderToStaticMarkup(
      React.createElement(LaunchBannerFooter, {
        backgroundCanvas: React.createElement("div", { "data-testid": "vortex-bg-slot" }),
      }),
    );
    expect(footerHtml).toContain("vortex-bg-slot");
    expect(footerHtml).toContain('viewBox="-4 -18 788 128"');
    expect(footerHtml).toContain("Experience unblinking golden-hour command");
    expect(footerHtml).toContain("Go to command dashboard");
    expect(footerHtml).toContain("Launch vision &amp; ML studio");
    expect(footerHtml).toContain("Run 8-point jury checklist (⌘J)");
    expect(footerHtml).toContain("Sanjaya/RATH GeoJSON (API-16)");
    expect(footerHtml).toContain("Odisha AI Policy-2025");
    expect(footerHtml).toContain("Every highway, unblinking");
    expect(footerHtml).toContain("ଚକାଡୋଳା");
    expect(footerHtml).toContain("Unstop #1849206");

    const fullLandingHtml = renderToStaticMarkup(React.createElement(LandingView));
    const orderedMarkers = [
      'aria-label="Landing sections"',
      'id="top"',
      'id="stage-3d"',
      'id="meaning"',
      'id="odisha-dpi"',
      'id="surfaces"',
      'id="training"',
      'id="team"',
      'id="alignment"',
      'id="mandates"',
      'data-testid="launch-obsidian-banner"',
      'data-testid="monumental-chakadola-wordmark"',
    ];
    let cursor = -1;
    for (const marker of orderedMarkers) {
      const idx = fullLandingHtml.indexOf(marker);
      expect(idx, `Expected LandingView SSR markup to include ${marker}`).toBeGreaterThan(cursor);
      cursor = idx;
    }

    expect(fullLandingHtml).not.toMatch(/NILADRI/i);
    expect(fullLandingHtml).toContain("Team Chanakya · MindstriX");
    expect(fullLandingHtml).toContain("Plugs into Odisha mandates that already exist");
    expect(fullLandingHtml).toContain("Aligned with national vision, Odisha leadership");
    expect(fullLandingHtml).toContain("Shri R. P. Koche, IPS");
    expect(fullLandingHtml).toContain("Smt. Anu Garg, IAS");
    expect(fullLandingHtml).toContain("/team/pune-agri.png");
    expect(fullLandingHtml).toContain("/leadership/anu-garg.webp");
    expect(fullLandingHtml).toContain("/leadership/pk-mishra.webp");
  });
});
