"use client";

import type { HTMLAttributes } from "react";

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

interface OfficialLogoSpec {
  src: string;
  alt: string;
  /** Padding inside the circular/rounded logo plate for balanced optical weight. */
  padClass: string;
  /** Subtle white backing ensures dark-ink official seals remain sharp in Night Command. */
  lightPlate?: boolean;
}

const OFFICIAL_LOGOS: Record<OdishaBodyId, OfficialLogoSpec> = {
  "odisha-gov": {
    src: "/logos/odisha-gov.svg",
    alt: "Official Seal of the Government of Odisha",
    padClass: "p-1",
    lightPlate: true,
  },
  "sta-odisha": {
    src: "/logos/emblem-of-india.svg",
    alt: "State Emblem of India - Commerce & Transport Dept. (STA Odisha)",
    padClass: "p-1.5",
    lightPlate: true,
  },
  "odisha-police": {
    src: "/logos/odisha-police.svg",
    alt: "Official Crest of Commissionerate Police Bhubaneswar–Cuttack",
    padClass: "p-0.5",
  },
  "health-108": {
    src: "/logos/nhm-108.png",
    alt: "Official Logo of National Health Mission (108 EMAS)",
    padClass: "p-1",
    lightPlate: true,
  },
  "eit-ocac": {
    src: "/logos/eit-ocac.webp",
    alt: "Official Logo of Odisha Computer Application Centre (OCAC)",
    padClass: "px-2 py-1",
    lightPlate: true,
  },
  "iitm-coers": {
    src: "/logos/iitm-madras.svg",
    alt: "Official Crest of Indian Institute of Technology Madras (CoERS & RBG Labs)",
    padClass: "p-1",
    lightPlate: true,
  },
  "nha-pmrahat": {
    src: "/logos/nha-pmrahat.png",
    alt: "Official Logo of Ayushman Bharat PM-JAY - National Health Authority",
    padClass: "p-0.5",
    lightPlate: true,
  },
  "morth-rahveer": {
    src: "/logos/morth-rahveer.svg",
    alt: "Official Logo of Ministry of Road Transport and Highways (MoRTH)",
    padClass: "px-2 py-1",
    lightPlate: true,
  },
};

export interface OdishaBodyEmblemProps extends Omit<HTMLAttributes<HTMLSpanElement>, "id"> {
  id: OdishaBodyId;
  size?: number;
  active?: boolean;
  decorative?: boolean;
}

/**
 * Renders the real official emblem/logo (self-hosted under /logos/) for each of the
 * 8 Odisha State and National DPI authorities on a calm optical plate.
 */
export function OdishaBodyEmblem({
  id,
  size = 48,
  active = false,
  decorative = true,
  className = "",
  style,
  ...rest
}: OdishaBodyEmblemProps) {
  const logo = OFFICIAL_LOGOS[id];
  const isWideWordmark = id === "eit-ocac" || id === "morth-rahveer";
  const plateWidth = isWideWordmark ? Math.round(size * 2.15) : size;
  const radiusClass = isWideWordmark ? "rounded-[12px]" : "rounded-full";

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden border transition-colors duration-150 ${radiusClass} ${
        logo.lightPlate ? "bg-[var(--logo-sclera-hi)]" : "bg-surface-subtle"
      } ${active ? "border-ink/40" : "border-hairline"} ${logo.padClass} ${className}`.trim()}
      style={{ width: plateWidth, height: size, ...style }}
      {...rest}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={logo.src}
        alt={decorative ? "" : logo.alt}
        aria-hidden={decorative ? "true" : undefined}
        width={plateWidth}
        height={size}
        loading="lazy"
        decoding="async"
        className="h-full w-full object-contain"
      />
    </span>
  );
}
