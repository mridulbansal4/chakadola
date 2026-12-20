"use client";

import {
  ArrowRight,
  ArrowUpRight,
  Compass,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";

type SceneId = "optical-core" | "corridor-3d" | "kavach-tag";
type RgbTuple = readonly [number, number, number];

interface SceneSpec {
  id: SceneId;
  pillLabel: string;
  shortTitle: string;
  subtitle: string;
  defaultRx: number;
  defaultRy: number;
  secondaryHref: string;
  secondaryLabel: string;
  srSummary: string;
}

interface StagePalette {
  sky: RgbTuple;
  cobalt: RgbTuple;
  indigo: RgbTuple;
  vermilion: RgbTuple;
  amber: RgbTuple;
  emerald: RgbTuple;
  teal: RgbTuple;
  ink: RgbTuple;
  muted: RgbTuple;
  obsidian: RgbTuple;
  elevated: RgbTuple;
  fontSans: string;
  fontMono: string;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface ProjectedPt {
  sx: number;
  sy: number;
  z: number;
  scale: number;
}

type GeometryPrimitive =
  | {
      kind: "quad";
      z: number;
      pts: readonly [ProjectedPt, ProjectedPt, ProjectedPt, ProjectedPt];
      fill: string;
      stroke?: string;
      lineWidth?: number;
    }
  | {
      kind: "line";
      z: number;
      a: ProjectedPt;
      b: ProjectedPt;
      stroke: string;
      lineWidth: number;
      dashed?: readonly number[];
    }
  | {
      kind: "dot";
      z: number;
      pt: ProjectedPt;
      radius: number;
      fill: string;
      halo?: string;
    };

interface CalloutPrimitive {
  kind: "callout";
  z: number;
  anchor: ProjectedPt;
  offsetX: number;
  offsetY: number;
  title: string;
  detail?: string;
  accent: RgbTuple;
}

type RenderPrimitive = GeometryPrimitive | CalloutPrimitive;

const SCENES: readonly [SceneSpec, SceneSpec, SceneSpec] = [
  {
    id: "optical-core",
    pillLabel: "01 · Chakadola 3D optical core",
    shortTitle: "Sacred-tech volumetric sensor fusion core",
    subtitle:
      "Grade-5 titanium gimbal, 8 Nilachakra gold indices, Hingula vermilion shockwave ring, sapphire optical cone, and 4 orthogonal sensor vectors",
    defaultRx: -0.34,
    defaultRy: 0.42,
    secondaryHref: "/vision",
    secondaryLabel: "Inspect YOLO11n + 1D-TCN",
    srSummary:
      "3D projection of the Chakadola volumetric eye: Grade-5 titanium outer gimbal torus, 8 golden Nilachakra spokes, Hingula vermilion shockwave ring, sapphire optical cone, and four telemetry vectors (RTSP YOLO11n, AIS-140 $EPB, 22.6 KB 1D-TCN, and 865 MHz LoRa) converging into the Golden-Hour trauma cross aperture.",
  },
  {
    id: "corridor-3d",
    pillLabel: "02 · NH-16 3D survival corridor",
    shortTitle: "96 km Balugaon to SCB Cuttack 3D trajectory proof",
    subtitle:
      "Contrasts the 58 min Euclidean PHC double-transfer trap (Ps 31%) against the 24 min Tangi CHC 8-min airway pit-stop to Level-1 trauma bay trajectory (Ps 89%)",
    defaultRx: 0.54,
    defaultRy: -0.36,
    secondaryHref: "/console",
    secondaryLabel: "Open live NH-16 mesh",
    srSummary:
      "3D perspective elevation ribbon of Odisha NH-16 from Balugaon through Tangi, Khordha, AIIMS Bhubaneswar, and SCB Cuttack. Contrasts the red dashed 58-minute Euclidean PHC double-transfer path at 31% survival probability against the 24-minute CHAKADOLA M-08 trajectory via Tangi CHC 8-minute airway pit-stop to Level-1 trauma care at 89% survival probability.",
  },
  {
    id: "kavach-tag",
    pillLabel: "03 · Kavach-Tag 3D edge beacon",
    shortTitle: "Optional ₹690 rural two-wheeler & ghat hardware stack",
    subtitle:
      "Exploded 5-layer CAD assembly: IP67 polycarbonate shell, LSM6DS3 6-axis IMU, A7670C 2G GSM + GNSS, SX1262 865 MHz LoRa, and LiFePO4 cell",
    defaultRx: 0.42,
    defaultRy: 0.58,
    secondaryHref: "/vision#kavach",
    secondaryLabel: "Inspect ₹690 Kavach-Tag",
    srSummary:
      "3D exploded hardware stack of the optional 690-rupee Kavach-Tag edge crash beacon: IP67 polycarbonate shell, LSM6DS3 6-axis MEMS IMU, A7670C 2G GSM and GNSS module with minus 108 dBm CHK1 SMS link budget, SX1262 865 MHz LoRa radio with 4 to 8 kilometer range, and thermal-safe LiFePO4 cell.",
  },
] as const;

const HUD_METRICS = [
  { value: "<1.8 ms", label: "Rust AIS-140 parse" },
  { value: "<4.0 ms", label: "M-08 TPL solve" },
  { value: "0 bytes", label: "Bystander PII" },
  { value: "<1 ms", label: "BSA Sec 63 PDF" },
] as const;

const FALLBACK_STAGE_PALETTE: StagePalette = {
  sky: [157, 210, 255],
  cobalt: [96, 165, 250],
  indigo: [139, 150, 255],
  vermilion: [255, 107, 82],
  amber: [251, 191, 36],
  emerald: [74, 222, 128],
  teal: [45, 212, 191],
  ink: [248, 250, 252],
  muted: [155, 167, 189],
  obsidian: [8, 10, 15],
  elevated: [16, 20, 31],
  fontSans: '"Plus Jakarta Sans", system-ui, sans-serif',
  fontMono: '"JetBrains Mono", ui-monospace, monospace',
};

function parseCssRgb(rawValue: string, fallback: RgbTuple): RgbTuple {
  const raw = rawValue.trim();
  if (!raw) return fallback;

  if (raw.charCodeAt(0) === 35) {
    const body = raw.slice(1);
    if (body.length === 3 || body.length === 4) {
      const c0 = body.charAt(0);
      const c1 = body.charAt(1);
      const c2 = body.charAt(2);
      const r = Number.parseInt(c0 + c0, 16);
      const g = Number.parseInt(c1 + c1, 16);
      const b = Number.parseInt(c2 + c2, 16);
      if ([r, g, b].every(Number.isFinite)) return [r, g, b];
    } else if (body.length >= 6) {
      const r = Number.parseInt(body.slice(0, 2), 16);
      const g = Number.parseInt(body.slice(2, 4), 16);
      const b = Number.parseInt(body.slice(4, 6), 16);
      if ([r, g, b].every(Number.isFinite)) return [r, g, b];
    }
    return fallback;
  }

  if (raw.startsWith("rgb")) {
    const nums = raw.match(/[\d.]+/g);
    if (nums && nums.length >= 3) {
      const r = Math.min(255, Math.max(0, Math.round(Number(nums[0]))));
      const g = Math.min(255, Math.max(0, Math.round(Number(nums[1]))));
      const b = Math.min(255, Math.max(0, Math.round(Number(nums[2]))));
      if ([r, g, b].every(Number.isFinite)) return [r, g, b];
    }
  }

  return fallback;
}

function readStagePalette(): StagePalette {
  if (typeof window === "undefined") return FALLBACK_STAGE_PALETTE;
  const rootStyle = window.getComputedStyle(document.documentElement);
  const bodyStyle = document.body
    ? window.getComputedStyle(document.body)
    : rootStyle;
  const resolvedSans =
    bodyStyle.fontFamily.trim() ||
    rootStyle.getPropertyValue("--font-sans").trim() ||
    FALLBACK_STAGE_PALETTE.fontSans;
  const resolvedMono =
    rootStyle.getPropertyValue("--font-mono").trim() ||
    FALLBACK_STAGE_PALETTE.fontMono;

  return {
    sky: parseCssRgb(
      rootStyle.getPropertyValue("--accent-gemini-sky"),
      FALLBACK_STAGE_PALETTE.sky,
    ),
    cobalt: parseCssRgb(
      rootStyle.getPropertyValue("--vortex-cobalt"),
      FALLBACK_STAGE_PALETTE.cobalt,
    ),
    indigo: parseCssRgb(
      rootStyle.getPropertyValue("--vortex-indigo"),
      FALLBACK_STAGE_PALETTE.indigo,
    ),
    vermilion: parseCssRgb(
      rootStyle.getPropertyValue("--vortex-vermilion"),
      FALLBACK_STAGE_PALETTE.vermilion,
    ),
    amber: parseCssRgb(
      rootStyle.getPropertyValue("--vortex-amber"),
      FALLBACK_STAGE_PALETTE.amber,
    ),
    emerald: parseCssRgb(
      rootStyle.getPropertyValue("--state-p3-ready"),
      FALLBACK_STAGE_PALETTE.emerald,
    ),
    teal: parseCssRgb(
      rootStyle.getPropertyValue("--state-rahat-sealed"),
      FALLBACK_STAGE_PALETTE.teal,
    ),
    ink: parseCssRgb(
      rootStyle.getPropertyValue("--stage-obsidian-ink"),
      FALLBACK_STAGE_PALETTE.ink,
    ),
    muted: parseCssRgb(
      rootStyle.getPropertyValue("--stage-obsidian-muted"),
      FALLBACK_STAGE_PALETTE.muted,
    ),
    obsidian: parseCssRgb(
      rootStyle.getPropertyValue("--stage-obsidian"),
      FALLBACK_STAGE_PALETTE.obsidian,
    ),
    elevated: parseCssRgb(
      rootStyle.getPropertyValue("--stage-obsidian-elevated"),
      FALLBACK_STAGE_PALETTE.elevated,
    ),
    fontSans: resolvedSans,
    fontMono: resolvedMono,
  };
}

function rgba(c: RgbTuple, alpha: number): string {
  const a = Math.min(1, Math.max(0, alpha));
  return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a.toFixed(3)})`;
}

function mixRgbTone(base: RgbTuple, tint: RgbTuple, weight: number): RgbTuple {
  const k = Math.min(1, Math.max(0, weight));
  return [
    Math.round(base[0] + (tint[0] - base[0]) * k),
    Math.round(base[1] + (tint[1] - base[1]) * k),
    Math.round(base[2] + (tint[2] - base[2]) * k),
  ];
}

function liftForObsidian(c: RgbTuple, minLum = 135): RgbTuple {
  const avg = (c[0] + c[1] + c[2]) / 3;
  if (avg >= minLum) return c;
  const boost = minLum - avg;
  return [
    Math.min(255, Math.round(c[0] + boost * 0.7)),
    Math.min(255, Math.round(c[1] + boost * 0.85)),
    Math.min(255, Math.round(c[2] + boost * 0.7)),
  ];
}

function rotate3D(p: Vec3, rx: number, ry: number, rz: number): Vec3 {
  const cz = Math.cos(rz);
  const sz = Math.sin(rz);
  const x1 = p.x * cz - p.y * sz;
  const y1 = p.x * sz + p.y * cz;
  const z1 = p.z;

  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  const x2 = x1 * cy + z1 * sy;
  const y2 = y1;
  const z2 = -x1 * sy + z1 * cy;

  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  return {
    x: x2,
    y: y2 * cx - z2 * sx,
    z: y2 * sx + z2 * cx,
  };
}

function projectPoint(
  world: Vec3,
  rx: number,
  ry: number,
  rz: number,
  cx: number,
  cy: number,
  unitScale: number,
): ProjectedPt {
  const r = rotate3D(world, rx, ry, rz);
  const focal = 680;
  const perspective = focal / Math.max(150, focal + r.z);
  const s = unitScale * perspective;
  return {
    sx: cx + r.x * s,
    sy: cy + r.y * s,
    z: r.z,
    scale: s,
  };
}

function evalBezier3D(p0: Vec3, p1: Vec3, p2: Vec3, t: number): Vec3 {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
    z: u * u * p0.z + 2 * u * t * p1.z + t * t * p2.z,
  };
}

function buildOpticalCoreScene(
  q: RenderPrimitive[],
  rx: number,
  ry: number,
  rz: number,
  tSec: number,
  cx: number,
  cy: number,
  unitScale: number,
  pal: StagePalette,
  compact: boolean,
) {
  const proj = (v: Vec3) => projectPoint(v, rx, ry, rz, cx, cy, unitScale);
  const vermilion = liftForObsidian(pal.vermilion, 148);
  const amber = liftForObsidian(pal.amber, 168);
  const sky = liftForObsidian(pal.sky, 175);

  const majorSegments = 36;
  const minorSegments = 8;
  const R = 152;
  const rTube = 12;

  for (let i = 0; i < majorSegments; i++) {
    const u0 = (i / majorSegments) * Math.PI * 2 + tSec * 0.16;
    const u1 = ((i + 1) / majorSegments) * Math.PI * 2 + tSec * 0.16;

    for (let j = 0; j < minorSegments; j++) {
      const v0 = (j / minorSegments) * Math.PI * 2;
      const v1 = ((j + 1) / minorSegments) * Math.PI * 2;

      const torusPt = (u: number, v: number): Vec3 => ({
        x: (R + rTube * Math.cos(v)) * Math.cos(u),
        y: (R + rTube * Math.cos(v)) * Math.sin(u),
        z: rTube * Math.sin(v),
      });

      const p00 = proj(torusPt(u0, v0));
      const p10 = proj(torusPt(u1, v0));
      const p11 = proj(torusPt(u1, v1));
      const p01 = proj(torusPt(u0, v1));

      const uMid = (u0 + u1) * 0.5;
      const vMid = (v0 + v1) * 0.5;
      const normal = rotate3D(
        {
          x: Math.cos(vMid) * Math.cos(uMid),
          y: Math.cos(vMid) * Math.sin(uMid),
          z: Math.sin(vMid),
        },
        rx,
        ry,
        rz,
      );

      const keyDot = Math.max(
        0,
        normal.x * -0.45 + normal.y * -0.58 + normal.z * -0.68,
      );
      const rim = Math.pow(1 - Math.abs(normal.z), 2.2) * 0.48;
      const spec = Math.pow(keyDot, 6) * 0.65;
      const lum = Math.min(1, 0.14 + keyDot * 0.52 + rim + spec);
      const tiColor = mixRgbTone(pal.elevated, pal.ink, lum * 0.78);

      q.push({
        kind: "quad",
        z: (p00.z + p10.z + p11.z + p01.z) * 0.25,
        pts: [p00, p10, p11, p01],
        fill: rgba(tiColor, 0.92),
        stroke: spec > 0.22 ? rgba(pal.ink, 0.32) : rgba(pal.muted, 0.12),
        lineWidth: 0.7,
      });
    }
  }

  const gyroSegs = 48;
  const gyroR = 172;
  for (let i = 0; i < gyroSegs; i++) {
    const a0 = (i / gyroSegs) * Math.PI * 2 - tSec * 0.22;
    const a1 = ((i + 1) / gyroSegs) * Math.PI * 2 - tSec * 0.22;
    const gPt = (a: number): Vec3 => ({
      x: Math.cos(a) * gyroR * 0.42,
      y: Math.sin(a) * gyroR,
      z: Math.cos(a) * gyroR * 0.91,
    });
    const pa = proj(gPt(a0));
    const pb = proj(gPt(a1));
    q.push({
      kind: "line",
      z: (pa.z + pb.z) * 0.5,
      a: pa,
      b: pb,
      stroke: rgba(sky, 0.34),
      lineWidth: 1.35,
    });
  }

  for (let k = 0; k < 8; k++) {
    const ang = (k / 8) * Math.PI * 2 + tSec * 0.16;
    const cardinal = k % 2 === 0;
    const inner = proj({
      x: Math.cos(ang) * 90,
      y: Math.sin(ang) * 90,
      z: -6,
    });
    const outer = proj({
      x: Math.cos(ang) * 142,
      y: Math.sin(ang) * 142,
      z: 0,
    });
    q.push({
      kind: "line",
      z: (inner.z + outer.z) * 0.5,
      a: inner,
      b: outer,
      stroke: rgba(amber, cardinal ? 0.95 : 0.74),
      lineWidth: cardinal ? 3.1 : 2.1,
    });

    const finial = proj({
      x: Math.cos(ang) * 167,
      y: Math.sin(ang) * 167,
      z: 0,
    });
    q.push({
      kind: "dot",
      z: finial.z,
      pt: finial,
      radius: cardinal ? 4.4 : 3.1,
      fill: rgba(amber, 0.98),
      halo: rgba(amber, 0.32),
    });
  }

  const chakaSegs = 52;
  for (let ringIdx = 0; ringIdx < 3; ringIdx++) {
    const phase = (tSec * 0.52 + ringIdx * 0.33) % 1;
    const radius = ringIdx === 0 ? 122 : 122 + phase * 34;
    const zOffset = ringIdx === 0 ? -4 : -8 - phase * 48;
    const alpha = ringIdx === 0 ? 0.95 : (1 - phase) * 0.55;

    for (let i = 0; i < chakaSegs; i++) {
      const a0 = (i / chakaSegs) * Math.PI * 2;
      const a1 = ((i + 1) / chakaSegs) * Math.PI * 2;
      const pa = proj({
        x: Math.cos(a0) * radius,
        y: Math.sin(a0) * radius,
        z: zOffset,
      });
      const pb = proj({
        x: Math.cos(a1) * radius,
        y: Math.sin(a1) * radius,
        z: zOffset,
      });
      q.push({
        kind: "line",
        z: (pa.z + pb.z) * 0.5,
        a: pa,
        b: pb,
        stroke: rgba(vermilion, alpha),
        lineWidth: ringIdx === 0 ? 4.2 : 1.8,
      });
    }
  }

  const coneSegs = 24;
  const rBack = 92;
  const zBack = 26;
  const rFront = 32;
  const zFront = -52;

  for (let i = 0; i < coneSegs; i++) {
    const a0 = (i / coneSegs) * Math.PI * 2;
    const a1 = ((i + 1) / coneSegs) * Math.PI * 2;

    const b0 = proj({ x: Math.cos(a0) * rBack, y: Math.sin(a0) * rBack, z: zBack });
    const b1 = proj({ x: Math.cos(a1) * rBack, y: Math.sin(a1) * rBack, z: zBack });
    const f0 = proj({ x: Math.cos(a0) * rFront, y: Math.sin(a0) * rFront, z: zFront });
    const f1 = proj({ x: Math.cos(a1) * rFront, y: Math.sin(a1) * rFront, z: zFront });

    q.push({
      kind: "line",
      z: (b0.z + b1.z) * 0.5,
      a: b0,
      b: b1,
      stroke: rgba(pal.ink, 0.78),
      lineWidth: 2.1,
    });

    q.push({
      kind: "line",
      z: (f0.z + f1.z) * 0.5,
      a: f0,
      b: f1,
      stroke: rgba(sky, 0.92),
      lineWidth: 2.3,
    });

    if (i % 2 === 0) {
      q.push({
        kind: "quad",
        z: (b0.z + b1.z + f1.z + f0.z) * 0.25,
        pts: [b0, b1, f1, f0],
        fill: rgba(pal.cobalt, 0.14),
        stroke: rgba(sky, 0.28),
        lineWidth: 0.85,
      });
    }
  }

  const crossZ = -56;
  const arm = 17;
  const halfW = 5.4;
  const hQuad: readonly [ProjectedPt, ProjectedPt, ProjectedPt, ProjectedPt] = [
    proj({ x: -arm, y: -halfW, z: crossZ }),
    proj({ x: arm, y: -halfW, z: crossZ }),
    proj({ x: arm, y: halfW, z: crossZ }),
    proj({ x: -arm, y: halfW, z: crossZ }),
  ];
  const vQuad: readonly [ProjectedPt, ProjectedPt, ProjectedPt, ProjectedPt] = [
    proj({ x: -halfW, y: -arm, z: crossZ - 0.5 }),
    proj({ x: halfW, y: -arm, z: crossZ - 0.5 }),
    proj({ x: halfW, y: arm, z: crossZ - 0.5 }),
    proj({ x: -halfW, y: arm, z: crossZ - 0.5 }),
  ];
  q.push({
    kind: "quad",
    z: hQuad[0].z,
    pts: hQuad,
    fill: rgba(pal.ink, 0.98),
    stroke: rgba(sky, 0.85),
    lineWidth: 1.1,
  });
  q.push({
    kind: "quad",
    z: vQuad[0].z,
    pts: vQuad,
    fill: rgba(pal.ink, 0.98),
    stroke: rgba(sky, 0.85),
    lineWidth: 1.1,
  });

  const vectors: readonly {
    origin: Vec3;
    ctrl: Vec3;
    title: string;
    detail: string;
    color: RgbTuple;
    ox: number;
    oy: number;
  }[] = [
    {
      origin: { x: -232, y: -102, z: -28 },
      ctrl: { x: -118, y: -64, z: -74 },
      title: "RTSP YOLO11n",
      detail: "Optical-flow Δv · ONNX",
      color: sky,
      ox: -14,
      oy: -16,
    },
    {
      origin: { x: 234, y: -96, z: 26 },
      ctrl: { x: 116, y: -58, z: -48 },
      title: "AIS-140 $EPB",
      detail: "Rust :9140 · <1.8 ms",
      color: amber,
      ox: 14,
      oy: -16,
    },
    {
      origin: { x: -226, y: 106, z: 32 },
      ctrl: { x: -112, y: 62, z: -42 },
      title: "22.6 KB 1D-TCN",
      detail: "50 Hz IMU · 0/47 FPR",
      color: liftForObsidian(pal.emerald, 155),
      ox: -14,
      oy: 18,
    },
    {
      origin: { x: 228, y: 104, z: -24 },
      ctrl: { x: 114, y: 58, z: -68 },
      title: "865 MHz LoRa",
      detail: "SX1262 · 4–8 km ghat",
      color: vermilion,
      ox: 14,
      oy: 18,
    },
  ];

  const target: Vec3 = { x: 0, y: 0, z: crossZ };

  vectors.forEach((vec, idx) => {
    const steps = 20;
    for (let s = 0; s < steps; s++) {
      const t0 = s / steps;
      const t1 = (s + 1) / steps;
      const pa = proj(evalBezier3D(vec.origin, vec.ctrl, target, t0));
      const pb = proj(evalBezier3D(vec.origin, vec.ctrl, target, t1));
      q.push({
        kind: "line",
        z: (pa.z + pb.z) * 0.5,
        a: pa,
        b: pb,
        stroke: rgba(vec.color, 0.36 + t1 * 0.52),
        lineWidth: 1.7 + t1 * 1.1,
      });
    }

    const pulseT = (tSec * 0.62 + idx * 0.25) % 1;
    const pulsePt = proj(evalBezier3D(vec.origin, vec.ctrl, target, pulseT));
    q.push({
      kind: "dot",
      z: pulsePt.z - 2,
      pt: pulsePt,
      radius: 4.2,
      fill: rgba(pal.ink, 0.98),
      halo: rgba(vec.color, 0.65),
    });

    const originPt = proj(vec.origin);
    q.push({
      kind: "dot",
      z: originPt.z,
      pt: originPt,
      radius: 4.5,
      fill: rgba(vec.color, 0.96),
      halo: rgba(vec.color, 0.34),
    });
    q.push({
      kind: "callout",
      z: originPt.z,
      anchor: originPt,
      offsetX: compact ? vec.ox * 0.5 : vec.ox,
      offsetY: compact ? vec.oy * 0.65 : vec.oy,
      title: vec.title,
      detail: compact ? undefined : vec.detail,
      accent: vec.color,
    });
  });
}

function buildCorridor3DScene(
  q: RenderPrimitive[],
  rx: number,
  ry: number,
  rz: number,
  tSec: number,
  cx: number,
  cy: number,
  unitScale: number,
  pal: StagePalette,
  compact: boolean,
) {
  const proj = (v: Vec3) => projectPoint(v, rx, ry, rz, cx, cy, unitScale);
  const sky = liftForObsidian(pal.sky, 175);
  const emerald = liftForObsidian(pal.emerald, 158);
  const vermilion = liftForObsidian(pal.vermilion, 152);
  const amber = liftForObsidian(pal.amber, 168);

  const terrainY = (x: number, z: number) =>
    42 -
    Math.sin((x + 260) * 0.011) * 18 -
    Math.cos((z + 120) * 0.018) * 14 +
    x * -0.06;

  const cols = 14;
  const rows = 8;
  for (let gx = 0; gx <= cols; gx++) {
    const x = -255 + (gx / cols) * 510;
    for (let gz = 0; gz < rows; gz++) {
      const z0 = -125 + (gz / rows) * 250;
      const z1 = -125 + ((gz + 1) / rows) * 250;
      const a = proj({ x, y: terrainY(x, z0), z: z0 });
      const b = proj({ x, y: terrainY(x, z1), z: z1 });
      q.push({
        kind: "line",
        z: (a.z + b.z) * 0.5,
        a,
        b,
        stroke: rgba(pal.muted, 0.16),
        lineWidth: 0.9,
      });
    }
  }
  for (let gz = 0; gz <= rows; gz++) {
    const z = -125 + (gz / rows) * 250;
    for (let gx = 0; gx < cols; gx++) {
      const x0 = -255 + (gx / cols) * 510;
      const x1 = -255 + ((gx + 1) / cols) * 510;
      const a = proj({ x: x0, y: terrainY(x0, z), z });
      const b = proj({ x: x1, y: terrainY(x1, z), z });
      q.push({
        kind: "line",
        z: (a.z + b.z) * 0.5,
        a,
        b,
        stroke: rgba(pal.cobalt, 0.18),
        lineWidth: 0.95,
      });
    }
  }

  const roadPoint = (u: number): Vec3 => {
    const x = -242 + u * 484;
    const z = Math.sin(u * Math.PI * 1.15 - 0.5) * 62 - (u - 0.5) * 78;
    const y = terrainY(x, z) - 5;
    return { x, y, z };
  };

  const roadSteps = 34;
  for (let i = 0; i < roadSteps; i++) {
    const u0 = i / roadSteps;
    const u1 = (i + 1) / roadSteps;
    const c0 = roadPoint(u0);
    const c1 = roadPoint(u1);
    const halfW = 11;

    const l0 = proj({ x: c0.x, y: c0.y, z: c0.z - halfW });
    const r0 = proj({ x: c0.x, y: c0.y, z: c0.z + halfW });
    const r1 = proj({ x: c1.x, y: c1.y, z: c1.z + halfW });
    const l1 = proj({ x: c1.x, y: c1.y, z: c1.z - halfW });

    q.push({
      kind: "quad",
      z: (l0.z + r0.z + r1.z + l1.z) * 0.25,
      pts: [l0, r0, r1, l1],
      fill: rgba(pal.elevated, 0.92),
      stroke: rgba(sky, 0.34),
      lineWidth: 1,
    });

    if (i % 2 === 0) {
      const m0 = proj(c0);
      const m1 = proj(c1);
      q.push({
        kind: "line",
        z: (m0.z + m1.z) * 0.5 - 1,
        a: m0,
        b: m1,
        stroke: rgba(amber, 0.62),
        lineWidth: 1.4,
      });
    }
  }

  const stations: readonly {
    u: number;
    label: string;
    detail?: string;
    color: RgbTuple;
    ox: number;
    oy: number;
  }[] = [
    {
      u: 0.02,
      label: "Balugaon",
      detail: "NH-16 km 0",
      color: pal.muted,
      ox: -8,
      oy: 24,
    },
    {
      u: 0.3,
      label: "Tangi CHC",
      detail: "8-min airway pit-stop",
      color: amber,
      ox: -12,
      oy: 28,
    },
    {
      u: 0.52,
      label: "Khordha PHC/DHH",
      detail: "CT down · no neuro",
      color: vermilion,
      ox: 8,
      oy: 32,
    },
    {
      u: 0.78,
      label: "AIIMS Bhubaneswar",
      detail: "TPL CT + Neuro + O-Neg",
      color: emerald,
      ox: -10,
      oy: -24,
    },
    {
      u: 0.97,
      label: "SCB Cuttack",
      detail: "Apex trauma + ATCS",
      color: sky,
      ox: 8,
      oy: -18,
    },
  ];

  stations.forEach((st) => {
    const base = roadPoint(st.u);
    const pt = proj(base);
    q.push({
      kind: "dot",
      z: pt.z - 2,
      pt,
      radius: 5,
      fill: rgba(st.color, 0.96),
      halo: rgba(st.color, 0.32),
    });
    q.push({
      kind: "callout",
      z: pt.z,
      anchor: pt,
      offsetX: compact ? st.ox * 0.45 : st.ox,
      offsetY: compact ? st.oy * 0.75 : st.oy,
      title: st.label,
      detail: compact ? undefined : st.detail,
      accent: st.color,
    });
  });

  const crashWorld = roadPoint(0.14);
  const crashPt = proj(crashWorld);
  const crashTop = proj({
    x: crashWorld.x,
    y: crashWorld.y - 46,
    z: crashWorld.z,
  });
  q.push({
    kind: "line",
    z: crashPt.z - 2,
    a: crashPt,
    b: crashTop,
    stroke: rgba(vermilion, 0.9),
    lineWidth: 2.2,
  });
  q.push({
    kind: "dot",
    z: crashPt.z - 3,
    pt: crashPt,
    radius: 6.2,
    fill: rgba(vermilion, 1),
    halo: rgba(vermilion, 0.48),
  });

  const khordhaWorld = roadPoint(0.52);
  const scbWorld = roadPoint(0.97);
  const eucCtrl1: Vec3 = {
    x: (crashWorld.x + khordhaWorld.x) * 0.5,
    y: crashWorld.y - 42,
    z: crashWorld.z + 44,
  };
  const eucCtrl2: Vec3 = {
    x: (khordhaWorld.x + scbWorld.x) * 0.5,
    y: khordhaWorld.y - 54,
    z: khordhaWorld.z + 56,
  };

  for (let s = 0; s < 16; s++) {
    const t0 = s / 16;
    const t1 = (s + 1) / 16;
    const a1 = proj(evalBezier3D(crashWorld, eucCtrl1, khordhaWorld, t0));
    const b1 = proj(evalBezier3D(crashWorld, eucCtrl1, khordhaWorld, t1));
    q.push({
      kind: "line",
      z: (a1.z + b1.z) * 0.5,
      a: a1,
      b: b1,
      stroke: rgba(vermilion, 0.86),
      lineWidth: 2.3,
      dashed: [5, 5],
    });

    const a2 = proj(evalBezier3D(khordhaWorld, eucCtrl2, scbWorld, t0));
    const b2 = proj(evalBezier3D(khordhaWorld, eucCtrl2, scbWorld, t1));
    q.push({
      kind: "line",
      z: (a2.z + b2.z) * 0.5,
      a: a2,
      b: b2,
      stroke: rgba(vermilion, 0.86),
      lineWidth: 2.3,
      dashed: [5, 5],
    });
  }

  const eucMid = proj(evalBezier3D(khordhaWorld, eucCtrl2, scbWorld, 0.45));
  q.push({
    kind: "callout",
    z: eucMid.z,
    anchor: eucMid,
    offsetX: 12,
    offsetY: -18,
    title: "58 min Euclidean · Ps 31%",
    detail: compact ? undefined : "Double-transfer PHC stall",
    accent: vermilion,
  });

  const tangiWorld = roadPoint(0.3);
  const aiimsWorld = roadPoint(0.78);
  const chkCtrl1: Vec3 = {
    x: (crashWorld.x + tangiWorld.x) * 0.5,
    y: crashWorld.y - 56,
    z: crashWorld.z - 28,
  };
  const chkCtrl2: Vec3 = {
    x: (tangiWorld.x + aiimsWorld.x) * 0.5,
    y: tangiWorld.y - 108,
    z: tangiWorld.z - 46,
  };

  for (let s = 0; s < 22; s++) {
    const t0 = s / 22;
    const t1 = (s + 1) / 22;
    const pA = proj(evalBezier3D(crashWorld, chkCtrl1, tangiWorld, t0));
    const pB = proj(evalBezier3D(crashWorld, chkCtrl1, tangiWorld, t1));
    q.push({
      kind: "line",
      z: (pA.z + pB.z) * 0.5 - 3,
      a: pA,
      b: pB,
      stroke: rgba(sky, 0.94),
      lineWidth: 3.2,
    });

    const pC = proj(evalBezier3D(tangiWorld, chkCtrl2, aiimsWorld, t0));
    const pD = proj(evalBezier3D(tangiWorld, chkCtrl2, aiimsWorld, t1));
    q.push({
      kind: "line",
      z: (pC.z + pD.z) * 0.5 - 3,
      a: pC,
      b: pD,
      stroke: rgba(emerald, 0.96),
      lineWidth: 3.5,
    });
  }

  const ambT = (tSec * 0.38) % 1;
  const ambWorld =
    ambT < 0.35
      ? evalBezier3D(crashWorld, chkCtrl1, tangiWorld, ambT / 0.35)
      : evalBezier3D(tangiWorld, chkCtrl2, aiimsWorld, (ambT - 0.35) / 0.65);
  const ambPt = proj(ambWorld);
  q.push({
    kind: "dot",
    z: ambPt.z - 6,
    pt: ambPt,
    radius: 5.4,
    fill: rgba(pal.ink, 1),
    halo: rgba(emerald, 0.7),
  });

  const chkApex = proj(evalBezier3D(tangiWorld, chkCtrl2, aiimsWorld, 0.48));
  q.push({
    kind: "callout",
    z: chkApex.z,
    anchor: chkApex,
    offsetX: -12,
    offsetY: -24,
    title: "24 min M-08 pit-stop · Ps 89%",
    detail: compact ? undefined : "Tangi airway → AIIMS Level-1",
    accent: emerald,
  });
}

function add3DSlab(
  q: RenderPrimitive[],
  proj: (v: Vec3) => ProjectedPt,
  centerY: number,
  halfW: number,
  halfD: number,
  halfH: number,
  topColor: RgbTuple,
  sideColor: RgbTuple,
  rimColor: RgbTuple,
  alpha = 0.9,
) {
  const yTop = centerY - halfH;
  const yBot = centerY + halfH;

  const t0 = proj({ x: -halfW, y: yTop, z: -halfD });
  const t1 = proj({ x: halfW, y: yTop, z: -halfD });
  const t2 = proj({ x: halfW, y: yTop, z: halfD });
  const t3 = proj({ x: -halfW, y: yTop, z: halfD });

  const b0 = proj({ x: -halfW, y: yBot, z: -halfD });
  const b1 = proj({ x: halfW, y: yBot, z: -halfD });
  const b2 = proj({ x: halfW, y: yBot, z: halfD });
  const b3 = proj({ x: -halfW, y: yBot, z: halfD });

  const faces: readonly [
    ProjectedPt,
    ProjectedPt,
    ProjectedPt,
    ProjectedPt,
    string,
  ][] = [
    [t0, t1, t2, t3, rgba(topColor, alpha)],
    [b0, b1, b2, b3, rgba(sideColor, alpha * 0.85)],
    [t0, t1, b1, b0, rgba(sideColor, alpha * 0.95)],
    [t1, t2, b2, b1, rgba(sideColor, alpha * 0.88)],
    [t2, t3, b3, b2, rgba(sideColor, alpha * 0.8)],
    [t3, t0, b0, b3, rgba(sideColor, alpha * 0.9)],
  ];

  for (const [p0, p1, p2, p3, fill] of faces) {
    q.push({
      kind: "quad",
      z: (p0.z + p1.z + p2.z + p3.z) * 0.25,
      pts: [p0, p1, p2, p3],
      fill,
      stroke: rgba(rimColor, 0.58),
      lineWidth: 1.05,
    });
  }
}

function buildKavachTagScene(
  q: RenderPrimitive[],
  rx: number,
  ry: number,
  rz: number,
  tSec: number,
  cx: number,
  cy: number,
  unitScale: number,
  pal: StagePalette,
  compact: boolean,
) {
  const proj = (v: Vec3) => projectPoint(v, rx, ry, rz, cx, cy, unitScale);
  const sky = liftForObsidian(pal.sky, 175);
  const amber = liftForObsidian(pal.amber, 168);
  const emerald = liftForObsidian(pal.emerald, 158);
  const vermilion = liftForObsidian(pal.vermilion, 152);
  const teal = liftForObsidian(pal.teal, 158);

  const spread = 1 + Math.sin(tSec * 0.9) * 0.06;
  const y0 = -114 * spread;
  const y1 = -57 * spread;
  const y2 = 0;
  const y3 = 57 * spread;
  const y4 = 114 * spread;

  const corners: readonly [number, number][] = [
    [-88, -62],
    [88, -62],
    [88, 62],
    [-88, 62],
  ];
  for (const [cxOff, czOff] of corners) {
    const top = proj({ x: cxOff, y: y0, z: czOff });
    const bot = proj({ x: cxOff, y: y4, z: czOff });
    q.push({
      kind: "line",
      z: (top.z + bot.z) * 0.5,
      a: top,
      b: bot,
      stroke: rgba(pal.muted, 0.28),
      lineWidth: 1,
      dashed: [3, 4],
    });
  }

  // Token-derived PCB & shield material tints (zero raw arbitrary RGB arrays)
  const imuTop = mixRgbTone(pal.elevated, emerald, 0.16);
  const imuSide = mixRgbTone(pal.obsidian, emerald, 0.12);
  const dieTop = mixRgbTone(pal.elevated, pal.muted, 0.22);

  const gsmTop = mixRgbTone(pal.elevated, pal.cobalt, 0.18);
  const gsmSide = mixRgbTone(pal.obsidian, pal.cobalt, 0.12);
  const rfCanTop = mixRgbTone(pal.elevated, pal.muted, 0.44);
  const rfCanSide = mixRgbTone(pal.elevated, pal.muted, 0.26);

  const loraTop = mixRgbTone(pal.elevated, pal.indigo, 0.18);
  const loraSide = mixRgbTone(pal.obsidian, pal.indigo, 0.12);

  const cellTop = mixRgbTone(pal.elevated, teal, 0.16);
  const cellSide = mixRgbTone(pal.obsidian, teal, 0.12);

  // Layer 1: IP67 polycarbonate shell
  add3DSlab(q, proj, y0, 102, 72, 11, pal.elevated, pal.obsidian, sky, 0.78);
  // Layer 2: LSM6DS3 6-axis MEMS IMU + INMP441 acoustic die
  add3DSlab(q, proj, y1, 90, 64, 6, imuTop, imuSide, emerald, 0.92);
  add3DSlab(q, proj, y1 - 8, 22, 22, 4, dieTop, pal.obsidian, emerald, 0.98);

  const imuOrigin = proj({ x: 0, y: y1 - 12, z: 0 });
  const imuX = proj({ x: 46, y: y1 - 12, z: 0 });
  const imuY = proj({ x: 0, y: y1 - 42, z: 0 });
  const imuZ = proj({ x: 0, y: y1 - 12, z: -46 });
  q.push(
    {
      kind: "line",
      z: imuOrigin.z - 2,
      a: imuOrigin,
      b: imuX,
      stroke: rgba(vermilion, 0.95),
      lineWidth: 2.2,
    },
    {
      kind: "line",
      z: imuOrigin.z - 2,
      a: imuOrigin,
      b: imuY,
      stroke: rgba(emerald, 0.95),
      lineWidth: 2.2,
    },
    {
      kind: "line",
      z: imuOrigin.z - 2,
      a: imuOrigin,
      b: imuZ,
      stroke: rgba(sky, 0.95),
      lineWidth: 2.2,
    },
  );

  // Layer 3: A7670C 2G GSM + GNSS module
  add3DSlab(q, proj, y2, 92, 64, 7, gsmTop, gsmSide, amber, 0.94);
  add3DSlab(q, proj, y2 - 10, 38, 28, 5, rfCanTop, rfCanSide, amber, 0.96);

  // Layer 4: SX1262 865 MHz LoRa + helical spring antenna
  add3DSlab(q, proj, y3, 90, 64, 6, loraTop, loraSide, vermilion, 0.94);
  const coilTurns = 26;
  for (let i = 0; i < coilTurns; i++) {
    const t0 = i / coilTurns;
    const t1 = (i + 1) / coilTurns;
    const pa = proj({
      x: 58 + Math.cos(t0 * Math.PI * 8) * 11,
      y: y3 - 8 - t0 * 34,
      z: Math.sin(t0 * Math.PI * 8) * 11,
    });
    const pb = proj({
      x: 58 + Math.cos(t1 * Math.PI * 8) * 11,
      y: y3 - 8 - t1 * 34,
      z: Math.sin(t1 * Math.PI * 8) * 11,
    });
    q.push({
      kind: "line",
      z: (pa.z + pb.z) * 0.5 - 2,
      a: pa,
      b: pb,
      stroke: rgba(amber, 0.95),
      lineWidth: 2.1,
    });
  }

  // Layer 5: LiFePO4 thermal-safe cell pack
  add3DSlab(q, proj, y4, 96, 68, 12, cellTop, cellSide, teal, 0.94);

  for (let w = 0; w < 3; w++) {
    const phase = (tSec * 0.48 + w * 0.33) % 1;
    const rad = 118 + phase * 92;
    const alpha = (1 - phase) * 0.56;
    const segs = 28;
    for (let s = 0; s < segs; s++) {
      const a0 = -0.85 + (s / segs) * 1.7;
      const a1 = -0.85 + ((s + 1) / segs) * 1.7;
      const pa = proj({
        x: Math.cos(a0) * rad,
        y: y2 + (y3 - y2) * 0.5,
        z: Math.sin(a0) * rad,
      });
      const pb = proj({
        x: Math.cos(a1) * rad,
        y: y2 + (y3 - y2) * 0.5,
        z: Math.sin(a1) * rad,
      });
      q.push({
        kind: "line",
        z: (pa.z + pb.z) * 0.5,
        a: pa,
        b: pb,
        stroke: rgba(w % 2 === 0 ? amber : vermilion, alpha),
        lineWidth: 1.9,
      });
    }
  }

  const layerCallouts: readonly {
    pt: Vec3;
    title: string;
    detail?: string;
    color: RgbTuple;
    ox: number;
    oy: number;
  }[] = [
    {
      pt: { x: -102, y: y0, z: 0 },
      title: "IP67 polycarbonate shell",
      detail: "₹690 total 2W BOM",
      color: sky,
      ox: -18,
      oy: -8,
    },
    {
      pt: { x: 96, y: y1, z: -18 },
      title: "LSM6DS3 6-axis MEMS IMU",
      detail: "50 Hz + INMP441 audio",
      color: emerald,
      ox: 18,
      oy: -6,
    },
    {
      pt: { x: -98, y: y2, z: 16 },
      title: "A7670C 2G GSM + GNSS",
      detail: "-108 dBm 2G CHK1 SMS",
      color: amber,
      ox: -18,
      oy: 4,
    },
    {
      pt: { x: 98, y: y3, z: 16 },
      title: "SX1262 865 MHz LoRa",
      detail: "4–8 km ghat dead-zone",
      color: vermilion,
      ox: 18,
      oy: 8,
    },
    {
      pt: { x: -96, y: y4, z: -12 },
      title: "LiFePO4 cell",
      detail: "Thermal-safe 3.2V pack",
      color: teal,
      ox: -18,
      oy: 12,
    },
  ];

  for (const item of layerCallouts) {
    const anchor = proj(item.pt);
    q.push({
      kind: "dot",
      z: anchor.z - 2,
      pt: anchor,
      radius: 4.1,
      fill: rgba(item.color, 0.96),
      halo: rgba(item.color, 0.34),
    });
    q.push({
      kind: "callout",
      z: anchor.z,
      anchor,
      offsetX: compact ? item.ox * 0.45 : item.ox,
      offsetY: compact ? item.oy * 0.7 : item.oy,
      title: item.title,
      detail: compact ? undefined : item.detail,
      accent: item.color,
    });
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

interface PlacedCallout {
  item: CalloutPrimitive;
  bx: number;
  by: number;
  boxW: number;
  boxH: number;
  fontSize: number;
  depthAlpha: number;
}

/**
 * Separates vertically overlapping callout rects with a `minGap = 4px`
 * forward-and-backward 1D solver strictly when two rects overlap on BOTH X and Y.
 */
function resolveCalloutCollisions(
  placed: PlacedCallout[],
  viewportHeight: number,
  minGap = 4,
) {
  placed.sort((a, b) => a.by - b.by);

  const overlapsX = (a: PlacedCallout, b: PlacedCallout) =>
    a.bx < b.bx + b.boxW + 6 && a.bx + a.boxW + 6 > b.bx;

  // Forward pass: push overlapping lower rects downward only on true vertical overlap
  for (let i = 0; i < placed.length; i++) {
    const cur = placed[i];
    if (!cur) continue;
    for (let j = 0; j < i; j++) {
      const prev = placed[j];
      if (!prev || !overlapsX(prev, cur)) continue;
      const minTop = prev.by + prev.boxH + minGap;
      if (cur.by < minTop && cur.by + cur.boxH + minGap > prev.by) {
        cur.by = minTop;
      }
    }
  }

  // Backward clamp pass: keep inside bottom margin without re-colliding above
  for (let i = placed.length - 1; i >= 0; i--) {
    const cur = placed[i];
    if (!cur) continue;
    const maxTop = Math.max(8, viewportHeight - cur.boxH - 8);
    if (cur.by > maxTop) {
      cur.by = maxTop;
    }
    for (let j = i + 1; j < placed.length; j++) {
      const next = placed[j];
      if (!next || !overlapsX(cur, next)) continue;
      const maxAllowed = next.by - cur.boxH - minGap;
      if (cur.by > maxAllowed && next.by < cur.by + cur.boxH + minGap) {
        cur.by = Math.max(8, maxAllowed);
      }
    }
  }
}

export function Chakadola3DOrbitalStage() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const didMountRef = useRef(false);
  const reducedMotion = useReducedMotion();

  const [compactViewport, setCompactViewport] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const sync = () => setCompactViewport(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start end", "end start"],
  });
  const rawStageScale = useTransform(
    scrollYProgress,
    [0, 0.36, 0.68, 1],
    [0.86, 1, 1, 0.94],
  );
  const rawStageOpacity = useTransform(
    scrollYProgress,
    [0, 0.68, 1],
    [1, 1, 0.78],
  );
  const stageScale = useSpring(rawStageScale, {
    stiffness: 260,
    damping: 32,
    mass: 0.8,
  });
  const stageOpacity = useSpring(rawStageOpacity, {
    stiffness: 260,
    damping: 32,
    mass: 0.8,
  });

  const [activeSceneId, setActiveSceneId] = useState<SceneId>("optical-core");
  const [playing, setPlaying] = useState(true);

  const activeScene =
    SCENES.find((s) => s.id === activeSceneId) ?? SCENES[0];

  const orbitRef = useRef({
    rx: SCENES[0].defaultRx,
    ry: SCENES[0].defaultRy,
    rz: 0,
    vx: 0,
    vy: 0,
    dragging: false,
    touchCaptured: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
  });

  const selectScene = useCallback((scene: SceneSpec, idx?: number) => {
    setActiveSceneId(scene.id);
    orbitRef.current.rx = scene.defaultRx;
    orbitRef.current.ry = scene.defaultRy;
    orbitRef.current.rz = 0;
    orbitRef.current.vx = 0;
    orbitRef.current.vy = 0;
    const targetIdx =
      typeof idx === "number"
        ? idx
        : SCENES.findIndex((s) => s.id === scene.id);
    if (targetIdx >= 0) {
      tabRefs.current[targetIdx]?.scrollIntoView?.({
        inline: "nearest",
        block: "nearest",
      });
    }
  }, []);

  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    const idx = SCENES.findIndex((s) => s.id === activeSceneId);
    if (idx >= 0) {
      tabRefs.current[idx]?.scrollIntoView?.({
        inline: "nearest",
        block: "nearest",
      });
    }
  }, [activeSceneId]);

  const resetOrbit = useCallback(() => {
    orbitRef.current.rx = activeScene.defaultRx;
    orbitRef.current.ry = activeScene.defaultRy;
    orbitRef.current.rz = 0;
    orbitRef.current.vx = 0;
    orbitRef.current.vy = 0;
  }, [activeScene]);

  const onTabKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      const currentIdx = SCENES.findIndex((s) => s.id === activeSceneId);
      if (currentIdx < 0) return;

      let nextIdx = -1;
      if (event.key === "ArrowRight") {
        nextIdx = (currentIdx + 1) % SCENES.length;
      } else if (event.key === "ArrowLeft") {
        nextIdx = (currentIdx - 1 + SCENES.length) % SCENES.length;
      } else if (event.key === "Home") {
        nextIdx = 0;
      } else if (event.key === "End") {
        nextIdx = SCENES.length - 1;
      }

      if (nextIdx >= 0) {
        event.preventDefault();
        const nextScene = SCENES[nextIdx];
        if (nextScene) {
          selectScene(nextScene, nextIdx);
          tabRefs.current[nextIdx]?.focus({ preventScroll: true });
        }
      }
    },
    [activeSceneId, selectScene],
  );

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.pointerType === "mouse" || event.pointerType === "pen") {
        event.currentTarget.setPointerCapture(event.pointerId);
      }
      orbitRef.current.dragging = true;
      orbitRef.current.touchCaptured = false;
      orbitRef.current.pointerId = event.pointerId;
      orbitRef.current.startX = event.clientX;
      orbitRef.current.startY = event.clientY;
      orbitRef.current.lastX = event.clientX;
      orbitRef.current.lastY = event.clientY;
      orbitRef.current.vx = 0;
      orbitRef.current.vy = 0;
    },
    [],
  );

  const onPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (
        !orbitRef.current.dragging ||
        orbitRef.current.pointerId !== event.pointerId
      ) {
        return;
      }

      if (event.pointerType === "touch" && !orbitRef.current.touchCaptured) {
        const totalDx = Math.abs(event.clientX - orbitRef.current.startX);
        const totalDy = Math.abs(event.clientY - orbitRef.current.startY);
        if (totalDy > totalDx + 6) {
          orbitRef.current.dragging = false;
          orbitRef.current.pointerId = -1;
          return;
        }
        if (totalDx > totalDy + 4) {
          orbitRef.current.touchCaptured = true;
          try {
            event.currentTarget.setPointerCapture(event.pointerId);
          } catch {
            /* ignore if pointer already ended */
          }
        } else {
          return;
        }
      }

      const dx = event.clientX - orbitRef.current.lastX;
      const dy = event.clientY - orbitRef.current.lastY;
      orbitRef.current.lastX = event.clientX;
      orbitRef.current.lastY = event.clientY;

      const sens = 0.0068;
      orbitRef.current.ry += dx * sens;
      orbitRef.current.vy = dx * sens;
      if (event.pointerType !== "touch") {
        orbitRef.current.rx = Math.max(
          -1.18,
          Math.min(1.18, orbitRef.current.rx + dy * sens),
        );
        orbitRef.current.vx = dy * sens;
      }
    },
    [],
  );

  const endPointerDrag = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (orbitRef.current.pointerId === event.pointerId) {
        orbitRef.current.dragging = false;
        orbitRef.current.touchCaptured = false;
        orbitRef.current.pointerId = -1;
      }
    },
    [],
  );

  const onViewportKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      const step = 0.1;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        orbitRef.current.ry -= step;
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        orbitRef.current.ry += step;
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        orbitRef.current.rx = Math.max(-1.18, orbitRef.current.rx - step);
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        orbitRef.current.rx = Math.min(1.18, orbitRef.current.rx + step);
      } else if (
        event.key === "r" ||
        event.key === "R" ||
        event.key === "Home"
      ) {
        event.preventDefault();
        resetOrbit();
      } else if (event.key === " ") {
        event.preventDefault();
        setPlaying((prev) => !prev);
      }
    },
    [resetOrbit],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let palette = readStagePalette();
    let width = 0;
    let height = 0;
    let dpr = 1;
    let isIntersecting = true;
    let isTabHidden =
      document.hidden ||
      document.documentElement.getAttribute("data-tab-hidden") === "true";
    const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let prefersReduced = reducedQuery.matches;

    let rafId: number | null = null;
    let lastTs = 0;
    let elapsedSec = 0;

    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      const nw = Math.max(1, Math.round(rect.width));
      const nh = Math.max(1, Math.round(rect.height));
      const ndpr = Math.min(window.devicePixelRatio || 1, 2);
      if (nw !== width || nh !== height || ndpr !== dpr) {
        width = nw;
        height = nh;
        dpr = ndpr;
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }
    };

    const renderScene = (dtSec: number) => {
      if (width <= 1 || height <= 1) return;

      const orb = orbitRef.current;
      if (!orb.dragging) {
        if (!prefersReduced) {
          orb.ry += orb.vy;
          orb.rx = Math.max(-1.18, Math.min(1.18, orb.rx + orb.vx));
          orb.vx *= 0.92;
          orb.vy *= 0.92;

          if (playing) {
            orb.ry += dtSec * 0.28;
          }
        }
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const glow = ctx.createRadialGradient(
        width * 0.5,
        height * 0.48,
        16,
        width * 0.5,
        height * 0.48,
        Math.max(width, height) * 0.52,
      );
      glow.addColorStop(0, rgba(palette.cobalt, 0.16));
      glow.addColorStop(0.52, rgba(palette.vermilion, 0.06));
      glow.addColorStop(1, rgba(palette.obsidian, 0));
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);

      const compact = width < 640;
      const unitScale = Math.max(
        0.48,
        Math.min(1.12, Math.min(width / 700, height / 430)),
      );
      const cx = width * 0.5;
      const cy = height * 0.5;

      const rawQueue: RenderPrimitive[] = [];
      if (activeSceneId === "optical-core") {
        buildOpticalCoreScene(
          rawQueue,
          orb.rx,
          orb.ry,
          orb.rz,
          elapsedSec,
          cx,
          cy,
          unitScale,
          palette,
          compact,
        );
      } else if (activeSceneId === "corridor-3d") {
        buildCorridor3DScene(
          rawQueue,
          orb.rx,
          orb.ry,
          orb.rz,
          elapsedSec,
          cx,
          cy,
          unitScale,
          palette,
          compact,
        );
      } else {
        buildKavachTagScene(
          rawQueue,
          orb.rx,
          orb.ry,
          orb.rz,
          elapsedSec,
          cx,
          cy,
          unitScale,
          palette,
          compact,
        );
      }

      const geomQueue: GeometryPrimitive[] = [];
      const calloutQueue: CalloutPrimitive[] = [];
      for (const item of rawQueue) {
        if (item.kind === "callout") {
          calloutQueue.push(item);
        } else {
          geomQueue.push(item);
        }
      }

      geomQueue.sort((a, b) => b.z - a.z);

      ctx.lineJoin = "round";
      ctx.lineCap = "round";

      for (const item of geomQueue) {
        if (item.kind === "quad") {
          const [p0, p1, p2, p3] = item.pts;
          ctx.beginPath();
          ctx.moveTo(p0.sx, p0.sy);
          ctx.lineTo(p1.sx, p1.sy);
          ctx.lineTo(p2.sx, p2.sy);
          ctx.lineTo(p3.sx, p3.sy);
          ctx.closePath();
          ctx.fillStyle = item.fill;
          ctx.fill();
          if (item.stroke) {
            ctx.strokeStyle = item.stroke;
            ctx.lineWidth = item.lineWidth ?? 1;
            ctx.stroke();
          }
        } else if (item.kind === "line") {
          ctx.beginPath();
          if (item.dashed) ctx.setLineDash([...item.dashed]);
          ctx.moveTo(item.a.sx, item.a.sy);
          ctx.lineTo(item.b.sx, item.b.sy);
          ctx.strokeStyle = item.stroke;
          ctx.lineWidth = item.lineWidth;
          ctx.stroke();
          if (item.dashed) ctx.setLineDash([]);
        } else if (item.kind === "dot") {
          if (item.halo) {
            ctx.beginPath();
            ctx.arc(item.pt.sx, item.pt.sy, item.radius * 2.4, 0, Math.PI * 2);
            ctx.fillStyle = item.halo;
            ctx.fill();
          }
          ctx.beginPath();
          ctx.arc(item.pt.sx, item.pt.sy, item.radius, 0, Math.PI * 2);
          ctx.fillStyle = item.fill;
          ctx.fill();
        }
      }

      if (calloutQueue.length > 0) {
        let minZ = Number.POSITIVE_INFINITY;
        let maxZ = Number.NEGATIVE_INFINITY;
        for (const c of calloutQueue) {
          if (c.z < minZ) minZ = c.z;
          if (c.z > maxZ) maxZ = c.z;
        }
        const zSpan = Math.max(1, maxZ - minZ);

        const placed: PlacedCallout[] = calloutQueue.map((item) => {
          const fontSize = compact ? 11 : 12;
          ctx.font = `500 ${fontSize}px ${palette.fontSans}`;
          const titleW = ctx.measureText(item.title).width;
          let detailW = 0;
          if (item.detail) {
            ctx.font = `450 ${fontSize - 1}px ${palette.fontMono}`;
            detailW = ctx.measureText(item.detail).width;
          }

          const padX = 10;
          const boxW = Math.max(titleW, detailW) + padX * 2 + 10;
          const boxH = item.detail ? 36 : 24;

          const rawBx =
            item.offsetX >= 0
              ? item.anchor.sx + item.offsetX
              : item.anchor.sx + item.offsetX - boxW;
          const rawBy = item.anchor.sy + item.offsetY - boxH * 0.5;

          const bx = Math.max(8, Math.min(width - boxW - 8, rawBx));
          const by = Math.max(8, Math.min(height - boxH - 8, rawBy));

          const normDepth = (item.z - minZ) / zSpan;
          const depthAlpha = 0.98 - normDepth * 0.3;

          return { item, bx, by, boxW, boxH, fontSize, depthAlpha };
        });

        resolveCalloutCollisions(placed, height, 4);

        placed.sort((a, b) => b.item.z - a.item.z);

        for (const p of placed) {
          const { item, bx, by, boxW, boxH, fontSize, depthAlpha } = p;
          const attachX =
            Math.abs(item.anchor.sx - bx) <
            Math.abs(item.anchor.sx - (bx + boxW))
              ? bx
              : bx + boxW;

          ctx.beginPath();
          ctx.moveTo(item.anchor.sx, item.anchor.sy);
          ctx.lineTo(attachX, by + boxH * 0.5);
          ctx.strokeStyle = rgba(palette.ink, 0.22 * depthAlpha);
          ctx.lineWidth = 1;
          ctx.stroke();

          drawRoundedRect(ctx, bx, by, boxW, boxH, 8);
          ctx.fillStyle = rgba(palette.obsidian, 0.92);
          ctx.fill();
          ctx.strokeStyle = rgba(palette.ink, 0.12 * depthAlpha);
          ctx.lineWidth = 1;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(
            bx + 10,
            by + (item.detail ? 13 : boxH * 0.5),
            2,
            0,
            Math.PI * 2,
          );
          ctx.fillStyle = rgba(item.accent, 0.96 * depthAlpha);
          ctx.fill();

          ctx.textBaseline = "middle";
          ctx.font = `500 ${fontSize}px ${palette.fontSans}`;
          ctx.fillStyle = rgba(palette.ink, depthAlpha);
          ctx.fillText(
            item.title,
            bx + 18,
            by + (item.detail ? 13 : boxH * 0.5 + 0.5),
          );

          if (item.detail) {
            ctx.font = `450 ${fontSize - 1}px ${palette.fontMono}`;
            ctx.fillStyle = rgba(palette.muted, 0.95 * depthAlpha);
            ctx.fillText(item.detail, bx + 18, by + 26.5);
          }
        }
      }
    };

    const stopLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      lastTs = 0;
    };

    const tick = (ts: number) => {
      if (!isIntersecting || isTabHidden) {
        rafId = null;
        return;
      }
      const dtSec =
        lastTs > 0
          ? Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000))
          : 1 / 60;
      lastTs = ts;
      if (playing && !prefersReduced && !orbitRef.current.dragging) {
        elapsedSec += dtSec;
      }
      renderScene(dtSec);

      const hasMomentum =
        orbitRef.current.dragging ||
        Math.abs(orbitRef.current.vx) > 0.0002 ||
        Math.abs(orbitRef.current.vy) > 0.0002;

      if ((playing && !prefersReduced) || hasMomentum) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    };

    const kickLoop = () => {
      if (!isIntersecting || isTabHidden) {
        stopLoop();
        return;
      }
      if (prefersReduced && !orbitRef.current.dragging) {
        stopLoop();
        renderScene(0);
        return;
      }
      if (rafId === null) {
        lastTs = 0;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    syncSize();
    renderScene(0);
    kickLoop();

    const onPointerOrKeyKick = () => {
      renderScene(0);
      kickLoop();
    };
    canvas.parentElement?.addEventListener("pointerdown", onPointerOrKeyKick, {
      passive: true,
    });
    canvas.parentElement?.addEventListener("pointermove", onPointerOrKeyKick, {
      passive: true,
    });
    canvas.parentElement?.addEventListener("keydown", onPointerOrKeyKick);

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            syncSize();
            renderScene(0);
          })
        : null;
    resizeObserver?.observe(canvas);

    const intersectionObserver =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries[0];
              if (entry) {
                isIntersecting = entry.isIntersecting;
                kickLoop();
              }
            },
            { threshold: 0.02 },
          )
        : null;
    intersectionObserver?.observe(canvas);

    const onVisibility = () => {
      isTabHidden =
        document.hidden ||
        document.documentElement.getAttribute("data-tab-hidden") === "true";
      kickLoop();
    };
    document.addEventListener("visibilitychange", onVisibility);

    const rootObserver =
      typeof MutationObserver !== "undefined"
        ? new MutationObserver(() => {
            palette = readStagePalette();
            isTabHidden =
              document.hidden ||
              document.documentElement.getAttribute("data-tab-hidden") ===
                "true";
            renderScene(0);
            kickLoop();
          })
        : null;
    rootObserver?.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "class", "data-tab-hidden"],
    });

    const onReducedChange = (e: MediaQueryListEvent) => {
      prefersReduced = e.matches;
      kickLoop();
    };
    reducedQuery.addEventListener("change", onReducedChange);

    return () => {
      stopLoop();
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      rootObserver?.disconnect();
      canvas.parentElement?.removeEventListener(
        "pointerdown",
        onPointerOrKeyKick,
      );
      canvas.parentElement?.removeEventListener(
        "pointermove",
        onPointerOrKeyKick,
      );
      canvas.parentElement?.removeEventListener("keydown", onPointerOrKeyKick);
      document.removeEventListener("visibilitychange", onVisibility);
      reducedQuery.removeEventListener("change", onReducedChange);
    };
  }, [activeSceneId, playing]);

  return (
    <section
      id="stage-3d"
      ref={sectionRef}
      aria-labelledby="stage-3d-heading"
      className="relative mx-auto w-full max-w-[1400px] scroll-mt-24 px-4 py-6 sm:px-6 lg:px-8"
    >
      <motion.div
        style={
          reducedMotion || compactViewport
            ? undefined
            : {
                scale: stageScale,
                opacity: stageOpacity,
              }
        }
        className="overflow-clip rounded-[32px] border border-[var(--stage-obsidian-border)] bg-[var(--stage-obsidian)] text-[var(--stage-obsidian-ink)] shadow-[var(--shadow-omnibox)] will-change-[transform,opacity] [--ring-focus:var(--accent-gemini-sky)] sm:rounded-[40px]"
      >
        {/* Top Stage Bar: Scroll-Contained WAI-ARIA Tablist + Width-Locked Orbit Controls */}
        <div className="flex flex-col gap-3 border-b border-[var(--stage-obsidian-border)] bg-[var(--stage-obsidian-elevated)] px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div
            className="flex flex-nowrap items-center gap-1.5 overflow-x-auto overscroll-contain py-0.5 pr-3 [scrollbar-width:none]"
            role="tablist"
            aria-label="3D architecture scenes"
            onKeyDown={onTabKeyDown}
          >
            {SCENES.map((scene, idx) => {
              const selected = scene.id === activeSceneId;
              return (
                <button
                  key={scene.id}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`tab-3d-${scene.id}`}
                  tabIndex={selected ? 0 : -1}
                  aria-selected={selected}
                  aria-controls="stage-3d-viewport"
                  onClick={() => selectScene(scene, idx)}
                  className={`press inline-flex min-h-[44px] shrink-0 items-center rounded-pill px-3.5 py-1.5 text-[13px] leading-5 font-medium whitespace-nowrap transition-colors duration-150 sm:min-h-[36px] ${
                    selected
                      ? "bg-[var(--stage-obsidian-ink)] text-[var(--stage-obsidian)]"
                      : "text-[var(--stage-obsidian-muted)] hover:bg-[var(--stage-obsidian)] hover:text-[var(--stage-obsidian-ink)]"
                  }`}
                >
                  {scene.pillLabel}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 lg:justify-end">
            <span className="inline-flex items-center gap-2 text-[12.5px] leading-5 text-[var(--stage-obsidian-muted)]">
              <Compass size={16} strokeWidth={1.5} aria-hidden="true" />
              <span>Drag to orbit 3D</span>
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={resetOrbit}
                aria-label="Reset 3D camera angle"
                className="press inline-flex size-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-pill border border-[var(--stage-obsidian-border)] bg-[var(--stage-obsidian)] text-[var(--stage-obsidian-ink)] transition-colors duration-150 hover:border-[var(--stage-obsidian-muted)] sm:size-9 sm:min-h-[36px] sm:min-w-[36px]"
              >
                <RotateCcw size={16} strokeWidth={1.5} aria-hidden="true" />
              </button>

              {/* inline-grid invisible sizers lock button width across Pause <-> Orbit (0.00px shift) */}
              <button
                type="button"
                onClick={() => setPlaying((prev) => !prev)}
                aria-label={
                  playing
                    ? "Pause — stop 3D orbital rotation"
                    : "Orbit — play 3D orbital rotation"
                }
                className="press inline-grid min-h-[44px] place-items-center rounded-pill border border-[var(--stage-obsidian-border)] bg-[var(--stage-obsidian)] px-3.5 text-[13px] leading-5 font-medium text-[var(--stage-obsidian-ink)] transition-colors duration-150 hover:border-[var(--stage-obsidian-muted)] sm:min-h-[36px]"
              >
                <span
                  aria-hidden="true"
                  className="invisible col-start-1 row-start-1 inline-flex items-center gap-2"
                >
                  <Pause size={16} strokeWidth={1.5} />
                  <span>Pause</span>
                </span>
                <span
                  aria-hidden="true"
                  className="invisible col-start-1 row-start-1 inline-flex items-center gap-2"
                >
                  <Play size={16} strokeWidth={1.5} />
                  <span>Orbit</span>
                </span>
                <span className="col-start-1 row-start-1 inline-flex items-center gap-2">
                  {playing ? (
                    <>
                      <Pause size={16} strokeWidth={1.5} aria-hidden="true" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play size={16} strokeWidth={1.5} aria-hidden="true" />
                      <span>Orbit</span>
                    </>
                  )}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Scene Caption Header */}
        <div className="flex flex-col justify-between gap-2 px-5 pt-5 sm:px-7 lg:flex-row lg:items-end">
          <div className="max-w-[780px]">
            <h2
              id="stage-3d-heading"
              className="text-[20px] leading-7 font-medium tracking-[-0.015em] text-[var(--stage-obsidian-ink)] sm:text-[22px]"
            >
              {activeScene.shortTitle}
            </h2>
            <p className="mt-1 text-[14px] leading-5 text-[var(--stage-obsidian-muted)]">
              {activeScene.subtitle}
            </p>
          </div>
        </div>

        {/* Interactive 3D Perspective Viewport */}
        <div
          id="stage-3d-viewport"
          role="tabpanel"
          aria-labelledby={`tab-3d-${activeScene.id}`}
          tabIndex={0}
          aria-label={`${activeScene.pillLabel}. Use pointer drag or arrow keys to rotate the 3D projection.`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endPointerDrag}
          onPointerCancel={endPointerDrag}
          onKeyDown={onViewportKeyDown}
          className="relative h-[400px] w-full cursor-grab touch-pan-y select-none focus-visible:-outline-offset-2 active:cursor-grabbing sm:h-[468px] lg:h-[520px]"
        >
          <canvas
            ref={canvasRef}
            aria-hidden="true"
            className="block h-full w-full"
          />

          <p className="sr-only" aria-live="polite">
            {activeScene.srSummary}
          </p>
        </div>

        {/* Bottom HUD Hairline Telemetry Strip + Contextual Deep Link + 1-Click Clip B Auto-Replay */}
        <div className="flex flex-col gap-4 border-t border-[var(--stage-obsidian-border)] bg-[var(--stage-obsidian-elevated)] px-5 py-4 sm:px-7 lg:flex-row lg:items-center lg:justify-between">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4 sm:divide-x sm:divide-[var(--stage-obsidian-border)] sm:gap-x-0">
            {HUD_METRICS.map((m, idx) => (
              <div
                key={m.label}
                className={`min-w-0 ${idx === 0 ? "sm:pr-6" : "sm:px-6"}`}
              >
                <dt className="text-[12.5px] leading-4 text-[var(--stage-obsidian-muted)]">
                  {m.label}
                </dt>
                <dd className="tabular mt-1 font-mono text-[16px] leading-6 font-medium text-[var(--stage-obsidian-ink)] sm:text-[17px]">
                  {m.value}
                </dd>
              </div>
            ))}
          </dl>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={activeScene.secondaryHref}
              className="press inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-pill border border-[var(--stage-obsidian-border)] bg-[var(--stage-obsidian)] px-4 text-[13.5px] leading-5 font-medium text-[var(--stage-obsidian-ink)] transition-colors duration-150 hover:border-[var(--stage-obsidian-muted)] sm:min-h-[40px]"
            >
              <span>{activeScene.secondaryLabel}</span>
              <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />
            </Link>

            <Link
              href="/simulator?clip=B&run=1"
              className="press inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-pill bg-[var(--stage-obsidian-ink)] px-5 text-[14px] leading-5 font-medium text-[var(--stage-obsidian)] transition-opacity duration-150 hover:opacity-90 sm:min-h-[40px]"
            >
              <span>Run live Tangi 2W replay</span>
              <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </motion.div>
    </section>
  );
}
