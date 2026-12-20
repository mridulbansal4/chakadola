"use client";

import { motion, useReducedMotion } from "motion/react";
import { ODISHA_BODY_IDS, OdishaBodyEmblem } from "./OdishaEmblems";

interface MandateRailItem {
  title: string;
  reference: string;
  detail: string;
}

interface LeaderItem {
  name: string;
  role: string;
  photo?: string;
  initials: string;
}

const ODISHA_EXISTING_MANDATES: readonly MandateRailItem[] = [
  {
    title: "Odisha AI Policy-2025",
    reference: "Res. 3227/E&IT · Guidelines 30.03.2026",
    detail: "₹8.40L excl. GST PoC sandbox & startup IP lock",
  },
  {
    title: "PM-RAHAT Cashless Trauma",
    reference: "Gazette S.O. 2489(E) · TMS 2.0",
    detail: "₹1.5L pre-authorization inside the Golden Hour",
  },
  {
    title: "Rah-Veer Good Samaritan",
    reference: "Sec 134A MV Act · Zero-PII DBT",
    detail: "₹25,000 bystander reward via Ed25519 proof",
  },
  {
    title: "BSA 2023 Admissible Evidence",
    reference: "Sec 63(4)(c) · RFC 3161 Merkle",
    detail: "Tamper-evident court-ready crash certificates",
  },
  {
    title: "DPDP Act 2023 Privacy Guard",
    reference: "Sec 7(f) · RAM-only inference",
    detail: "Faces & plates anonymized before disk write",
  },
  {
    title: "AIS-140 Commercial VLTD",
    reference: "TCP :9140 · $EPB / $PVT frames",
    detail: "Sub-1.8 ms Rust ingest + 160-byte CHK1 2G SMS",
  },
  {
    title: "CoERS Scientific DPI Stack",
    reference: "TPL · eDAR · VEERA · Sanjaya · RATH",
    detail: "Live 0–60 min reflex bridge to national registries",
  },
  {
    title: "ABDM UHI Blood & Trauma",
    reference: "e-RaktKosh · nic2008:86906",
    detail: "Pre-arrival O− blood & trauma-bay reservation",
  },
] as const;

const LEADERSHIP_AND_PATRONS: readonly LeaderItem[] = [
  {
    name: "Shri Narendra Modi",
    role: "Hon’ble PM of India",
    photo: "/leadership/narendra-modi.jpg",
    initials: "NM",
  },
  {
    name: "Shri Mohan Charan Majhi",
    role: "Hon’ble CM, Odisha",
    photo: "/leadership/mohan-charan-majhi.jpg",
    initials: "MM",
  },
  {
    name: "Shri Nitin Gadkari",
    role: "Hon’ble Union Minister, MoRTH",
    photo: "/leadership/nitin-gadkari.jpg",
    initials: "NG",
  },
  {
    name: "Dr. P. K. Mishra, IAS",
    role: "Principal Secy. to PM",
    photo: "/leadership/pk-mishra.jpg",
    initials: "PK",
  },
  {
    name: "Dr. Mukesh Mahaling",
    role: "Hon’ble Minister, Health & FW · E&IT, Odisha",
    photo: "/leadership/mukesh-mahaling.jpg",
    initials: "MM",
  },
  {
    name: "Shri Bibhuti Bhusan Jena",
    role: "Hon’ble Minister, Commerce & Transport, Odisha",
    photo: "/leadership/bibhuti-bhusan-jena.jpg",
    initials: "BJ",
  },
  {
    name: "Smt. Anu Garg, IAS",
    role: "Chief Secretary, Odisha",
    photo: "/leadership/anu-garg.jpg",
    initials: "AG",
  },
  {
    name: "Shri R. P. Koche, IPS",
    role: "DGP, Odisha Police",
    initials: "RK",
  },
  {
    name: "Prof. Venkatesh Balasubramanian",
    role: "Head, CoERS & RBG Labs, IIT Madras",
    initials: "VB",
  },
] as const;

const PARTNER_LOGO_LABELS: Record<(typeof ODISHA_BODY_IDS)[number], string> = {
  "odisha-gov": "Govt. of Odisha",
  "sta-odisha": "STA Odisha",
  "iitm-coers": "IIT Madras CoERS",
  "morth-rahveer": "MoRTH",
  "eit-ocac": "OCAC · E&IT",
  "odisha-police": "Odisha Police",
  "health-108": "NHM · 108 EMAS",
  "nha-pmrahat": "NHA · PM-RAHAT",
};

const RAIL_WORDMARKS: readonly string[] = [
  "Odisha AI Policy-2025",
  "PM-RAHAT S.O. 2489(E)",
  "Rah-Veer Sec 134A",
  "BSA 2023 Sec 63",
  "DPDP Act Sec 7(f)",
  "AIS-140 VLTD",
  "eDAR · VEERA · Sanjaya · RATH",
  "ABDM e-RaktKosh",
] as const;

export function OdishaAlignmentSection() {
  const reducedMotion = useReducedMotion();

  return (
    <section
      id="alignment"
      aria-labelledby="alignment-heading"
      className="border-t border-hairline bg-canvas py-20 sm:py-24"
    >
      <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
        {/* Compact strip: Plugs into Odisha mandates that already exist */}
        <div
          id="mandates"
          aria-labelledby="mandates-heading"
          className="border-b border-hairline pb-14"
        >
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="font-mono text-[12px] tracking-[0.04em] text-ink-muted">
                Zero rip-and-replace deployment
              </p>
              <h3
                id="mandates-heading"
                className="font-display mt-2 text-[clamp(1.6rem,3vw,2.2rem)] leading-[1.12] tracking-[-0.02em] text-ink"
              >
                Plugs into Odisha mandates that already exist
              </h3>
            </div>
            <p className="max-w-[44ch] text-[13.5px] leading-[1.55] text-ink-secondary">
              Every API route binds directly to active Gazette notifications, Odisha policy rails,
              and national road-safety registries.
            </p>
          </div>

          <div className="mt-7 grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
            {ODISHA_EXISTING_MANDATES.map((item) => (
              <div
                key={item.title}
                className="border-t border-hairline pt-3.5"
              >
                <p className="text-[14px] font-semibold leading-[1.3] text-ink">
                  {item.title}
                </p>
                <p className="mt-1 font-mono text-[11px] leading-[1.4] text-ink-muted">
                  {item.reference}
                </p>
                <p className="mt-1.5 text-[12.5px] leading-[1.5] text-ink-secondary">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Main matrix: Aligned with national vision, Odisha leadership & summit partners */}
        <motion.div
          initial={reducedMotion ? undefined : { opacity: 0, y: 16 }}
          whileInView={reducedMotion ? undefined : { opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="pt-16"
        >
          <h2
            id="alignment-heading"
            className="font-display max-w-3xl text-[clamp(2.15rem,4.4vw,3.45rem)] leading-[1.06] tracking-[-0.025em] text-ink"
          >
            Aligned with national vision, Odisha leadership &amp; summit partners
          </h2>

          {/* Row 1: Leadership & Patrons */}
          <div className="mt-12 grid grid-cols-1 gap-6 border-t border-hairline pt-8 md:grid-cols-[200px_1fr] md:gap-8">
            <div className="text-[14.5px] font-medium text-ink-secondary md:pt-2">
              Leadership &amp; Patrons
            </div>

            <div className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
              {LEADERSHIP_AND_PATRONS.map((person) => (
                <div key={person.name} className="flex items-center gap-3.5">
                  {person.photo ? (
                    <span className="h-12 w-12 shrink-0 overflow-hidden rounded-full border border-hairline bg-surface-subtle">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={person.photo}
                        alt={`${person.name}, ${person.role}`}
                        width={48}
                        height={48}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover object-top"
                      />
                    </span>
                  ) : (
                    <span
                      aria-hidden="true"
                      className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-hairline bg-surface-subtle font-mono text-[13px] font-semibold text-ink-secondary"
                    >
                      {person.initials}
                    </span>
                  )}

                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold leading-[1.28] text-ink">
                      {person.name}
                    </p>
                    <p className="mt-0.5 text-[12.5px] leading-[1.35] text-ink-muted">
                      {person.role}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Row 2: Host Govt. & Summit Partners (Real self-hosted official logos) */}
          <div className="mt-10 grid grid-cols-1 gap-6 border-t border-hairline pt-8 md:grid-cols-[200px_1fr] md:gap-8">
            <div className="text-[14.5px] font-medium text-ink-secondary md:pt-2">
              Host Govt. &amp; Partners
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
              {ODISHA_BODY_IDS.map((bodyId) => (
                <div key={bodyId} className="inline-flex items-center gap-2.5">
                  <OdishaBodyEmblem id={bodyId} size={40} decorative={false} />
                  <span className="text-[12.5px] font-medium text-ink-secondary">
                    {PARTNER_LOGO_LABELS[bodyId]}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Row 3: Odisha Statutory Rails */}
          <div className="mt-10 grid grid-cols-1 gap-6 border-t border-hairline pt-8 md:grid-cols-[200px_1fr] md:gap-8">
            <div className="text-[14.5px] font-medium text-ink-secondary md:pt-1">
              Odisha DPI &amp; Mandates
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5">
              {RAIL_WORDMARKS.map((rail) => (
                <span
                  key={rail}
                  className="font-mono text-[12px] font-medium tracking-[0.01em] text-ink-secondary"
                >
                  {rail}
                </span>
              ))}
            </div>
          </div>

          {/* Institutional reference disclaimer */}
          <p className="mt-10 max-w-4xl text-[12.5px] leading-[1.6] text-ink-muted">
            Independent Theme 03 submission for IIT Madras CoERS &amp; RBG Labs Road Safety
            Hackathon 2027 (Unstop #1849206, PanIIT Odisha Summit 2027). Official portraits &amp;
            emblems are shown strictly for institutional identification and reference under
            GODL-India—no official endorsement is implied.
          </p>
        </motion.div>
      </div>
    </section>
  );
}
