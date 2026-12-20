"use client";

import { useEffect, useRef } from "react";

type RgbaTuple = readonly [number, number, number, number];

interface VortexPalette {
  cobalt: RgbaTuple;
  indigo: RgbaTuple;
  sky: RgbaTuple;
  vermilion: RgbaTuple;
  amber: RgbaTuple;
  dust: RgbaTuple;
  obsidianMuted: RgbaTuple;
}

interface DashParticle {
  /** Normalized radial band [0..1] outside the quiet zone. */
  u: number;
  /** Base orbital angle (radians). */
  baseTheta: number;
  /** Slow orbital angular speed (rad/s). */
  omega: number;
  /** Capsule length in CSS px (5..11). */
  length: number;
  /** Capsule stroke width in CSS px (1.9..2.6). */
  thickness: number;
  /** Individual wave phase. */
  phase: number;
  /** Base opacity [0.35..0.92]. */
  alpha: number;
  /** Tangential-to-radial orientation bias. */
  swirlBias: number;
  /** Spring displacement & velocity from anti-gravity pointer field. */
  ox: number;
  oy: number;
  vx: number;
  vy: number;
}

interface DustDot {
  u: number;
  baseTheta: number;
  omega: number;
  radius: number;
  alpha: number;
  phase: number;
}

const DASH_COUNT = 380;
const DOT_COUNT = 140;
const GOLDEN_ANGLE = 2.399963229728653;

const FALLBACK_PALETTE: VortexPalette = {
  cobalt: [26, 115, 232, 1],
  indigo: [66, 80, 213, 1],
  sky: [56, 152, 255, 1],
  vermilion: [217, 56, 30, 1],
  amber: [224, 159, 31, 1],
  dust: [31, 31, 31, 0.16],
  obsidianMuted: [155, 167, 189, 0.28],
};

/** Deterministic Mulberry32 PRNG so particle geometry is stable across mounts. */
function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Parses a runtime CSS variable value (`rgb(...)`, `rgba(...)`, or token hex)
 * into numeric `[r, g, b, a]` without embedding any raw hex literal in source.
 */
function parseCssColor(rawValue: string, fallback: RgbaTuple): RgbaTuple {
  const raw = rawValue.trim();
  if (!raw) return fallback;

  if (raw.charCodeAt(0) === 35) {
    const body = raw.slice(1);
    if (body.length === 3 || body.length === 4) {
      const c0 = body.charAt(0);
      const c1 = body.charAt(1);
      const c2 = body.charAt(2);
      const c3 = body.charAt(3);
      const r = Number.parseInt(c0 + c0, 16);
      const g = Number.parseInt(c1 + c1, 16);
      const b = Number.parseInt(c2 + c2, 16);
      const a =
        body.length === 4 ? Number.parseInt(c3 + c3, 16) / 255 : 1;
      if ([r, g, b, a].every(Number.isFinite)) return [r, g, b, a];
    } else if (body.length === 6 || body.length === 8) {
      const r = Number.parseInt(body.slice(0, 2), 16);
      const g = Number.parseInt(body.slice(2, 4), 16);
      const b = Number.parseInt(body.slice(4, 6), 16);
      const a =
        body.length === 8 ? Number.parseInt(body.slice(6, 8), 16) / 255 : 1;
      if ([r, g, b, a].every(Number.isFinite)) return [r, g, b, a];
    }
    return fallback;
  }

  if (raw.startsWith("rgb")) {
    const nums = raw.match(/[\d.]+/g);
    if (nums && nums.length >= 3) {
      const r = Math.min(255, Math.max(0, Number(nums[0])));
      const g = Math.min(255, Math.max(0, Number(nums[1])));
      const b = Math.min(255, Math.max(0, Number(nums[2])));
      const a =
        nums.length >= 4 ? Math.min(1, Math.max(0, Number(nums[3]))) : 1;
      if ([r, g, b, a].every(Number.isFinite)) return [r, g, b, a];
    }
  }

  return fallback;
}

function readPaletteFromTokens(): VortexPalette {
  if (typeof window === "undefined") return FALLBACK_PALETTE;
  const styles = window.getComputedStyle(document.documentElement);
  const rawObsidianMuted = parseCssColor(
    styles.getPropertyValue("--stage-obsidian-muted"),
    FALLBACK_PALETTE.obsidianMuted,
  );
  // Cap obsidianMuted alpha at 0.28 even when token resolves from 6-char hex
  const obsidianMuted: RgbaTuple = [
    rawObsidianMuted[0],
    rawObsidianMuted[1],
    rawObsidianMuted[2],
    Math.min(0.28, rawObsidianMuted[3] === 1 ? 0.28 : rawObsidianMuted[3]),
  ];

  return {
    cobalt: parseCssColor(
      styles.getPropertyValue("--vortex-cobalt"),
      FALLBACK_PALETTE.cobalt,
    ),
    indigo: parseCssColor(
      styles.getPropertyValue("--vortex-indigo"),
      FALLBACK_PALETTE.indigo,
    ),
    sky: parseCssColor(
      styles.getPropertyValue("--vortex-sky"),
      FALLBACK_PALETTE.sky,
    ),
    vermilion: parseCssColor(
      styles.getPropertyValue("--vortex-vermilion"),
      FALLBACK_PALETTE.vermilion,
    ),
    amber: parseCssColor(
      styles.getPropertyValue("--vortex-amber"),
      FALLBACK_PALETTE.amber,
    ),
    dust: parseCssColor(
      styles.getPropertyValue("--vortex-dust"),
      FALLBACK_PALETTE.dust,
    ),
    obsidianMuted,
  };
}

function mixRgb(
  c1: RgbaTuple,
  c2: RgbaTuple,
  t: number,
): readonly [number, number, number] {
  const k = Math.min(1, Math.max(0, t));
  return [
    Math.round(c1[0] + (c2[0] - c1[0]) * k),
    Math.round(c1[1] + (c2[1] - c1[1]) * k),
    Math.round(c1[2] + (c2[2] - c1[2]) * k),
  ];
}

/**
 * Evaluates smooth spectral color around the orbital ring:
 * - Left / upper-left / lower-left arc -> Cobalt, Indigo, Electric Sky
 * - Right / upper-right / lower-right arc -> Jagannath Hingula Vermilion & Nilachakra Gold
 */
function sampleHeroSpectrum(
  angle: number,
  palette: VortexPalette,
): readonly [number, number, number] {
  const wrapped = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  const stops: readonly RgbaTuple[] = [
    palette.vermilion,
    palette.amber,
    palette.sky,
    palette.cobalt,
    palette.indigo,
    palette.vermilion,
  ];
  const scaled = (wrapped / (Math.PI * 2)) * (stops.length - 1);
  const idx = Math.min(stops.length - 2, Math.floor(scaled));
  const cA = stops[idx] ?? palette.cobalt;
  const cB = stops[idx + 1] ?? palette.vermilion;
  return mixRgb(cA, cB, scaled - idx);
}

function sampleCtaDarkSpectrum(
  angle: number,
  u: number,
  palette: VortexPalette,
): readonly [number, number, number] {
  const wave = 0.5 + 0.5 * Math.sin(angle * 1.5 + u * 2.2);
  const warmAccent = Math.max(0, Math.cos(angle - 0.55)) * 0.55;
  const cool = mixRgb(palette.cobalt, palette.sky, wave);
  const warm = mixRgb(palette.vermilion, palette.amber, 0.42);
  return mixRgb(
    [cool[0], cool[1], cool[2], 1],
    [warm[0], warm[1], warm[2], 1],
    warmAccent * (0.35 + 0.65 * u),
  );
}

function buildParticles(seed: number): {
  dashes: DashParticle[];
  dots: DustDot[];
} {
  const rng = createRng(seed);
  const dashes: DashParticle[] = [];
  const dots: DustDot[] = [];

  for (let i = 0; i < DASH_COUNT; i++) {
    const baseU = (i + 0.5) / DASH_COUNT;
    const jitteredU = Math.min(
      0.998,
      Math.max(0.004, Math.pow(baseU, 0.86) + (rng() - 0.5) * 0.04),
    );
    dashes.push({
      u: jitteredU,
      baseTheta: i * GOLDEN_ANGLE + (rng() - 0.5) * 0.16,
      omega: (0.036 + rng() * 0.046) * (1.15 - jitteredU * 0.42),
      length: 5 + rng() * 6,
      thickness: 1.9 + rng() * 0.7,
      phase: rng() * Math.PI * 2,
      alpha: 0.42 + rng() * 0.5,
      swirlBias: 0.42 + rng() * 0.46,
      ox: 0,
      oy: 0,
      vx: 0,
      vy: 0,
    });
  }

  for (let i = 0; i < DOT_COUNT; i++) {
    const baseU = (i + 0.5) / DOT_COUNT;
    dots.push({
      u: Math.min(0.995, Math.max(0.02, Math.pow(baseU, 0.92))),
      baseTheta: i * GOLDEN_ANGLE * 1.31 + rng() * 0.25,
      omega: 0.022 + rng() * 0.028,
      radius: 0.95 + rng() * 0.7,
      alpha: 0.42 + rng() * 0.52,
      phase: rng() * Math.PI * 2,
    });
  }

  return { dashes, dots };
}

export function VortexParticleCanvas({
  variant = "hero",
  className = "",
}: {
  variant?: "hero" | "cta-dark";
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { dashes, dots } = buildParticles(
      variant === "hero" ? 20270109 : 1849206,
    );
    let palette = readPaletteFromTokens();

    let width = 0;
    let height = 0;
    let dpr = 1;
    let canvasRectLeft = 0;
    let canvasRectTop = 0;

    const pointer = {
      active: false,
      x: -9999,
      y: -9999,
      vx: 0,
      vy: 0,
    };

    const resetPointer = () => {
      pointer.active = false;
      pointer.vx = 0;
      pointer.vy = 0;
    };

    let isIntersecting = true;
    let isTabHidden =
      document.hidden ||
      document.documentElement.getAttribute("data-tab-hidden") === "true";
    const reducedMotionQuery = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );
    const moreContrastQuery = window.matchMedia("(prefers-contrast: more)");
    let prefersReducedMotion = reducedMotionQuery.matches;
    let prefersMoreContrast = moreContrastQuery.matches;

    let rafId: number | null = null;
    let lastTs = 0;
    let elapsedSec = 0;

    const syncCanvasBounds = () => {
      const rect = canvas.getBoundingClientRect();
      canvasRectLeft = rect.left;
      canvasRectTop = rect.top;
      const nextWidth = Math.max(1, Math.round(rect.width));
      const nextHeight = Math.max(1, Math.round(rect.height));
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);

      if (nextWidth !== width || nextHeight !== height || nextDpr !== dpr) {
        width = nextWidth;
        height = nextHeight;
        dpr = nextDpr;
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }
    };

    const drawFrame = (dtSec: number, interactiveStep: boolean) => {
      if (width <= 1 || height <= 1) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const isHero = variant === "hero";
      const cx = isHero ? width * 0.5 : width * 0.68;
      const cy = isHero ? height * 0.5 : height * 0.52;

      const minDim = Math.min(width, height);
      // Elliptical stadium quiet zone around centered hero copy & CTAs
      const quietRx = isHero
        ? Math.max(148, Math.min(520, width * 0.44))
        : Math.min(130, Math.max(64, minDim * 0.18));
      const quietRy = isHero
        ? Math.max(176, Math.min(290, height * 0.38))
        : Math.min(124, Math.max(60, minDim * 0.18));

      const maxRx = isHero
        ? Math.max(quietRx + 140, width * 0.64)
        : Math.hypot(width * 0.72, height * 0.64);
      const maxRy = isHero
        ? Math.max(quietRy + 140, height * 0.66)
        : Math.hypot(width * 0.72, height * 0.64);

      const spanRx = Math.max(110, maxRx - quietRx);
      const spanRy = Math.max(110, maxRy - quietRy);

      // 1. Subtle peripheral micro-dots (suppressed under prefers-contrast: more)
      if (!prefersMoreContrast) {
        const dustColor = isHero ? palette.dust : palette.obsidianMuted;
        const baseDustAlpha = isHero
          ? dustColor[3]
          : Math.min(0.28, dustColor[3]);

        for (const d of dots) {
          const theta = d.baseTheta + elapsedSec * d.omega;
          const breath = Math.sin(elapsedSec * 0.6 + d.phase) * 4;
          const rx = quietRx * 1.05 + d.u * spanRx + breath;
          const ry = quietRy * 1.05 + d.u * spanRy + breath;
          const x = cx + Math.cos(theta) * rx;
          const y = cy + Math.sin(theta) * ry;

          if (x < -8 || x > width + 8 || y < -8 || y > height + 8) continue;

          let copyMask = 1;
          if (!isHero && x < width * 0.44) {
            copyMask = Math.max(0.14, x / (width * 0.44));
          }

          const alpha = Math.min(
            isHero ? 0.42 : 0.28,
            baseDustAlpha * d.alpha * copyMask * (isHero ? 1.25 : 1),
          );
          ctx.fillStyle = `rgba(${dustColor[0]}, ${dustColor[1]}, ${dustColor[2]}, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(x, y, d.radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 2. Oriented short rounded capsule dashes (~380)
      ctx.lineCap = "round";
      const influenceRadius = isHero ? 195 : 165;
      const influenceSq = influenceRadius * influenceRadius;

      for (const p of dashes) {
        const theta = p.baseTheta + elapsedSec * p.omega * (isHero ? 1 : 0.72);
        const radialBreath =
          Math.sin(elapsedSec * 0.75 + p.phase) * (isHero ? 7 : 5) +
          (isHero
            ? 0
            : (((elapsedSec * 14 + p.u * spanRx) % spanRx) - p.u * spanRx) *
              0.18);

        const homeRx = quietRx + p.u * spanRx + radialBreath;
        const homeRy = quietRy + p.u * spanRy + radialBreath;
        const homeX = cx + Math.cos(theta) * homeRx;
        const homeY = cy + Math.sin(theta) * homeRy;

        if (interactiveStep) {
          if (pointer.active) {
            const curX = homeX + p.ox;
            const curY = homeY + p.oy;
            const dx = curX - pointer.x;
            const dy = curY - pointer.y;
            const distSq = dx * dx + dy * dy;

            if (distSq < influenceSq && distSq > 0.01) {
              const dist = Math.sqrt(distSq);
              const falloff = Math.pow(1 - dist / influenceRadius, 2);
              const nx = dx / dist;
              const ny = dy / dist;
              const repelImpulse = 920 * falloff;
              const swirlImpulse = 340 * falloff;
              p.vx +=
                (nx * repelImpulse - ny * swirlImpulse + pointer.vx * 0.35) *
                dtSec;
              p.vy +=
                (ny * repelImpulse + nx * swirlImpulse + pointer.vy * 0.35) *
                dtSec;
            }
          }

          // Critically damped spring restoration to orbital home
          const springK = 15.5;
          const damping = 6.8;
          p.vx += (-springK * p.ox - damping * p.vx) * dtSec;
          p.vy += (-springK * p.oy - damping * p.vy) * dtSec;
          p.ox += p.vx * dtSec;
          p.oy += p.vy * dtSec;
        }

        let x = homeX + p.ox;
        let y = homeY + p.oy;

        // Enforce elliptical stadium quiet-zone exclusion in hero even under strong cursor push
        const relX = x - cx;
        const relY = y - cy;
        const normEllipseDist = Math.hypot(relX / quietRx, relY / quietRy);
        if (isHero && normEllipseDist < 0.96 && normEllipseDist > 0.001) {
          const pushScale = 0.96 / normEllipseDist;
          x = cx + relX * pushScale;
          y = cy + relY * pushScale;
        }

        if (x < -16 || x > width + 16 || y < -16 || y > height + 16) continue;

        const worldAngle = Math.atan2(y - cy, x - cx);
        const ripple =
          Math.sin(worldAngle * 3 - elapsedSec * 0.85 + p.phase) * 0.22;
        const baseFlowAngle =
          worldAngle +
          (isHero ? p.swirlBias + 0.55 : p.swirlBias * 0.45) +
          ripple;

        const flowX = Math.cos(baseFlowAngle) + p.vx * 0.012;
        const flowY = Math.sin(baseFlowAngle) + p.vy * 0.012;
        const norm = Math.hypot(flowX, flowY) || 1;
        const ux = flowX / norm;
        const uy = flowY / norm;

        const speedBoost = Math.min(3.5, Math.hypot(p.vx, p.vy) * 0.025);
        const halfLen = (p.length + speedBoost) * 0.5;

        const finalNormDist = Math.hypot((x - cx) / quietRx, (y - cy) / quietRy);
        const innerFade = Math.min(
          1,
          Math.max(0, (finalNormDist - 0.93) / 0.24),
        );
        const outerFade = Math.min(1, Math.max(0.18, 1.18 - p.u * 0.72));
        let copyZoneFade = 1;
        if (!isHero && x < width * 0.46) {
          copyZoneFade = Math.max(0.18, Math.pow(x / (width * 0.46), 1.35));
        }

        const rgb = isHero
          ? sampleHeroSpectrum(worldAngle - elapsedSec * 0.035, palette)
          : sampleCtaDarkSpectrum(worldAngle, p.u, palette);

        const finalAlpha = Math.min(
          0.95,
          p.alpha * innerFade * outerFade * copyZoneFade,
        );
        if (finalAlpha <= 0.02) continue;

        ctx.strokeStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${finalAlpha.toFixed(3)})`;
        ctx.lineWidth = p.thickness;
        ctx.beginPath();
        ctx.moveTo(x - ux * halfLen, y - uy * halfLen);
        ctx.lineTo(x + ux * halfLen, y + uy * halfLen);
        ctx.stroke();
      }

      pointer.vx *= 0.85;
      pointer.vy *= 0.85;
    };

    const stopLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      lastTs = 0;
    };

    const tick = (ts: number) => {
      if (!isIntersecting || isTabHidden || prefersReducedMotion) {
        rafId = null;
        return;
      }
      const dtSec =
        lastTs > 0
          ? Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000))
          : 1 / 60;
      lastTs = ts;
      elapsedSec += dtSec;
      drawFrame(dtSec, true);
      rafId = window.requestAnimationFrame(tick);
    };

    const updateSchedule = () => {
      if (prefersReducedMotion) {
        stopLoop();
        drawFrame(0, false);
        return;
      }
      if (isIntersecting && !isTabHidden) {
        if (rafId === null) {
          lastTs = 0;
          rafId = window.requestAnimationFrame(tick);
        }
      } else {
        stopLoop();
      }
    };

    syncCanvasBounds();
    drawFrame(0, false);
    updateSchedule();

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            syncCanvasBounds();
            drawFrame(0, false);
          })
        : null;
    resizeObserver?.observe(canvas);

    const onScrollOrResize = () => {
      const rect = canvas.getBoundingClientRect();
      canvasRectLeft = rect.left;
      canvasRectTop = rect.top;
    };
    window.addEventListener("scroll", onScrollOrResize, { passive: true });
    window.addEventListener("resize", syncCanvasBounds, { passive: true });

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      if (prefersReducedMotion || !isIntersecting) return;
      const lx = event.clientX - canvasRectLeft;
      const ly = event.clientY - canvasRectTop;
      if (lx < -80 || lx > width + 80 || ly < -80 || ly > height + 80) {
        resetPointer();
        return;
      }
      if (pointer.active) {
        pointer.vx = (lx - pointer.x) * 18;
        pointer.vy = (ly - pointer.y) * 18;
      }
      pointer.x = lx;
      pointer.y = ly;
      pointer.active = true;
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", resetPointer, { passive: true });
    window.addEventListener("pointercancel", resetPointer, { passive: true });
    window.addEventListener("pointerleave", resetPointer, { passive: true });

    const intersectionObserver =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries[0];
              if (entry) {
                isIntersecting = entry.isIntersecting;
                updateSchedule();
              }
            },
            { threshold: 0.01 },
          )
        : null;
    intersectionObserver?.observe(canvas);

    const onVisibilityChange = () => {
      isTabHidden =
        document.hidden ||
        document.documentElement.getAttribute("data-tab-hidden") === "true";
      updateSchedule();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    const rootObserver =
      typeof MutationObserver !== "undefined"
        ? new MutationObserver(() => {
            palette = readPaletteFromTokens();
            isTabHidden =
              document.hidden ||
              document.documentElement.getAttribute("data-tab-hidden") ===
                "true";
            if (prefersReducedMotion || !isIntersecting || isTabHidden) {
              drawFrame(0, false);
            }
            updateSchedule();
          })
        : null;
    rootObserver?.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "class", "data-tab-hidden"],
    });

    const onReducedMotionChange = (event: MediaQueryListEvent) => {
      prefersReducedMotion = event.matches;
      updateSchedule();
    };
    const onMoreContrastChange = (event: MediaQueryListEvent) => {
      prefersMoreContrast = event.matches;
      drawFrame(0, false);
    };
    reducedMotionQuery.addEventListener("change", onReducedMotionChange);
    moreContrastQuery.addEventListener("change", onMoreContrastChange);

    return () => {
      stopLoop();
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      rootObserver?.disconnect();
      window.removeEventListener("scroll", onScrollOrResize);
      window.removeEventListener("resize", syncCanvasBounds);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", resetPointer);
      window.removeEventListener("pointercancel", resetPointer);
      window.removeEventListener("pointerleave", resetPointer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      reducedMotionQuery.removeEventListener("change", onReducedMotionChange);
      moreContrastQuery.removeEventListener("change", onMoreContrastChange);
    };
  }, [variant]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 block h-full w-full select-none ${className}`.trim()}
    />
  );
}
