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
    cmds.push(`${i === 0 ? "M" : "L"}${x1} ${y1}`, `L${x2} ${y2}`, `L${x3} ${y3}`, `L${x4} ${y4}`, `L${x5} ${y5}`);
  }
  return `${cmds.join(" ")} Z`;
}

const KONARK_SPOKES = Array.from({ length: 24 }, (_, idx) => {
  const deg = idx * 15;
  const major = idx % 3 === 0;
  const [x1, y1] = polar(6.6, deg);
  const [x2, y2] = polar(18.0, deg);
  const [mx, my] = polar(12.4, deg);
  const [bx, by] = polar(19.8, deg);
  return { deg, major, x1, y1, x2, y2, mx, my, bx, by };
});

const LAUREL_BEADS = [-140, -120, -100, -80, -60, -40, 40, 60, 80, 100, 120, 140].map((deg) => {
  const [x, y] = polar(25.8, deg);
  return { deg, x, y };
});

const POLICE_OCTAGON_STAR = buildStarPolygon(8, 27.6, 21.8);
const POLICE_INNER_OCTAGON = Array.from({ length: 8 }, (_, i) => {
  const [x, y] = polar(19.0, i * 45 + 22.5);
  return `${i === 0 ? "M" : "L"}${x} ${y}`;
}).join(" ") + " Z";

const CHRONO_TICKS = Array.from({ length: 12 }, (_, i) => {
  const deg = i * 30;
  const cardinal = i % 3 === 0;
  const [x1, y1] = polar(cardinal ? 23.2 : 24.2, deg);
  const [x2, y2] = polar(26.2, deg);
  return { deg, cardinal, x1, y1, x2, y2 };
});

const SILICON_PINS = [-6, 0, 6] as const;

const COERS_GEAR_PATH = buildGearPath(16, 27.8, 24.4);

const WHEEL_8_SPOKES = Array.from({ length: 8 }, (_, i) => {
  const deg = i * 45;
  const [x1, y1] = polar(2.3, deg, 32, 36.5);
  const [x2, y2] = polar(6.6, deg, 32, 36.5);
  return { deg, x1, y1, x2, y2 };
});

const KONARK_CHIP_SPOKES = Array.from({ length: 8 }, (_, i) => {
  const deg = i * 45;
  const [x1, y1] = polar(2.6, deg);
  const [x2, y2] = polar(7.4, deg);
  return { deg, x1, y1, x2, y2 };
});

export interface OdishaBodyEmblemProps extends Omit<SVGProps<SVGSVGElement>, "id"> {
  id: OdishaBodyId;
  size?: number;
  active?: boolean;
  decorative?: boolean;
}

export function OdishaBodyEmblem({
  id,
  size = 48,
  active = false,
  decorative = true,
  className = "",
  ...rest
}: OdishaBodyEmblemProps) {
  const outerRingColor = active ? "var(--brand-gold)" : "var(--border-hairline)";
  const outerRingWidth = active ? 1.6 : 1.15;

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
      {/* Common outer medallion ground */}
      <circle
        cx={32}
        cy={32}
        r={30}
        style={{
          fill: "var(--bg-surface-subtle)",
          stroke: outerRingColor,
          strokeWidth: outerRingWidth,
        }}
      />

      {id === "odisha-gov" ? (
        <g>
          {/* Ceremonial Konark finial & flanking laurel beads */}
          <path
            d="M32 3.4 L34.3 6.4 L32 8.8 L29.7 6.4 Z"
            style={{ fill: "var(--brand-vermilion)" }}
          />
          {LAUREL_BEADS.map((b) => (
            <circle
              key={b.deg}
              cx={b.x}
              cy={b.y}
              r={1.05}
              style={{ fill: "var(--brand-gold)" }}
            />
          ))}
          {/* Carved Sun Chariot outer & inner wheel rims */}
          <circle
            cx={32}
            cy={32}
            r={21.4}
            style={{ fill: "var(--bg-surface)", stroke: "var(--ink-primary)", strokeWidth: 1.7 }}
          />
          <circle
            cx={32}
            cy={32}
            r={18.0}
            style={{ fill: "none", stroke: "var(--brand-gold)", strokeWidth: 1.2 }}
          />
          {/* 24 Dharmachakra spokes (8 major medallion spokes + 16 slender spokes) */}
          {KONARK_SPOKES.map((s) => (
            <g key={s.deg}>
              <line
                x1={s.x1}
                y1={s.y1}
                x2={s.x2}
                y2={s.y2}
                style={{
                  stroke: s.major ? "var(--ink-primary)" : "var(--ink-muted)",
                  strokeWidth: s.major ? 1.45 : 0.8,
                }}
              />
              {s.major ? (
                <circle
                  cx={s.mx}
                  cy={s.my}
                  r={1.35}
                  style={{ fill: "var(--brand-gold)", stroke: "var(--ink-primary)", strokeWidth: 0.55 }}
                />
              ) : null}
              <circle
                cx={s.bx}
                cy={s.by}
                r={s.major ? 0.9 : 0.6}
                style={{ fill: s.major ? "var(--brand-vermilion)" : "var(--brand-gold)" }}
              />
            </g>
          ))}
          {/* Central lotus axle */}
          <circle cx={32} cy={32} r={6.6} style={{ fill: "var(--brand-vermilion)" }} />
          <circle cx={32} cy={32} r={3.6} style={{ fill: "var(--brand-gold)" }} />
          <circle cx={32} cy={32} r={1.5} style={{ fill: "var(--bg-surface)" }} />
        </g>
      ) : null}

      {id === "sta-odisha" ? (
        <g>
          {/* Sovereign highway transport shield */}
          <path
            d="M32 8.5 L49.5 14.8 V29.6 C49.5 41.8 41.6 49.8 32 54.6 C22.4 49.8 14.5 41.8 14.5 29.6 V14.8 Z"
            style={{ fill: "var(--bg-surface)", stroke: "var(--ink-primary)", strokeWidth: 1.65 }}
          />
          <path
            d="M32 11.4 L46.8 16.8 V29.4 C46.8 39.8 40.0 46.8 32 51.2 C24.0 46.8 17.2 39.8 17.2 29.4 V16.8 Z"
            style={{ fill: "none", stroke: "var(--border-hairline)", strokeWidth: 1 }}
          />
          {/* AIS-140 orbital satellite telemetry arcs */}
          <path
            d="M27.6 22.8 A 5.4 5.4 0 0 1 36.4 22.8"
            strokeLinecap="round"
            style={{ stroke: "var(--vortex-cobalt, var(--accent-link))", strokeWidth: 1.45 }}
          />
          <path
            d="M24.8 19.8 A 9.2 9.2 0 0 1 39.2 19.8"
            strokeLinecap="round"
            style={{ stroke: "var(--vortex-cobalt, var(--accent-link))", strokeWidth: 1.35 }}
          />
          <path
            d="M22.2 16.8 A 13.2 13.2 0 0 1 41.8 16.8"
            strokeLinecap="round"
            style={{ stroke: "var(--brand-gold)", strokeWidth: 1.25 }}
          />
          <circle cx={32} cy={25.2} r={1.8} style={{ fill: "var(--brand-vermilion)" }} />
          {/* Symmetric winged transport wheel */}
          <path
            d="M25.2 35.0 L17.6 31.8 L19.4 35.8 L18.2 38.8 L25.4 38.4"
            strokeLinejoin="round"
            style={{ fill: "var(--surface-tint-p2)", stroke: "var(--brand-gold)", strokeWidth: 1.35 }}
          />
          <path
            d="M38.8 35.0 L46.4 31.8 L44.6 35.8 L45.8 38.8 L38.6 38.4"
            strokeLinejoin="round"
            style={{ fill: "var(--surface-tint-p2)", stroke: "var(--brand-gold)", strokeWidth: 1.35 }}
          />
          <circle
            cx={32}
            cy={36.5}
            r={6.8}
            style={{ fill: "var(--bg-surface)", stroke: "var(--ink-primary)", strokeWidth: 1.7 }}
          />
          {WHEEL_8_SPOKES.map((s) => (
            <line
              key={s.deg}
              x1={s.x1}
              y1={s.y1}
              x2={s.x2}
              y2={s.y2}
              style={{ stroke: "var(--ink-secondary)", strokeWidth: 1.05 }}
            />
          ))}
          <circle cx={32} cy={36.5} r={2.3} style={{ fill: "var(--brand-vermilion)" }} />
        </g>
      ) : null}

      {id === "odisha-police" ? (
        <g>
          {/* 8-point Star of Law octagonal crest */}
          <path
            d={POLICE_OCTAGON_STAR}
            strokeLinejoin="round"
            style={{ fill: "var(--bg-surface)", stroke: "var(--ink-primary)", strokeWidth: 1.55 }}
          />
          <path
            d={POLICE_INNER_OCTAGON}
            style={{ fill: "none", stroke: "var(--brand-vermilion)", strokeWidth: 1.35 }}
          />
          {/* Ashoka-inspired sovereign tri-pillar capital */}
          <rect x={29.8} y={16.8} width={4.4} height={11.8} rx={1.4} style={{ fill: "var(--brand-gold)" }} />
          <rect x={25.0} y={19.4} width={3.6} height={9.2} rx={1.2} style={{ fill: "var(--ink-primary)" }} />
          <rect x={35.4} y={19.4} width={3.6} height={9.2} rx={1.2} style={{ fill: "var(--ink-primary)" }} />
          <path
            d="M23.4 30.2 H40.6 M25.6 32.8 H38.4"
            strokeLinecap="round"
            style={{ stroke: "var(--ink-primary)", strokeWidth: 1.6 }}
          />
          <circle cx={32} cy={30.2} r={1.3} style={{ fill: "var(--brand-vermilion)" }} />
          {/* eDAR cryptographic verification seal */}
          <rect
            x={23.5}
            y={35.4}
            width={17}
            height={11.2}
            rx={5.6}
            style={{
              fill: "var(--surface-tint-sealed)",
              stroke: "var(--state-rahat-sealed)",
              strokeWidth: 1.4,
            }}
          />
          <path
            d="M28.2 41.1 L30.9 43.8 L36.1 38.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ stroke: "var(--state-rahat-sealed)", strokeWidth: 1.9 }}
          />
        </g>
      ) : null}

      {id === "health-108" ? (
        <g>
          {/* Golden-Hour 60-minute chronometer pulse ring */}
          <circle
            cx={32}
            cy={32}
            r={26.6}
            style={{ fill: "var(--bg-surface)", stroke: "var(--border-hairline)", strokeWidth: 1.8 }}
          />
          <path
            d="M32 5.4 A 26.6 26.6 0 1 1 5.4 32"
            strokeLinecap="round"
            style={{ stroke: "var(--brand-gold)", strokeWidth: 2.1 }}
          />
          <circle cx={32} cy={5.4} r={2.2} style={{ fill: "var(--brand-vermilion)" }} />
          {CHRONO_TICKS.map((t) => (
            <line
              key={t.deg}
              x1={t.x1}
              y1={t.y1}
              x2={t.x2}
              y2={t.y2}
              style={{
                stroke: t.cardinal ? "var(--ink-primary)" : "var(--ink-muted)",
                strokeWidth: t.cardinal ? 1.3 : 0.9,
              }}
            />
          ))}
          {/* 6-Bar Star of Life medical cross */}
          <g transform="translate(0,-1.5)">
            {[0, 60, 120].map((deg) => (
              <rect
                key={deg}
                x={28.7}
                y={18.5}
                width={6.6}
                height={27}
                rx={2.1}
                transform={`rotate(${deg} 32 32)`}
                style={{ fill: "var(--vortex-cobalt, var(--accent-link))" }}
              />
            ))}
            {/* Central Asclepius staff */}
            <path
              d="M32 23.2 V40.8"
              strokeLinecap="round"
              style={{ stroke: "var(--bg-surface)", strokeWidth: 1.65 }}
            />
            <path
              d="M29.9 26.8 C34.1 26.8 29.9 31.8 34.1 31.8 C29.9 35.8 33.6 37.8 31.4 39.2"
              strokeLinecap="round"
              style={{ stroke: "var(--brand-gold)", strokeWidth: 1.45 }}
            />
          </g>
          {/* Golden-Hour ECG lifeline */}
          <path
            d="M19.5 47.2 H26.6 L28.7 43.4 L31.5 50.2 L34.1 45.2 L35.8 47.2 H44.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ stroke: "var(--brand-vermilion)", strokeWidth: 1.4 }}
          />
        </g>
      ) : null}

      {id === "eit-ocac" ? (
        <g>
          {/* Sovereign PCB trace octagon */}
          <path
            d="M23 9 H41 L55 23 V41 L41 55 H23 L9 41 V23 Z"
            style={{ fill: "var(--bg-surface)", stroke: "var(--accent-indigo)", strokeWidth: 1.25 }}
          />
          {/* 12 Silicon die lead pins & via pads */}
          {SILICON_PINS.map((offset) => (
            <g key={offset}>
              {/* Top */}
              <line
                x1={32 + offset}
                y1={13.5}
                x2={32 + offset}
                y2={20}
                style={{ stroke: "var(--ink-secondary)", strokeWidth: 1.4 }}
              />
              <circle
                cx={32 + offset}
                cy={12.6}
                r={1.45}
                style={{ fill: "var(--vortex-cobalt, var(--accent-link))" }}
              />
              {/* Bottom */}
              <line
                x1={32 + offset}
                y1={44}
                x2={32 + offset}
                y2={50.5}
                style={{ stroke: "var(--ink-secondary)", strokeWidth: 1.4 }}
              />
              <circle
                cx={32 + offset}
                cy={51.4}
                r={1.45}
                style={{ fill: "var(--vortex-cobalt, var(--accent-link))" }}
              />
              {/* Left */}
              <line
                x1={13.5}
                y1={32 + offset}
                x2={20}
                y2={32 + offset}
                style={{ stroke: "var(--ink-secondary)", strokeWidth: 1.4 }}
              />
              <circle
                cx={12.6}
                cy={32 + offset}
                r={1.45}
                style={{ fill: "var(--vortex-cobalt, var(--accent-link))" }}
              />
              {/* Right */}
              <line
                x1={44}
                y1={32 + offset}
                x2={50.5}
                y2={32 + offset}
                style={{ stroke: "var(--ink-secondary)", strokeWidth: 1.4 }}
              />
              <circle
                cx={51.4}
                cy={32 + offset}
                r={1.45}
                style={{ fill: "var(--vortex-cobalt, var(--accent-link))" }}
              />
            </g>
          ))}
          {/* Central sovereign silicon die */}
          <rect
            x={20}
            y={20}
            width={24}
            height={24}
            rx={4.5}
            style={{ fill: "var(--bg-surface-subtle)", stroke: "var(--ink-primary)", strokeWidth: 1.7 }}
          />
          {/* Etched Konark spoke node crest inside silicon core */}
          <circle
            cx={32}
            cy={32}
            r={7.6}
            style={{ fill: "var(--bg-surface)", stroke: "var(--brand-gold)", strokeWidth: 1.4 }}
          />
          {KONARK_CHIP_SPOKES.map((s) => (
            <line
              key={s.deg}
              x1={s.x1}
              y1={s.y1}
              x2={s.x2}
              y2={s.y2}
              style={{ stroke: "var(--brand-gold)", strokeWidth: 1.05 }}
            />
          ))}
          <circle cx={32} cy={32} r={2.6} style={{ fill: "var(--brand-vermilion)" }} />
        </g>
      ) : null}

      {id === "iitm-coers" ? (
        <g>
          {/* 16-tooth precision engineering research gear */}
          <path
            d={COERS_GEAR_PATH}
            strokeLinejoin="round"
            style={{ fill: "var(--bg-surface)", stroke: "var(--ink-primary)", strokeWidth: 1.45 }}
          />
          <circle
            cx={32}
            cy={32}
            r={21.2}
            style={{ fill: "none", stroke: "var(--brand-gold)", strokeWidth: 1.25 }}
          />
          {/* Academic lamp of knowledge (Pradip) */}
          <path
            d="M32 14.2 C34.5 17.2 34.7 20.2 32 21.8 C29.3 20.2 29.5 17.2 32 14.2 Z"
            style={{ fill: "var(--brand-vermilion)" }}
          />
          <path
            d="M25.4 24.0 Q32 29.2 38.6 24.0 L36.6 22.4 H27.4 Z"
            strokeLinejoin="round"
            style={{ fill: "var(--brand-gold)", stroke: "var(--ink-primary)", strokeWidth: 1.05 }}
          />
          {/* Horizon divider */}
          <line
            x1={15.5}
            y1={31.2}
            x2={48.5}
            y2={31.2}
            style={{ stroke: "var(--border-hairline)", strokeWidth: 1.1 }}
          />
          {/* Highway safety corridor perspective vector */}
          <path
            d="M27.2 31.6 L19.8 47.2 M36.8 31.6 L44.2 47.2"
            strokeLinecap="round"
            style={{ stroke: "var(--ink-primary)", strokeWidth: 1.65 }}
          />
          <path
            d="M32 33.2 V47.6"
            strokeLinecap="round"
            strokeDasharray="2.4 2.4"
            style={{ stroke: "var(--vortex-cobalt, var(--accent-link))", strokeWidth: 1.5 }}
          />
          <path
            d="M24.2 41.2 A 9.6 9.6 0 0 1 39.8 41.2"
            strokeLinecap="round"
            style={{ stroke: "var(--state-rahat-sealed)", strokeWidth: 1.35 }}
          />
        </g>
      ) : null}

      {id === "nha-pmrahat" ? (
        <g>
          {/* 7-day federated ABDM / TMS 2.0 ring */}
          <circle
            cx={32}
            cy={32}
            r={27.4}
            strokeDasharray="5.2 2.8"
            style={{ fill: "none", stroke: "var(--state-rahat-sealed)", strokeWidth: 1.35 }}
          />
          {/* Shield of Care */}
          <path
            d="M32 9.4 L49.2 15.8 V30.4 C49.2 42.6 41.4 50.6 32 54.8 C22.6 50.6 14.8 42.6 14.8 30.4 V15.8 Z"
            style={{ fill: "var(--bg-surface)", stroke: "var(--ink-primary)", strokeWidth: 1.6 }}
          />
          {/* ₹1.5L cashless trauma medical cross */}
          <path
            d="M24.4 20.8 H28.8 V25.6 H33.6 V30.0 H28.8 V34.8 H24.4 V30.0 H19.6 V25.6 H24.4 Z"
            style={{ fill: "var(--state-rahat-sealed)" }}
          />
          {/* e-RaktKosh blood drop */}
          <path
            d="M39.2 26.6 C39.2 26.6 45.0 33.8 45.0 37.9 A 5.8 5.8 0 1 1 33.4 37.9 C33.4 33.8 39.2 26.6 39.2 26.6 Z"
            style={{ fill: "var(--brand-vermilion)", stroke: "var(--bg-surface)", strokeWidth: 1.25 }}
          />
          <path
            d="M36.9 37.0 A 3.2 3.2 0 0 0 38.9 40.4"
            strokeLinecap="round"
            style={{ stroke: "var(--bg-surface)", strokeWidth: 1.2 }}
          />
          {/* Zero-deposit statutory base bar */}
          <path
            d="M23.5 46.2 H40.5"
            strokeLinecap="round"
            style={{ stroke: "var(--brand-gold)", strokeWidth: 1.85 }}
          />
        </g>
      ) : null}

      {id === "morth-rahveer" ? (
        <g>
          {/* Indian National Highway Milestone Arch */}
          <path
            d="M18.5 48.6 V25.6 A 13.5 13.5 0 0 1 45.5 25.6 V48.6 Z"
            style={{ fill: "var(--bg-surface)", stroke: "var(--ink-primary)", strokeWidth: 1.65 }}
          />
          {/* Classic National Highway golden crown cap */}
          <path
            d="M18.5 25.6 A 13.5 13.5 0 0 1 45.5 25.6 Z"
            style={{ fill: "var(--brand-gold)", stroke: "var(--ink-primary)", strokeWidth: 1.5 }}
          />
          <circle cx={32} cy={19.4} r={2.0} style={{ fill: "var(--brand-vermilion)" }} />
          {/* Milestone plinth */}
          <path
            d="M15.2 48.6 H48.8"
            strokeLinecap="round"
            style={{ stroke: "var(--ink-primary)", strokeWidth: 2.0 }}
          />
          {/* Good Samaritan Ed25519 Zero-PII cryptographic key */}
          <circle
            cx={26.2}
            cy={37.0}
            r={4.3}
            style={{
              fill: "var(--surface-tint-sealed)",
              stroke: "var(--state-rahat-sealed)",
              strokeWidth: 1.8,
            }}
          />
          <circle cx={26.2} cy={37.0} r={1.35} style={{ fill: "var(--brand-vermilion)" }} />
          <path
            d="M30.5 37.0 H41.6 M36.8 37.0 V41.2 M40.2 37.0 V42.4"
            strokeLinecap="round"
            style={{ stroke: "var(--state-rahat-sealed)", strokeWidth: 1.85 }}
          />
        </g>
      ) : null}
    </svg>
  );
}
