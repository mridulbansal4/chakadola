"use client";

import type { SVGProps } from "react";

export type OdishaBodyId =
  | "odisha-gov"
  | "sta-odisha"
  | "odisha-police"
  | "health-108"
  | "eit-ocac"
  | "iitm-coers"
  | "nha-pmrahat"
  | "morth-rahveer";

export const ODISHA_BODY_IDS: readonly OdishaBodyId[] = [
  "odisha-gov",
  "sta-odisha",
  "odisha-police",
  "health-108",
  "eit-ocac",
  "iitm-coers",
  "nha-pmrahat",
  "morth-rahveer",
] as const;

const EMBLEM_LABELS: Record<OdishaBodyId, string> = {
  "odisha-gov": "Government of Odisha Konark Dharmachakra crest",
  "sta-odisha": "State Transport Authority Odisha AIS-140 telemetry seal",
  "odisha-police": "Odisha Police 112 and eDAR cryptographic crest",
  "health-108": "Odisha Health and 108 EMAS Golden-Hour Star of Life seal",
  "eit-ocac": "Electronics and IT Department Odisha sovereign silicon crest",
  "iitm-coers": "IIT Madras CoERS and RBG Labs engineering research seal",
  "nha-pmrahat": "National Health Authority PM-RAHAT and e-RaktKosh crest",
  "morth-rahveer": "MoRTH National Highway milestone and Rah-Veer Ed25519 seal",
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function polar(r: number, degFromTop: number, cx = 32, cy = 32): [number, number] {
  const rad = ((degFromTop - 90) * Math.PI) / 180;
  return [round2(cx + r * Math.cos(rad)), round2(cy + r * Math.sin(rad))];
}

function buildStarPolygon(points: number, rOuter: number, rInner: number): string {
  const total = points * 2;
  const coords: string[] = [];
  for (let i = 0; i < total; i++) {
    const r = i % 2 === 0 ? rOuter : rInner;
    const deg = (i * 360) / total;
    const [x, y] = polar(r, deg);
    coords.push(`${i === 0 ? "M" : "L"}${x} ${y}`);
  }
  return `${coords.join(" ")} Z`;
}

function buildGearPath(teeth: number, rOuter: number, rRoot: number): string {
  const step = 360 / teeth;
  const cmds: string[] = [];
  for (let i = 0; i < teeth; i++) {
    const base = i * step;
    const [x1, y1] = polar(rRoot, base);
    const [x2, y2] = polar(rRoot, base + step * 0.18);
    const [x3, y3] = polar(rOuter, base + step * 0.28);
    const [x4, y4] = polar(rOuter, base + step * 0.72);
    const [x5, y5] = polar(rRoot, base + step * 0.82);
    cmds.push(
      `${i === 0 ? "M" : "L"}${x1} ${y1}`,
      `L${x2} ${y2}`,
      `L${x3} ${y3}`,
      `L${x4} ${y4}`,
      `L${x5} ${y5}`,
    );
  }
  return `${cmds.join(" ")} Z`;
}

/** Exact 18-vertex continuous engraved Star-of-Life outline (zero overlapping seams). */
function buildStarOfLifePath(cx: number, cy: number, armHalfWidth: number, armLength: number): string {
  const valleyRadius = armHalfWidth * 2;
  const cmds: string[] = [];
  for (let i = 0; i < 6; i++) {
    const deg = i * 60;
    const rad = ((deg - 90) * Math.PI) / 180;
    const ux = Math.cos(rad);
    const uy = Math.sin(rad);
    const px = -uy;
    const py = ux;

    const c1x = round2(cx + ux * armLength - px * armHalfWidth);
    const c1y = round2(cy + uy * armLength - py * armHalfWidth);
    const c2x = round2(cx + ux * armLength + px * armHalfWidth);
    const c2y = round2(cy + uy * armLength + py * armHalfWidth);
    const [vx, vy] = polar(valleyRadius, deg + 30, cx, cy);

    cmds.push(`${i === 0 ? "M" : "L"}${c1x} ${c1y}`, `L${c2x} ${c2y}`, `L${vx} ${vy}`);
  }
  return `${cmds.join(" ")} Z`;
}

const KONARK_SPOKES = Array.from({ length: 24 }, (_, idx) => {
  const deg = idx * 15;
  const major = idx % 3 === 0;
  const [x1, y1] = polar(5.6, deg);
  const [x2, y2] = polar(18.0, deg);
  const [mx, my] = polar(12.2, deg);
  const [bx, by] = polar(19.6, deg);
  return { deg, major, x1, y1, x2, y2, mx, my, bx, by };
});

const LAUREL_TICKS = [-135, -115, -95, -75, -55, 55, 75, 95, 115, 135].map((deg) => {
  const [x1, y1] = polar(24.6, deg);
  const [x2, y2] = polar(26.4, deg);
  return { deg, x1, y1, x2, y2 };
});

const POLICE_OCTAGON_STAR = buildStarPolygon(8, 26.8, 21.6);
const POLICE_INNER_OCTAGON =
  Array.from({ length: 8 }, (_, i) => {
    const [x, y] = polar(18.8, i * 45 + 22.5);
    return `${i === 0 ? "M" : "L"}${x} ${y}`;
  }).join(" ") + " Z";

const CHRONO_TICKS = Array.from({ length: 12 }, (_, i) => {
  const deg = i * 30;
  const cardinal = i % 3 === 0;
  const [x1, y1] = polar(cardinal ? 22.6 : 23.8, deg);
  const [x2, y2] = polar(25.6, deg);
  return { deg, cardinal, x1, y1, x2, y2 };
});

const STAR_OF_LIFE_OUTLINE = buildStarOfLifePath(32, 32, 2.75, 13.6);

const SILICON_PINS = [-6, 0, 6] as const;

const COERS_GEAR_PATH = buildGearPath(16, 26.8, 23.8);

const WHEEL_8_SPOKES = Array.from({ length: 8 }, (_, i) => {
  const deg = i * 45;
  const [x1, y1] = polar(2.2, deg, 32, 36.5);
  const [x2, y2] = polar(6.5, deg, 32, 36.5);
  return { deg, x1, y1, x2, y2 };
});

const KONARK_CHIP_SPOKES = Array.from({ length: 8 }, (_, i) => {
  const deg = i * 45;
  const [x1, y1] = polar(2.4, deg);
  const [x2, y2] = polar(7.2, deg);
  return { deg, x1, y1, x2, y2 };
});

export interface OdishaBodyEmblemProps extends Omit<SVGProps<SVGSVGElement>, "id"> {
  id: OdishaBodyId;
  size?: number;
  active?: boolean;
  decorative?: boolean;
}

/**
 * Engraved architectural sovereign line-and-seal emblems across all 8 Odisha State
 * and National DPI authorities. Strictly restrained to primary/muted ink engraving
 * with a single ceremonial gold meridian and vermilion axis focal point (zero raw hex).
 */
export function OdishaBodyEmblem({
  id,
  size = 48,
  active = false,
  decorative = true,
  className = "",
  ...rest
}: OdishaBodyEmblemProps) {
  const outerStroke = active ? "var(--ink-primary)" : "var(--ink-icon)";
  const outerStrokeOpacity = active ? 1 : 0.34;
  const innerRingStroke = active ? "var(--brand-gold)" : "var(--ink-muted)";
  const innerRingOpacity = active ? 1 : 0.22;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      role={decorative ? undefined : "img"}
      aria-hidden={decorative ? "true" : undefined}
      aria-label={decorative ? undefined : EMBLEM_LABELS[id]}
      className={`shrink-0 ${className}`.trim()}
      {...rest}
    >
      {/* Common engraved double-ring medallion ground */}
      <circle
        cx={32}
        cy={32}
        r={30}
        style={{
          fill: "var(--bg-surface)",
          stroke: outerStroke,
          strokeOpacity: outerStrokeOpacity,
          strokeWidth: active ? 1.25 : 1.05,
        }}
      />
      <circle
        cx={32}
        cy={32}
        r={27.4}
        style={{
          fill: "none",
          stroke: innerRingStroke,
          strokeOpacity: innerRingOpacity,
          strokeWidth: 0.9,
        }}
      />

      {id === "odisha-gov" ? (
        <g>
          {/* Ceremonial Konark finial & flanking radial ticks */}
          <path
            d="M32 4.6 L33.8 7.2 L32 9.2 L30.2 7.2 Z"
            style={{ fill: "none", stroke: "var(--brand-gold)", strokeWidth: 1.1 }}
          />
          {LAUREL_TICKS.map((t) => (
            <line
              key={t.deg}
              x1={t.x1}
              y1={t.y1}
              x2={t.x2}
              y2={t.y2}
              strokeLinecap="round"
              style={{ stroke: "var(--ink-muted)", strokeWidth: 0.9 }}
            />
          ))}
          {/* Carved Sun Chariot outer & inner wheel rims */}
          <circle
            cx={32}
            cy={32}
            r={21.0}
            style={{ fill: "none", stroke: "var(--ink-primary)", strokeWidth: 1.4 }}
          />
          <circle
            cx={32}
            cy={32}
            r={18.0}
            style={{ fill: "none", stroke: "var(--brand-gold)", strokeWidth: 1.0 }}
          />
          {/* 24 Dharmachakra spokes (8 major medallion spokes + 16 fine spokes) */}
          {KONARK_SPOKES.map((s) => (
            <g key={s.deg}>
              <line
                x1={s.x1}
                y1={s.y1}
                x2={s.x2}
                y2={s.y2}
                style={{
                  stroke: s.major ? "var(--ink-primary)" : "var(--ink-muted)",
                  strokeWidth: s.major ? 1.25 : 0.7,
                }}
              />
              {s.major ? (
                <circle
                  cx={s.mx}
                  cy={s.my}
                  r={1.2}
                  style={{
                    fill: "var(--bg-surface)",
                    stroke: "var(--brand-gold)",
                    strokeWidth: 0.95,
                  }}
                />
              ) : null}
              {s.major ? (
                <circle cx={s.bx} cy={s.by} r={0.75} style={{ fill: "var(--ink-primary)" }} />
              ) : null}
            </g>
          ))}
          {/* Central engraved lotus hub */}
          <circle
            cx={32}
            cy={32}
            r={5.6}
            style={{ fill: "var(--bg-surface)", stroke: "var(--ink-primary)", strokeWidth: 1.35 }}
          />
          <circle cx={32} cy={32} r={2.1} style={{ fill: "var(--brand-vermilion)" }} />
        </g>
      ) : null}

      {id === "sta-odisha" ? (
        <g>
          {/* Sovereign highway transport shield */}
          <path
            d="M32 9.4 L48.6 15.4 V29.6 C48.6 41.2 41.2 49.0 32 53.6 C22.8 49.0 15.4 41.2 15.4 29.6 V15.4 Z"
            strokeLinejoin="round"
            style={{ fill: "none", stroke: "var(--ink-primary)", strokeWidth: 1.4 }}
          />
          <path
            d="M32 12.2 L46.0 17.2 V29.4 C46.0 39.2 39.6 46.0 32 50.2 C24.4 46.0 18.0 39.2 18.0 29.4 V17.2 Z"
            strokeLinejoin="round"
            style={{ fill: "none", stroke: "var(--ink-muted)", strokeOpacity: 0.45, strokeWidth: 0.9 }}
          />
          {/* AIS-140 orbital satellite telemetry arcs */}
          <path
            d="M27.8 23.2 A 5.2 5.2 0 0 1 36.2 23.2"
            strokeLinecap="round"
            style={{ stroke: "var(--ink-muted)", strokeWidth: 1.15 }}
          />
          <path
            d="M25.6 21.0 A 8.0 8.0 0 0 1 38.4 21.0"
            strokeLinecap="round"
            style={{ stroke: "var(--brand-gold)", strokeWidth: 1.2 }}
          />
          <path
            d="M23.6 19.2 A 10.8 10.8 0 0 1 40.4 19.2"
            strokeLinecap="round"
            style={{ stroke: "var(--ink-muted)", strokeWidth: 1.0 }}
          />
          <circle cx={32} cy={25.4} r={1.5} style={{ fill: "var(--brand-vermilion)" }} />
          {/* Engraved linear heraldic wings + 8-spoke wheel */}
          <path
            d="M25.0 34.8 L18.2 32.2 M25.0 36.8 L19.4 35.6 M25.4 38.6 L20.6 38.6"
            strokeLinecap="round"
            style={{ stroke: "var(--ink-secondary)", strokeWidth: 1.15 }}
          />
          <path
            d="M39.0 34.8 L45.8 32.2 M39.0 36.8 L44.6 35.6 M38.6 38.6 L43.4 38.6"
            strokeLinecap="round"
            style={{ stroke: "var(--ink-secondary)", strokeWidth: 1.15 }}
          />
          <circle
            cx={32}
            cy={36.5}
            r={6.6}
            style={{ fill: "var(--bg-surface)", stroke: "var(--ink-primary)", strokeWidth: 1.4 }}
          />
          {WHEEL_8_SPOKES.map((s) => (
            <line
              key={s.deg}
              x1={s.x1}
              y1={s.y1}
              x2={s.x2}
              y2={s.y2}
              style={{ stroke: "var(--ink-muted)", strokeWidth: 0.9 }}
            />
          ))}
          <circle
            cx={32}
            cy={36.5}
            r={2.2}
            style={{ fill: "var(--bg-surface)", stroke: "var(--brand-gold)", strokeWidth: 1.15 }}
          />
        </g>
      ) : null}

      {id === "odisha-police" ? (
        <g>
          {/* 8-point Star of Law octagonal crest */}
          <path
            d={POLICE_OCTAGON_STAR}
            strokeLinejoin="round"
            style={{ fill: "none", stroke: "var(--ink-primary)", strokeWidth: 1.35 }}
          />
          <path
            d={POLICE_INNER_OCTAGON}
            style={{ fill: "none", stroke: "var(--brand-gold)", strokeWidth: 1.0 }}
          />
          {/* Engraved Ashoka-inspired sovereign tri-pillar capital */}
          <rect
            x={29.9}
            y={17.2}
            width={4.2}
            height={11.4}
            rx={1.2}
            style={{ fill: "none", stroke: "var(--ink-primary)", strokeWidth: 1.3 }}
          />
          <rect
            x={25.2}
            y={19.8}
            width={3.4}
            height={8.8}
            rx={1.0}
            style={{ fill: "none", stroke: "var(--ink-secondary)", strokeWidth: 1.15 }}
          />
          <rect
            x={35.4}
            y={19.8}
            width={3.4}
            height={8.8}
            rx={1.0}
            style={{ fill: "none", stroke: "var(--ink-secondary)", strokeWidth: 1.15 }}
          />
          <path
            d="M23.6 30.4 H40.4 M26.0 32.8 H38.0"
            strokeLinecap="round"
            style={{ stroke: "var(--ink-primary)", strokeWidth: 1.35 }}
          />
          <circle cx={32} cy={30.4} r={1.35} style={{ fill: "var(--brand-vermilion)" }} />
          {/* Engraved eDAR cryptographic check */}
          <rect
            x={24.2}
            y={35.4}
            width={15.6}
            height={10.2}
            rx={5.1}
            style={{ fill: "none", stroke: "var(--ink-muted)", strokeOpacity: 0.45, strokeWidth: 1.05 }}
          />
          <path
            d="M28.6 40.6 L31.1 43.1 L35.8 38.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ stroke: "var(--ink-primary)", strokeWidth: 1.5 }}
          />
        </g>
      ) : null}

      {id === "health-108" ? (
        <g>
          {/* Golden-Hour 60-minute chronometer ring */}
          <path
            d="M32 6.4 A 25.6 25.6 0 0 1 57.6 32"
            strokeLinecap="round"
            style={{ stroke: "var(--brand-gold)", strokeWidth: 1.45 }}
          />
          <circle cx={32} cy={6.4} r={1.7} style={{ fill: "var(--brand-vermilion)" }} />
          {CHRONO_TICKS.map((t) => (
            <line
              key={t.deg}
              x1={t.x1}
              y1={t.y1}
              x2={t.x2}
              y2={t.y2}
              style={{
                stroke: t.cardinal ? "var(--ink-primary)" : "var(--ink-muted)",
                strokeWidth: t.cardinal ? 1.2 : 0.8,
              }}
            />
          ))}
          {/* Continuous 18-vertex engraved Star of Life */}
          <path
            d={STAR_OF_LIFE_OUTLINE}
            strokeLinejoin="round"
            style={{
              fill: "var(--bg-surface-subtle)",
              stroke: "var(--ink-primary)",
              strokeWidth: 1.35,
            }}
          />
          {/* Central Asclepius staff */}
          <path
            d="M32 23.6 V40.4"
            strokeLinecap="round"
            style={{ stroke: "var(--ink-primary)", strokeWidth: 1.3 }}
          />
          <path
            d="M30.2 27.2 C33.8 27.2 30.2 32.0 33.8 32.0 C30.2 35.8 33.4 37.6 31.6 39.0"
            strokeLinecap="round"
            style={{ stroke: "var(--brand-gold)", strokeWidth: 1.15 }}
          />
        </g>
      ) : null}

      {id === "eit-ocac" ? (
        <g>
          {/* Sovereign octagonal silicon frame */}
          <path
            d="M23.4 9.8 H40.6 L54.2 23.4 V40.6 L40.6 54.2 H23.4 L9.8 40.6 V23.4 Z"
            strokeLinejoin="round"
            style={{ fill: "none", stroke: "var(--ink-primary)", strokeWidth: 1.3 }}
          />
          {/* 12 Monochrome silicon die lead pins & open via pads */}
          {SILICON_PINS.map((offset) => (
            <g key={offset}>
              <line
                x1={32 + offset}
                y1={14.2}
                x2={32 + offset}
                y2={20.2}
                style={{ stroke: "var(--ink-muted)", strokeWidth: 1.15 }}
              />
              <circle
                cx={32 + offset}
                cy={13.0}
                r={1.15}
                style={{ fill: "var(--bg-surface)", stroke: "var(--ink-secondary)", strokeWidth: 1.0 }}
              />
              <line
                x1={32 + offset}
                y1={43.8}
                x2={32 + offset}
                y2={49.8}
                style={{ stroke: "var(--ink-muted)", strokeWidth: 1.15 }}
              />
              <circle
                cx={32 + offset}
                cy={51.0}
                r={1.15}
                style={{ fill: "var(--bg-surface)", stroke: "var(--ink-secondary)", strokeWidth: 1.0 }}
              />
              <line
                x1={14.2}
                y1={32 + offset}
                x2={20.2}
                y2={32 + offset}
                style={{ stroke: "var(--ink-muted)", strokeWidth: 1.15 }}
              />
              <circle
                cx={13.0}
                cy={32 + offset}
                r={1.15}
                style={{ fill: "var(--bg-surface)", stroke: "var(--ink-secondary)", strokeWidth: 1.0 }}
              />
              <line
                x1={43.8}
                y1={32 + offset}
                x2={49.8}
                y2={32 + offset}
                style={{ stroke: "var(--ink-muted)", strokeWidth: 1.15 }}
              />
              <circle
                cx={51.0}
                cy={32 + offset}
                r={1.15}
                style={{ fill: "var(--bg-surface)", stroke: "var(--ink-secondary)", strokeWidth: 1.0 }}
              />
            </g>
          ))}
          {/* Central sovereign silicon die */}
          <rect
            x={20.2}
            y={20.2}
            width={23.6}
            height={23.6}
            rx={4}
            style={{ fill: "var(--bg-surface)", stroke: "var(--ink-primary)", strokeWidth: 1.4 }}
          />
          {/* Etched Konark spoke node crest inside silicon core */}
          <circle
            cx={32}
            cy={32}
            r={7.2}
            style={{ fill: "none", stroke: "var(--brand-gold)", strokeWidth: 1.15 }}
          />
          {KONARK_CHIP_SPOKES.map((s) => (
            <line
              key={s.deg}
              x1={s.x1}
              y1={s.y1}
              x2={s.x2}
              y2={s.y2}
              style={{ stroke: "var(--ink-muted)", strokeWidth: 0.85 }}
            />
          ))}
          <circle cx={32} cy={32} r={1.9} style={{ fill: "var(--brand-vermilion)" }} />
        </g>
      ) : null}

      {id === "iitm-coers" ? (
        <g>
          {/* 16-tooth precision engineering research gear */}
          <path
            d={COERS_GEAR_PATH}
            strokeLinejoin="round"
            style={{ fill: "none", stroke: "var(--ink-primary)", strokeWidth: 1.3 }}
          />
          <circle
            cx={32}
            cy={32}
            r={20.8}
            style={{ fill: "none", stroke: "var(--brand-gold)", strokeWidth: 1.0 }}
          />
          {/* Engraved academic lamp of knowledge (Pradip) */}
          <path
            d="M32 14.4 C34.2 17.2 34.4 19.8 32 21.4 C29.6 19.8 29.8 17.2 32 14.4 Z"
            strokeLinejoin="round"
            style={{ fill: "none", stroke: "var(--brand-vermilion)", strokeWidth: 1.25 }}
          />
          <path
            d="M25.8 23.8 Q32 28.6 38.2 23.8 L36.4 22.4 H27.6 Z"
            strokeLinejoin="round"
            style={{ fill: "none", stroke: "var(--ink-primary)", strokeWidth: 1.2 }}
          />
          {/* Horizon divider */}
          <line
            x1={16.2}
            y1={31.2}
            x2={47.8}
            y2={31.2}
            style={{ stroke: "var(--ink-muted)", strokeOpacity: 0.45, strokeWidth: 1.0 }}
          />
          {/* Highway safety corridor perspective vector */}
          <path
            d="M27.4 31.6 L20.2 46.8 M36.6 31.6 L43.8 46.8"
            strokeLinecap="round"
            style={{ stroke: "var(--ink-primary)", strokeWidth: 1.4 }}
          />
          <path
            d="M32 33.2 V47.0"
            strokeLinecap="round"
            strokeDasharray="2.2 2.2"
            style={{ stroke: "var(--ink-muted)", strokeWidth: 1.15 }}
          />
          <path
            d="M24.8 41.2 A 9.2 9.2 0 0 1 39.2 41.2"
            strokeLinecap="round"
            style={{ stroke: "var(--brand-gold)", strokeWidth: 1.1 }}
          />
        </g>
      ) : null}

      {id === "nha-pmrahat" ? (
        <g>
          {/* Shield of Care */}
          <path
            d="M32 9.6 L48.8 15.8 V30.2 C48.8 42.2 41.2 50.0 32 54.4 C22.8 50.0 15.2 42.2 15.2 30.2 V15.8 Z"
            strokeLinejoin="round"
            style={{ fill: "none", stroke: "var(--ink-primary)", strokeWidth: 1.4 }}
          />
          <path
            d="M32 12.4 L46.2 17.6 V30.0 C46.2 40.0 39.8 46.8 32 50.8 C24.2 46.8 17.8 40.0 17.8 30.0 V17.6 Z"
            strokeLinejoin="round"
            style={{ fill: "none", stroke: "var(--ink-muted)", strokeOpacity: 0.45, strokeWidth: 0.9 }}
          />
          {/* Engraved outline cashless medical cross */}
          <path
            d="M24.6 21.2 H28.6 V25.8 H33.2 V29.8 H28.6 V34.4 H24.6 V29.8 H20.0 V25.8 H24.6 Z"
            strokeLinejoin="round"
            style={{ fill: "none", stroke: "var(--ink-primary)", strokeWidth: 1.3 }}
          />
          {/* Engraved e-RaktKosh blood drop contour */}
          <path
            d="M39.0 27.0 C39.0 27.0 44.4 33.8 44.4 37.6 A 5.4 5.4 0 1 1 33.6 37.6 C33.6 33.8 39.0 27.0 39.0 27.0 Z"
            strokeLinejoin="round"
            style={{ fill: "var(--bg-surface)", stroke: "var(--brand-vermilion)", strokeWidth: 1.35 }}
          />
          <circle cx={39.0} cy={37.6} r={1.4} style={{ fill: "var(--brand-vermilion)" }} />
          {/* Statutory zero-deposit base rule */}
          <path
            d="M24.2 45.8 H39.8"
            strokeLinecap="round"
            style={{ stroke: "var(--brand-gold)", strokeWidth: 1.3 }}
          />
        </g>
      ) : null}

      {id === "morth-rahveer" ? (
        <g>
          {/* Indian National Highway Milestone Arch */}
          <path
            d="M18.8 48.2 V25.6 A 13.2 13.2 0 0 1 45.2 25.6 V48.2 Z"
            strokeLinejoin="round"
            style={{ fill: "none", stroke: "var(--ink-primary)", strokeWidth: 1.4 }}
          />
          {/* Engraved National Highway crown chord & meridian */}
          <path
            d="M18.8 25.6 H45.2"
            style={{ stroke: "var(--brand-gold)", strokeWidth: 1.2 }}
          />
          <path
            d="M21.6 22.8 A 11.2 11.2 0 0 1 42.4 22.8"
            strokeLinecap="round"
            style={{ stroke: "var(--brand-gold)", strokeWidth: 1.0 }}
          />
          <circle cx={32} cy={19.0} r={1.6} style={{ fill: "var(--brand-vermilion)" }} />
          {/* Milestone plinth */}
          <path
            d="M15.4 48.2 H48.6"
            strokeLinecap="round"
            style={{ stroke: "var(--ink-primary)", strokeWidth: 1.6 }}
          />
          {/* Engraved Good Samaritan Ed25519 Zero-PII key */}
          <circle
            cx={26.4}
            cy={36.8}
            r={4.1}
            style={{ fill: "none", stroke: "var(--ink-primary)", strokeWidth: 1.4 }}
          />
          <circle cx={26.4} cy={36.8} r={1.2} style={{ fill: "var(--brand-gold)" }} />
          <path
            d="M30.5 36.8 H41.4 M36.8 36.8 V40.8 M40.0 36.8 V42.0"
            strokeLinecap="round"
            style={{ stroke: "var(--ink-primary)", strokeWidth: 1.4 }}
          />
        </g>
      ) : null}
    </svg>
  );
}
