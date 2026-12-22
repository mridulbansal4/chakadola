"use client";

import { ArrowRight } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";

interface MandateRow {
  mandate: string;
  description: string;
  cta: string;
  href: string;
}

interface LeaderItem {
  id: string;
  name: string;
  role: string;
  photo?: string;
  objectPos?: string;
  initials: string;
}

interface LogoItem {
  id: string;
  label: string;
  src: string;
  heightClass: string;
}

const EXISTING_MANDATES: readonly MandateRow[] = [
  {
    mandate: "Odisha AI Policy-2025",
    description:
      "Res. 3227/E&IT PoC sandbox - ₹8.40L excl. GST, 96 km NH-16 pilot with startup IP lock",
    cta: "Open Odisha DPI",
    href: "/#odisha-dpi",
  },
  {
    mandate: "PM-RAHAT S.O. 2489(E)",
    description:
      "TMS 2.0 cashless ₹1.5L trauma pre-authorization inside the Golden Hour with e-RaktKosh",
    cta: "Open ER Trauma Desk",
    href: "/er",
  },
  {
    mandate: "Rah-Veer Sec 134A",
    description:
      "₹25,000 bystander DBT reward verified by non-exportable Zero-PII Ed25519 proofs",
    cta: "Open Bystander Stage",
    href: "/bystander",
  },
  {
    mandate: "BSA 2023 Sec 63(4)(c)",
    description:
      "Court-ready eDAR certificates backed by SHA-256 Merkle chains and 90-second SHO sign-off",
    cta: "Open SHO eDAR Desk",
    href: "/sho",
  },
  {
    mandate: "AIS-140 & CoERS DPI",
    description:
      "TCP :9140 $EPB collision ingest, 160-byte CHK1 2G SMS & live Sanjaya/RATH GeoJSON bridge",
    cta: "Open Command Console",
    href: "/console",
  },
] as const;

const LEADERSHIP_AND_PATRONS: readonly LeaderItem[] = [
  {
    id: "pm-modi",
    name: "Shri Narendra Modi",
    role: "Hon’ble PM of India",
    photo: "/leadership/narendra-modi.jpg",
    objectPos: "50% 15%",
    initials: "NM",
  },
  {
    id: "cm-majhi",
    name: "Shri Mohan Charan Majhi",
    role: "Hon’ble CM, Odisha",
    photo: "/leadership/mohan-charan-majhi.webp",
    objectPos: "50% 18%",
    initials: "MM",
  },
  {
    id: "morth-gadkari",
    name: "Shri Nitin Gadkari",
    role: "Hon’ble Union Minister, MoRTH",
    photo: "/leadership/nitin-gadkari.jpg",
    objectPos: "50% 18%",
    initials: "NG",
  },
  {
    id: "pk-mishra",
    name: "Dr. P. K. Mishra, IAS",
    role: "Principal Secy. to PM",
    photo: "/leadership/pk-mishra.webp",
    objectPos: "50% 15%",
    initials: "PK",
  },
  {
    id: "mukesh-mahaling",
    name: "Dr. Mukesh Mahaling",
    role: "Health & E&IT Minister, Odisha",
    photo: "/leadership/mukesh-mahaling.webp",
    objectPos: "50% 18%",
    initials: "MM",
  },
  {
    id: "bibhuti-jena",
    name: "Shri Bibhuti Bhusan Jena",
    role: "Transport Minister, Odisha",
    photo: "/leadership/bibhuti-bhusan-jena.jpg",
    objectPos: "50% 18%",
    initials: "BJ",
  },
  {
    id: "anu-garg",
    name: "Smt. Anu Garg, IAS",
    role: "Chief Secretary, Odisha",
    photo: "/leadership/anu-garg.webp",
    objectPos: "50% 15%",
    initials: "AG",
  },
  {
    id: "rp-koche",
    name: "Shri R. P. Koche, IPS",
    role: "DGP, Odisha Police",
    initials: "RK",
  },
  {
    id: "venkatesh-b",
    name: "Prof. V. Balasubramanian",
    role: "Head, CoERS & RBG Labs, IITM",
    initials: "VB",
  },
] as const;

const HOST_AND_PARTNER_LOGOS: readonly LogoItem[] = [
  { id: "odisha-gov", label: "Government of Odisha", src: "/logos/odisha-gov.svg", heightClass: "h-11" },
  { id: "emblem-india", label: "State Emblem of India", src: "/logos/emblem-of-india.svg", heightClass: "h-11" },
  { id: "iitm-coers", label: "IIT Madras CoERS & RBG Labs", src: "/logos/iitm-madras.svg", heightClass: "h-11" },
  { id: "ocac", label: "OCAC - E&IT Dept., Odisha", src: "/logos/eit-ocac.webp", heightClass: "h-9" },
  { id: "morth", label: "Ministry of Road Transport and Highways", src: "/logos/morth-rahveer.svg", heightClass: "h-10" },
  { id: "odisha-police", label: "Odisha Police", src: "/logos/odisha-police.svg", heightClass: "h-11" },
  { id: "nhm", label: "National Health Mission (108 EMAS)", src: "/logos/nhm-108.png", heightClass: "h-10" },
  { id: "nha", label: "National Health Authority (PM-RAHAT)", src: "/logos/nha-pmrahat.png", heightClass: "h-10" },
] as const;

const STATUTORY_RAILS: readonly string[] = [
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
    <div id="alignment" className="border-t border-hairline bg-canvas">
      {/* Section A: Plugs into Odisha mandates that already exist - crisp 5-row ruled list */}
      <section
        id="mandates"
        aria-labelledby="mandates-heading"
        className="scroll-mt-16 py-24 lg:py-28"
      >
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <motion.h2
            id="mandates-heading"
            initial={reducedMotion ? undefined : { opacity: 0, y: 14 }}
            whileInView={reducedMotion ? undefined : { opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="font-display mb-10 text-[clamp(2.2rem,4.1vw,3.25rem)] leading-[1.08] font-normal tracking-[-0.025em] text-ink"
          >
            Plugs into Odisha mandates that already exist
          </motion.h2>

          <div className="border-b border-hairline">
            {EXISTING_MANDATES.map((row) => (
              <div
                key={row.mandate}
                className="grid grid-cols-1 items-baseline gap-3 border-t border-hairline py-6 md:grid-cols-12 md:gap-5"
              >
                <div className="font-display text-[19px] leading-[1.25] font-normal text-ink md:col-span-3">
                  {row.mandate}
                </div>
                <p className="m-0 text-[15px] leading-[1.55] text-ink-2 md:col-span-6">
                  {row.description}
                </p>
                <div className="md:col-span-3 md:text-right">
                  <Link
                    href={row.href}
                    className="press inline-flex min-h-[44px] items-center gap-1.5 rounded-pill px-3 text-[14px] font-medium whitespace-nowrap text-ink transition-colors duration-150 hover:bg-chip hover:text-vermilion sm:min-h-[36px]"
                  >
                    <span>{row.cta}</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section B: Aligned with national vision, Odisha leadership & summit partners */}
      <section
        aria-labelledby="alignment-heading"
        className="scroll-mt-16 pt-2 pb-24 lg:pb-28"
      >
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <motion.h2
            id="alignment-heading"
            initial={reducedMotion ? undefined : { opacity: 0, y: 14 }}
            whileInView={reducedMotion ? undefined : { opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="font-display mb-9 max-w-3xl text-[clamp(2.2rem,4.1vw,3.25rem)] leading-[1.08] font-normal tracking-[-0.025em] text-ink"
          >
            Aligned with national vision, Odisha leadership &amp; summit partners
          </motion.h2>

          <div className="border-b border-hairline">
            {/* Row 1: Leadership & Patrons */}
            <div className="grid grid-cols-1 items-start gap-5 border-t border-hairline py-7 md:grid-cols-12">
              <div className="font-display pt-1 text-[18px] font-normal text-ink md:col-span-3">
                Leadership &amp; Patrons
              </div>

              <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3 md:col-span-9">
                {LEADERSHIP_AND_PATRONS.map((person) => (
                  <div key={person.id} className="flex min-w-0 items-center gap-3">
                    {person.photo ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={person.photo}
                        alt={person.name}
                        width={44}
                        height={44}
                        loading="lazy"
                        decoding="async"
                        className="h-11 w-11 shrink-0 rounded-full border border-hairline bg-surface-subtle object-cover"
                        style={{ objectPosition: person.objectPos ?? "50% 15%" }}
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-hairline bg-surface-subtle font-mono text-[12px] font-semibold text-ink-2"
                      >
                        {person.initials}
                      </span>
                    )}
                    <div className="flex min-w-0 flex-col leading-tight">
                      <span className="text-[13.5px] font-medium text-ink">
                        {person.name}
                      </span>
                      <span className="text-[12px] text-ink-muted">
                        {person.role}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Row 2: Host Govt. & Partners - clean crisp logos, zero extra borders */}
            <div className="grid grid-cols-1 items-center gap-5 border-t border-hairline py-7 md:grid-cols-12">
              <div className="font-display text-[18px] font-normal text-ink md:col-span-3">
                Host Govt. &amp; Partners
              </div>

              <div className="flex flex-wrap items-center gap-x-8 gap-y-5 dark:rounded-[12px] dark:bg-[var(--logo-sclera-hi)] dark:px-4 dark:py-3 md:col-span-9">
                {HOST_AND_PARTNER_LOGOS.map((logo) => (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    key={logo.id}
                    src={logo.src}
                    alt={logo.label}
                    title={logo.label}
                    loading="lazy"
                    decoding="async"
                    className={`${logo.heightClass} w-auto max-w-[165px] object-contain`}
                  />
                ))}
              </div>
            </div>

            {/* Row 3: Odisha DPI & Mandates */}
            <div className="grid grid-cols-1 items-center gap-5 border-t border-hairline py-6 md:grid-cols-12">
              <div className="font-display text-[18px] font-normal text-ink md:col-span-3">
                Odisha DPI &amp; Mandates
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 md:col-span-9">
                {STATUTORY_RAILS.map((rail) => (
                  <span
                    key={rail}
                    className="font-mono text-[12px] font-medium tracking-[0.01em] text-ink-2"
                  >
                    {rail}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <p className="mt-4 mb-0 text-[12px] leading-[1.6] text-ink-muted">
            Independent Theme 03 submission for IIT Madras CoERS &amp; RBG Labs Road Safety
            Hackathon 2027 (Unstop #1849206, PanIIT Odisha Summit 2027). Official portraits &amp;
            emblems shown for institutional reference under GODL-India - no official endorsement
            implied.
          </p>
        </div>
      </section>
    </div>
  );
}
