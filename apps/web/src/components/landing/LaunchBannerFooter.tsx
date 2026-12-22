"use client";

import { ArrowRight, ArrowUpRight, ClipboardCheck, ExternalLink } from "lucide-react";
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from "motion/react";
import Link from "next/link";
import React, { type ReactNode, useEffect, useRef } from "react";
import { EyeEmblem } from "@/components/shell/EyeEmblem";
import { JUDGE_VERIFY_OPEN_EVENT } from "@/components/shell/JudgeVerifyModal";
import { apiUrl, pwaUrl, SUBMISSION_LINKS } from "@/lib/config";

export interface FooterLinkItem {
  label: string;
  href: string;
  external?: boolean;
}

export interface FooterLinkGroup {
  heading: string;
  links: readonly FooterLinkItem[];
}

export const LAUNCH_BANNER_ACTIONS = {
  dashboardHref: "/console",
  visionHref: "/vision",
  judgeEvent: JUDGE_VERIFY_OPEN_EVENT,
} as const;

export const FOOTER_LINK_GROUPS: readonly FooterLinkGroup[] = [
  {
    heading: "Command workstations",
    links: [
      { label: "NH-16 command dashboard", href: "/console" },
      { label: "Vision & ML studio", href: "/vision" },
      { label: "Survival replay simulator", href: "/simulator" },
      { label: "ER trauma bay desk", href: "/er" },
      { label: "Police SHO eDAR desk", href: "/sho" },
      { label: "Merkle & BSA Sec 63 audit", href: "/audit" },
    ],
  },
  {
    heading: "Field & CoERS submission",
    links: [
      { label: "Live web app (chakadola.duckdns.org)", href: SUBMISSION_LINKS.liveWebApp, external: true },
      { label: "Rakshak bystander stage", href: "/bystander" },
      { label: "Rule 02 honesty benchmarks", href: "/benchmarks" },
      { label: "Rakshak offline PWA", href: pwaUrl({ fast: true, lang: "or" }), external: true },
      { label: "Card 01 · Idea dossier (Canva)", href: SUBMISSION_LINKS.card01IdeaCanva, external: true },
      { label: "Card 02 · PoC GitHub repo", href: SUBMISSION_LINKS.card02GithubRepo, external: true },
      { label: "Card 03 · 2-min demo video", href: SUBMISSION_LINKS.card03DemoVideoDrive, external: true },
      { label: "Card 04 · 10-slide pitch deck", href: SUBMISSION_LINKS.card04PitchDeckCanva, external: true },
    ],
  },
  {
    heading: "Live proofs & procurement",
    links: [
      {
        label: "OpenAPI 3.1 interactive docs",
        href: apiUrl("/docs"),
        external: true,
      },
      {
        label: "Sanjaya/RATH GeoJSON (API-16)",
        href: apiUrl("/api/v1/export/sanjaya-geojson"),
        external: true,
      },
      {
        label: "Rule 02 OOF JSON",
        href: apiUrl("/api/v1/eval/stratified"),
        external: true,
      },
      {
        label: "System health (/health)",
        href: apiUrl("/health"),
        external: true,
      },
      { label: "Kavach-Tag hardware (/vision#kavach)", href: "/vision#kavach" },
      { label: "Odisha AI Policy-2025 (/#odisha-dpi)", href: "/#odisha-dpi" },
    ],
  },
] as const;

interface GiantWordmarkGlyph {
  id: string;
  x: number;
  liftY: number;
  tiltDeg: number;
  cx: number;
  d: string;
  isSacredO?: boolean;
}

const GIANT_WORDMARK_GLYPHS: readonly GiantWordmarkGlyph[] = [
  {
    id: "C",
    x: 0,
    liftY: 0,
    tiltDeg: 0,
    cx: 37,
    d: "M74.2 30.2C69.2 9.8 57.2-1.8 40.4-1.8 16.4-1.8 0 18.2 0 50S16.4 101.8 40.4 101.8c16.8 0 28.8-11.6 33.8-32L57.2 66.2C53.9 79.8 47.8 86.8 40.1 86.8 26.2 86.8 17.2 72.8 17.2 50S26.2 13.2 40.1 13.2c7.7 0 13.8 7 17.1 20.6Z",
  },
  {
    id: "H",
    x: 88,
    liftY: 0,
    tiltDeg: 0,
    cx: 37,
    d: "M0 0h16.8v42.2h40.4V0H74v100H57.2V56.8H16.8V100H0Z",
  },
  {
    id: "A-1",
    x: 172,
    liftY: -1.2,
    tiltDeg: 0,
    cx: 41,
    d: "M32.5 0h17L82 100H64.75L57.7 75.5H24.3L17.25 100H0ZM40 21L28.34 61.5h25.32L42 21Z",
  },
  {
    id: "K",
    x: 264,
    liftY: 0,
    tiltDeg: 0,
    cx: 38,
    d: "M0 0h16.8v45.5L53.8 0h20L36.2 44.8 76 100H55.6L24.8 56.2l-8 9.6V100H0Z",
  },
  {
    id: "A-2",
    x: 345.5,
    liftY: -2.4,
    tiltDeg: -0.5,
    cx: 41,
    d: "M32.5 0h17L82 100H64.75L57.7 75.5H24.3L17.25 100H0ZM40 21L28.34 61.5h25.32L42 21Z",
  },
  {
    id: "D",
    x: 438.5,
    liftY: -4.2,
    tiltDeg: -0.9,
    cx: 39,
    d: "M0 0h33.5C60.5 0 78 18.8 78 50s-17.5 50-44.5 50H0Zm16.8 14.6v70.8h15.7C50.2 85.4 60.8 72.4 60.8 50S50.2 14.6 32.5 14.6Z",
  },
  {
    id: "O",
    x: 527.5,
    liftY: -6.5,
    tiltDeg: 0,
    cx: 43,
    isSacredO: true,
    d: "M43-1.8C68.8-1.8 86 18.2 86 50s-17.2 51.8-43 51.8S0 81.8 0 50 17.2-1.8 43-1.8Zm0 15C27.8 13.2 17.4 27.2 17.4 50S27.8 86.8 43 86.8 68.6 72.8 68.6 50 58.2 13.2 43 13.2Z",
  },
  {
    id: "L",
    x: 626,
    liftY: -8.6,
    tiltDeg: -2.1,
    cx: 28,
    d: "M0 0h16.8v85.2H56V100H0Z",
  },
  {
    id: "A-3",
    x: 694,
    liftY: -5.8,
    tiltDeg: 2.2,
    cx: 41,
    d: "M32.5 0h17L82 100H64.75L57.7 75.5H24.3L17.25 100H0ZM40 21L28.34 61.5h25.32L42 21Z",
  },
] as const;

function formatGlyphTransform(glyph: GiantWordmarkGlyph, liftFactor: number): string {
  const y = Number((glyph.liftY * liftFactor).toFixed(2));
  const rot = Number((glyph.tiltDeg * liftFactor).toFixed(2));
  return rot !== 0 ? `translate(${glyph.x}, ${y}) rotate(${rot} ${glyph.cx} 50)` : `translate(${glyph.x}, ${y})`;
}

export function LaunchBannerFooter({ backgroundCanvas }: { backgroundCanvas?: ReactNode }) {
  const bannerRef = useRef<HTMLDivElement | null>(null);
  const wordmarkRef = useRef<HTMLDivElement | null>(null);
  const glyphRefs = useRef<Array<SVGGElement | null>>([]);
  const reducedMotion = useReducedMotion();

  const { scrollYProgress: bannerProgress } = useScroll({
    target: bannerRef,
    offset: ["start end", "center center"],
  });

  const rawBannerScale = useTransform(bannerProgress, [0, 1], [0.88, 1]);
  const rawBannerOpacity = useTransform(bannerProgress, [0, 0.45, 1], [0.78, 0.96, 1]);
  const bannerScale = useSpring(rawBannerScale, { stiffness: 260, damping: 32, mass: 0.8 });
  const bannerOpacity = useSpring(rawBannerOpacity, { stiffness: 260, damping: 32, mass: 0.8 });

  const { scrollYProgress: wordmarkProgress } = useScroll({
    target: wordmarkRef,
    offset: ["start end", "end end"],
  });

  const rawWordmarkY = useTransform(wordmarkProgress, [0, 1], [18, 0]);
  const rawWordmarkScale = useTransform(wordmarkProgress, [0, 1], [0.975, 1]);
  const rawWordmarkOpacity = useTransform(wordmarkProgress, [0, 0.6, 1], [0.72, 0.94, 1]);
  const wordmarkY = useSpring(rawWordmarkY, { stiffness: 220, damping: 30, mass: 0.85 });
  const wordmarkScale = useSpring(rawWordmarkScale, { stiffness: 220, damping: 30, mass: 0.85 });
  const wordmarkOpacity = useSpring(rawWordmarkOpacity, { stiffness: 220, damping: 30, mass: 0.85 });
  const wordmarkSettle = useSpring(wordmarkProgress, { stiffness: 220, damping: 30, mass: 0.85 });

  useEffect(() => {
    const applyGlyphFactor = (factor: number) => {
      GIANT_WORDMARK_GLYPHS.forEach((glyph, idx) => {
        const node = glyphRefs.current[idx];
        if (node) {
          node.setAttribute("transform", formatGlyphTransform(glyph, factor));
        }
      });
    };

    if (reducedMotion) {
      applyGlyphFactor(0);
      return;
    }

    applyGlyphFactor(Math.max(0, Math.min(1, 1 - wordmarkSettle.get())));
    const unsub = wordmarkSettle.on("change", (latest) => {
      const liftFactor = Math.max(0, Math.min(1, 1 - latest));
      applyGlyphFactor(liftFactor);
    });
    return () => unsub();
  }, [reducedMotion, wordmarkSettle]);

  const openJudgeChecklist = () => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(LAUNCH_BANNER_ACTIONS.judgeEvent));
    }
  };

  return (
    <div className="overflow-x-clip bg-canvas text-ink">
      {/* Smooth useScroll + useSpring maximize-on-entry (scale 0.88 -> 1.0) obsidian launch stage */}
      <section aria-labelledby="launch-banner-heading" className="px-4 pt-10 pb-14 sm:px-6 lg:px-10">
        <div className="mx-auto w-full max-w-[1400px]">
          <motion.div
            ref={bannerRef}
            data-testid="launch-obsidian-banner"
            style={reducedMotion ? { scale: 1, opacity: 1 } : { scale: bannerScale, opacity: bannerOpacity }}
            className="relative flex min-h-[420px] items-center overflow-clip rounded-[32px] border border-[var(--stage-obsidian-border)] bg-[var(--stage-obsidian)] text-[var(--stage-obsidian-ink)] will-change-transform [--ring-focus:var(--accent-gemini-sky)] sm:min-h-[490px] sm:rounded-[40px]"
          >
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-clip">
              {backgroundCanvas ?? <div className="h-full w-full bg-[image:var(--aura-card-glow)] opacity-35" />}
            </div>

            <div className="relative z-10 w-full px-7 py-14 sm:px-14 sm:py-20 lg:px-20">
              <div className="max-w-[760px]">
                <h2
                  id="launch-banner-heading"
                  className="heading-gemini text-[clamp(2.2rem,4.5vw,3.9rem)] leading-[1.08] font-[400] tracking-[-0.03em] text-[var(--stage-obsidian-ink)]"
                >
                  Experience unblinking golden-hour command
                </h2>
                <p className="mt-4 max-w-[600px] text-[16px] leading-[1.6] text-[var(--stage-obsidian-muted)] sm:text-[17.5px]">
                  Step directly into the live Odisha NH-16 survival mesh, inspect real 5-fold OOF ONNX crash kinematics,
                  or run the 8-point CoERS jury verification checklist in one click
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  {/* White primary inverse pill (calm hover highlight, 0px movement) */}
                  <Link
                    href={LAUNCH_BANNER_ACTIONS.dashboardHref}
                    className="press inline-flex min-h-[46px] items-center gap-2 rounded-pill bg-[var(--logo-sclera-hi)] px-6 text-[14.5px] leading-5 font-medium text-[var(--ink-on-sky)] transition-opacity duration-150 hover:opacity-92"
                  >
                    <span>Go to command dashboard</span>
                    <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
                  </Link>

                  {/* Opaque elevated obsidian pill (zero redundant backdrop-blur over 60fps canvas) */}
                  <Link
                    href={LAUNCH_BANNER_ACTIONS.visionHref}
                    className="press inline-flex min-h-[46px] items-center gap-2 rounded-pill border border-[var(--stage-obsidian-border)] bg-[var(--stage-obsidian-elevated)] px-6 text-[14.5px] leading-5 font-medium text-[var(--stage-obsidian-ink)] transition-opacity duration-150 hover:opacity-90"
                  >
                    <span>Launch vision &amp; ML studio</span>
                    <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />
                  </Link>

                  {/* Ghost border pill triggering JudgeVerifyModal */}
                  <button
                    type="button"
                    onClick={openJudgeChecklist}
                    data-testid="launch-open-judge-verify"
                    className="press inline-flex min-h-[46px] items-center gap-2 rounded-pill border border-[var(--stage-obsidian-border)] bg-[var(--stage-obsidian)] px-5 text-[14.5px] leading-5 font-medium text-[var(--stage-obsidian-ink)] transition-colors duration-150 hover:bg-[var(--stage-obsidian-elevated)]"
                  >
                    <ClipboardCheck size={16} strokeWidth={1.5} aria-hidden="true" />
                    <span>Run 8-point jury checklist (⌘J)</span>
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Architectural Footer + Monumental Levitating CHAKADOLA Wordmark */}
      <footer className="border-t border-hairline px-6 pt-14 pb-10 lg:px-10">
        <div className="mx-auto w-full max-w-[1400px]">
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div className="flex items-center gap-3">
                <EyeEmblem active={false} size={34} />
                <p className="text-[22px] leading-[1.25] font-[420] tracking-[-0.02em] text-ink-black sm:text-[26px]">
                  Every highway, unblinking ·{" "}
                  <span lang="or" className="font-odia">
                    ଚକାଡୋଳା
                  </span>
                </p>
              </div>
              <p className="mt-4 max-w-[400px] text-[14.5px] leading-[1.6] text-ink-muted">
                Closed-loop golden-hour trauma orchestration connecting roadside cameras, AIS-140 telemetry, CoERS TPL,
                e-RaktKosh, NHA TMS 2.0, and Odisha&apos;s 12,865+ trained Rakshak responders.
              </p>
            </div>

            <nav
              aria-label="CHAKADOLA workstation and statutory directory"
              className="grid grid-cols-1 gap-8 sm:grid-cols-3 lg:col-span-7"
            >
              {FOOTER_LINK_GROUPS.map((group) => (
                <div key={group.heading}>
                  <h3 className="text-[13.5px] leading-5 font-medium text-ink-muted">{group.heading}</h3>
                  <ul className="mt-3 space-y-1 sm:mt-3.5 sm:space-y-2">
                    {group.links.map((item) => (
                      <li key={`${group.heading}-${item.label}`}>
                        {item.external ? (
                          <a
                            href={item.href}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-pill py-1 text-[14.5px] leading-5 text-ink transition-colors duration-150 hover:text-ink-black sm:min-h-[28px]"
                          >
                            <span>{item.label}</span>
                            <ExternalLink size={16} strokeWidth={1.5} aria-hidden="true" className="text-ink-icon" />
                          </a>
                        ) : (
                          <Link
                            href={item.href}
                            className="inline-flex min-h-[44px] items-center rounded-pill py-1 text-[14.5px] leading-5 text-ink transition-colors duration-150 hover:text-ink-black sm:min-h-[28px]"
                          >
                            {item.label}
                          </Link>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
          </div>

          {/* Centerpiece: Scroll-settling Monumental CHAKADOLA Wordmark with canonical 4-layer Chakadola O iris */}
          <motion.div
            ref={wordmarkRef}
            style={
              reducedMotion
                ? undefined
                : { y: wordmarkY, scale: wordmarkScale, opacity: wordmarkOpacity }
            }
            className="mt-16 mb-12 will-change-transform sm:mt-20 sm:mb-14"
          >
            <span className="sr-only">CHAKADOLA</span>
            <svg
              viewBox="-4 -18 788 128"
              aria-hidden="true"
              data-testid="monumental-chakadola-wordmark"
              className="block h-auto w-full select-none"
            >
              {GIANT_WORDMARK_GLYPHS.map((glyph, idx) => {
                const initialFactor = reducedMotion ? 0 : 1;
                return (
                  <g
                    key={glyph.id}
                    ref={(el) => {
                      glyphRefs.current[idx] = el;
                    }}
                    transform={formatGlyphTransform(glyph, initialFactor)}
                  >
                    <path d={glyph.d} fillRule="evenodd" style={{ fill: "var(--ink-primary)" }} />
                    {glyph.isSacredO ? (
                      <g>
                        <circle cx={43} cy={50} r={17.5} style={{ fill: "var(--brand-vermilion)" }} />
                        <circle cx={43} cy={50} r={12.4} style={{ fill: "var(--logo-sclera-hi)" }} />
                        <circle cx={43} cy={50} r={7.4} style={{ fill: "var(--logo-pupil-mid)" }} />
                        <circle cx={43} cy={50} r={2.8} style={{ fill: "var(--brand-gold)" }} />
                      </g>
                    ) : null}
                  </g>
                );
              })}
            </svg>
          </motion.div>

          {/* Bottom attribution bar */}
          <div className="flex flex-col gap-3 border-t border-hairline pt-6 text-[13px] leading-5 text-ink-muted sm:flex-row sm:items-center sm:justify-between">
            <p>
              CHAKADOLA (
              <span lang="or" className="font-odia">
                ଚକାଡୋଳା
              </span>
              ) · IIT Madras CoERS &amp; RBG Labs Road Safety Hackathon 2027 (Theme 03, Unstop #1849206) · Open-source
              Apache-2.0 / NOTICE.md attributed
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <a
                href={SUBMISSION_LINKS.liveWebApp}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[44px] items-center gap-1 font-medium text-ink transition-colors duration-150 hover:text-ink-black sm:min-h-[32px]"
              >
                <span>chakadola.duckdns.org</span>
                <ExternalLink size={14} strokeWidth={1.5} aria-hidden="true" className="text-ink-icon" />
              </a>
              <a
                href={SUBMISSION_LINKS.card02GithubRepo}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[44px] items-center gap-1 font-medium text-ink transition-colors duration-150 hover:text-ink-black sm:min-h-[32px]"
              >
                <span>GitHub repo</span>
                <ExternalLink size={14} strokeWidth={1.5} aria-hidden="true" className="text-ink-icon" />
              </a>
              <Link
                href="/console"
                className="inline-flex min-h-[44px] items-center transition-colors duration-150 hover:text-ink-black sm:min-h-[32px]"
              >
                Command console
              </Link>
              <Link
                href="/benchmarks"
                className="inline-flex min-h-[44px] items-center transition-colors duration-150 hover:text-ink-black sm:min-h-[32px]"
              >
                Rule 02 matrix
              </Link>
              <button
                type="button"
                onClick={openJudgeChecklist}
                className="press inline-flex min-h-[44px] items-center font-mono tabular transition-colors duration-150 hover:text-ink-black sm:min-h-[32px]"
              >
                Jury verify (⌘J)
              </button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
